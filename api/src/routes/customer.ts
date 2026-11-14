import { Hono } from "hono";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import {
  type AppEnv,
  checkCustomerCredentials,
  customerPrincipal,
  issueToken,
  requireCustomer,
} from "../auth";
import { delivery, imageUrlFor } from "../cfg";
import { db } from "../drizzle";
import { customerDto, effectivePrice, orderDto } from "../mappers";
import { type Address, customers, orderItems, orders, products } from "../schema";
import { hashPassword, normaliseKePhone } from "../security";

export const customerRoutes = new Hono<AppEnv>();

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

customerRoutes.post("/auth/register", async (c) => {
  const b = await c.req
    .json<{ name?: string; email?: string; phone?: string; password?: string; smsOptIn?: boolean }>()
    .catch(() => ({}) as Record<string, never>);
  const name = (b.name ?? "").trim();
  const email = (b.email ?? "").trim().toLowerCase();
  const password = b.password ?? "";
  if (!name) return c.json({ error: "name is required" }, 400);
  if (!emailRe.test(email)) return c.json({ error: "a valid email is required" }, 400);
  if (password.length < 6) return c.json({ error: "password must be at least 6 characters" }, 400);
  const phone = normaliseKePhone(b.phone ?? "");
  if (!phone) return c.json({ error: "phone must be a Kenyan mobile number, e.g. 0712345678" }, 400);

  const [existing] = await db.select({ id: customers.id }).from(customers).where(eq(customers.email, email)).limit(1);
  if (existing) return c.json({ error: "an account with that email already exists" }, 409);

  const [row] = await db
    .insert(customers)
    .values({
      id: crypto.randomUUID(),
      name,
      email,
      phone,
      passwordHash: await hashPassword(password),
      smsOptIn: b.smsOptIn !== false,
    })
    .returning();
  const principal = customerPrincipal(row);
  return c.json({ token: await issueToken(principal), user: customerDto(row) }, 201);
});

customerRoutes.post("/auth/login", async (c) => {
  const b = await c.req.json<{ email?: string; password?: string }>().catch(() => ({}) as Record<string, never>);
  const row = await checkCustomerCredentials(b.email ?? "", b.password ?? "");
  if (!row) return c.json({ error: "wrong email or password" }, 401);
  return c.json({ token: await issueToken(customerPrincipal(row)), user: customerDto(row) });
});

customerRoutes.get("/auth/me", requireCustomer, async (c) => {
  const [row] = await db.select().from(customers).where(eq(customers.id, c.get("user").id)).limit(1);
  if (!row) return c.json({ error: "account not found" }, 404);
  return c.json(customerDto(row));
});

customerRoutes.patch("/me", requireCustomer, async (c) => {
  const b = await c.req.json<{ name?: string; phone?: string; smsOptIn?: boolean }>().catch(() => ({}) as Record<string, never>);
  const patch: Partial<{ name: string; phone: string; smsOptIn: boolean }> = {};
  if (typeof b.name === "string" && b.name.trim()) patch.name = b.name.trim();
  if (typeof b.phone === "string") {
    const phone = normaliseKePhone(b.phone);
    if (!phone) return c.json({ error: "phone must be a Kenyan mobile number, e.g. 0712345678" }, 400);
    patch.phone = phone;
  }
  if (typeof b.smsOptIn === "boolean") patch.smsOptIn = b.smsOptIn;
  if (!Object.keys(patch).length) return c.json({ error: "nothing to update" }, 400);
  const [row] = await db.update(customers).set(patch).where(eq(customers.id, c.get("user").id)).returning();
  return c.json(customerDto(row));
});

async function loadOrder(id: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return null;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id));
  const [customer] = await db.select().from(customers).where(eq(customers.id, order.customerId)).limit(1);
  return orderDto(order, items, customer ?? null);
}

