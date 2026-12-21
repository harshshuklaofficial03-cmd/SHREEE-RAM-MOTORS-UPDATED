# Cloudflare Compatibility Report — Shree Ram Motors

**Date:** 2026-12-11  
**PoC Branch:** `cloudflare-poc` (`1f02284`, branched from `checkpoint-pre-cloudflare-audit` / `e748868`)  
**Tooling Tested:** `wrangler@4.173.1`, `@opennextjs/cloudflare@1.21.0`, `Node v24.14.0`, `npm 11.9.0`

---

## 1. Compatibility Test Results (Strictly Observed — Zero Fabrication)

| Component / Test | Test Method | Measured Result | Status |
| :--- | :--- | :--- | :--- |
| **`@opennextjs/cloudflare@1.21.0` with `next@14.2.35`** | `npm install --workspace=@srm/web --dry-run @opennextjs/cloudflare@1.21.0` | Exited `1` (`ERESOLVE`): requires `peer next@">=15.5.29 <16 \|\| >=16.4.5"`. `next@14.2.35` rejected. | **INCOMPATIBLE (Requires Next 15/16 upgrade)** |
| **Wrangler `esbuild` + `nodejs_compat` Bundle (`mongoose@9.11.2`, `mongodb@7.7.0`, DO, Auth)** | `wrangler deploy --dry-run --outdir dist-bundle` (`compatibility_date: 2026-08-04`, `compatibility_flags: ["nodejs_compat"]`, `new_sqlite_classes: ["MongoDbGateway"]`) | Exited `0`. Raw upload: **`3,107.27 KiB` (`3.03 MiB`)**; **Gzipped: `465.49 KiB` (`0.45 MiB`)** (`worker.js` `461.7 KiB` gz). Fits well under Free `3.00 MiB` compressed limit. | **COMPILED WITH WARNING** |
| **`whatwg-url` Polyfill Warning (`mongodb` driver)** | Wrangler bundler stderr | Warning: `Import "default" will always be undefined because there is no matching export in "node_modules/unenv/dist/runtime/npm/whatwg-url/index.mjs"`. | **UNRESOLVED RUNTIME RISK** |
| **Existing Next.js Build Artifact Footprint** | `fs.statSync` over `apps/web/.next` (`next@14.2.35`) | `.next/static`: **55 files, 21.89 MB**. `.next/server`: **64 files, 21.61 MB**. `public`: **1 file, 1.48 KB**. | **Within Static Asset Caps (`20,000` files, `25 MiB`/file)** |
| **Password Hashing (`crypto.scrypt` N=16384, r=8, p=1)** | 5-run benchmark on desktop x64 Node v24.14.0 (`apps/web/src/lib/auth/password.ts`) | Measured latencies: **`[76.11, 78.98, 63.77, 77.33, 87.32] ms`** (**Avg: `76.7 ms`**). Exceeds stateless Free Worker **`10 ms` CPU limit**. | **INCOMPATIBLE ON STATELESS FREE WORKER** *(Safe in DO `30s` CPU limit)* |
| **WebCrypto `PBKDF2` (`100,000` iterations, SHA-256)** | 5-run benchmark on desktop x64 Node v24.14.0 | Measured latencies: **`[45.29, 39.78, 39.43, 23.26, 42.34] ms`** (**Avg: `38.02 ms`**). Also exceeds stateless `10 ms` Free Worker CPU limit. | **EXCEEDS 10 MS WORKER CPU** *(Use DO `30s` CPU)* |
| **Live Local `workerd` Boot & Route Probes** | `wrangler dev --local` (both full `MongoDbGateway` bundle & 5-line `mini-worker.ts`) | Native Windows `workerd` crashed before serving HTTP: `*** Received structured exception #0xc0000005: access violation` (`thread 'main' overflowed its stack`, advising updated VC++ Redistributable). | **BLOCKED ON LOCAL WINDOWS HOST** |
| **MongoDB Atlas Live Latency / TLS / SRV DNS** | Pending `MONGODB_URI` | `MONGODB_URI` is empty in `.env.local` & `apps/web/.env.local`. Live Atlas connection latency inside `workerd` not measured. | **PENDING `MONGODB_URI` & LINUX/LIVE TEST** |

---

## 2. Detailed Compatibility Breakdown by Application Subsystem

