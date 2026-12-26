# Quick Store on Locci Cloud

An online electronics and home-appliance shop (KES pricing) that demos four Locci Cloud services together:

| Piece | Locci service | Where |
| --- | --- | --- |
| Storefront + admin SPA (SvelteKit, static) | Deployments | `web/` |
| REST API (Hono compiled to WASM, JWT auth) | Functions | `api/` |
| Products, customers, orders, promo runs | Databases (Postgres) | `api/src/schema.ts` (drizzle-kit migrations) |
| Product images in a public bucket, admin uploads via `@locci/storage` | Storage | `assets/products/`, `api/src/storage.ts` |
| Weekly promo SMS cron calling an authenticated webhook | Scheduler | `api/src/promo.ts`, `api/scripts/schedule-promo.ts` |

```
browser ──> web (Locci Deployments, sirv)               public bucket (Locci Storage CDN)
   │                                                       ▲   ▲
   └──── fetch + Bearer JWT ──> api (Locci Functions, WASM) │   │ presigned PUT from the admin's browser
                                   │  sql.query("primary") ─┼──> Postgres (Locci Databases)
                                   │  @locci/storage ───────┘
                                   │  ujumbe-sms-client ──> Ujumbe SMS
Locci Scheduler ── POST /webhooks/promo-sms (HMAC / Basic / secret) ──┘
```

## What was verified locally

- `api`: WASM component builds (`bun run build`), and all 40+ checks in `api/scripts/smoke.ts` pass against `locci-functions dev` with Postgres from `compose.yaml`. That covers HS256 JWT via `hono/jwt` inside WASM, server-side pricing, idempotent orders, stock decrement, admin guard, and webhook auth by HMAC, Basic, header and `?secret=`, plus the challenge echo.
- `ujumbe-sms-client` (axios) works inside WASM: it reached Ujumbe and got its JSON reply. Ujumbe answers HTTP 200 even on errors (`status.type: "error"`), and the API records those as `failed`.
- `web`: `svelte-check` is clean, `bun run build` works, and the browser flow passed on desktop and a 390px phone viewport (home, promos strip, add to cart, register, checkout, order page, admin products, promo toggle, Promo SMS tab).
- UI is built from shadcn-svelte (vega style) with lucide icons. Every form is a modal: sign in / create account (one tabbed dialog), delivery address (county picker), edit profile, and product create/edit. Confirmations use AlertDialog; selects, tabs, tables, switches, dropdown menus and progress bars are shadcn components. `src/routes/layout.css` maps the vega `data-open:` / `data-active:` / `data-horizontal:` variants onto bits-ui's `data-state` and `data-orientation` attributes.
- Admin image upload reaches the WASM proxy and passes admin auth. It needs `LOCCI_STORAGE_TOKEN` (a Locci Storage project token) to finish the presign.

## Catalogue

36 real products in six categories (Phones & Tablets, Laptops & Computers, TV & Audio, Home Appliances,
Kitchen Appliances, Power & Smart Home), defined in `api/scripts/seed-data.ts` by brand and manufacturer
part number (Samsung, HP, JBL, Hisense, TCL, Philips, Tefal, APC, TP-Link).

