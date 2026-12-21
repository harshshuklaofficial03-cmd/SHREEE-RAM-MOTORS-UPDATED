# Hosting Architecture Report — Shree Ram Motors

**Date:** 2026-12-11  
**Audit Scope:** Existing `@srm/web` commercial workshop platform & zero-cost high-reliability cloud evaluation  
**Git Checkpoint:** Branch `checkpoint-pre-cloudflare-audit`, Tag `pre-cloudflare-audit` (`e748868`)  
**Isolated Compatibility Branch:** `cloudflare-poc` (`1f02284`)

---

## 1. Executive Summary & Clear Recommendation

For **Shree Ram Motors**, running a real commercial workshop platform at **$0 initial and $0 recurring cost** without server sleeping rules out Render Free (15-minute idle spin-down, ~60-second wake delay, non-production terms) and Vercel Hobby (commercial use prohibited).

Based on our Phase 1 codebase audit and Phase 3 Cloudflare proof-of-concept measurements, **no single hosting configuration works completely unmodified out of the box on $0 Cloudflare Free today**:

- **Option A (OpenNext + Workers + MongoDB Atlas)** is **not compatible as-is**: `@opennextjs/cloudflare@1.21.0` strictly rejects the current `next@14.2.35` dependency (`ERESOLVE: peer next@">=15.5.29 <16 || >=16.4.5"`), full SSR + `crypto.scrypt` breaches the `10 ms` Free Worker CPU limit, and local `workerd` execution remains unverified on Windows due to a host runtime binary error.
- **Recommended Path (Pending Proof-of-Concept Verification on Linux/Live Workers & User Approval): Option B — Split Zero-Cost Cloudflare Architecture (Cloudflare Workers Static Assets Frontend + Lightweight Cloudflare Workers API Gateway + SQLite Durable Object MongoDB Connection Host + MongoDB Atlas M0)**.
  - Static customer pages and dashboard assets serve from Cloudflare's edge with **unlimited bandwidth and 0 Worker CPU time** (never sleeps, commercial use permitted).
  - The lightweight API Worker (`mongoose@9.11.2` + `mongodb@7.7.0` + schemas + auth/RBAC) measured **3,107.27 KiB raw / 465.49 KiB gzipped (`0.45 MiB`)**, comfortably inside the **3.00 MiB compressed Free plan upload limit**.
  - Routing `crypto.scrypt` login (~76.7 ms avg on Node x64) and persistent MongoDB connections through a **SQLite-backed Durable Object** (available on the Free plan with a **30-second active CPU limit** instead of the 10 ms stateless Worker cap) preserves password security and avoids TCP/TLS cold handshakes per request.
- **Fallback If Live `workerd` Fails MongoDB Runtime Checks:** Either:
  1. **Option C (Cloudflare Workers + D1)** — requires **explicit owner approval** to migrate the 13 Mongoose schemas from MongoDB to SQLite/D1, OR
  2. Host Next.js SSR cleanly on a low-cost / free always-on Node runtime if commercial terms & sleep limits allow, once approved.

> [!IMPORTANT]
> Do **not** perform the Option B frontend/backend split or Option C database migration until:
> 1. `MONGODB_URI` (MongoDB Atlas M0) is configured and tested.
> 2. The isolated `cloudflare-poc` Worker + Durable Object is tested in live Cloudflare Workers / Linux `workerd` (resolving the Windows VC++ binary exception and verifying live `whatwg-url` / `mongodb+srv` connectivity with Atlas).
> 3. You explicitly approve the architectural changes required.

---

## 2. Phase 1 — Existing Codebase & Dependency Audit