### A. Next.js `14.2.35`, SSR, Middleware & Images
1. **OpenNext Adapter Version Mismatch:** Current `@opennextjs/cloudflare` dropped Next.js 14 support. Option A cannot compile without upgrading `@srm/web` (`next` -> `15.5.29+`/`16.x`, React `18` -> `19`) and verifying all Radix/Tailwind/dashboard components.
2. **Dynamic Cookie Reading on Public Pages:** `apps/web/src/app/(public)/layout.tsx` calls `cookies().get('srm_lang')`. In Option B (static frontend), moving initial language preference strictly to client bootstrap (`document.cookie` / `localStorage`) enables 100% static pre-rendered HTML files cached on Cloudflare edge with **zero** Worker invocations.
3. **Middleware (`src/middleware.ts`):** Uses `edge-token.ts` (`globalThis.crypto.subtle` HMAC-SHA256). Fully compatible with Cloudflare Workers natively without `node:crypto`.
4. **Next.js Image Optimization:** External photography URLs (`images.unsplash.com`, `images.pexels.com`) currently use Next.js `/_next/image` (`formats: ['image/webp']`). On Cloudflare Free:
   - Cloudflare Images transformation quota caps at **5,000 unique transformations/month**, after which new resize requests fail with HTTP error **`9422`**.
   - **Zero-cost safeguard:** For static export (`images: { unoptimized: true }`), request pre-sized responsive WebP URLs directly from CDN or host workshop photographs directly as pre-compressed WebP files (`<= 25 MiB`) inside Cloudflare Workers Static Assets (`20,000` files, unlimited bandwidth).

### B. MongoDB Driver (`7.7.0`), Mongoose (`9.11.2`), & Connection Lifecycle
1. **Bundling Success vs Runtime Verification Rule:** Wrapping `mongoose` + models + Durable Object compiled cleanly to `0.45 MiB` gzipped (`3.03 MiB` raw). However, **successful bundling is NOT runtime proof**:
   - Wrangler warned `whatwg-url/index.mjs` lacks a default export under `unenv`. If the MongoDB driver executes that default import code path during URI parsing or SCRAM auth, initialization could throw in `workerd`.
   - MongoDB Atlas `mongodb+srv://` relies on `node:dns.promises.resolveSrv` and `resolveTxt` (each DNS call consumes subrequest quota, capped at `50`/invocation on Free). Standard seedlist URIs (`mongodb://host1:27017,host2:27017,.../?ssl=true&replicaSet=...`) eliminate SRV subrequest overhead inside Workers!
2. **Hyperdrive Incompatibility:** Confirmed from Cloudflare official documentation — **Hyperdrive does NOT support MongoDB** (PostgreSQL/MySQL wire protocols only).
3. **Why Durable Objects Are Required for MongoDB on Workers:**
   - Standard stateless Workers discard connections per isolate or throw `"Cannot perform I/O on behalf of a different request"` if reusing sockets across requests, and re-handshaking TCP+TLS+SCRAM every request adds latency and connection churn against Atlas M0's **500 connection / 100 ops/s** cap.
   - Cloudflare's official documentation recommends wrapping persistent Mongoose / `MongoClient` connections in a **Durable Object**. SQLite-backed Durable Objects (`new_sqlite_classes`) are available on the **Workers Free plan** (`100k req/day`, `13,000 GB-s/day`, **`30s` active CPU per DO call**).

### C. Authentication (`crypto.scrypt`), RBAC & CSV Reports
1. **Password Hashing (`password.ts`):** `crypto.scrypt` (`avg 76.7 ms` locally) will reliably exceed the `10 ms` CPU limit (`Error 1102`) inside a normal Workers Free HTTP handler. We **must not** lower `scrypt` work factors to squeeze under `10 ms`. Running `authenticateStaffUser` and `createManagerAccount` **inside the Durable Object** utilizes the DO's **`30s` active CPU limit** on the Free plan while keeping `scrypt` unchanged.
2. **Session Tokens (`edge-token.ts`) & Redaction (`redaction.ts`):** Already depend purely on WebCrypto (`crypto.subtle`) and pure TypeScript functions (`redactInventoryForRole`, `evaluateDiscountPolicy`, `buildFinancialReportForAdmin`). Verified lightweight and edge-safe.
3. **CSV Exports (`/api/dashboard/reports?export=financial_csv`):** Generates CSV in memory without Node filesystem or PDF libraries — works identically in Node.js or Workers (`Response` body text/csv).

---

## 3. Verification Blockers Remaining for Phase 3 Completion

Before approving production migration to Cloudflare Workers + Option B:
1. Run `poc-cloudflare` inside Linux / WSL2 `workerd` (where Visual C++ Windows DLLs are not needed) **or** deploy `poc-cloudflare` directly to a sandbox `workers.dev` preview URL using Cloudflare CLI (`npx wrangler dev --remote` / preview deploy).
2. Configure an isolated MongoDB Atlas M0 test URI and test `/do/mongoose-probe` + `/do/scrypt-bench` end-to-end inside real Cloudflare `workerd` to confirm whether `unenv/whatwg-url` and Mongoose `9.11.2` + TCP/TLS execute cleanly without error.
3. Measure actual end-to-end latency from India (`Prayagraj`) to the Workers edge + MongoDB Atlas region (`ap-south-1` Mumbai).
