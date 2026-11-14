// Local-only: put the product images into a public bucket on the local RustFS
// (the S3 server behind locci-storage) so the shop can serve them in dev.
//   bun scripts/rustfs-upload.ts [bucket]
// Reads RUSTFS_ENDPOINT / RUSTFS_ACCESS_KEY / RUSTFS_SECRET_KEY from
// .locci-functions.env. Prints the IMAGE_BASE_URL to use.
// For Locci Cloud use scripts/upload-images.ts (the @locci/storage SDK) instead.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

config({ path: ".locci-functions.env" });
const endpoint = process.env.RUSTFS_ENDPOINT ?? "http://127.0.0.1:9000";
const Bucket = process.argv[2] ?? "quick-store-products";
const dir = join(import.meta.dirname, "../../assets/products");

const s3 = new S3Client({
  endpoint,
  region: "us-east-1",
  forcePathStyle: true,
  credentials: { accessKeyId: process.env.RUSTFS_ACCESS_KEY!, secretAccessKey: process.env.RUSTFS_SECRET_KEY! },
});

try {
  await s3.send(new HeadBucketCommand({ Bucket }));
  console.log(`bucket ${Bucket} exists`);
} catch {
  await s3.send(new CreateBucketCommand({ Bucket }));
  console.log(`bucket ${Bucket} created`);
}

// Anonymous read on objects only (no listing).
await s3.send(
  new PutBucketPolicyCommand({
    Bucket,
    Policy: JSON.stringify({
      Version: "2012-10-17",
      Statement: [{ Effect: "Allow", Principal: { AWS: ["*"] }, Action: ["s3:GetObject"], Resource: [`arn:aws:s3:::${Bucket}/*`] }],
    }),
  }),
);

const files = readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
for (const f of files) {
  await s3.send(
    new PutObjectCommand({
      Bucket,
      Key: f,
      Body: readFileSync(join(dir, f)),
      ContentType: f.endsWith(".png") ? "image/png" : f.endsWith(".webp") ? "image/webp" : "image/jpeg",
      CacheControl: "public, max-age=86400",
    }),
  );
}
console.log(`uploaded ${files.length} images`);
console.log(`IMAGE_BASE_URL=${endpoint.replace(/\/$/, "")}/${Bucket}`);
