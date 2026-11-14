// bun scripts/fetch-images.ts [--force] [--only=slug,slug]
// Pulls the official manufacturer product photo for every seeded product from
// Open Icecat (live.icecat.biz, the catalogue brands publish retailer content
// to) by brand + manufacturer part number, and writes:
//   ../assets/products/<slug>.jpg        max 1000px, white background
//   ../assets/products/CREDITS.md        source per image
//   scripts/catalog.icecat.json          manufacturer title + description
// Images remain the manufacturers' property; check your reseller or press
// terms before using them on a public storefront.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { imageKeyFor, seedProducts } from "./seed-data";

const OUT = join(import.meta.dirname, "../../assets/products");
const CATALOG = join(import.meta.dirname, "catalog.icecat.json");
const force = process.argv.includes("--force");
const only = new Set((process.argv.find((a) => a.startsWith("--only="))?.slice(7) ?? "").split(",").filter(Boolean));
mkdirSync(OUT, { recursive: true });

type IcecatInfo = { title: string; summary: string; image: string; icecatId: string };

async function icecat(brand: string, mpn: string): Promise<IcecatInfo> {
  const u = new URL("https://live.icecat.biz/api/");
  u.search = new URLSearchParams({ UserName: "openIcecat-live", Language: "en", Brand: brand, ProductCode: mpn }).toString();
  const res = await fetch(u);
  const j = (await res.json()) as any;
  const d = j?.data;
  if (!d?.Image?.HighPic) throw new Error(j?.Message ?? `HTTP ${res.status}`);
  // Some listings only carry the brand logo (images.icecat.biz/img/brand/...).
  if (d.Image.HighPic.includes("/img/brand/")) throw new Error("listing has only a brand logo, no product photo");
  return {
    title: d.GeneralInfo?.Title ?? "",
    summary: d.GeneralInfo?.SummaryDescription?.LongSummaryDescription ?? "",
    image: d.Image.HighPic,
    icecatId: String(d.GeneralInfo?.IcecatId ?? ""),
  };
}

const catalog: Record<string, IcecatInfo & { mpn: string; brand: string }> = {};
const credits = [
  "# Product image credits",
  "",
  "Official manufacturer product images, obtained from Open Icecat (https://icecat.biz) by brand and manufacturer part number.",
  "Each image is the property of its manufacturer. Confirm your reseller or press terms before using them on a public storefront.",
  "",
  "| File | Brand | Part number | Icecat product id |",
  "| --- | --- | --- | --- |",
];
const missing: string[] = [];

for (const p of seedProducts) {
  const file = imageKeyFor(p.slug);
  const dest = join(OUT, file);
  try {
    const info = await icecat(p.brand, p.mpn);
    catalog[p.slug] = { ...info, mpn: p.mpn, brand: p.brand };
    if (force || only.has(p.slug) || !existsSync(dest)) {
      const img = await fetch(info.image);
      if (!img.ok) throw new Error(`image HTTP ${img.status}`);
      writeFileSync(dest, Buffer.from(await img.arrayBuffer()));
      // Normalise to JPEG, max 1000px (macOS sips; skipped elsewhere).
      if (process.platform === "darwin") {
        spawnSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "85", "-Z", "1000", dest, "--out", dest]);
      }
    }
    credits.push(`| ${file} | ${p.brand} | ${p.mpn} | ${info.icecatId} |`);
    console.log(`ok    ${file}  <- ${info.title.slice(0, 90)}`);
  } catch (e) {
    missing.push(file);
    console.log(`MISS  ${file}  (${(e as Error).message})`);
  }
}

writeFileSync(join(OUT, "CREDITS.md"), credits.join("\n") + "\n");
writeFileSync(CATALOG, JSON.stringify(catalog, null, 2) + "\n");
console.log(`\n${seedProducts.length - missing.length}/${seedProducts.length} images. Missing: ${missing.join(", ") || "none"}`);
