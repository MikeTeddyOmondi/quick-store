// Customer and admin auth.
//
// AUTH_MODE=jwt (default): POST /auth/login and /admin/login return an HS256
// JWT signed with JWT_SECRET (hono/jwt, Web Crypto HMAC). Send it as
// `Authorization: Bearer <token>`.
// AUTH_MODE=basic: no tokens. Every request carries
// `Authorization: Basic base64(email:password)`, checked against the
// customers table, or against ADMIN_EMAIL / ADMIN_PASSWORD for admin routes.
// The login routes still work in basic mode and return token: null, so the web
// app can switch modes from the /store response alone.

import type { Context, MiddlewareHandler } from "hono";
import { sign, verify } from "hono/jwt";
import { eq } from "drizzle-orm";
import { cfg } from "./cfg";
import { db } from "./drizzle";
import { customers, type CustomerRow } from "./schema";
import { parseBasic, safeEqual, verifyPassword } from "./security";

export type Role = "customer" | "admin";
export type Principal = { id: string; role: Role; email: string; name: string };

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
  return sign({ sub: p.id, role: p.role, email: p.email, name: p.name, iat: now, exp: now + TOKEN_TTL_SECONDS }, jwtSecret());
}

export function adminPrincipal(): Principal {
  return { id: "admin", role: "admin", email: cfg("ADMIN_EMAIL", "admin@quickstore.local"), name: "Store admin" };
}

export function checkAdminCredentials(email: string, password: string): boolean {
  const e = cfg("ADMIN_EMAIL");
  const p = cfg("ADMIN_PASSWORD");
  if (!e || !p) return false;
  return safeEqual(email.trim().toLowerCase(), e.trim().toLowerCase()) && safeEqual(password, p);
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
  return { id: row.id, role: "customer", email: row.email, name: row.name };
}

async function resolve(c: Context, wanted: Role): Promise<Principal | null> {
  const header = c.req.header("Authorization") ?? c.req.header("x-locci-storage-project-token") ?? "";
  if (authMode() === "basic") {
    const creds = parseBasic(header);
    if (!creds) return null;
    if (wanted === "admin") return checkAdminCredentials(creds.user, creds.pass) ? adminPrincipal() : null;
    const row = await checkCustomerCredentials(creds.user, creds.pass);
    return row ? customerPrincipal(row) : null;
  }
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : header.trim();
  if (!token) return null;
  try {
    const claims = (await verify(token, jwtSecret())) as Record<string, unknown>;
    if (claims.role !== wanted) return null;
    return {
      id: String(claims.sub),
      role: wanted,
      email: String(claims.email ?? ""),
      name: String(claims.name ?? ""),
    };
  } catch {
    return null;
  }
}

function guard(role: Role): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const user = await resolve(c, role);
    if (!user) {
      return c.json({ error: role === "admin" ? "admin authentication required" : "sign in required" }, 401);
    }
    c.set("user", user);
    await next();
  };
}

export const requireCustomer = guard("customer");
export const requireAdmin = guard("admin");
