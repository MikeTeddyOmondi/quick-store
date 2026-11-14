import { sql } from "drizzle-orm";
import { customType, doublePrecision, index, integer, pgTable, text } from "drizzle-orm/pg-core";

// Column types are chosen around what the Locci SQL host can carry
// (locci-functions crates/db PostgresBackend):
//   - every param is bound as TEXT, and null params are not supported
//     (src/drizzle.ts adds casts and inlines NULL to cope);
//   - on read only int2/4/8, float4/8, numeric, uuid and text-like columns
//     decode. bool, jsonb and timestamptz come back as NULL.
// So: flags are 0/1 integers, JSON lives in text, timestamps are ISO text, and
// ids are text (a uuid column would make `WHERE id = $1` a uuid = text error).

const flag = customType<{ data: boolean; driverData: number }>({
  dataType: () => "integer",
  fromDriver: (v) => Number(v) === 1,
  toDriver: (v) => (v ? 1 : 0),
});

function jsonText<T>(name: string) {
  return customType<{ data: T; driverData: string }>({
    dataType: () => "text",
    fromDriver: (v) => (typeof v === "string" ? (JSON.parse(v) as T) : (v as T)),
    toDriver: (v) => JSON.stringify(v),
  })(name);
}

// ISO 8601 UTC, e.g. 2026-11-14T09:00:00.123Z
const nowIso = sql`to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;
const ts = (name: string) => text(name).notNull().default(nowIso);

export const categories = pgTable("categories", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  sort: integer("sort").notNull().default(0),
});

export const products = pgTable(
  "products",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    categoryId: text("category_id").notNull(),
    name: text("name").notNull(),
    brand: text("brand").notNull().default(""),
    shortDescription: text("short_description").notNull().default(""),
    description: text("description").notNull().default(""),
    // Whole Kenyan shillings, VAT inclusive.
    price: integer("price").notNull(),
    promoPrice: integer("promo_price"),
    isPromo: flag("is_promo").notNull().default(sql`0`),
    // File name in the public bucket. image_url wins when set.
    imageKey: text("image_key").notNull().default(""),
    imageUrl: text("image_url"),
    stock: integer("stock").notNull().default(0),
    sku: text("sku").notNull(),
    tags: jsonText<string[]>("tags").notNull().default(sql`'[]'`),
    rating: doublePrecision("rating").notNull().default(4.5),
    createdAt: ts("created_at"),
    updatedAt: ts("updated_at"),
  },
  (t) => [index("products_category_idx").on(t.categoryId)],
);

export const customers = pgTable("customers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  // Normalised to 2547XXXXXXXX / 2541XXXXXXXX when valid.
  phone: text("phone").notNull(),
  passwordHash: text("password_hash").notNull(),
  smsOptIn: flag("sms_opt_in").notNull().default(sql`1`),
  // Grants the store admin dashboard. Toggled by other admins; the first admin
  // is created by scripts/seed.ts from ADMIN_EMAIL / ADMIN_PASSWORD.
  isAdmin: flag("is_admin").notNull().default(sql`0`),
  createdAt: ts("created_at"),
});

export type Address = {
  fullName: string;
  line1: string;
  line2?: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  phone: string;
};

export const orders = pgTable(
  "orders",
  {
    id: text("id").primaryKey(),
    customerId: text("customer_id").notNull(),
    status: text("status").notNull().default("pending"),
    subtotal: integer("subtotal").notNull(),
    shipping: integer("shipping").notNull(),
    tax: integer("tax").notNull(),
    total: integer("total").notNull(),
    shippingAddress: jsonText<Address>("shipping_address").notNull(),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    createdAt: ts("created_at"),
  },
  (t) => [index("orders_customer_idx").on(t.customerId)],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id").notNull(),
    productId: text("product_id").notNull(),
    name: text("name").notNull(),
    imageUrl: text("image_url").notNull().default(""),
    unitPrice: integer("unit_price").notNull(),
    quantity: integer("quantity").notNull(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

export const promoRuns = pgTable("promo_runs", {
  id: text("id").primaryKey(),
  // "scheduler" | "admin"
  trigger: text("trigger").notNull(),
  week: text("week").notNull(),
  // "sent" | "skipped" | "failed"
  status: text("status").notNull(),
  recipients: integer("recipients").notNull().default(0),
  invalidNumbers: integer("invalid_numbers").notNull().default(0),
  message: text("message").notNull(),
  providerResponse: text("provider_response").notNull().default(""),
  createdAt: ts("created_at"),
});

export type ProductRow = typeof products.$inferSelect;
export type CustomerRow = typeof customers.$inferSelect;
export type OrderRow = typeof orders.$inferSelect;
export type OrderItemRow = typeof orderItems.$inferSelect;
