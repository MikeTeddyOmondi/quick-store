import { Hono } from "hono";
import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { STORE } from "../cfg";
import { authMode } from "../auth";
import { db } from "../drizzle";
import { productDto } from "../mappers";
import { categories, products } from "../schema";

export const publicRoutes = new Hono();

// ?sort=featured (default: promos first) | price_asc | price_desc | name | rating
function sortOrder(sort?: string) {
  switch (sort) {
    case "price_asc":
      return [asc(sql`coalesce(case when ${products.isPromo} = 1 then ${products.promoPrice} end, ${products.price})`), asc(products.name)];
    case "price_desc":
      return [desc(sql`coalesce(case when ${products.isPromo} = 1 then ${products.promoPrice} end, ${products.price})`), asc(products.name)];
    case "name":
      return [asc(products.name)];
    case "rating":
      return [desc(products.rating), asc(products.name)];
    default:
      return [desc(products.isPromo), asc(products.name)];
  }
}

publicRoutes.get("/store", (c) =>
  c.json({
    ...STORE,
    authMode: authMode(),
    theme: {
      primary: "#1c1917",
      accent: "#b8955a",
      surface: "#fbf9f6",
      fontDisplay: "Cormorant Garamond",
      fontBody: "Inter",
      radius: "soft",
    },
  }),
);

publicRoutes.get("/categories", async (c) => {
  const rows = await db.select().from(categories).orderBy(asc(categories.sort), asc(categories.name));
  return c.json(rows);
});

publicRoutes.get("/products", async (c) => {
  const q = c.req.query();
  const page = Math.max(1, Number.parseInt(q.page ?? "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(q.limit ?? "24", 10) || 24));

  const where: SQL[] = [];
  if (q.category && q.category !== "all") {
    const [cat] = await db.select().from(categories).where(eq(categories.slug, q.category)).limit(1);
    if (!cat) return c.json({ items: [], total: 0, page, limit });
    where.push(eq(products.categoryId, cat.id));
  }
  if (q.search) {
    const term = `%${q.search.trim()}%`;
    where.push(or(ilike(products.name, term), ilike(products.brand, term), ilike(products.shortDescription, term))!);
  }
  if (q.promo === "1" || q.promo === "true") where.push(eq(products.isPromo, true));
  const cond = where.length ? and(...where) : undefined;

  const [{ total }] = await db.select({ total: count() }).from(products).where(cond);
  const rows = await db
    .select()
    .from(products)
    .where(cond)
    .orderBy(...sortOrder(q.sort))
    .limit(limit)
    .offset((page - 1) * limit);

  return c.json({ items: rows.map(productDto), total: Number(total), page, limit });
});

publicRoutes.get("/products/:id", async (c) => {
  const id = c.req.param("id");
  const [row] = await db
    .select()
    .from(products)
    .where(or(eq(products.id, id), eq(products.slug, id)))
    .limit(1);
  if (!row) return c.json({ error: "product not found" }, 404);
  return c.json(productDto(row));
});
