// Admin image uploads through @locci/storage, running inside the WASM function.
//
// These two routes mirror Locci Storage's own /upload/presign and
// /upload/complete (same request body, same {data: ...} response), so the
// browser can use the stock LocciUploadClient pointed at this API:
//
//   new LocciUploadClient({ apiUrl: `${API}/admin/storage`, token: adminToken })
//
// The client sends its token in x-locci-storage-project-token; here that is the
// admin's JWT (or Basic credentials in AUTH_MODE=basic), checked by
// requireAdmin. The real storage project token (LOCCI_STORAGE_TOKEN) never
// leaves the server. The file bytes go straight from the browser to object
// storage via the presigned URL.

import { Hono } from "hono";
import { LocciStorage } from "@locci/storage";
import { type AppEnv, requireAdmin } from "./auth";
import { cfg } from "./cfg";

function storage(): LocciStorage | null {
  const token = cfg("LOCCI_STORAGE_TOKEN");
  if (!token) return null;
  return new LocciStorage({ token, baseUrl: cfg("LOCCI_STORAGE_URL", "https://storage.locci.cloud") });
}

const MAX_BYTES = 8 * 1024 * 1024;

export const storageRoutes = new Hono<AppEnv>();

storageRoutes.use("/admin/storage/*", requireAdmin);

storageRoutes.post("/admin/storage/upload/presign", async (c) => {
  const s = storage();
  if (!s) return c.json({ error: "LOCCI_STORAGE_TOKEN is not configured" }, 503);
  const b = await c.req
    .json<{ bucketName?: string; fileName?: string; mimeType?: string; sizeBytes?: number }>()
    .catch(() => ({}) as Record<string, never>);
  const mimeType = b.mimeType ?? "";
  if (!mimeType.startsWith("image/")) return c.json({ error: "only images can be uploaded" }, 400);
  if (!b.sizeBytes || b.sizeBytes > MAX_BYTES) return c.json({ error: "image must be under 8MB" }, 400);
  // The bucket is fixed server side; the client's route name is ignored.
  const res = await s.presign({
    bucketName: cfg("LOCCI_STORAGE_BUCKET", "quick-store-products"),
    fileName: (b.fileName ?? "image").replace(/[^\w.\-]+/g, "-"),
    mimeType,
    sizeBytes: b.sizeBytes,
  });
  if (res._tag === "Err") return c.json({ error: res.error }, 502);
  return c.json({ data: res.value });
});

storageRoutes.post("/admin/storage/upload/complete", async (c) => {
  const s = storage();
  if (!s) return c.json({ error: "LOCCI_STORAGE_TOKEN is not configured" }, 503);
  const b = await c.req.json<{ fileId?: string }>().catch(() => ({}) as Record<string, never>);
  if (!b.fileId) return c.json({ error: "fileId is required" }, 400);
  const res = await s.complete(b.fileId);
  if (res._tag === "Err") return c.json({ error: res.error }, 502);
  return c.json({ data: res.value });
});

// Lists what is in the bucket, to show the SDK reading back from WASM too.
storageRoutes.get("/admin/storage/files", async (c) => {
  const s = storage();
  if (!s) return c.json({ error: "LOCCI_STORAGE_TOKEN is not configured" }, 503);
  const res = await s.listFiles(cfg("LOCCI_STORAGE_BUCKET", "quick-store-products"), { limit: 100 });
  if (res._tag === "Err") return c.json({ error: res.error }, 502);
  return c.json(res.value);
});
