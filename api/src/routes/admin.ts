import { Hono } from "hono";
import { asc, desc, eq } from "drizzle-orm";
import { type AppEnv, requireAdmin } from "../auth";
import { db } from "../drizzle";
import { customerDto, orderDto, productDto } from "../mappers";
import { listPromoRuns, buildPromo, runPromo } from "../promo";
import { customers, orderItems, orders, products } from "../schema";

export const adminRoutes = new Hono<AppEnv>();

// Every /admin route needs a signed-in account with the admin flag on.
adminRoutes.use("/admin/*", requireAdmin);

adminRoutes.get("/admin/me", (c) => c.json(c.get("user")));

// ── Products ────────────────────────────────────────────────────────────────

type ProductInput = {
  name?: string;
  slug?: string;
  categoryId?: string;
  brand?: string;
  shortDescription?: string;
  description?: string;
  price?: number;
  promoPrice?: number | null;
  isPromo?: boolean;
  imageKey?: string;
  imageUrl?: string | null;
  stock?: number;
  sku?: string;
  tags?: string[];
};

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function pickProduct(b: ProductInput) {
  const out: Record<string, unknown> = {};
  for (const k of ["name", "categoryId", "brand", "shortDescription", "description", "imageKey", "sku"] as const) {
    if (typeof b[k] === "string") out[k] = (b[k] as string).trim();
  }
  if (typeof b.slug === "string" && b.slug.trim()) out.slug = slugify(b.slug);
  for (const k of ["price", "stock"] as const) {
    if (b[k] !== undefined) {
      const n = Math.round(Number(b[k]));
      if (!Number.isFinite(n) || n < 0) throw new Error(`${k} must be a non-negative number`);
      out[k] = n;
    }
  }
  if (b.promoPrice !== undefined) {
    if (b.promoPrice === null || (b.promoPrice as unknown) === "") out.promoPrice = null;
    else {
      const n = Math.round(Number(b.promoPrice));
      if (!Number.isFinite(n) || n <= 0) throw new Error("promoPrice must be a positive number");
      out.promoPrice = n;
    }
  }
  if (typeof b.isPromo === "boolean") out.isPromo = b.isPromo;
  if (b.imageUrl !== undefined) out.imageUrl = b.imageUrl ? String(b.imageUrl) : null;
  if (Array.isArray(b.tags)) out.tags = b.tags.map(String);
  return out;
}

adminRoutes.get("/admin/products", async (c) => {
  const rows = await db.select().from(products).orderBy(asc(products.name));
  return c.json(rows.map(productDto));
});

adminRoutes.post("/admin/products", async (c) => {
  let data: Record<string, unknown>;
  try {
    data = pickProduct(await c.req.json<ProductInput>());
  } catch (e) {
    return c.json({ error: (e as Error).message }, 400);
  }
  if (!data.name || !data.categoryId || data.price === undefined) {
    return c.json({ error: "name, categoryId and price are required" }, 400);
  }
  const id = crypto.randomUUID();
  const [row] = await db
    .insert(products)
    .values({
      id,
      slug: (data.slug as string) || `${slugify(data.name as string)}-${id.slice(0, 6)}`,
      sku: (data.sku as string) || `QS-${id.slice(0, 8).toUpperCase()}`,
      ...data,
    } as typeof products.$inferInsert)
    .returning();
  return c.json(productDto(row), 201);
});

adminRoutes.patch("/admin/products/:id", async (c) => {
  let data: Record<string, unknown>;
  try {
    data = pickProduct(await c.req.json<ProductInput>());
  } catch (e) {
    return c.json({ error: (e as Error).message }, 400);
  }
  if (!Object.keys(data).length) return c.json({ error: "nothing to update" }, 400);
  data.updatedAt = new Date().toISOString();
  const [row] = await db.update(products).set(data).where(eq(products.id, c.req.param("id"))).returning();
  if (!row) return c.json({ error: "product not found" }, 404);
  return c.json(productDto(row));
});

adminRoutes.delete("/admin/products/:id", async (c) => {
  const res = await db.delete(products).where(eq(products.id, c.req.param("id"))).returning({ id: products.id });
  if (!res.length) return c.json({ error: "product not found" }, 404);
  return c.json({ deleted: true });
});

// ── Orders and customers ────────────────────────────────────────────────────

adminRoutes.get("/admin/orders", async (c) => {
  const rows = await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(200);
  const people = await db.select().from(customers);
  const byId = new Map(people.map((p) => [p.id, p]));
  const out = [];
  for (const o of rows) {
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, o.id));
    out.push(orderDto(o, items, byId.get(o.customerId) ?? null));
  }
  return c.json(out);
});

const STATUSES = ["pending", "paid", "fulfilled", "cancelled"];

adminRoutes.patch("/admin/orders/:id", async (c) => {
  const b = await c.req.json<{ status?: string }>().catch(() => ({}) as Record<string, never>);
  if (!b.status || !STATUSES.includes(b.status)) return c.json({ error: `status must be one of ${STATUSES.join(", ")}` }, 400);
  const [row] = await db.update(orders).set({ status: b.status }).where(eq(orders.id, c.req.param("id"))).returning();
  if (!row) return c.json({ error: "order not found" }, 404);
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, row.id));
  return c.json(orderDto(row, items, null));
});

adminRoutes.get("/admin/customers", async (c) => {
  const rows = await db.select().from(customers).orderBy(desc(customers.createdAt));
  return c.json(rows.map(customerDto));
});

// Turn store admin access on or off for an account. Admins cannot remove their
// own access, so the store always keeps at least one admin.
adminRoutes.patch("/admin/customers/:id", async (c) => {
  const id = c.req.param("id");
  const b = await c.req.json<{ isAdmin?: boolean }>().catch(() => ({}) as Record<string, never>);
  if (typeof b.isAdmin !== "boolean") return c.json({ error: "isAdmin (boolean) is required" }, 400);
  if (id === c.get("user").id && !b.isAdmin) return c.json({ error: "you cannot remove your own admin access" }, 400);
  const [row] = await db.update(customers).set({ isAdmin: b.isAdmin }).where(eq(customers.id, id)).returning();
  if (!row) return c.json({ error: "customer not found" }, 404);
  return c.json(customerDto(row));
});

// ── Promo SMS ───────────────────────────────────────────────────────────────

adminRoutes.get("/admin/promo/preview", async (c) => {
  const p = await buildPromo();
  return c.json({ message: p.message, products: p.products, recipients: p.numbers.length, invalidNumbers: p.invalid });
});

adminRoutes.post("/admin/promo/send", async (c) => {
  const q = c.req.query();
  const result = await runPromo({
    trigger: "admin",
    force: q.force === "1" || q.force === "true",
  });
  return c.json(result);
});

adminRoutes.get("/admin/promo-runs", async (c) => c.json(await listPromoRuns()));