customerRoutes.post("/orders", requireCustomer, async (c) => {
  const user = c.get("user");
  const b = await c.req
    .json<{ items?: { productId: string; quantity: number }[]; shippingAddress?: Address; idempotencyKey?: string }>()
    .catch(() => ({}) as Record<string, never>);

  const key = (b.idempotencyKey ?? "").trim();
  if (!key) return c.json({ error: "idempotencyKey is required" }, 400);

  // A replayed submit returns the order it already created.
  const [dupe] = await db.select({ id: orders.id, customerId: orders.customerId }).from(orders).where(eq(orders.idempotencyKey, key)).limit(1);
  if (dupe) {
    if (dupe.customerId !== user.id) return c.json({ error: "idempotency key already used" }, 409);
    return c.json(await loadOrder(dupe.id), 200);
  }

  const lines = (b.items ?? []).filter((i) => i && i.productId && Number.isInteger(i.quantity) && i.quantity > 0);
  if (!lines.length) return c.json({ error: "cart is empty" }, 400);
  const addr = b.shippingAddress;
  if (!addr || !addr.fullName || !addr.line1 || !addr.city || !addr.phone) {
    return c.json({ error: "shipping address needs fullName, line1, city and phone" }, 400);
  }

  // Prices always come from the database, never from the client.
  const ids = [...new Set(lines.map((l) => l.productId))];
  const rows = await db.select().from(products).where(inArray(products.id, ids));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const priced = [];
  for (const l of lines) {
    const p = byId.get(l.productId);
    if (!p) return c.json({ error: `product ${l.productId} no longer exists` }, 409);
    if (p.stock < l.quantity) return c.json({ error: `only ${p.stock} of ${p.name} left` }, 409);
    priced.push({ p, quantity: l.quantity, unitPrice: effectivePrice(p) });
  }
  const subtotal = priced.reduce((s, x) => s + x.unitPrice * x.quantity, 0);
  const { shipping, tax, total } = delivery(subtotal);

  // No multi-statement transactions over the SQL host, so reserve stock with
  // conditional updates first and roll back what was taken if one fails.
  const taken: { id: string; qty: number }[] = [];
  for (const x of priced) {
    const res = await db
      .update(products)
      .set({ stock: sql`${products.stock} - ${x.quantity}` })
      .where(and(eq(products.id, x.p.id), gte(products.stock, x.quantity)))
      .returning({ id: products.id });
    if (!res.length) {
      for (const t of taken) {
        await db.update(products).set({ stock: sql`${products.stock} + ${t.qty}` }).where(eq(products.id, t.id));
      }
      return c.json({ error: `${x.p.name} just sold out` }, 409);
    }
    taken.push({ id: x.p.id, qty: x.quantity });
  }

  const orderId = crypto.randomUUID();
  await db.insert(orders).values({
    id: orderId,
    customerId: user.id,
    status: "pending",
    subtotal,
    shipping,
    tax,
    total,
    shippingAddress: addr,
    idempotencyKey: key,
  });
  await db.insert(orderItems).values(
    priced.map((x) => ({
      id: crypto.randomUUID(),
      orderId,
      productId: x.p.id,
      name: x.p.name,
      imageUrl: imageUrlFor(x.p.imageKey, x.p.imageUrl),
      unitPrice: x.unitPrice,
      quantity: x.quantity,
    })),
  );
  return c.json(await loadOrder(orderId), 201);
});

customerRoutes.get("/orders/:id", requireCustomer, async (c) => {
  const order = await loadOrder(c.req.param("id"));
  if (!order || order.customer.id !== c.get("user").id) return c.json({ error: "order not found" }, 404);
  return c.json(order);
});

customerRoutes.get("/me/orders", requireCustomer, async (c) => {
  const rows = await db.select().from(orders).where(eq(orders.customerId, c.get("user").id)).orderBy(desc(orders.createdAt));
  const out = [];
  for (const o of rows) {
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, o.id));
    out.push(orderDto(o, items, null));
  }
  return c.json(out);
});

export { loadOrder };
