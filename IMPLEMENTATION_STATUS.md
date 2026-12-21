# Implementation Status — Shree Ram Motors

**Last Updated:** 2026-12-13  
**Current Stage:** Live MongoDB Atlas Connected & End-to-End Verified (`test` DB); Cold-Boot Schema Registration & Backup/Restore Drills Verified; Cloudflare `workerd` Runtime Verification Pending Supported Linux/Preview Host  
**Git Checkpoints:**
- `checkpoint-pre-phase-1` / tag `pre-phase-1-audit` (`4b0fb5b`)
- `checkpoint-pre-cloudflare-audit` / tag `pre-cloudflare-audit` (`e748868`)
- Isolated Compatibility PoC Branch: `cloudflare-poc` (`1f02284`)

---

## Phase Summary

| Phase | Scope | Status |
| --- | --- | --- |
| Phase 0 | Monorepo & Next.js + Mongoose scaffold | Completed (Prior) |
| Phase 1 | Full audit, Git checkpoint, critical bug fixes, baseline verification & docs | Completed |
| **Customer Website Redesign (Public Experience)** | Prayagraj local consumer UX, `#10243A` / `#EA580C` identity, `Manrope` + `Inter` + `Noto Sans Devanagari` fonts, full EN/HI bilingual translation, 13-part homepage, 9-service no-fake-price catalog, streamlined mobile booking, phone-verified `/api/track`, Local SEO & 42-check multi-viewport Chrome QA | **Completed & Verified** |
| **Phase 2 (Admin & Manager Auth & RBAC)** | Cryptographic 96-hex `AUTH_SECRET`, placeholder secret rejection, HMAC-SHA256 HttpOnly sessions, live `isActive` lookup in `session.ts`, server redaction (`costPricePaise`, `totalSpentPaise`), discount cap & approval workflow | **Completed & Verified** |
| **Real MongoDB Persistence Layer & Demo Isolation** | Created `src/lib/domain-types.ts` + `src/lib/services/workshop-data.ts`, wired all 15 `/api/dashboard/*` & public API routes (`bookings`, `track`, `customers`, `vehicles`, `health`, `auth`) cleanly to Mongoose models, fixed cold-boot `.populate()` schema registration across `mongodb.ts`, `track/route.ts`, and `bookings/[id]/route.ts`, upgraded `scripts/db-tool.js` & created `tests/verify-db-e2e.mjs` | **Completed & End-to-End Verified on MongoDB Atlas (`test` DB)** |
| **Cloud Architecture Evaluation & Cloudflare PoC** | Evaluated Options A/B/C/D, ran `@opennextjs/cloudflare` peer check (`next@14.2.35` incompatible -> `ERESOLVE`), built & measured `wrangler` + Mongoose + SQLite Durable Object PoC bundle (`3,107.27 KiB` raw / `465.49 KiB` gzipped), benchmarked `crypto.scrypt` (`avg 76.7 ms` vs 10 ms Worker Free cap), authored all 7 architecture/readiness deliverables | **Completed (Live `workerd` Verification Blocked Locally: No WSL2/Docker & VC++ `14.36` -> `0xc0000005`)** |
| Phase 4 | Reliability engineering (`logger.ts`, `rate-limit.ts`, `DB_QUERY_TIMEOUT_MS` + `withRetry`, active-slot + `idempotencyKey` duplicate booking guards, atomic payment claim + overpayment/`transactionRef` duplicate rejection, bounded pagination `limit <= 100` across all 8 `/api/dashboard/*` APIs, compound Mongoose indexes on 6 collections, React error boundaries) | **Completed & Verified Live** |
| Phase 5 (Tooling & Drill) | Zero-cost AES-256-GCM + gzip + EJSON encrypted backup & isolated restore-verify CLI (`scripts/backup-db.js`) | **Completed & Verified Live (`shree_ram_motors_restore_test`, 13 collections)** |
| Phase 6–7 (Production Cutover) | Separate production DB (`/shree_ram_motors_prod`), live Linux/staging `workerd` check, Option B approval/deploy, WAF rules, and production secrets/media setup | **Pending Deployment Phase & Owner Approval** |

---

## Customer-Facing Improvements Implemented

1. **Brand System & Bilingual Typography (`apps/web`)**
   - Brand palette updated cleanly across public views: Primary Navy `#10243A`, Accent Orange `#EA580C`, White `#FFFFFF`, Light Grey `#F5F6F8`, Primary Text `#1F2937`, Secondary Text `#64748B`, Border `#E2E8F0`, with `#15803D` reserved exclusively for WhatsApp links and verified success states.
   - Loaded `Manrope`, `Inter`, and `Noto Sans Devanagari` via `next/font/google` in `src/app/layout.tsx`, paired with safe CSS custom-property fallbacks in `tailwind.config.ts` and `globals.css`.
   - Configured WebP image optimization (`formats: ['image/webp']`) in `apps/web/next.config.js`, `fetchPriority="high"` on the hero LCP image, and `loading="lazy"` on below-the-fold images.

