// Customer and admin auth.
//
// There is one kind of account: a customer. Store admins are customers whose
// `is_admin` flag is on (set by another admin in the dashboard; the first admin
// is created by scripts/seed.ts from ADMIN_EMAIL / ADMIN_PASSWORD).
//
// AUTH_MODE=jwt (default): POST /auth/login returns an HS256 JWT signed with
// JWT_SECRET (hono/jwt, Web Crypto HMAC). Send it as `Authorization: Bearer <token>`.
// AUTH_MODE=basic: no tokens. Every request carries
// `Authorization: Basic base64(email:password)`, checked against the customers table.
// The login route still works in basic mode and returns token: null, so the web
// app can switch modes from the /store response alone.
//
// requireAdmin re-reads the flag from the database on every request, so turning
// someone's admin access off takes effect immediately, even with a live token.

import type { Context, MiddlewareHandler } from "hono";
import { sign, verify } from "hono/jwt";
import { eq } from "drizzle-orm";
import { cfg } from "./cfg";
import { db } from "./drizzle";
import { customers, type CustomerRow } from "./schema";
import { parseBasic, verifyPassword } from "./security";

export type Principal = { id: string; email: string; name: string; isAdmin: boolean };

export type AppEnv = { Variables: { user: Principal } };

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;

export function authMode(): "jwt" | "basic" {
  return cfg("AUTH_MODE", "jwt") === "basic" ? "basic" : "jwt";
}

function jwtSecret(): string {
  const s = cfg("JWT_SECRET");
  if (!s) throw new Error("JWT_SECRET is not configured (locci-functions env set JWT_SECRET=...)");
  return s;
}

export async function issueToken(p: Principal): Promise<string | null> {
  if (authMode() === "basic") return null;
  const now = Math.floor(Date.now() / 1000);
  return sign({ sub: p.id, email: p.email, name: p.name, iat: now, exp: now + TOKEN_TTL_SECONDS }, jwtSecret());
}

export async function checkCustomerCredentials(email: string, password: string): Promise<CustomerRow | null> {
  const [row] = await db
    .select()
    .from(customers)
    .where(eq(customers.email, email.trim().toLowerCase()))
    .limit(1);
  if (!row) return null;
  return (await verifyPassword(password, row.passwordHash)) ? row : null;
}

export function customerPrincipal(row: CustomerRow): Principal {
  return { id: row.id, email: row.email, name: row.name, isAdmin: row.isAdmin };
}

/** Who is calling, from a Bearer JWT or Basic credentials. Null if anonymous or invalid. */
async function resolve(c: Context): Promise<CustomerRow | null> {
  // LocciUploadClient sends its token in x-locci-storage-project-token.
  const header = c.req.header("Authorization") ?? c.req.header("x-locci-storage-project-token") ?? "";
  if (authMode() === "basic") {
    const creds = parseBasic(header);
    return creds ? checkCustomerCredentials(creds.user, creds.pass) : null;
  }
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : header.trim();
  if (!token) return null;
  let sub: string;
  try {
    sub = String(((await verify(token, jwtSecret())) as Record<string, unknown>).sub ?? "");
  } catch {
    return null;
  }
  if (!sub) return null;
  // Load the account so a deleted user or a revoked admin flag applies at once.
  const [row] = await db.select().from(customers).where(eq(customers.id, sub)).limit(1);
  return row ?? null;
}

export const requireCustomer: MiddlewareHandler<AppEnv> = async (c, next) => {
  const row = await resolve(c);
  if (!row) return c.json({ error: "sign in required" }, 401);
  c.set("user", customerPrincipal(row));
  await next();
};

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const row = await resolve(c);
  if (!row) return c.json({ error: "sign in required" }, 401);
  if (!row.isAdmin) return c.json({ error: "admins only" }, 403);
  c.set("user", customerPrincipal(row));
  await next();
};
