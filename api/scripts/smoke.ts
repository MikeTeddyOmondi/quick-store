// End-to-end API smoke test.  API=http://localhost:8788 bun scripts/smoke.ts
// Reads ADMIN_* and WEBHOOK_* from .locci-functions.env.
import { createHmac } from "node:crypto";
import { config } from "dotenv";

config({ path: ".locci-functions.env" });
const API = (process.env.API ?? "http://localhost:8788").replace(/\/$/, "");
const env = process.env;

let failed = 0;
function check(name: string, ok: boolean, detail?: unknown) {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail !== undefined ? `  ${JSON.stringify(detail).slice(0, 300)}` : ""}`);
}

async function call(method: string, path: string, opts: { body?: unknown; headers?: Record<string, string>; raw?: string } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { "content-type": "application/json", ...(opts.headers ?? {}) },
    body: opts.raw ?? (opts.body === undefined ? undefined : JSON.stringify(opts.body)),
  });
  const text = await res.text();
  let json: any = text;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, json, headers: res.headers };
}

const health = await call("GET", "/health");
check("health", health.status === 200 && health.json.ok === true, health);

const pre = await fetch(API + "/products", { method: "OPTIONS", headers: { Origin: "http://localhost:5173", "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "authorization" } });
check("CORS preflight", pre.ok && Boolean(pre.headers.get("access-control-allow-origin")), pre.status);

const store = await call("GET", "/store");
check("store", store.status === 200 && store.json.currency === "KES", store.json);

const cats = await call("GET", "/categories");
check("categories (6)", cats.status === 200 && cats.json.length === 6, cats.json);

const list = await call("GET", "/products?limit=100");
check("products (36)", list.status === 200 && list.json.total === 36 && list.json.items.length === 36, list.json);
const promos = await call("GET", "/products?promo=1");
check("promo products (10)", promos.json.total === 10, promos.json);
const tv = await call("GET", "/products?category=tv-audio");
check("category filter", tv.json.total === 6, tv.json.total);
const search = await call("GET", "/products?search=samsung");
check("search", search.json.total >= 3, search.json.total);
const one = await call("GET", "/products/samsung-43-cu7100-4k-tv");
check("product by slug, promo price applied", one.json.basePrice === 37999 && one.json.listPrice === 42999 && one.json.isPromo === true, one.json);

const email = `test${Date.now()}@example.com`;
const reg = await call("POST", "/auth/register", { body: { name: "Wanjiku Test", email, phone: "0712 345 678", password: "secret123", smsOptIn: false } });
check("register", reg.status === 201 && reg.json.user.phone === "254712345678", reg.json);
const badPhone = await call("POST", "/auth/register", { body: { name: "X", email: `x${email}`, phone: "12345", password: "secret123" } });
check("register rejects bad phone", badPhone.status === 400, badPhone.json);

const login = await call("POST", "/auth/login", { body: { email, password: "secret123" } });
check("login", login.status === 200 && (login.json.token || store.json.authMode === "basic"), login.json);
const custAuth =
  store.json.authMode === "basic"
    ? { Authorization: `Basic ${btoa(`${email}:secret123`)}` }
    : { Authorization: `Bearer ${login.json.token}` };
const wrong = await call("POST", "/auth/login", { body: { email, password: "nope" } });
check("login wrong password 401", wrong.status === 401);

const me = await call("GET", "/auth/me", { headers: custAuth });
check("me", me.status === 200 && me.json.email === email, me.json);
check("me without token 401", (await call("GET", "/auth/me")).status === 401);

const key = crypto.randomUUID();
const orderBody = {
  idempotencyKey: key,
  items: [
    { productId: one.json.id, quantity: 1 },
    { productId: "prd-philips-hd9350-kettle", quantity: 2 },
  ],
  shippingAddress: { fullName: "Wanjiku Test", line1: "Moi Avenue 12", city: "Nairobi", region: "Nairobi", postalCode: "00100", country: "KE", phone: "0712345678" },
};
const order = await call("POST", "/orders", { headers: custAuth, body: orderBody });
check("create order (server pricing)", order.status === 201 && order.json.subtotal === 37999 + 2 * 4499 && order.json.shipping === 0, order.json);
const again = await call("POST", "/orders", { headers: custAuth, body: orderBody });
check("idempotent replay returns same order", again.status === 200 && again.json.id === order.json.id, again.json);
const get = await call("GET", `/orders/${order.json.id}`, { headers: custAuth });
check("get own order", get.status === 200 && get.json.items.length === 2, get.json);
const mine = await call("GET", "/me/orders", { headers: custAuth });
check("my orders", mine.status === 200 && mine.json.length === 1, mine.json);
const after = await call("GET", "/products/samsung-43-cu7100-4k-tv");
check("stock decremented", after.json.stock === one.json.stock - 1, [one.json.stock, after.json.stock]);

check("admin route: anonymous is 401", (await call("GET", "/admin/orders")).status === 401);
check("admin route: non-admin customer is 403", (await call("GET", "/admin/orders", { headers: custAuth })).status === 403);
check("customer is not admin", reg.json.user.isAdmin === false, reg.json.user);
// The admin is a normal account with is_admin on (created by db:seed from ADMIN_EMAIL/ADMIN_PASSWORD).
const alogin = await call("POST", "/auth/login", { body: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD } });
check("admin signs in through /auth/login and isAdmin is set", alogin.status === 200 && alogin.json.user?.isAdmin === true, alogin.json);
const adminAuth =
  store.json.authMode === "basic"
    ? { Authorization: `Basic ${btoa(`${env.ADMIN_EMAIL}:${env.ADMIN_PASSWORD}`)}` }
    : { Authorization: `Bearer ${alogin.json.token}` };
const aorders = await call("GET", "/admin/orders", { headers: adminAuth });
check("admin orders", aorders.status === 200 && aorders.json.some((o: any) => o.id === order.json.id), aorders.json);
const paid = await call("PATCH", `/admin/orders/${order.json.id}`, { headers: adminAuth, body: { status: "paid" } });
check("admin set order paid", paid.status === 200 && paid.json.status === "paid", paid.json);
const custs = await call("GET", "/admin/customers", { headers: adminAuth });
check("admin customers", custs.status === 200 && custs.json.length >= 1, custs.json);
const promote = await call("PATCH", `/admin/customers/${reg.json.user.id}`, { headers: adminAuth, body: { isAdmin: true } });
check("admin grants admin to a customer", promote.status === 200 && promote.json.isAdmin === true, promote.json);
check("promoted customer can now use admin routes", (await call("GET", "/admin/orders", { headers: custAuth })).status === 200);
const demote = await call("PATCH", `/admin/customers/${reg.json.user.id}`, { headers: adminAuth, body: { isAdmin: false } });
check("admin revokes it", demote.status === 200 && demote.json.isAdmin === false, demote.json);
check("revocation applies to a live token at once", (await call("GET", "/admin/orders", { headers: custAuth })).status === 403);
const self = await call("PATCH", `/admin/customers/${alogin.json.user.id}`, { headers: adminAuth, body: { isAdmin: false } });
check("admin cannot remove their own access", self.status === 400, self.json);
const toggle = await call("PATCH", "/admin/products/prd-jbl-tune-520bt", { headers: adminAuth, body: { isPromo: true, promoPrice: 5999 } });
check("admin put product on promo", toggle.status === 200 && toggle.json.isPromo === true && toggle.json.basePrice === 5999, toggle.json);
const untoggle = await call("PATCH", "/admin/products/prd-jbl-tune-520bt", { headers: adminAuth, body: { isPromo: false, promoPrice: null } });
check("admin take product off promo", untoggle.status === 200 && untoggle.json.isPromo === false && untoggle.json.promoPrice === null, untoggle.json);
const created = await call("POST", "/admin/products", { headers: adminAuth, body: { name: "Smoke Test Cable", categoryId: "cat-power", price: 350, stock: 5 } });
check("admin create product", created.status === 201, created.json);
if (created.status === 201) check("admin delete product", (await call("DELETE", `/admin/products/${created.json.id}`, { headers: adminAuth })).status === 200);

// Webhook auth
const hook = "/webhooks/promo-sms";
check("webhook: no auth 401", (await call("POST", hook, { body: {} })).status === 401);
check("webhook: bad secret 401", (await call("POST", hook, { headers: { "X-Webhook-Secret": "wrong" }, body: {} })).status === 401);
check("webhook: bad signature 401", (await call("POST", hook, { headers: { "X-Locci-Signature": "00" }, raw: '{"source":"x"}' })).status === 401);
const ch = await call("GET", `${hook}?challenge=abc123`, { headers: { "X-Webhook-Secret": env.WEBHOOK_SECRET! } });
check("webhook: challenge echo", ch.status === 200 && ch.json.challenge === "abc123", ch.json);
const chq = await call("GET", `${hook}?challenge=q1&secret=${encodeURIComponent(env.WEBHOOK_SECRET!)}`);
check("webhook: challenge via ?secret=", chq.status === 200 && chq.json.auth === "secret-query", chq.json);

const viaBasicGet = await call("GET", `${hook}?challenge=b1`, { headers: { Authorization: `Basic ${btoa(`${env.WEBHOOK_BASIC_USER}:${env.WEBHOOK_BASIC_PASS}`)}` } });
check("webhook: basic auth", viaBasicGet.status === 200 && viaBasicGet.json.auth === "basic-auth", viaBasicGet.json);

const pv = await call("GET", "/admin/promo/preview", { headers: adminAuth });
const msg: string = pv.json.message ?? "";
check("promo message format", msg.startsWith("Quick Store - Weekly Promos\n") && /- KES \d{1,3}(,\d{3})*/.test(msg) && pv.json.products === 10, msg);
console.log("\n--- promo SMS preview ---\n" + msg + "\n-------------------------");

// The POST really sends SMS, so only exercise it when nobody would receive one.
if (pv.json.recipients === 0) {
  const payload = JSON.stringify({ source: "locci-scheduler" });
  const sig = createHmac("sha256", env.WEBHOOK_SECRET!).update(payload).digest("hex");
  const viaSig = await call("POST", hook, { headers: { "X-Locci-Signature": sig }, raw: payload });
  check("webhook POST: HMAC signature (no recipients -> skipped)", viaSig.status === 200 && viaSig.json.auth === "hmac-signature" && ["skipped", "failed"].includes(viaSig.json.status), viaSig.json);
} else {
  console.log(`SKIP  webhook POST: ${pv.json.recipients} opted-in recipient(s) would be texted`);
}

const runs = await call("GET", "/admin/promo-runs", { headers: adminAuth });
check("promo runs listed", runs.status === 200 && Array.isArray(runs.json), runs.json);

console.log(failed ? `\n${failed} check(s) FAILED` : "\nall checks passed");
process.exit(failed ? 1 : 0);