| Area | Current State Observed in Repository | Cloud Deployment Impact |
| :--- | :--- | :--- |
| **Monorepo** | npm workspaces (`apps/*`, `packages/*`), Turbo `^2.4.0`. Active app in `apps/web`; `apps/mobile`, `apps/owner-dashboard`, `apps/supervisor-dashboard` contain only `package.json` stubs. | Deploy `apps/web` only (building `@srm/config`, `@srm/types`, `@srm/validation`). |
| **Framework & React** | `next: 14.2.35` (`^14.2.15`), `react: 18.3.1`, `zod: 3.25.76`. | Incompatible with `@opennextjs/cloudflare@1.21.0` without upgrading Next.js to 15.5.29+ / 16.4.5+. |
| **Database Layer** | `mongoose: 9.11.2`, `mongodb: 7.7.0`, 13 models in `apps/web/src/lib/db/models/`. `connectToDatabase()` caches global connection with `maxPoolSize: 10`, `bufferCommands: false`, `serverSelectionTimeoutMS: 8000`. | Stateless serverless edge isolates cannot safely reuse global TCP sockets across requests; requires connection-pooling host (Node container or Cloudflare Durable Object). |
| **API Surface** | 22 API route files under `apps/web/src/app/api/` (auth, public booking/track/health, and 15 protected `/api/dashboard/*` endpoints). | Currently tightly coupled to Next.js App Router runtime; clean separation into `workshop-store.ts` & `workshop-data.ts` makes an API extraction practical if Option B is chosen. |
| **Auth & Password Hashing** | `password.ts` uses Node `crypto.scrypt` (`salt=16B`, `keylen=64`). Token auth (`token.ts` / `edge-token.ts`) uses HMAC-SHA256 (`webcrypto` + `node:crypto`) + live DB `isActive` lookup in `session.ts`. | `crypto.scrypt` averaged **76.7 ms** on desktop x64 Node — far above Cloudflare's **10 ms Free stateless Worker CPU cap**. Middleware and `edge-token.ts` already run cleanly on WebCrypto. |
| **SSR & Middleware** | `src/middleware.ts` checks `/dashboard/:path*` and `/api/dashboard/:path*` at Edge/Next middleware. All `/dashboard/**` pages use `force-dynamic`. `(public)/layout.tsx` reads `cookies().get('srm_lang')`. | `(public)/layout.tsx` reads request cookies (`srm_lang`), forcing SSR on public pages unless language detection moves to client hydration + static pre-render for Option B. |
| **File I/O, Uploads & PDFs** | **Zero** runtime `fs` reads/writes (`readFileSync` / `writeFileSync`), **zero** file upload handlers (`multer`/`formidable`), **zero** heavy PDF binaries (`pdfkit`/`puppeteer`). Reports CSV (`/api/dashboard/reports?export=financial_csv`) builds plain UTF-8 text in memory. | Major portability advantage: zero stateful disk dependency in `apps/web/src`. |
| **Image Optimization** | `next.config.js` configures `formats: ['image/webp']` for Unsplash & Pexels URLs via Next `/_next/image`. | On Cloudflare Workers, Next `<Image>` needs Cloudflare Images binding (5,000 free unique transforms/mo then error `9422`) or `images: { unoptimized: true }` / CDN-resized URLs. |
| **Background Tasks** | None active inside `apps/web/src`. | Backups & reminder checks must run externally (e.g., GitHub Actions cron or manual/CLI triggers) within free quotas. |

---

## 3. Phase 2 — Architecture Options Evaluation ($0 Budget)

### Option A: Cloudflare Workers + OpenNext (`@opennextjs/cloudflare`) + MongoDB Atlas M0
- **How it runs:** Packages the entire Next.js SSR server + API routes into one OpenNext Worker + Static Assets bundle.
- **Measured Blockers:**
  1. **Framework Incompatibility:** `@opennextjs/cloudflare@1.21.0` failed installation (`ERESOLVE`) against `next@14.2.35`. Requires upgrading to Next.js 15/16 + React 19 testing.
  2. **10 ms Free Worker CPU Limit:** Next.js App Router React SSR + Mongoose + `crypto.scrypt` (~76.7 ms) executes inside the Worker CPU budget. Free Workers terminate invocations exceeding **10 ms** active CPU (`Error 1102`).
  3. **Bundle Tightness:** Mongoose + MongoDB driver alone measured `3,107 KiB` raw / `465 KiB` gzipped; adding Next SSR runtime (`next/server` artifacts are `21.6 MB` raw before tree-shaking) leaves narrow margin under the **3 MiB compressed Free cap**.
  4. **MongoDB TCP Pooling:** Stateless Worker isolates throw cross-request I/O errors if sharing sockets globally, requiring Durable Object offloading anyway.
- **Verdict:** **Not Recommended on the Free tier** unless paying $5/mo (Workers Paid raises CPU cap to 5 min and script cap to 10 MiB) AND upgrading to Next.js 15/16.

### Option B: Cloudflare Workers Static Assets Frontend + Lightweight Workers API (+ SQLite Durable Object) + MongoDB Atlas M0 *(Recommended Candidate)*
- **How it runs:**
  - Public website & dashboard UI build to static HTML/JS/CSS (`output: 'export'` or Vite/SPA build) served via **Cloudflare Workers Static Assets** (20,000 files free, 25 MiB/file, **0 Worker CPU cost on page loads**, unlimited bandwidth, commercial use permitted).
  - Backend API routes (`bookings`, `track`, `auth`, `dashboard/*`) run as a lean TypeScript Worker (e.g., Hono/itty-router) delegating DB operations and `scrypt` password checks to a **SQLite-backed Durable Object** (`MongoDbGateway`, **30s CPU cap on Free plan**, persistent warm TCP connection to MongoDB Atlas M0).
- **Measured Advantages:**
  - Zero sleep; instant edge delivery in India / Prayagraj; commercial use permitted; zero credit card needed for Workers Free + Atlas M0.
  - PoC API + Mongoose + DO bundle measured **`465.49 KiB` gzipped (`0.45 MiB`)**, leaving ~85% headroom below the `3.00 MiB` compressed Free cap.
