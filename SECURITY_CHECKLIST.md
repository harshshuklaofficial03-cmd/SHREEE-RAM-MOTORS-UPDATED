# Security Checklist — Shree Ram Motors

**Last Audited:** 2026-12-12  
**Scope:** Application authentication, authorization, secrets management, API input safety, reliability controls, and cloud edge posture

---

## 1. Controls Already Implemented & Verified in Codebase

- [x] **Cryptographic Session Secret (`AUTH_SECRET`):** Replaced weak/placeholder values in `.env.local` and `apps/web/.env.local` with freshly generated 96-hex-character (48-byte CSPRNG) secret.
- [x] **Fail-Closed Placeholder Rejection (`edge-token.ts`):** `getSessionSecret()` rejects empty secrets, secrets `< 32` characters, and placeholder patterns in production and default execution.
- [x] **Git Exclusion Verified:** `.gitignore` excludes `.env`, `.env.local`, `.env.*.local`, `.wrangler/`, `.open-next/`, `scratch/`. Verified via `git check-ignore -v` and `git diff --cached` that zero `.env.local` or secret files exist in Git history/staging.
- [x] **Fail-Closed Database Behavior (`mongodb.ts`):** `requireStorageMode()` enforces real MongoDB in `NODE_ENV=production` and default development (`ALLOW_DEMO_MODE=false`), returning HTTP `503 DATABASE_NOT_CONFIGURED` instead of silently falling back to mock data or fake bookings.
- [x] **Strong Password Hashing (`password.ts`):** Uses Node `crypto.scrypt` (random 16-byte salt, 64-byte derived key) + `crypto.timingSafeEqual` constant-time verification. *(Note: Must NOT be weakened below secure work factors on cloud Free tiers).*
- [x] **Signed HttpOnly Session Cookies (`session.ts` & `/api/auth/login`):** `srm_session` set with `httpOnly: true`, `sameSite: 'lax'`, `secure` when HTTPS/x-forwarded-proto HTTPS, HMAC-SHA256 verified identically in Node routes and Edge middleware (`verifySessionTokenEdge`).
- [x] **Server-Side Live RBAC & Instant Deactivation (`session.ts`, `middleware.ts`, `permissions.ts`):**
  - Middleware enforces session presence & blocks Manager (`SUPERVISOR`) access to Admin routes (`/dashboard/expenses`, `/dashboard/team`, `/dashboard/settings`, `/dashboard/audit-logs`).
  - `getServerSession()` checks `getLiveUserAuthState(userId)` against storage on every authenticated request, returning `null` if user is deactivated or DB unavailable (fail closed).
  - Server-side permission sanitizer (`sanitizeManagerPermissions`) strips Admin-only permissions even if forged in payload (`rbac.test.mjs`: 5/5 passed).
- [x] **Confidential Financial Field Redaction (`redaction.ts`):** Strips `costPricePaise`, `unitMarginPaise`, `marginPercent` from inventory responses and `totalSpentPaise` from customer responses for Managers; blocks Manager access to financial P&L reports and CSV exports (`403`).
- [x] **Owner-Configured Discount Approval Gate (`evaluateDiscountPolicy`):** Prevents Managers from issuing discounts exceeding configured `%` or flat `₹` limits without Admin (`OWNER`) approval.
- [x] **Phone-Verified Customer Tracking (`/api/track`):** Requires **both** reference/vehicle number and last 4 (or full 10) digits of customer's registered mobile number; returns uniform `404` without enumerating plates/phones; strips `supervisorName`, `assignedMechanicName`, `costPricePaise`, and full customer phone/email.
- [x] **No Credential Leaks in Login UI / Seed Script:** `/dashboard/login` no longer renders hardcoded passwords (`Password@123`) unless `ALLOW_DEMO_MODE=true` in development; `scripts/db-tool.js` masks MongoDB URIs and requires explicit env passwords without printing raw credentials to stdout.
- [x] **Placeholder URI Rejection (`mongodb.ts` & `db-tool.js`):** `hasUriPlaceholder()` refuses unreplaced templates such as `<db_password>` cleanly with `503 DATABASE_NOT_CONFIGURED` instead of sending broken placeholder credentials to Atlas.
- [x] **Application Rate Limiting (`src/lib/rate-limit.ts`):** Sliding-window per-IP protection enforced cleanly on `POST /api/auth/login` (`20/10m`), `POST /api/bookings` (`15/10m`), and `POST /api/track` (`30/5m`), returning `429 RATE_LIMITED` + `Retry-After`.
- [x] **Idempotency & Duplicate/Overpayment Protection:**
  - `POST /api/bookings` and `createWalkInBooking` block active slot duplicates (`(registrationNumber, preferredDate, preferredTimeSlot)` -> `409 DUPLICATE_BOOKING`), plus `BookingModel` supports a partial unique `idempotencyKey` index + `Idempotency-Key` header/body replay.
  - `recordDashboardPayment` rejects duplicate non-empty `transactionRef` per invoice (`409 DUPLICATE_PAYMENT`), rejects cancelled/already-paid invoices (`409`), rejects amounts exceeding remaining balance (`409 OVERPAYMENT_REJECTED`), and claims invoice paid totals atomically via `findOneAndUpdate($inc)` with rollback on failure.
- [x] **Bounded Dashboard Pagination & Compound Indexes:** All 8 `/api/dashboard/*` list handlers (`bookings`, `customers`, `vehicles`, `job-cards`, `inventory`, `invoices`, `payments`, `expenses`) accept bounded `page` / `limit` (`default=50`, `max=100`), apply `.maxTimeMS(8000)`, and are backed by compound indexes on `BookingModel`, `JobCardModel`, `InvoiceModel`, `PaymentModel`, `ExpenseModel`, and `AuditLogModel`.
- [x] **Timeouts, Bounded Retries, Structured Logging & Error Boundaries:** Added `DB_QUERY_TIMEOUT_MS = 8000` + `withRetry` in `mongodb.ts`, secret-scrubbed JSON error logging (`src/lib/logger.ts`), and branded React error boundaries (`app/error.tsx`, `app/global-error.tsx`, `app/dashboard/error.tsx`) that hide stack traces.

---

## 2. Operational & Pre-Cutover Controls Remaining

- [ ] **Cloudflare Edge WAF Rate Limiting (Production Edge Deploy):**
  - Complement in-process rate limiting (which resets per cold isolate) with Cloudflare WAF zone rules on `/api/auth/login`, `/api/bookings`, and `/api/track` during production edge cutover.
- [ ] **Complete Final Production Database & Secret Rotation (Before Commercial Launch):**
  - When moving off the development `test` database, append `/shree_ram_motors_prod` before `?` in production `MONGODB_URI`.
  - Use a dedicated least-privilege Atlas DB user (`readWrite` on `shree_ram_motors_prod` — never `atlasAdmin`).
  - Rotate any previously exposed `AUTH_SECRET` identically across runtime environments using 48 random bytes (`96` hex chars).
  - If deploying Workers (`0.0.0.0/0` allowlist), enforce 32+ char random DB password and isolate staging/production DBs; keep TLS enabled (`never` `tlsAllowInvalidCertificates=true`).
- [ ] **Staff Password Policy After Bootstrap:**
  - Never use demo password `Password@123` on live Atlas database. Seed Admin & Supervisor accounts via `SEED_OWNER_PASSWORD` / `SEED_SUPERVISOR_PASSWORD` (unique >= 14-char passphrase).