`bun scripts/fetch-images.ts` (in `api/`) looks each part number up in [Open Icecat](https://icecat.biz),
the catalogue manufacturers publish official product data to for retailers, and saves:

- the official studio photo (white background) to `assets/products/<slug>.jpg`,
- the manufacturer's specification summary to `api/scripts/catalog.icecat.json`, which `db:seed` uses as
  the product description.

Listings that only carry a brand logo are rejected. Prices are indicative KES retail.

The photos belong to the manufacturers, so they are **not committed**: `assets/products/*.jpg` is
git-ignored (only `CREDITS.md` is tracked). After cloning, run `bun scripts/fetch-images.ts` in `api/` to
download them. Before a public launch, register your own Open Icecat account and accept its terms, or
source images from your distributors under a reseller agreement.

## Store admins

There is one kind of account. A store admin is a customer account whose `is_admin` flag is on.

- Admins sign in through the normal sign-in modal. "Store admin" appears in the account menu only for
  them, and `/admin` shows non-admins an "Admins only" page.
- The API (`requireAdmin` in `api/src/auth.ts`) re-reads the flag from Postgres on every admin request,
  so switching someone off takes effect at once, even mid-session. Anonymous callers get 401, signed-in
  non-admins 403.
- The first admin comes from `bun run db:seed`: if `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set, it
  creates that account with the flag on, or switches the flag on for an existing account with that
  email (its password is left alone). Optional `ADMIN_NAME`, `ADMIN_PHONE`.
- After that, admins grant or revoke access for anyone in the dashboard's Customers tab. Nobody can
  remove their own access, so the store always keeps at least one admin.

`ADMIN_EMAIL` / `ADMIN_PASSWORD` are only read by the seed script, not by the deployed function.

## Look and feel

Quiet luxury theme: espresso black (`#1c1917`) with champagne gold (`#b8955a`) on warm ivory, Cormorant
Garamond for display type and Inter for text (`web/src/lib/store.ts`). Product photos are shown whole on
white. Playful animated SVG illustrations back the 404 and 500 pages (`web/src/routes/+error.svelte`).

## Local dev

```sh
docker compose up -d                       # Postgres :5439, Redis :6380 (KV)
cd api
cp .locci-functions.env.example .locci-functions.env   # fill in
bun install
bun run db:migrate && bun run db:seed      # drizzle-kit migrations + 36 products
bun run dev                                # locci-functions dev, :8788 (hot reload)
API=http://localhost:8788 bun scripts/smoke.ts

cd ../web && bun install && bun run dev    # :5173, PUBLIC_API_BASE_URL in web/.env
```

Images locally: `bun scripts/fetch-images.ts` downloads them, then `bun scripts/rustfs-upload.ts` puts `assets/products/*` into a public `quick-store-products` bucket on the local RustFS (`RUSTFS_*` in the env file). Then set `IMAGE_BASE_URL=http://127.0.0.1:9000/quick-store-products`.
Re-run with `--prune` to delete anything in the bucket the catalogue no longer references (images of retired products).

Schema changes: edit `api/src/schema.ts`, run `bun run db:generate` (writes SQL to `api/migrations/`), then `bun run db:migrate`.

## Deploy runbook

### 1. Database
Provision Postgres from the console, or `POST /db/provision` with `"expose":"Ingress"` so you can migrate from your laptop. Fetch the credentials, then in `api/.locci-functions.env`:

```
DATABASE_URL=postgres://USER:PASS@<cluster>-db.locci.cloud:5432/DB?sslmode=require     # laptop: migrate + seed
LOCCI_FUNCTIONS_DB_PRIMARY_URL=<same URL, or the in-platform pgbouncer one>          # the function
```
```sh
cd api && bun run db:migrate && bun run db:seed
```

### 2. Storage (public bucket + images)
1. Create a **public** bucket named `quick-store-products` (the console or `locci-storage buckets create`).
2. Run `bun scripts/fetch-images.ts` (in `api/`) to download the photos, then upload `assets/products/*.jpg` (36 files, about 3.6 MB, sources in `assets/products/CREDITS.md`). Either:
   - `LOCCI_STORAGE_TOKEN=<project token> bun run images:upload --write-db`, which uses the SDK (presign, PUT, complete) and writes each URL into `products.image_url`; or
   - upload with the console or CLI, then set `IMAGE_BASE_URL` to the bucket's public URL prefix. Each product's file name is its `image_key`, e.g. `jbl-flip-6.jpg`.

### 3. Function (API)
```sh
cd api
locci-functions env set JWT_SECRET=<long random>
locci-functions env set WEBHOOK_SECRET=... WEBHOOK_BASIC_USER=... WEBHOOK_BASIC_PASS=...
locci-functions env set UJUMBE_API_KEY=... UJUMBE_EMAIL=... UJUMBE_SENDER=UjumbeSMS
locci-functions env set LOCCI_STORAGE_TOKEN=... IMAGE_BASE_URL=... SHOP_URL=https://<web host>
locci-functions env set ALLOWED_ORIGINS=https://<web host>
# optional while demoing: only text these numbers
locci-functions env set SMS_ONLY_TO=07XXXXXXXX
bun run deploy
```
`locci-functions.toml` allows outbound calls to `storage.locci.cloud` and `ujumbesms.co.ke` only. Add any other host to `[network] allowed_hosts`.

The API base URL is `https://functions.locci.cloud/invoke/<projectId>/quick-store-api`.

### 4. Web (SPA)
Create a Deployment from this repo with **root directory `web/`**. No Dockerfile is needed: the build is `bun install && bun run build` and it starts with `bun run start` (`sirv build --single`, honours `$PORT`). Set this as a **build-time** env var:

```
PUBLIC_API_BASE_URL=https://functions.locci.cloud/invoke/<projectId>/quick-store-api
```

The SPA and the function live on different origins, so the API sends CORS headers (`ALLOWED_ORIGINS`). Auth is a Bearer token in the `Authorization` header (no cookies).

### 5. Scheduler (weekly promo SMS)
Either option works. Both target the same webhook.

**Console.** Create a task with:

| Field | Value |
| --- | --- |
| URL | `https://functions.locci.cloud/invoke/<projectId>/quick-store-api/webhooks/promo-sms` |
| Method | `POST` |
| Auth | Webhook secret = `WEBHOOK_SECRET` (signs the body, sent as `X-Locci-Signature`), **or** Basic auth `WEBHOOK_BASIC_USER` / `WEBHOOK_BASIC_PASS`, **or** header `X-Webhook-Secret: WEBHOOK_SECRET`. With no auth fields, append `?secret=WEBHOOK_SECRET` to the URL. |
| Payload | `{"source":"locci-scheduler"}` |
| Cron | `0 9 * * 1` (Mondays 09:00) |
| Timezone | `Africa/Nairobi` |

**Script.** Set `LOCCI_TOKEN` and `PROMO_WEBHOOK_URL` in `api/.locci-functions.env`, then:
```sh
bun run promo:schedule             # create (PROMO_AUTH=hmac|basic|header, default hmac)
bun run promo:schedule --trigger   # fire now for the demo
bun run promo:schedule --history   # executions
```

Before scheduling, check the endpoint and its auth (this sends nothing):
```
GET <api>/webhooks/promo-sms?challenge=hello   with X-Webhook-Secret  ->  {"challenge":"hello","auth":"secret-header"}
```

The SMS reads:
```
Quick Store - Weekly Promos
HP 250 G9 Core i5 8GB/512GB - KES 58,999
...
Shop: https://<web host>
```
It goes to every opted-in customer (or only to `SMS_ONLY_TO`). The same ISO week is not sent twice unless `force=1`; KV plus a `promo_runs` row record the send. Every run is real: a run is `sent`, `skipped` (nothing on promo, no recipients, already sent) or `failed`. The admin Promo SMS tab shows the message, a Send now button and the run history. With 9 promo lines the message is about 400 characters, so it goes out as 3 SMS segments.

## Locci gotchas met while building this

- **SQL host types** (`locci-functions/crates/db`): params are bound as TEXT and null params are not supported. On read, `bool`, `jsonb` and `timestamptz` come back NULL. The schema therefore uses 0/1 int flags, JSON in text and ISO-text timestamps, and `api/src/drizzle.ts` adds `::int8` / `::float8` / `::boolean` casts and inlines `NULL`.
- **Build:** with `@locci/functions` 0.1.1, bun hoisted `@bytecodealliance/preview2-shim@0.31`, which broke componentize-js 0.21 ("reading file .../wit: No such file or directory"), and an `overrides` entry pinned it. 0.1.2 pins that toolchain itself, so the overrides are gone. A `patchedDependencies` patch to `jco-std` 0.2.0 restored the response headers it dropped; 0.1.3 moves to `jco-std` 0.12.3, which sends them, so the patch is gone too.
- **CORS preflight:** a 204 with no body crashes the jco adapter. `app.ts` turns it into a 200 with an empty body (same as todos-api).
- **`@locci/storage` 0.5.0** returns `{ _tag: "Ok" | "Err" }`, not `{ ok }` as the docs show.
- **Ujumbe** returns HTTP 200 for API errors. Check `status.type`.
