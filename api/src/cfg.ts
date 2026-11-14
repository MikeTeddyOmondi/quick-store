import { config, env } from "@locci/functions";

// Values come from `locci-functions env set KEY=value` (config) or the [env]
// table in locci-functions.toml. Read per request so a changed value applies
// without a rebuild.
export function cfg(key: string, fallback = ""): string {
  let v: string | null | undefined = null;
  try {
    v = config.get(key);
  } catch {
    v = null;
  }
  if (v === null || v === undefined || v === "") v = env[key];
  return v === undefined || v === null || v === "" ? fallback : v;
}

export const STORE = {
  name: "Quick Store",
  tagline: "Electronics and home appliances, delivered across Kenya",
  currency: "KES",
  // Delivery rules. Prices are VAT inclusive (16%).
  deliveryFee: 300,
  freeDeliveryOver: 10_000,
  vatRate: 0.16,
};

export function imageUrlFor(imageKey: string, imageUrl: string | null): string {
  if (imageUrl) return imageUrl;
  if (!imageKey) return "";
  const base = cfg("IMAGE_BASE_URL").replace(/\/+$/, "");
  return base ? `${base}/${imageKey}` : imageKey;
}

export function delivery(subtotal: number) {
  const shipping = subtotal === 0 || subtotal >= STORE.freeDeliveryOver ? 0 : STORE.deliveryFee;
  const total = subtotal + shipping;
  // VAT already inside the price; report the included portion.
  const tax = Math.round((subtotal * STORE.vatRate) / (1 + STORE.vatRate));
  return { shipping, tax, total };
}
