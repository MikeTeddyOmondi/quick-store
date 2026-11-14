// bun run db:seed  (re-runnable)
// Upserts the catalogue in scripts/seed-data.ts and removes products and
// categories that are no longer in it. Descriptions come from the
// manufacturer data in scripts/catalog.icecat.json (bun scripts/fetch-images.ts).
// Uses DATABASE_URL from .locci-functions.env. For the managed database use
// its Ingress URL with ?sslmode=require.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq, notInArray, sql } from "drizzle-orm";
import { categories, customers, products } from "../src/schema";
import { hashPassword, normaliseKePhone } from "../src/security";
import { imageKeyFor, seedCategories, seedProducts } from "./seed-data";

config({ path: ".locci-functions.env" });

const url = process.env.DATABASE_URL ?? process.env.LOCCI_FUNCTIONS_DB_PRIMARY_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const catalogPath = join(import.meta.dirname, "catalog.icecat.json");
const icecat: Record<string, { summary?: string; mpn?: string }> = existsSync(catalogPath)
  ? JSON.parse(readFileSync(catalogPath, "utf8"))
  : {};

const pool = new pg.Pool({ connectionString: url });
const db = drizzle(pool);

for (const c of seedCategories) {
  await db
    .insert(categories)
    .values(c)
    .onConflictDoUpdate({ target: categories.id, set: { slug: c.slug, name: c.name, sort: c.sort } });
}

const catId = new Map(seedCategories.map((c) => [c.slug, c.id]));

for (const [i, p] of seedProducts.entries()) {
  const manufacturer = icecat[p.slug]?.summary?.trim();
  const row = {
    id: `prd-${p.slug}`,
    slug: p.slug,
    categoryId: catId.get(p.category)!,
    name: p.name,
    brand: p.brand,
    shortDescription: p.short,
    description:
      (manufacturer || p.short) +
      ` Manufacturer part number ${p.mpn}. Genuine ${p.brand} product, delivered across Kenya. Pay on delivery.`,
    price: p.price,
    promoPrice: p.promoPrice ?? null,
    isPromo: Boolean(p.promoPrice),
    imageKey: imageKeyFor(p.slug),
    stock: p.stock,
    sku: p.mpn,
    tags: p.tags,
    rating: Math.round((4 + ((i * 7) % 10) / 10) * 10) / 10,
  };
  // image_url is left alone so URLs written by images:upload survive a re-seed.
  const { id: _id, ...update } = row;
  await db
    .insert(products)
    .values(row)
    .onConflictDoUpdate({ target: products.id, set: { ...update, updatedAt: sql`excluded.updated_at` } });
}

// Retire anything from an older catalogue. Past orders keep their line-item
// snapshots (name, price, image), so they are unaffected.
const removed = await db
  .delete(products)
  .where(notInArray(products.id, seedProducts.map((p) => `prd-${p.slug}`)))
  .returning({ id: products.id });
await db.delete(categories).where(notInArray(categories.id, seedCategories.map((c) => c.id)));

// Bootstrap the first store admin from ADMIN_EMAIL / ADMIN_PASSWORD (optional
// ADMIN_NAME, ADMIN_PHONE). An existing account just gets admin switched on;
// its password is left alone. Further admins are granted in the dashboard.
let adminNote = "no ADMIN_EMAIL/ADMIN_PASSWORD set, no admin bootstrapped";
const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
if (adminEmail && process.env.ADMIN_PASSWORD) {
  const [existing] = await db.select().from(customers).where(eq(customers.email, adminEmail)).limit(1);
  if (existing) {
    await db.update(customers).set({ isAdmin: true }).where(eq(customers.id, existing.id));
    adminNote = `admin access on for existing account ${adminEmail}`;
  } else {
    await db.insert(customers).values({
      id: crypto.randomUUID(),
      name: process.env.ADMIN_NAME?.trim() || "Store admin",
      email: adminEmail,
      phone: normaliseKePhone(process.env.ADMIN_PHONE ?? "") ?? "",
      passwordHash: await hashPassword(process.env.ADMIN_PASSWORD),
      smsOptIn: false,
      isAdmin: true,
    });
    adminNote = `created admin account ${adminEmail}`;
  }
}

const [{ n }] = (await db.execute(sql`select count(*)::int as n from products`)).rows as { n: number }[];
console.log(
  `seeded ${seedCategories.length} categories, ${seedProducts.length} products (${n} in table, ${removed.length} retired); ${adminNote}`,
);
await pool.end();
