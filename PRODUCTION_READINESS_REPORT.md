# Production Readiness Report — Shree Ram Motors

**Date:** 2026-12-13  
**Verdict:** **READY FOR LOCAL / TEST-DB STAGING; NOT READY FOR PUBLIC PRODUCTION CUTOVER (Separate Prod DB Cutover, Exposed `AUTH_SECRET` Rotation & Supported-Runtime Cloudflare `workerd` Check Pending)**

---

## 1. Current Verified System Status

| Subsystem | Verification Run (Latest Post-Edit) | Outcome |
| :--- | :--- | :--- |
| **Customer Public Website (EN / हिन्दी)** | Production build + 42 multi-viewport Chrome checks + SSR Hindi checks | **Completed & Verified** (`0` overflows, `0` broken images) |
| **Admin vs Manager RBAC** | `node --test apps/web/tests/rbac.test.mjs` (`5/5` passed) | **Verified** |
| **TypeScript (`@srm/config`, `types`, `validation`, `web`)** | `tsc --noEmit` across all workspaces | **Passed (`exit 0`)** |
| **ESLint (`@srm/web`)** | `next lint` | **Passed (0 warnings/errors)** |
| **Production Build (`next build`)** | `npm run build:web` | **Passed (`50` routes + `28 kB` Middleware)** |
| **MongoDB Atlas Live Connection & CRUD** | `node scripts/db-tool.js test` & `verify-all` (networked, `test` DB) | **Passed (exit `0`)** (TLS `mongodb://` connection, ping, and `_SrmVerify` write/read/delete) |
| **Live Full-Workflow E2E & Cross-Restart Persistence** | `full-live-e2e.mjs` (`write` + fresh server restart + `verify-after-restart`) | **Passed (exit `0`)** (13 Mongoose collections, RBAC redaction, discount approval, atomic stock, overpayment/UTR guards, pagination across 8 APIs, live deactivation `401`, cold-boot `.populate()` fix verified, `429 RATE_LIMITED`) |
| **Encrypted Backup & Isolated Restore (`scripts/backup-db.js`)** | AES-256-GCM `export` + `restore-verify --target-db shree_ram_motors_restore_test --cleanup` | **Passed (exit `0`)** (`4.4 KiB` encrypted archive, 13/13 collections restored & verified, `2.77 MB / 512 MB` Atlas M0 usage) |
| **Cloudflare `@opennextjs/cloudflare` Option A** | `npm install --workspace=@srm/web --dry-run @opennextjs/cloudflare@1.21.0` | **INCOMPATIBLE** (`next@14.2.35` rejected; adapter requires `next >= 15.5.29` / `16.4.5+`) |
| **Cloudflare Workers + DO + Mongoose Option B PoC** | `wrangler deploy --dry-run` (`cloudflare-poc` branch) + `workerd` probe | **BUNDLED (`465.49 KiB` gz / `3.03 MiB` raw) WITH `whatwg-url` WARNING; LIVE `workerd` UNVERIFIED** *(local Windows `workerd` crashed `0xc0000005` + `MONGODB_URI` missing)* |

---

## 2. Architecture Recommendation Summary

1. **Reject Option D (Render Free):** Sleeps after 15 minutes idle (~60s cold wake-up) and Render explicitly warns against production usage on the Free tier.
2. **Reject Option A (OpenNext SSR on Free):** Incompatible with current Next.js `14.2.35`, and `crypto.scrypt` (`avg 76.7 ms`) breaches the `10 ms` Free Worker CPU limit.
3. **Recommended Target Architecture ($0 Budget): Option B — Split Cloudflare Architecture (Workers Static Assets Frontend + Lightweight Worker API + SQLite Durable Object MongoDB Gateway + MongoDB Atlas M0)** — **subject strictly to passing live `workerd` + Atlas verification on Linux/Cloudflare staging and your explicit approval**.
4. **Keep Option C (Cloudflare D1) as Contingency Only:** Do **not** migrate away from MongoDB unless live `workerd` proves incompatible with `mongoose@9.11.2` / `mongodb@7.7.0` and you explicitly approve SQLite/D1 schema migration.

---

## 3. Required Code & Configuration Changes Before Commercial Go-Live

### Before Commercial Production Go-Live (Final Deployment Phase)
1. **Production Database Cutover:** Add dedicated `/shree_ram_motors_prod` DB path and least-privilege DB user (`readWrite`), keeping current `test` DB isolated for dev/E2E testing.
2. **Owner Credentials & Secret Rotation:** Seed real production Owner & Supervisor logins via `SEED_OWNER_PASSWORD` / `SEED_SUPERVISOR_PASSWORD` and rotate exposed `AUTH_SECRET` identically across deployment secrets & local `.env.local` files.

### Before Cloudflare Option B Deployment (Requires Explicit Approval)
1. **Live `workerd` Runtime Verification:** Run `poc-cloudflare` (`cloudflare-poc` branch) on WSL2/Linux or a preview `workers.dev` test Worker against a staging Atlas M0 cluster to confirm whether `mongoose@9.11.2` + `unenv/whatwg-url` works cleanly at runtime inside `workerd` Durable Objects (`MongoDbGateway`).
2. **Frontend/API Split Refactoring (Option B):**
   - Replace SSR `cookies().get('srm_lang')` in `apps/web/src/app/(public)/layout.tsx` with client-side preference loading so public pages export cleanly as zero-CPU static HTML/CSS/JS assets (`output: 'export'`).
   - Route `/api/*` endpoints to a standalone Cloudflare Worker + SQLite DO router reusing `workshop-data.ts`, `workshop-store.ts`, `redaction.ts`, and `password.ts` (running `scrypt` safely inside the Durable Object's `30s` Free CPU ceiling).

### Phase 4 & 5 Reliability & Backup Status
1. **Completed in Codebase:** Application-level per-IP rate limiting (`/api/auth/login`, `/api/bookings`, `/api/track`), active-slot + `Idempotency-Key` duplicate booking guards, atomic invoice claim + duplicate `transactionRef` + overpayment rejection, bounded dashboard pagination (`default 50`, `max 100`) + `.maxTimeMS(8000)` timeouts, compound Mongoose indexes across 6 core models, secret-redacting logger, React App Router error boundaries (`error.tsx`, `global-error.tsx`, `dashboard/error.tsx`), and encrypted backup CLI (`scripts/backup-db.js`).
2. **Pending Production Edge Cutover:** Configure Cloudflare WAF rate-limiting rules alongside edge Worker deploy and verify monthly encrypted backup + isolated restore drills against real Atlas DB.

---

## 4. Safe Rollback & Checkpoint Guarantees

- **No Production Code Broken:** All PoC dependencies (`wrangler@4.173.1`) and Worker experiments stay strictly isolated on Git branch **`cloudflare-poc`** (`1f02284`).
- **Clean Checkpoint Preserved:** Branch **`checkpoint-pre-cloudflare-audit`** (tag **`pre-cloudflare-audit`**, commit **`e748868`**) preserves the complete verified Next.js customer website + RBAC + real MongoDB Atlas repository code without any OpenNext/Wrangler package mutations.
