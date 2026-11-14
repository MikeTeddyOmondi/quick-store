// Weekly promo SMS, fired by Locci Scheduler (or by the admin UI).
//
// POST /webhooks/promo-sms authenticates with any ONE of:
//   1. X-Locci-Signature: hex HMAC-SHA256 of the raw body with WEBHOOK_SECRET
//      (what the scheduler sends when the task has webhookSecret set)
//   2. Authorization: Basic WEBHOOK_BASIC_USER:WEBHOOK_BASIC_PASS
//      (scheduler authentication: basicAuth)
//   3. X-Webhook-Secret: WEBHOOK_SECRET header
//      (scheduler headers, or authentication: apiKey)
//   4. ?secret=WEBHOOK_SECRET in the URL, for a console with no header field
// GET /webhooks/promo-sms?challenge=abc with valid auth (2-4) echoes
// {"challenge":"abc"}, a handshake to prove the endpoint before scheduling.
//
// Every call is a real send. force=1 sends even if this ISO week already went out.

import { Hono, type Context } from "hono";
import { asc, desc, eq, and } from "drizzle-orm";
import { kv } from "@locci/functions";
import { cfg } from "./cfg";
import { db } from "./drizzle";
import { effectivePrice } from "./mappers";
import { customers, products, promoRuns } from "./schema";
import { hmacSha256Hex, normaliseKePhone, parseBasic, safeEqual } from "./security";
import { sendSms, smsConfigured } from "./sms";

export function isoWeek(d = new Date()): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

// Manual grouping: the WASM runtime may ship without full Intl locale data.
export function kes(n: number): string {
  return `KES ${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

export async function buildPromo() {
  const promos = await db.select().from(products).where(eq(products.isPromo, true)).orderBy(asc(products.name));
  const lines = promos.filter((p) => effectivePrice(p) < p.price).map((p) => `${p.name} - ${kes(effectivePrice(p))}`);
  const shop = cfg("SHOP_URL");
  const message = ["Quick Store - Weekly Promos", ...lines, ...(shop ? [`Shop: ${shop}`] : [])].join("\n");

  const people = await db.select().from(customers).where(eq(customers.smsOptIn, true));
  const numbers = new Set<string>();
  let invalid = 0;
  // SMS_ONLY_TO (comma-separated) restricts recipients, e.g. to your own phone
  // while demoing, so test sign-ups with made-up numbers never get texted.
  const only = new Set(
    cfg("SMS_ONLY_TO")
      .split(",")
      .map((s) => normaliseKePhone(s.trim()))
      .filter((s): s is string => Boolean(s)),
  );
  for (const p of people) {
    const n = normaliseKePhone(p.phone);
    if (!n) invalid++;
    else if (!only.size || only.has(n)) numbers.add(n);
  }
  return { message, products: lines.length, numbers: [...numbers], invalid };
}

async function alreadySent(week: string): Promise<boolean> {
  try {
    if ((await kv.get(`promo:${week}`)) !== null) return true;
  } catch {
    // KV not reachable (e.g. local dev without locci-kv); the DB check below covers it.
  }
  const [row] = await db
    .select({ id: promoRuns.id })
    .from(promoRuns)
    .where(and(eq(promoRuns.week, week), eq(promoRuns.status, "sent")))
    .limit(1);
  return Boolean(row);
}

export async function runPromo(opts: { trigger: "scheduler" | "admin"; force: boolean }) {
  const week = isoWeek();
  const promo = await buildPromo();
  let status: "sent" | "skipped" | "failed";
  let providerResponse: unknown = null;
  let note = "";

  if (!smsConfigured()) {
    status = "failed";
    note = "UJUMBE_API_KEY / UJUMBE_EMAIL are not set on the function";
  } else if (!promo.products) {
    status = "skipped";
    note = "no products are on promo";
  } else if (!promo.numbers.length) {
    status = "skipped";
    note = "no opted-in customers with a valid phone number";
  } else if (!opts.force && (await alreadySent(week))) {
    status = "skipped";
    note = `promo for ${week} already sent (pass force=1 to resend)`;
  } else {
    const r = await sendSms(promo.numbers, promo.message);
    providerResponse = { via: r.via, response: r.response, error: r.error };
    status = r.ok ? "sent" : "failed";
    if (r.ok) {
      try {
        await kv.set(`promo:${week}`, new Date().toISOString());
      } catch {
        /* DB row is the fallback record */
      }
    }
  }

  const [run] = await db
    .insert(promoRuns)
    .values({
      id: crypto.randomUUID(),
      trigger: opts.trigger,
      week,
      status,
      recipients: status === "sent" ? promo.numbers.length : 0,
      invalidNumbers: promo.invalid,
      message: promo.message,
      providerResponse: JSON.stringify(providerResponse ?? { note }),
    })
    .returning();

  return {
    runId: run.id,
    week,
    status,
    note,
    products: promo.products,
    recipients: promo.numbers.length,
    invalidNumbers: promo.invalid,
    message: promo.message,
    provider: providerResponse,
  };
}

async function authorised(c: Context, rawBody: string): Promise<string | null> {
  const secret = cfg("WEBHOOK_SECRET");
  const sig = c.req.header("X-Locci-Signature");
  if (sig && secret && rawBody) {
    if (safeEqual(sig.trim().toLowerCase(), await hmacSha256Hex(secret, rawBody))) return "hmac-signature";
  }
  const basic = parseBasic(c.req.header("Authorization"));
  const bu = cfg("WEBHOOK_BASIC_USER");
  const bp = cfg("WEBHOOK_BASIC_PASS");
  if (basic && bu && bp && safeEqual(basic.user, bu) && safeEqual(basic.pass, bp)) return "basic-auth";
  const hdr = c.req.header("X-Webhook-Secret");
  if (hdr && secret && safeEqual(hdr, secret)) return "secret-header";
  const q = c.req.query("secret");
  if (q && secret && safeEqual(q, secret)) return "secret-query";
  return null;
}

const flag = (v: string | undefined) => v === "1" || v === "true";

export const webhookRoutes = new Hono();

webhookRoutes.get("/webhooks/promo-sms", async (c) => {
  const via = await authorised(c, "");
  if (!via) return c.json({ error: "unauthorised webhook" }, 401);
  const challenge = c.req.query("challenge");
  if (challenge) return c.json({ challenge, auth: via });
  const preview = await buildPromo();
  return c.json({ ok: true, auth: via, week: isoWeek(), preview: { ...preview, numbers: preview.numbers.length } });
});

webhookRoutes.post("/webhooks/promo-sms", async (c) => {
  const raw = await c.req.text();
  const via = await authorised(c, raw);
  if (!via) return c.json({ error: "unauthorised webhook" }, 401);
  let body: Record<string, unknown> = {};
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {
    /* scheduler payload is optional */
  }
  const result = await runPromo({
    trigger: "scheduler",
    force: flag(c.req.query("force")) || body.force === true,
  });
  console.log(`promo-sms webhook auth=${via} status=${result.status} recipients=${result.recipients}`);
  return c.json({ auth: via, ...result });
});

export async function listPromoRuns(limit = 50) {
  return db.select().from(promoRuns).orderBy(desc(promoRuns.createdAt)).limit(limit);
}
