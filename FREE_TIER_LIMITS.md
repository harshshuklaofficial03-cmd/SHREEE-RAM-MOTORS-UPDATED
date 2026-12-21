# Free-Tier Limits & Commercial Terms Reference — Shree Ram Motors

**Last Verified:** 2026-12-11 *(Source: Official provider documentation for Cloudflare, MongoDB Atlas, Render, and Vercel)*

---

## 1. Cloudflare Workers Free Plan

| Resource | Hard Free Limit | Paid Reference (`$5/mo`) | Workshop Impact & Mitigation |
| :--- | :--- | :--- | :--- |
| **Commercial Use** | **Permitted** *(self-serve terms apply)* | Permitted | Valid for real Shree Ram Motors operations within quotas. |
| **Daily Requests (Worker code)** | **100,000 requests/day** (account-wide, resets 00:00 UTC) | 10M/mo included (`$0.30/M`) | Workshop daily traffic (dozens–hundreds/day) stays far below 100k/day; monitor automated health pings so they consume `< 500 req/day`. |
| **CPU Time / HTTP Invocation** | **10 ms active CPU** (`Error 1102` if exceeded) | 30s default (up to 5m) | I/O wait does NOT count toward CPU, **but** SSR + Mongoose init + `crypto.scrypt` (~76.7 ms) WILL breach 10 ms. Offload heavy logic to Durable Object or static assets. |
| **Memory (RAM)** | **128 MB** per isolate | 128 MB per isolate | Avoid loading entire large collections unfiltered in RAM; enforce DB pagination + aggregations. |
| **Script Bundle Size** | **3 MiB gzipped** (64 MiB uncompressed cap) | **10 MiB gzipped** | PoC API + Mongoose + DO measured **465.49 KiB gzipped** (`15%` of limit). OpenNext Next.js SSR risks breaching 3 MiB. |
| **Subrequests / Invocation** | **50 subrequests** | 10,000 subrequests | Avoid `mongodb+srv://` DNS lookup bloat on hot paths; batch queries via MongoDB `$lookup`/aggregations. |
| **Cold Startup Limit** | **1 second** | 1 second | Keep top-level imports lean; lazy-connect MongoDB inside handler/DO. |

---

## 2. Cloudflare Workers Static Assets

| Resource | Hard Free Limit | Paid Reference | Workshop Impact & Mitigation |
| :--- | :--- | :--- | :--- |
| **Static Bandwidth & Requests** | **Unlimited free** *(cached CDN assets bypassing Worker)* | Unlimited free | Zero CPU cost for public HTML/CSS/JS/icons when `run_worker_first` is disabled on static paths. |
| **Max Files / Deployment** | **20,000 files** | 100,000 files | `@srm/web` currently outputs **55** static assets + **1** `public/` asset (`0.3%` of limit). |
| **Max File Size** | **25 MiB** per file | 25 MiB per file | Enforce WebP compression `< 250 KB` per workshop photo (`<= 25 MiB`). |
| **CDN Fair Use** | Proportional HTML/app ratio | Same | Keep static bundle primarily app & workshop photography; no large video/binary hosting. |

---

## 3. Cloudflare Durable Objects (Free Plan — SQLite Backend Only)

| Resource | Hard Free Limit | Commercial Cost Triggers | Workshop Impact & Mitigation |
| :--- | :--- | :--- | :--- |
| **Availability & Backend** | Available on Free (`new_sqlite_classes` only; KV backend Paid-only) | Paid ($5/mo base + usage) | Explicitly configured via `new_sqlite_classes` in `wrangler.jsonc`. |
| **Daily Requests** | **100,000 requests/day** | `$0.15 / million` (Paid) | Only API & auth routes invoke the DO; static site requests hit CDN directly. |
| **Daily Compute Duration** | **13,000 GB-seconds/day** | `$12.50 / million GB-s` (Paid) | ~128 MB isolate = ~101,500 seconds (~28 hours) of active + waiting DO wall time/day on Free plan. Keep MongoDB queries fast (`< 200ms`) so DO hibernates cleanly between workshop actions. |
| **CPU Time / DO Invocation** | **30 seconds default** *(up to 5 min)* | Configurable | Safely executes `crypto.scrypt` (~76.7 ms) and Mongoose initialization inside DO without lowering password work factors! |
| **Storage Cap** | **5 GB** total account storage | Paid storage tiers | Used cleanly only if caching metadata or DO state; primary data remains in Atlas. |

