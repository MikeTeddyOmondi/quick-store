// Upload ../assets/products/* to the public Locci Storage bucket with the
// @locci/storage SDK (presign -> PUT -> complete), the same three steps the
// browser client does.
//   bun run images:upload               upload and print each public URL
//   bun run images:upload --write-db    also set products.image_url (DATABASE_URL)
// Env: LOCCI_STORAGE_TOKEN (project token), LOCCI_STORAGE_URL (optional),
//      LOCCI_STORAGE_BUCKET (default quick-store-products).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import { LocciStorage } from "@locci/storage";

config({ path: ".locci-functions.env" });
const token = process.env.LOCCI_STORAGE_TOKEN;
if (!token) throw new Error("LOCCI_STORAGE_TOKEN is not set in .locci-functions.env");
const bucketName = process.env.LOCCI_STORAGE_BUCKET || "quick-store-products";
const storage = new LocciStorage({ token, baseUrl: process.env.LOCCI_STORAGE_URL || "https://storage.locci.cloud" });
const dir = join(import.meta.dirname, "../../assets/products");
const writeDb = process.argv.includes("--write-db");

const files = readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
const uploaded: { file: string; url: string }[] = [];

for (const file of files) {
  const body = readFileSync(join(dir, file));
  const mimeType = file.endsWith(".png") ? "image/png" : file.endsWith(".webp") ? "image/webp" : "image/jpeg";
  const pre = await storage.presign({ bucketName, fileName: file, mimeType, sizeBytes: body.length });
  if (pre._tag === "Err") {
    console.log(`FAIL presign ${file}: ${pre.error}`);
    continue;
  }
  const put = await fetch(pre.value.uploadUrl, { method: "PUT", body, headers: { "Content-Type": mimeType } });
  if (!put.ok) {
    console.log(`FAIL put ${file}: HTTP ${put.status}`);
    continue;
  }
  const done = await storage.complete(pre.value.fileId);
  if (done._tag === "Err") {
    // The object exists but is not listed; retrying complete is enough.
    console.log(`FAIL complete ${file}: ${done.error} (retry: the bytes are already uploaded)`);
    continue;
  }
  uploaded.push({ file, url: done.value.url });
  console.log(`ok  ${file}  ${done.value.url}`);
}

console.log(`\n${uploaded.length}/${files.length} uploaded to ${bucketName}`);
if (uploaded[0]) {
  const base = uploaded[0].url.slice(0, uploaded[0].url.lastIndexOf("/"));
  console.log(`If every URL shares this prefix you can set IMAGE_BASE_URL=${base}`);
}

if (writeDb) {
  const pg = (await import("pg")).default;
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  for (const u of uploaded) await pool.query("update products set image_url = $1 where image_key = $2", [u.url, u.file]);
  await pool.end();
  console.log(`updated image_url for ${uploaded.length} products`);
}