2. **Complete Functional English & Hindi (`EN` / `हिन्दी`) Experience**
   - Built `src/lib/i18n/public-translations.ts` and `src/components/public/language-context.tsx` with `srm_lang` cookie + `localStorage` persistence and server initial language hydration in `src/app/(public)/layout.tsx`.
   - Translated navigation, hero headline (`"Expert car care, closer to home."` / `"घर के पास सही और भरोसेमंद कार सर्विस।"` + `"आपकी गाड़ी, हमारी ज़िम्मेदारी।"`), all 9 services, brand list & disclaimer, process steps, FAQs, booking form labels & Indian mobile validation errors, and service tracking stages into natural Uttar Pradesh Hindi.

3. **Navigation, Mobile Experience & Responsive Polish**
   - Compact `PublicHeader` (`src/components/layout/public-header.tsx`) with slim `#10243A` utility bar, verified location/hours, language toggle (`EN` / `हिन्दी`), and clean public links (`Home`, `Services`, `About Us`, `Gallery`, `Contact`, `Track Service`, `Book a Service`) — keeping staff login discreet in the footer legal bar.
   - Fixed mobile bottom action bar (`PublicMobileBar`, `md:hidden`) with **Call**, **WhatsApp** (bilingual pre-filled enquiry), and **Book Service** (`48px+` touch targets) and extra mobile footer clearance so no content or buttons are covered.
   - Compacted mobile spacing, replaced stacked mobile trust/gallery grids with a hairline-divided trust strip and horizontal swipeable gallery row (`360px` homepage vertical height compacted to `7268px`, `0` horizontal overflow), and refined `PublicFooter` tablet responsiveness (`md:grid-cols-2 lg:grid-cols-12`, `min-w-0`, `[overflow-wrap:anywhere]`) to prevent `768px` overflow.

4. **Honest Services, Authentic Photos, Booking & Verified Tracking**
   - **Services (`/services`) & Homepage:** Removed fabricated fixed starting prices; all 9 services explain what is included and offer honest `"Request Estimate / Book"` actions after inspection. Honest non-dealer multi-brand note clarifies support for Maruti Suzuki, Hyundai, Tata Motors, Mahindra, Honda, Toyota, Kia, and Renault.
   - **Gallery (`/gallery`) & Authentic Automotive Photos:** Audited and replaced off-theme luxury/mismatch stock shots with verified passenger-car workshop, engine repair, brake rotor, battery, belt, interior dashboard, and tyre photos clearly labeled as illustrative (`HAS_GENUINE_WORKSHOP_PHOTOS` check), added native `<dialog>` lightbox modal (`Modal`), and set eager `priority` loading on lead cards in `/services` and `/gallery`.
   - **Streamlined Booking (`/book`):** Email removed from required inputs; `inputMode="tel"` / `autoCapitalize="characters"`, 1-tap date quick chips (`Today` / `Tomorrow` / `Day After` and `आज` / `कल` / `परसों`), Friday prior-appointment warning, duplicate submission lock, and strict honest error alert if `/api/bookings` fails (never shows a fake confirmation).
   - **Secure Customer Tracking (`POST /api/track` & `/track`):** Replaced unrestricted client-side vehicle/job lookup with server-side `POST /api/track` verification requiring **both** Booking/Job Card/Vehicle reference **and** last 4 (or full 10) digits of the registered customer mobile number, with plain-language car-number hint on mobile. Strips `supervisorName`, `assignedMechanicName`, `costPricePaise`, and full customer contact info, while supporting customer estimate approval (`estimateStatus === 'sent'`).

5. **Local SEO for Prayagraj & Shantipuram**
   - Unique metadata titles/descriptions/OpenGraph across `/`, `/services`, `/about`, `/gallery`, `/contact`, `/book`, `/track`.
   - Added `src/app/robots.ts` (allowing public pages, disallowing `/dashboard/` and `/api/`) and `src/app/sitemap.ts`.
   - Injected `AutoRepair` JSON-LD structured data in `src/app/(public)/layout.tsx` using verified workshop configuration only.

---

## Verified Check Results

1. **Automated Unit RBAC Suite (`node --test apps/web/tests/rbac.test.mjs`):**
   - **5 / 5 passed** (permission escalation stripping, confidential route access guard, Node vs Edge token parity + tamper detection, inventory/customer redaction, discount cap policy).