---

## 4. Cloudflare Images & R2 (If Used)

| Service | Free Allowance | Hard Stop / Cost Behavior | Safe Configuration for $0 Guarantee |
| :--- | :--- | :--- | :--- |
| **Cloudflare Images (Transformations)** | **5,000 unique transformations/month** | Requests beyond 5,000 return **hard error `9422`** (cached hits do not count; no auto-billing on Free) | Do **not** route dynamic Next `<Image>` optimizer arbitrarily in production unless sizing breakpoints are minimal; prefer pre-sized WebP assets in static bundle (`unoptimized: true`) -> **0 transformation usage**. |
| **Cloudflare R2** | **10 GB storage**, **10M Class B reads/mo**, **1M Class A writes/mo**, **$0 egress** | Credit card onboarding often required in Cloudflare Dashboard for R2 activation | Because requirement forbids adding payment methods without approval, **do not activate R2** until explicitly approved. Keep initial gallery photos pre-optimized inside `public/images/gallery/` (< 10 MB total). |

---

## 5. Cloudflare D1 (Alternative Option C Reference — Migration Unapproved)

| Resource | Hard Free Limit | Notes |
| :--- | :--- | :--- |
| **Databases & Size** | **10 DBs max**, **500 MB per DB**, **5 GB account total** | Sufficient for multi-year text workshop records, similar to Atlas M0 512 MB. |
| **Daily Row Caps** | **5,000,000 rows read/day**, **100,000 rows written/day** | Hard errors until UTC midnight if exceeded; avoid full table scans by indexing `bookingCode`, `registrationNumber`, `phone`, `createdAt`. |
| **Subrequests & Backups** | **50 queries/invocation**, **7-day Time Travel PITR included free** | Native SQL binding avoids external TCP/IP allowlists. Not selected today because it requires unapproved migration away from MongoDB. |

---

## 6. MongoDB Atlas Free Tier (M0)

| Resource | Hard Free Limit | Operational Behavior & Pitfalls | Workshop Mitigation |
| :--- | :--- | :--- | :--- |
| **Cost & Card** | **$0 forever**, no credit card required | 1 Free cluster per Atlas project | Set up dedicated Free cluster in **Mumbai (`ap-south-1`)** for minimum Prayagraj latency. |
| **Storage Limit** | **512 MB** (BSON documents + indexes) | Writes fail if storage hits 512 MB | Archive old audit logs (`> 180 days`), avoid storing base64 photos or binary blobs in MongoDB (`0.5–1 KB` per booking/job card allows **200,000+ records** cleanly inside 512 MB). |
| **Throughput & Connections** | **100 ops/sec**, **500 total connections** (`~200`/node) | Requests queue/throttle above 100 ops/s | Paginate all dashboard endpoints (`limit <= 50`), index query filters, reuse connection inside DO or Node `maxPoolSize: 10`. |
| **30-Day Inactivity Pause** | **Auto-pauses after 30 days of zero connections** | 7-day warning email; DB goes offline until manually resumed | Daily workshop usage prevents this; scheduled GitHub Action calling `/api/health` (DB ping) every 6 hours prevents idle pausing cleanly during holidays. |
| **Automated Backups** | **Not included by default on M0** *(opt-in snapshots require payment method)* | Data loss risk if records accidentally deleted | Enforce encrypted scheduled `mongodump` workflow + Admin CSV exports (see `BACKUP_AND_RECOVERY_GUIDE.md`). |

---

## 7. Disqualified Zero-Cost Options (Verified Limits)

| Provider | Free Limits | Why Rejected for Shree Ram Motors Production |
| :--- | :--- | :--- |
| **Render Free Web Service** | `512 MB` RAM, `< 1 vCPU`, `750 hrs/mo`, **15-min idle spin-down (~60s cold start)** | Violates no-sleeping requirement; Render official policy advises **against using Free tier for production apps**. |
| **Vercel Hobby** | `100 GB` bandwidth, serverless limits | Vercel Terms of Service **explicitly prohibit commercial business usage** on the Hobby plan. |
