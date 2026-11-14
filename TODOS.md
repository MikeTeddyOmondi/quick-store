# TODOs

## Verified locally

- [x] API compiles to a WASM component and passes `api/scripts/smoke.ts` against `locci-functions dev`
  (JWT via `hono/jwt`, server-side pricing, idempotent orders, admin guard, webhook auth by HMAC,
  Basic, header and `?secret=`, challenge echo).
- [x] `ujumbe-sms-client` runs inside WASM and reaches Ujumbe (a fake key got Ujumbe's
  `1004 Authentication error`; API errors arrive as HTTP 200 and are recorded as `failed`).
- [x] Storefront and admin flows in the browser, desktop and phone widths.
- [x] Admin access by account flag: hidden for non-admins, 401/403 from the API, grant and revoke in the
  Customers tab (revocation applies to a live session), self-demotion blocked.
- [x] Real promo SMS from the deployed function to a real phone (`SMS_ONLY_TO`): Ujumbe answered
  `1008 success, Your messages have been queued`, 4 credits for a 489-character message, run recorded as
  `sent`. Ujumbe authenticates on the API key plus the exact account email.
- [x] API deployed to Locci Functions with the managed Postgres (migrated and seeded over the Ingress host).
- [x] Catalogue of 36 real products with official manufacturer images (Open Icecat), local RustFS bucket.

## Still to prove end to end

- [ ] `@locci/storage` inside WASM: set `LOCCI_STORAGE_TOKEN` (local storage API on :4200 or cloud),
  add the storage host to `[network] allowed_hosts`, upload an image from the admin product modal.
- [ ] Locci Scheduler: `bun run promo:schedule`, then `--trigger` and `--history` with a real `LOCCI_TOKEN`.

## Deploy

- [ ] Provision Postgres (Ingress), run `db:migrate` and `db:seed` against it.
- [ ] Create the public `quick-store-products` bucket and upload `assets/products/*` (`images:upload --write-db`).
- [ ] `locci-functions env set ...` and `locci-functions deploy`.
- [ ] Deploy `web/` from Locci Deployments with `PUBLIC_API_BASE_URL` at build time.
- [ ] Create the Monday 09:00 Africa/Nairobi promo task (console or script).

## Before going public

- [ ] Product images are the manufacturers' property: confirm reseller or press terms with each brand
  or source images from your suppliers.
- [ ] Use a real `ADMIN_EMAIL` / `ADMIN_PASSWORD` when seeding production, set a long `JWT_SECRET`,
  and restrict `ALLOWED_ORIGINS` to the web host.
- [ ] Password hashing is demo-grade (salted SHA-256); move to a proper KDF before real customers.
