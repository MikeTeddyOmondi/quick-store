// DB rows -> the JSON shapes the web app already uses (web/src/lib/types.ts).
import { STORE, imageUrlFor } from "./cfg";
import type { CustomerRow, OrderItemRow, OrderRow, ProductRow } from "./schema";

export function effectivePrice(p: ProductRow): number {
  return p.isPromo && p.promoPrice && p.promoPrice > 0 && p.promoPrice < p.price ? p.promoPrice : p.price;
}

export function productDto(p: ProductRow) {
  const url = imageUrlFor(p.imageKey, p.imageUrl);
  return {
    id: p.id,
    slug: p.slug,
    categoryId: p.categoryId,
    name: p.name,
    brand: p.brand,
    shortDescription: p.shortDescription,
    description: p.description,
    // basePrice is what the customer pays now (promo applied); listPrice is
    // the regular price so the UI can strike it through.
    basePrice: effectivePrice(p),
    listPrice: p.price,
    promoPrice: p.promoPrice,
    isPromo: p.isPromo && effectivePrice(p) < p.price,
    currency: STORE.currency,
    images: url ? [{ url, width: 800, height: 800, alt: p.name }] : [],
    imageKey: p.imageKey,
    imageUrl: p.imageUrl,
    variants: [],
    stock: p.stock,
    sku: p.sku,
    tags: p.tags ?? [],
    rating: p.rating,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export function customerDto(c: CustomerRow) {
  return {
    id: c.id,
    fullName: c.name,
    email: c.email,
    phone: c.phone,
    smsOptIn: c.smsOptIn,
    isAdmin: c.isAdmin,
    createdAt: c.createdAt,
  };
}

export function orderDto(o: OrderRow, items: OrderItemRow[], customer: CustomerRow | null) {
  return {
    id: o.id,
    customer: customer
      ? { id: customer.id, fullName: customer.name, email: customer.email, phone: customer.phone }
      : { id: o.customerId, fullName: "", email: "", phone: "" },
    items: items.map((i) => ({
      productId: i.productId,
      variantId: null,
      quantity: i.quantity,
      priceSnapshot: i.unitPrice,
      nameSnapshot: i.name,
      imageSnapshot: i.imageUrl,
    })),
    shippingAddress: o.shippingAddress,
    billingAddress: o.shippingAddress,
    subtotal: o.subtotal,
    shipping: o.shipping,
    tax: o.tax,
    total: o.total,
    currency: STORE.currency,
    status: o.status,
    createdAt: o.createdAt,
    idempotencyKey: o.idempotencyKey,
  };
}