2. **MongoDB Atlas Diagnostics, Indexes & Cold-Start Persistence (`http://127.0.0.1:3005`, `test` DB):**
   - `node scripts/db-tool.js test` → **Passed (exit `0`)** (Atlas ping verified over TLS `mongodb://` seedlist).
   - `node scripts/db-tool.js verify-all` → **Passed (exit `0`)** (`_SrmVerify` isolated write/read/delete).
   - **Live Full-Workflow E2E & Cross-Restart Persistence (`write` + fresh server restart + `verify-after-restart`):** **Passed (exit `0`)** — verified synthetic booking creation, `Idempotency-Key` replay (`200`), active-slot duplicate guard (`409 DUPLICATE_BOOKING`), booking confirmation, walk-in duplicate guard, customer/vehicle registration, internal mechanic assignment, job card lifecycle & vehicle delivery (`COMPLETED`), phone-verified tracking & estimate approval (without staff/cost leaks), inventory cost redaction & atomic decrement, Admin discount approval vs Manager `403` block, overpayment/duplicate-UTR/paid-invoice rejections (`409`), expenses, Admin analytics/CSV export, pagination `{ items, total, page, limit, hasMore }` across all 8 dashboard APIs, live user deactivation (`401`), all compound indexes built in Atlas (`bookings`, `jobcards`, `invoices`, `payments`, `expenses`, `auditlogs`), cross-restart persistence, and `/api/track` rate-limiting (`429 RATE_LIMITED` + `Retry-After`).
3. **Encrypted Backup & Isolated Recovery Drill (`scripts/backup-db.js`):**
   - **Passed (exit `0`)** — rejected in-repo export & primary DB restore targets cleanly, encrypted all 13 collections (`4.4 KiB`, `SRMBK1`, AES-256-GCM), verified restoration into isolated `shree_ram_motors_restore_test` (`2.77 MB / 512 MB` Atlas M0 usage = `0.5%`), and cleaned up temporary test artifacts.
4. **Cloudflare Compatibility & PoC (`cloudflare-poc` branch):**
   - `@opennextjs/cloudflare@1.21.0` dry-run against `next@14.2.35`: failed `ERESOLVE` (`peer next@">=15.5.29 <16 || >=16.4.5"`).
   - `wrangler deploy --dry-run` (`mongoose@9.11.2` + `mongodb@7.7.0` + Durable Object `MongoDbGateway`): bundled cleanly at `3,107.27 KiB` raw / `465.49 KiB` gzipped (`0.45 MiB` vs `3.00 MiB` Free limit), with `unenv/whatwg-url` default-import warning.
   - Local Windows host lacks WSL2/Docker/Podman and runs VC++ `v14.36.32532.00` (where native `workerd` crashed `0xc0000005`), so live `workerd` + Atlas runtime execution remains unverified.
5. **TypeScript, ESLint & Production Build:**
   - `npm run typecheck --workspaces --if-present` → **Passed (exit `0`)**
   - `npm run lint --workspace=@srm/web` → **Passed (`✔ No ESLint warnings or errors`)**
   - `npm run build:web` (`next build`, after switching `Manrope` in `layout.tsx` to variable loading to handle Google Fonts `v23` URL changes) → **Passed (`exit 0`, `50` app routes + `28 kB` Edge Middleware)**
6. **Prior Customer UI/UX Redesign QA (pre-DB refactor baseline):**
   - `public-browser-audit.mjs`: 42 viewport/route checks (`360px`–`1440px` × 7 public routes), `0` horizontal overflows, `0` broken images.

---

## Architecture & Readiness Deliverables Added

- `HOSTING_ARCHITECTURE_REPORT.md`
- `CLOUDFLARE_COMPATIBILITY_REPORT.md`
- `FREE_TIER_LIMITS.md`
- `PRODUCTION_DEPLOYMENT_GUIDE.md`
- `BACKUP_AND_RECOVERY_GUIDE.md`
- `SECURITY_CHECKLIST.md`
- `PRODUCTION_READINESS_REPORT.md`

---

## Remaining Blockers & Owner Action Required

1. **Separate Production Database & Credential Rotation (Final Deployment Phase):**
   - Currently running cleanly against the default `test` database as directed for dev/E2E verification. Before commercial go-live: create a dedicated `/shree_ram_motors_prod` database user with least privilege (`readWrite`), seed real Admin/Manager credentials via `SEED_OWNER_PASSWORD` / `SEED_SUPERVISOR_PASSWORD` (keeping `owner@shreerammotors.in` & `supervisor@shreerammotors.in` separate from `.test` E2E accounts), and rotate any previously exposed `AUTH_SECRET`.
2. **Cloudflare Live `workerd` Runtime Verification & Option B Approval:**
   - Must test `poc-cloudflare` in a supported Linux (`WSL2`/`Docker`/GitHub Actions) or Cloudflare preview environment against Atlas before approving any static frontend + Workers/DO API split.
3. **Edge WAF Rules & Verified Contact/Media Assets:**
   - Configure Cloudflare WAF rate limiting rules upon edge deploy, and confirm verified workshop `NEXT_PUBLIC_WORKSHOP_WHATSAPP`, `NEXT_PUBLIC_WORKSHOP_GSTIN`, `NEXT_PUBLIC_SITE_URL`, and real workshop photos under `apps/web/public/images/gallery/`.