- **Required Refactoring & Unverified Risks:**
  - Requires splitting Next.js Server Components (`requirePageAuth`, SSR `(public)/layout.tsx` cookie language read) and API route handlers into static UI + Worker API router.
  - Atlas Network Access must permit `0.0.0.0/0` (serverless dynamic IPs), compensated by TLS + strong least-privilege MongoDB credentials.
  - **Live `workerd` runtime test with `mongoose@9.11.2` + Atlas is still pending** (see `CLOUDFLARE_COMPATIBILITY_REPORT.md` for Windows `0xc0000005` + `unenv/whatwg-url` warning).

### Option C: Cloudflare Workers Static Assets + Cloudflare Workers + Cloudflare D1 (SQLite)
- **How it runs:** Replaces MongoDB/Mongoose with Cloudflare's native serverless SQLite database (D1: `500 MB/DB`, `5M row reads/day`, `100k row writes/day`, built-in 7-day Time Travel recovery).
- **Pros:** Tiny Worker bundle (< 200 KiB gzipped), sub-2ms DB CPU overhead, zero external TCP/TLS handshakes, zero `0.0.0.0/0` IP whitelist risk. `scrypt` still needs Durable Object `30s` CPU cap on Free tier.
- **Why Deferred:** Requires rewriting all 13 Mongoose schemas (`ObjectId`, arrays, aggregations) to relational SQL and violates the constraint *"Do not migrate to Supabase, D1, or another database without a demonstrated technical reason and my explicit approval."* Use only as fallback if live `workerd` fails MongoDB Atlas runtime verification.

### Option D: Cloudflare Frontend/DNS + Render Free Node.js Backend + MongoDB Atlas M0
- **How it runs:** Unmodified Next.js / Node backend deployed on Render Free web service (`512 MB` RAM, `< 1 vCPU`, `750 hours/mo`) with Cloudflare edge caching/DNS in front.
- **Critical Dealbreakers:**
  1. **Mandatory Idle Sleep:** Render Free services **spin down after 15 minutes of inactivity** and take **~50–60 seconds to wake up** on the next visitor request — directly failing *"Avoid traditional server idle sleeping."*
  2. **Commercial Terms:** Render's official documentation explicitly states **Free instances should not be used for production applications** and provides no uptime SLA.
- **Verdict:** **Rejected for real daily business operations.**

---

## 4. Comparison Matrix

| Criterion | Option A (OpenNext SSR) | Option B (CF Static + Worker/DO API + Atlas) | Option C (CF Workers + D1) | Option D (CF + Render Free) |
| :--- | :--- | :--- | :--- | :--- |
| **Initial & Monthly Cost** | $0 (Tight limits) | **$0** | **$0** | $0 |
| **Commercial Use Permitted** | Yes | **Yes** | **Yes** | **No** (Render advises non-prod only) |
| **Idle Sleeping** | None | **None** | **None** | **Sleeps after 15 min (~60s cold start)** |
| **Keep Existing MongoDB** | Yes | **Yes** | **No (SQL migration)** | Yes |
| **Current Code Compatibility** | **Blocked (`Next 14` EOL on OpenNext)** | Medium refactor (split SSR/API) | High rewrite (13 schemas) | Direct Node compatibility |
| **`crypto.scrypt` Safety** | Fails 10 ms Free CPU | **Safe inside DO (30s CPU)** | Safe inside DO (30s CPU) | Safe on Node |
| **Verified Today** | Peer check failed (`Next 14`) | Bundle passed (0.45 MiB gz); live `workerd` pending | N/A (not approved) | Doc-verified unsuitable |

---

## 5. Next Steps Requiring Owner Approval Before Execution

1. **Configure `MONGODB_URI` (MongoDB Atlas M0)** in `apps/web/.env.local` and run `node scripts/db-tool.js verify-all` + `apps/web/tests/verify-db-e2e.mjs`.
2. **Validate `workerd` Live Compatibility (`cloudflare-poc` branch):** Deploy the 1-endpoint `poc-cloudflare` Worker + Durable Object to a temporary free `workers.dev` test subdomain (or test on Linux/updated VC++ runtime) with an isolated Atlas test URI to prove live `mongoose@9.11.2` + `unenv/whatwg-url` execution.
3. **Approve Target Migration:**
   - **If Option B live `workerd` check passes:** Approve converting `apps/web` public/dashboard UI to Cloudflare Workers Static Assets + unified Workers/DO API router without weakening security or losing features.
   - **If Mongoose/MongoDB fails inside `workerd`:** Explicitly approve either Option C (Cloudflare D1 migration) or an alternative non-sleeping host budget.
