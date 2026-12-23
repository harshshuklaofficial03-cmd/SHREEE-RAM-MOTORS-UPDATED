# Recovery checkpoint, 14 December 2026

## Transferred workspace

Recovered at Git commit `97011df`. Before recovery edits, Git showed 10 tracked files changed (+257/-34) and 14 untracked App Router files. The count matches the previous report of 24 paths. Git's tracked diff excludes new files. The reported +505/-40 and task counter of 4/6 could not be independently established.

Tracked changes on arrival covered the login API, /login, login form, role context, dashboard shell and sidebar, permissions, session, middleware and RBAC test. New routes were admin and supervisor (layout, home, login, section redirect for each), owner and manager (home and login aliases for each), and dashboard/admin and dashboard/supervisor aliases. Keep the untracked route files with the tracked changes when committing. Existing project documentation records earlier Atlas workflows, reliability improvements and backup drills.

## Application scope

The customer site, public booking and tracking handlers, staff dashboards, and CRUD or reporting code for customers, vehicles, job cards, inventory, invoices, payments, expenses, settings and audits exist in apps/web. Booking feeds and live account checks are implemented. Full workflow acceptance remains open. The separate app workspace manifests are historical scaffolding. Use the website-only requirements.

The master requirements capture later phases including pickup and service history, inspections and approval revisions, purchase and stock movement, POS, print and PDF, attendance and payroll, integrated financial ledgers, reminders and delivery history. These features require separate acceptance against their requirements. Equipment management is on hold.

## Portal routing phase

The committed route tree lacked dedicated /admin and /supervisor pages and login routes. This explains 404s when serving that revision. The interrupted run has no preserved request trace proving which revision served the original requests. The transferred untracked pages supply those handlers. Preview restrictions intentionally return 403.

Moved sign-in redirection from token-only middleware into a shared server component using the live user check. This lets an inactive or missing user reach the sign-in form even with a previously valid cookie. Restricted post-login return destinations to same-origin staff routes and reused the existing role policy.

Changed source files in this phase, relative to apps/web/src:

- middleware.ts
- app/admin/login/page.tsx, app/supervisor/login/page.tsx, app/dashboard/login/page.tsx
- components/dashboard/login-form.tsx, components/dashboard/staff-login-page.tsx

Added apps/web/tests/verify-portals.mjs and the five project memory files (AGENTS.md and docs/{MASTER_REQUIREMENTS,DEVELOPMENT_PROGRESS,DATABASE_ARCHITECTURE,TESTING_CHECKLIST}.md). No schema, index or seed migration. No successful database write during recovery.

## Verification

| Check | Result on this checkout |
| --- | --- |
| Production Next.js build | Passed on retry. The initial build failed during compilation and its cause was not captured. |
| RBAC, token interoperability, redaction and discounts | 5 tests passed |
| Customer homepage and /book | 200 on the loopback dev server |
| /admin/login and /supervisor/login | Both returned 200 and rendered password fields |
| Signed-out /admin and /supervisor | 307 to the matching login with next parameter |
| /owner/login and /manager/login | 307 to canonical login paths |
| Signed-out dashboard bookings API | 401 |
| Synthetic Cloudflare header on Admin login and dashboard bookings API | Both returned 403 |
| Atlas ping and /api/health | Direct connection failed; local health returned 503. Atlas server selection diagnostics mention the IP access list. |
| Role-specific login probes | Both returned 503. Successful sign-in, authenticated content and UI rendering remain unverified. |
| Synthetic booking persistence and dashboard visibility | Blocked at database health. No test booking was confirmed. |

## Resume here

1. Rotate the Atlas database password exposed by a local diagnostic error during this recovery. Update private local configuration and any dependent clients. Check Atlas cluster availability and network access for the development machine. Keep the existing test database selection.
2. Restart the loopback dev server after updating credentials. Verify /api/health returns 200 and connected true. Local address is http://127.0.0.1:3000.
3. Follow TESTING_CHECKLIST.md to provision or reuse two distinct synthetic staff accounts and run verify-portals.mjs. Verify session revocation and inspect the booking row in both browser sessions. Record the results here.
4. After the portal and booking checks pass, proceed with the customer intake phase, starting with pickup or drop-off selection, pickup assignment and returning-customer lookup. Keep production deployment and GST invoice issuance gated by the approved requirements.

## Atlas and portal verification follow-up, 14 December 2026

This run resolves the earlier connectivity and booking verification blockers. The three configured hosts resolved from the development machine but initially rejected TLS. The Atlas console showed that the current IP had been added and the cluster was applying changes. Once the change propagated, TLS succeeded on all three hosts, an independent authenticated MongoDB ping passed and the application's /api/health returned 200 with connected true and demoMode false. The existing test database configuration worked.

Two isolated Chrome sessions submitted the Admin and Supervisor login forms. Both returned HTTP 200. The live identity endpoint reported OWNER and SUPERVISOR respectively. Both sessions reached their dashboards and loaded the overview API successfully. The expenses API returned 200 for the Admin and 403 for the Supervisor.

The public booking endpoint received a synthetic customer submission. The client lost the response, so its HTTP success status could not be recorded. A separate MongoDB connection found the newly written synthetic booking by its unique test marker. Its code was SRM-BK-837518. Each browser opened its portal's Bookings section, searched that code and displayed the same code and customer name together in a table row. The verification retained this booking and disabled every temporary staff account created during the checks.

Only this progress document changed in this follow-up. No application or schema change was needed. Credential rotation from the earlier diagnostic exposure remains outstanding unless completed independently. The next development phase is customer intake.

## Customer intake phase, 14 December 2026

Customers can select self drop-off or home pickup in the English or Hindi booking form. Pickup requires an address and appears in the booking confirmation. Staff can set the same arrival details at the desk. Older bookings display as self drop-off. Pickup assignments use active members of the existing internal workshop roster. Staff with booking and assignment permissions can assign, reassign or clear personnel while a home pickup is pending or confirmed. Assignment changes are audited.

Staff intake now supports exact phone lookup, including the Indian country prefix. Staff can choose one of the customer's saved vehicles or enter a new one. The lookup returns only contact and vehicle information needed to fill the form.

| Live check on the Atlas test database | Result |
| --- | --- |
| Public browser form | Created home pickup SRM-BK-149862 with HTTP 201. A separate MongoDB read confirmed the requested mode and pickup address. |
| Assignment | Supervisor selected a synthetic pickup person. Admin opened the same booking and saw the saved selection. The name was stored in MongoDB and the audit entry was present. |
| Returning intake | Lookup by country-prefixed phone found the customer. Selecting their vehicle filled the correct name, phone, registration and model in the staff form. |
| Return visit | The staff form created self drop-off SRM-WI-858314 with HTTP 201. Both bookings reference the same MongoDB customer and vehicle IDs. |
| Server rejection checks | Blank pickup address and unknown personnel returned 400, drop-off assignment returned 409, and anonymous customer lookup returned 401. |
| Static checks | Web TypeScript check and ESLint on all changed TypeScript files passed. All five existing RBAC tests passed. |

The first synthetic booking reached an old Mongoose model cached in the running development process. It omitted the new fields. Restarting the development server loaded the updated schema. Superseded test booking SRM-BK-803748 was cancelled. The two successful bookings remain in the test database. Temporary login accounts and the synthetic personnel entry were deactivated.

Changed files under apps/web/src include lib/intake.ts, lib/db/models/booking.model.ts, lib/domain-types.ts, lib/services/workshop-data.ts, app/api/bookings/route.ts, app/api/dashboard/bookings/route.ts, app/api/dashboard/bookings/returning-customer/route.ts, components/arrival-fields.tsx, components/public/book-client.tsx, components/dashboard/returning-customer-lookup.tsx and components/dashboard/views/bookings-client.tsx. Updated this document, DATABASE_ARCHITECTURE.md and TESTING_CHECKLIST.md.

Next phase: record pickup progress from assignment through vehicle collection and workshop arrival, with times and staff attribution. The current implementation records the assignment. The earlier Atlas credential rotation still requires independent confirmation.

## Job card parts planning

The job card View dialog searches inventory by barcode, SKU and product name. It displays available and on-hand quantities, rack, selling price and the configured GST rate. Stock reservations live on the job card and a reserved quantity counter lives on each inventory item. MongoDB transactions keep both records consistent when reserving, releasing or issuing. Labour is priced from hours and rate. Customer-supplied lines carry zero price and leave workshop stock untouched. Older inventory records start with zero reserved quantity and can be searched by their existing SKU and name.

Chrome and independent Atlas reads verified synthetic card SRM-JC-2026-093. Two reserved units left five on hand and three available. Issue reduced on-hand stock to three and cleared the reservation. An oversized reservation and duplicate issue returned 409. All three search methods, the labour line and the customer-supplied line passed. Web TypeScript and targeted ESLint passed.

## Repair estimates and approval

Repair estimates snapshot issued and reserved parts, labour and customer-supplied lines at publication. The workshop discount policy applies before configured GST. Staff can publish each revision, share its expiring approval link through WhatsApp, or record an in-person decision with a note. The raw link token is issued at publication and only its digest is stored. Plan changes invalidate the current approval and link. The tracker displays the saved quote and directs customers with a pending estimate to the approval link.

Job card and inventory issue actions both require a reservation covered by the current approved revision. Issuing the reserved quantity, clearing its hold and recording the job card item occur in one MongoDB transaction.

Chrome and Atlas verified synthetic card SRM-JC-2026-094. The test checked discount and GST, WhatsApp link generation, browser approval of the first revision, revoked link access after a plan change, in-person rejection and approval of subsequent revisions, and stock falling from five to three only after approval. Duplicate issue and both unapproved issue paths were rejected. TypeScript and targeted lint passed. External WhatsApp delivery was outside this local test.

## Invoicing and customer balances

Generate a bill from a job card with an approved estimate and a completed quality check. The invoice snapshots actual issued parts, labour, the approved discount and the configured GST. The same job card can have only one invoice, including a draft. Creating or issuing a bill does not change inventory. GST-enabled invoices stay in draft when the workshop GSTIN is missing or fails format and checksum validation. A draft cannot collect payment. An issued invoice supports monochrome A4 print and PDF download, and a time-limited customer link for WhatsApp. Payment and invoice balance updates use a single MongoDB transaction. Customer udhaar is the unpaid balance across issued or overdue invoices.

The Atlas test used SRM-JC-2026-095 and INV-2026-091. Billing before quality check and duplicate generation both returned 409. With no GSTIN, the invoice stayed in draft, and both issue and payment were refused. The same draft was issued after a temporary synthetic GSTIN was configured in the test database. The previous configuration was restored. Chrome opened the A4 view, downloaded a PDF and opened the customer invoice via the WhatsApp link. A tampered link returned 404. A partial payment left ₹1,491.82 in customer udhaar. The final payment cleared it. The database contained one invoice and two payment entries, and stock stayed at three throughout billing and payment. TypeScript passed.

## Inventory and supplier purchases

Inventory can be searched by barcode, SKU or product name. Staff can type or scan into the search field with a keyboard-emulating USB or Bluetooth scanner, or use the camera control on supported browsers. New SKUs start at zero. The stock history page records job card issues, purchase receipts and returns from this phase onward.

The Admin-only supplier purchase page records item quantities, purchase rates and GST with an optional original PDF, JPEG, PNG or WebP up to 5 MB. MongoDB stores the source attachment with the supplier invoice. Confirming receipt adds stock and records history in one transaction. Payments reduce outstanding balances. Purchase returns reduce unreserved stock and produce a credit calculated from the original purchase rate and GST. Existing inventory reservations are protected from returns. Supplier credits and outstanding balances are shown separately.

Synthetic invoice TEST-PUR-F4E5B331 was saved with two products and a PDF. The PDF downloaded byte for byte. The first product had zero stock before receipt, five after confirmed receipt, and three after returning two. The ₹842.50 invoice had a ₹200 payment and a ₹295 return credit, leaving ₹347.50 outstanding. Duplicate receipt, payment and return requests and an excessive return were rejected. Chrome showed the purchase, payment, return and stock history. Simulated keyboard-scanner input found the exact product. TypeScript and targeted ESLint passed. Physical scanners and the camera were not exercised.

## Counter sales

Counter checkout uses the existing inventory, customer, invoice and payment collections without a job card. It validates prices, discounts, GST and unreserved stock on the server. An Admin must explicitly authorize any unpaid balance, which must be linked to a customer. Sale and return request IDs prevent duplicate postings. Stock, invoice and any payment or refund are written in a single MongoDB transaction. Returns preserve the original invoice and reduce its net balance, with tax and discount apportioned to the returned units. The return form records a cash or UPI refund already made and restores stock only if staff mark the goods resellable.

Synthetic invoice INV-2026-092 verified the GSTIN gate, reserved-stock validation, unauthorized-credit rejection, ₹100 UPI and ₹150 cash payments, a return and refund, and a zero final balance. The tested sale posted through the POS API and the return through Chrome. Stock went from five to three on sale and to four after the return. Replaying both requests left one invoice, two receipts, one refund and two stock movements. Chrome verified barcode search, adding items to the cart and full tender calculation. It also opened the invoice and A4 print document, downloaded the PDF and resolved the WhatsApp customer link. Test GSTIN settings were restored. TypeScript, targeted lint and all five RBAC tests passed.


## Build isolation, IPv4 DNS, and auth diagnostics

`apps/web/next.config.js` separates `distDir` between `.next-dev` (development) and `.next` (production). Verified `/` and all 11 `/_next/static/*` CSS/JS assets return `200` before and after `npm --prefix apps/web run build` (`72/72` pages). Added `dns.setDefaultResultOrder('ipv4first')` in `apps/web/src/lib/db/mongodb.ts` and `scripts/db-tool.js`; `/api/health` returned `healthy` (`readyState: 1`) and `node scripts/db-tool.js list-users` pinged MongoDB Atlas successfully. Added `reset-password` with masked terminal input and confirmation prompt to `scripts/db-tool.js`.

## POS counter billing quick actions

Added direct **View / Print / PDF** and **Share on WhatsApp** actions on the completed counter sale confirmation card in `apps/web/src/components/dashboard/views/counter-sale-client.tsx`. TypeScript (`npx tsc --noEmit -p apps/web/tsconfig.json`) passed.

## Daily attendance, payroll, and financial ledgers

Added the following modules (all type-checked with `npx tsc --noEmit -p apps/web/tsconfig.json` passing with exit code `0`):
- **Daily Attendance (`/dashboard/attendance`, `/api/dashboard/attendance`):** `AttendanceModel`, IST 10:00 AM cutoff (`PRESENT` after 10:00 AM IST becomes `HALF_DAY`), one-tap marking and `Mark All Present`, submitted locking, Admin-only edits/backdates with required reason and audit log (`ATTENDANCE_CORRECTION`), missing attendance kept separate from `ABSENT`, date-wise lookup, and monthly summary. Fixed `MechanicModel` filter to `isActive: true`.
- **Employee Payroll (`/dashboard/payroll`, `/api/dashboard/payroll`, Admin-only):** `SalaryProfileModel`, `SalaryAdvanceModel`, `PayrollRunModel`; supports `MONTHLY`/`DAILY_WAGE`, effective-dated revisions, overtime, bonuses/incentives/arrears, configurable absent/half-day deductions, advance ledger and one-time recovery on approval/lock, carry-forward balances, partial/full payments recording `ExpenseModel` (`category: 'salaries'`) only on disbursement (no double-counting), and monochrome A4 payslip View/Print/PDF.
- **Financial Ledgers & Daily Closing (`/dashboard/finance`, `/api/dashboard/finance`, Admin-only):** `DailyClosingModel`; aggregates digital cashbook (`PaymentModel`, `ExpenseModel` excluding `supplier_payment`, `SalaryAdvanceModel` `ISSUE` only, `SupplierPurchaseModel.payments`), daily closing with counted-cash variance, customer udhaar (`totalAmountPaise > paidAmountPaise`), supplier dues, monthly P&L, GST sales/purchase registers, and Excel-compatible UTF-8 BOM CSV exports (`cashbook`, `pnl`, `gst_sales`, `gst_purchase`, `udhaar`, `supplier_dues`).

Next steps: start the dev server outside the sandbox and run end-to-end authenticated browser verification for Attendance (10:00 AM cutoff + Supervisor lock), Payroll (one cycle + payslip), and Finance (daily cashbook closing + CSV exports).

## Branding, customer tracking history, and notification outbox

- **Centralized Branding:** Added `apps/web/src/lib/brand.ts` (`SRM_BRAND` with `+91 9452142157` / `+91 9838346562` `tel:` + `wa.me`), `apps/web/src/components/brand/srm-brand.tsx` (`SrmLogoHorizontal`, `SrmShieldWatermark`), updated defaults in `BusinessSettingsModel` (keeping `gstin` configurable), and applied monochrome logo + 6% shield watermark to `payroll-client.tsx` (payslip), `invoice-document.tsx`, and `repair-estimate-summary.tsx`.
- **Customer Tracking History & Reminders (`/api/track`, `track-client.tsx`):** Added `getServiceIntervalConfig` (configurable by service category/vehicle type) and `getVehicleServiceHistoryAndReminder` strictly filtered by `registrationNumber` + `phonesMatch`. Displayed `Next Service` (`dueDate` + `dueOdometerKm`) on `/track`. Verified unauthorized `POST /api/track` returns `404 RECORD_NOT_FOUND`.
- **WhatsApp & SMS Notification Outbox (`/dashboard/notifications`, `/api/dashboard/notifications`):** Added `NotificationModel` and `notifications.ts` covering `BOOKING_CONFIRMATION`, `PICKUP_UPDATE`, `VEHICLE_RECEIVED`, `REPAIR_APPROVAL`, `VEHICLE_STATUS`, `INVOICE_READY`, and `SERVICE_REMINDER`. Supports configurable official APIs (`WHATSAPP_API_URL`/`TOKEN`, `SMS_API_URL`/`TOKEN`), consent blocking (`CONSENT_BLOCKED`), retries (max 3), delivery logs, free manual WhatsApp `wa.me` fallback, clickable record links, and unread counts. Never marks unsent messages as `DELIVERED`. Verified unauthenticated `GET /api/dashboard/notifications` returns `401` and `npx tsc --noEmit -p apps/web/tsconfig.json` passed (`0`).

## Attendance & payroll E2E verification (Atlas `test` DB)

Executed `node --dns-result-order=ipv4first ...test-attendance-payroll.cjs` against MongoDB Atlas (`2099-01` synthetic dataset, automatically cleaned up):
- `PASS`: IST 10:00 AM cutoff (`10:00` → `PRESENT`, `10:01` → `HALF_DAY`).
- `PASS`: Attendance persisted, locked (`locked: true`), and Admin correction history (`HALF_DAY` → `PRESENT` with reason) verified.
- `PASS`: Payroll calculation (`₹15,000` base + `₹200` OT − `₹2,000` advance recovery = `₹13,200` net), partial payment (`₹5,000`), carry-forward (`₹8,200`), and `expenses` ledger entry (`₹5,000`, `category: 'salaries'`) verified.
- `CLEANUP`: All synthetic `2099-01` records removed.

## Financial ledger reconciliation E2E verification (Atlas `test` DB)

Executed `node --dns-result-order=ipv4first ...test-finance-ledger.cjs` against MongoDB Atlas (`2099-02-15` synthetic dataset, automatically cleaned up):
- `PASS`: Customer udhaar (`₹1,180` invoice − `₹600` cash payment = `₹580` due) & Supplier due (`₹500` purchase − `₹150` UPI payment − `₹100` return credit = `₹250` due).
- `PASS`: No double-counting (`supplier_payment` expense & payroll advance `RECOVERY` excluded).
- `PASS`: Cashbook (`in ₹600`, `out ₹400`, `bank/UPI out ₹350`) & Daily Closing (`opening ₹1,000`, `expected ₹1,200`, `counted ₹1,180`, `variance -₹20`).
- `PASS`: Monthly P&L (`rev ex-GST ₹1,000` − `opEx ₹500` − `net purchases ₹400` = `net ₹100`).
- `CLEANUP`: All synthetic `2099-02` records removed.

## UI review fixes

- **Booking Arrival Time (`/book`):** Updated `TIME_SLOTS` in `packages/config/src/constants.ts` and `book-client.tsx` to start at `10:00 - 11:00` through `17:00 - 18:00` (matching `10:00 AM – 06:30 PM` workshop hours).
- **Staff Login Branding (`/admin/login`, `/supervisor/login`):** Added `SrmLogoHorizontal` to `apps/web/src/components/dashboard/login-form.tsx`.
- **Contact Page (`/contact`):** Replaced pending phone placeholder in `apps/web/src/components/public/contact-client.tsx` with `SRM_BRAND` primary (`+91 9452142157`) and secondary (`+91 9838346562`) `tel:` and `wa.me` links.
- **TypeScript Check:** `npx tsc --noEmit -p apps/web/tsconfig.json` passed (`0`).

## Customer website & booking verification

- Rebuilt `@srm/config` (`npm --prefix packages/config run build`) so `dist/constants.js` matched updated `TIME_SLOTS` (`10:00 - 11:00` through `17:00 - 18:00`, removing `09:00 - 10:00`).
- **Live HTTP verification (`http://localhost:3005`):**
  - `PASS`: `/`, `/services`, `/about`, `/gallery`, `/contact`, `/book`, `/track` all returned `200`.
  - `PASS`: `/contact` includes both `9452142157` and `9838346562` with `tel:` and `wa.me` links.
  - `PASS`: `/book` no longer contains `09:00 - 10:00` and includes `10:00 - 11:00` (`BOOK_NO_9AM_SLOT: true`, `HAS_10AM_SLOT: true`).
  - `PASS`: `POST /api/bookings` invalid input rejected with `400`.
  - `PASS`: `POST /api/track` wrong phone (`SRM-BK-837518`, `0000`) rejected with `404`.

## Phase 25.1 remaining tests (Atlas `test` DB, synthetic cleaned up)

- **Bug Found & Fixed:** `POST /api/bookings` previously accepted Friday bookings (`2026-12-18` returned `201`). Added server-side IST Friday check in `apps/web/src/app/api/bookings/route.ts` returning `400 WORKSHOP_CLOSED_FRIDAY`.
- **Actual Test Results:**
  - `PASS`: Friday booking rejection (`2026-12-18` → `400 WORKSHOP_CLOSED_FRIDAY`).
  - `PASS`: Valid self drop-off booking (`2026-12-19` → `201`, `SRM-BK-360127`).
  - `PASS`: Duplicate booking prevention (re-submit → `409 DUPLICATE_BOOKING`).
  - `PASS`: Valid home pickup booking (`2026-12-20` → `201`, `SRM-BK-686518`).
  - `PASS`: Valid vehicle tracking (`POST /api/track` → `200`, `hasServiceHistory: true`, `hasNextServiceDueKey: true`).
  - `CLEANUP`: Deleted all 3 synthetic test bookings (`UP70ZZ9900`, `UP70ZZ9901`, `UP70ZZ9902`).

## Workshop, inventory & purchase E2E verification (Atlas `test` DB)

Executed `node --dns-result-order=ipv4first ...test-workshop-e2e.cjs` (`2099-04` synthetic dataset, automatically cleaned up):
- `PASS`: Barcode search located exact SKU (`BAR-SYNTH-WS-209904`).
- `PASS`: Stock reservation (`2` reserved, `8` available) and insufficient stock guard (`9` rejected).
- `PASS`: Purchase receipt (`+10`), job card issue (`-2`), and purchase return (`-2`) yielded final stock `6`, reserved `0`.
- `PASS`: Supplier due (`₹1,000` − `₹400` payment − `₹200` return credit = `₹400`).
- `PASS`: Job card lifecycle (`diagnosis` → `quality_check` → `delivered`) verified.
- `CLEANUP`: All synthetic `2099-04` records removed.

## GST billing modes & accounting E2E verification (Atlas `test` DB)

Executed `node --dns-result-order=ipv4first ...test-billing-accounting-e2e.cjs` (`2099-05` synthetic dataset, automatically cleaned up):
- `PASS`: GST Exempt rejects empty reason and accepts valid legal exemption reason.
- `PASS`: GST Inclusive (`REGULAR`, `CGST ₹90 + SGST ₹90 = ₹180`, total `₹1,180`), Insurance Exclusive (`INSURANCE`, inter-state `IGST ₹180`, total `₹1,180`), and Exempt (`₹0` GST + reason, total `₹1,000`) persisted.
- `PASS`: Partial payment (`₹500`) + return credit (`₹236`) → customer balance due `₹444`.
- `PASS`: COGS (`₹200`), gross profit (`₹800`), salary expense (`₹300`), net profit (`₹500`), closing cash (`₹1,200`) verified.
- `CLEANUP`: All synthetic `2099-05` records removed.

## Daily-wage payroll, missing attendance & duplicate payment verification (Atlas `test` DB)

Executed `node --dns-result-order=ipv4first ...test-daily-wage-payroll.cjs` (`2099-06` synthetic dataset, automatically cleaned up):
- `PASS`: Missing attendance (`27`) kept separate from Absent (`1`).
- `PASS`: Daily-wage calculation (`1 Present + 1 Half Day × ₹500 = ₹750`), partial pay `₹500`, remaining `₹250`.
- `PASS`: Duplicate/over-payment guard rejected `₹500` when `₹250` remaining.
- `PASS`: `GET /api/dashboard/payroll` unauthenticated returned `401`.
- `CLEANUP`: All synthetic `2099-06` records removed.

## Production DB & backup verification status

- `PASS`: Confirmed [verify-prod-readonly.js](scripts/verify-prod-readonly.js), [backup-prod-db.js](scripts/backup-prod-db.js), [restore-prod-db.js](scripts/restore-prod-db.js), and [PRODUCTION_DB_SETUP.md](docs/PRODUCTION_DB_SETUP.md) are present.
- `PASS`: Confirmed `1` backup file exists in `scratch/backups/` (gitignored).
- `PASS`: Confirmed AES-256-GCM encryption round-trip and wrong-passphrase tamper rejection.
- `PENDING` (private credentials required): Live read-only check of `shree_ram_motors` collections, indexes, permanent accounts (`shreerammotors.admin@gmail.com`, `shreerammotors.supervisor@gmail.com`), and `0` synthetic accounts requires `PROD_MONGODB_URI` in the user's private shell.

## Next.js 16.5.2 security upgrade & audit

- **Local Rollback Checkpoint:** Committed `chore(checkpoint): pre-Next.js-upgrade baseline` before upgrading dependencies (no `.env.local` or `scratch/backups/` files staged).
- **Upgrades Applied:**
  - Patched `mongodb`/`mongoose` critical advisories via `npm audit fix`.
  - Upgraded `@srm/web` to `next@16.5.2`, `eslint-config-next@16.5.2`, and `eslint@^9` (keeping React 18 compatible).
  - Updated `cookies()` to `await cookies()` in `apps/web/src/app/(public)/layout.tsx` and `apps/web/src/lib/auth/session.ts`.
- **Actual Verification Results:**
  - `npm audit --omit=dev --audit-level=high`: **0 critical** vulnerabilities (`next`, `mongodb`, `mongoose`, and `postcss` advisories cleared). Only `zod <4.6.6` (major breaking bump to `zod@4`) remains.
  - `npx tsc --noEmit -p apps/web/tsconfig.json`: `PASS` (exit code `0`).
  - `npm --prefix apps/web run build` (`Next.js 16.5.2 Turbopack`): `PASS` (exit code `0`, `51/51` static pages + all dynamic APIs & middleware).
  - Non-blocking deprecation warnings noted for future maintenance: React 18 support deprecated in Next 16 (removed in Next 17) and `middleware` convention deprecated in favor of `proxy`.

## Zod 4.6.7 security upgrade & zero production vulnerabilities

- Upgraded `@srm/validation` to `zod@4.6.7` (no `--force` used).
- `npm --prefix packages/validation run build`: `PASS` (exit code `0`, full Zod 4 compatibility).
- `npm audit --omit=dev --audit-level=high`: `PASS` (**`found 0 vulnerabilities`**).
- `npx tsc --noEmit -p apps/web/tsconfig.json`: `PASS` (exit code `0`).
- `npm --prefix apps/web run build` (`Next.js 16.5.2 Turbopack`): `PASS` (exit code `0`, compiled in `5.1s`, `51/51` static pages + all dynamic APIs & middleware).

## Local testing preparation, 19 December 2026

- Inspected the extracted workspace, including all 14 Admin/Supervisor and alias route files. No `.git` metadata is present, so tracked/untracked status cannot be established from this copy.
- Node.js 24.14.0 and npm 11.9.0 satisfy the project manifest. Root `npm ci --no-audit --no-fund` installed 504 packages using the existing lockfile. The restricted network could not resolve the npm registry, but the network-enabled retry succeeded.
- Built `@srm/types`, `@srm/config` and `@srm/validation` in dependency order. `npm run build:web` passed on Next.js 16.5.2, including TypeScript and 51/51 static-generation tasks. The build used temporary loopback public URL settings and disabled demo mode. Existing React 18 and middleware deprecation warnings remain. All five `apps/web/tests/rbac.test.mjs` checks passed.
- Production loopback smoke tests passed for `/`, `/book`, `/admin/login` and `/supervisor/login` (200, with password fields on both login pages), signed-out `/admin` and `/supervisor` (307 to matching login), `/owner/login` and `/manager/login` (307 to canonical login), and unsigned `/api/dashboard/bookings` (401). With a synthetic `.trycloudflare.com` forwarded hostname, `/` returned 200 and the staff login and protected API returned 403. With only a synthetic Cloudflare header and the canonical hostname set to loopback, the staff login returned 200 and the protected API 401, which differs from the header-only checklist expectation. No source change was made for this observation. The temporary server was stopped after the checks.
- Database health returned 503, `not_configured`, `connected: false`, `demoMode: false`. No database credentials or private environment files are present. No database connection, record change, seed, login submission or booking submission was performed.
- The only project file edited in this phase is this progress document. Generated local paths are root/workspace `node_modules`, `packages/{types,config,validation}/dist`, and `apps/web/.next` plus build caches. No source, dependency manifest or lockfile edit was made, and no GitHub operation was performed. The temporary preflight checksum manifest was unavailable from the later sandbox session, so a full before/after checksum comparison could not be completed.

Next steps for local testing:

1. Create the ignored `apps/web/.env.local` using the root `.env.example` as the reference. Set the actual existing Atlas **test** database URI (database name `test`), a new cryptographically random `AUTH_SECRET` of at least 32 characters, `ALLOW_DEMO_MODE=false`, and both `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_APP_URL` to `http://127.0.0.1:3000`. Leave `NODE_ENV` to Next.js. Keep all credentials private. Root `.env.local` is an optional fallback for maintenance scripts; those scripts prefer the web file.
2. Leave `NEXT_PUBLIC_WORKSHOP_GSTIN` unset pending owner tax configuration. Workshop public contact settings and WhatsApp/SMS provider variables are optional for local testing. Do not enable real notification delivery during synthetic tests without a separate authorized setup.
3. From the root, run `npm run build:web` again after supplying the public configuration, then from `apps/web` run `node ../../node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3000` for the built application, or use `dev` in place of `start` for development. Verify `/api/health` returns 200, connected true and demoMode false using the existing Atlas test database.
4. When separately authorized to make synthetic test database changes, use existing synthetic staff credentials or follow `TESTING_CHECKLIST.md` for the complete authenticated and persistence checks. Revisit the Cloudflare header-only checklist discrepancy with the intended hostname configuration.

## Restored local environment and server verification, 19 December 2026

- Verified the restored `apps/web/.env.local` with Next.js environment loading and the MongoDB driver's URI parser. `MONGODB_URI` is populated and non-placeholder, the effective database name is `test` (implicit, without an explicit `/test` path), and the authentication secret meets the application's minimum format and length checks. No secret values were displayed. Demo mode is disabled. No root private environment file or overriding local Next.js environment file was found.
- Confirmed `NEXT_PUBLIC_APP_URL` is `http://localhost:3000`, `PORT` is unset, and the environment file specifies development mode. `NEXT_PUBLIC_SITE_URL` is absent. The public workshop phone, email and address are configured, while the GSTIN and notification API credentials are unset. The local production rebuild and server were given `NODE_ENV=production` and `NEXT_PUBLIC_SITE_URL=http://localhost:3000` in their process environment only, so public URLs remain local without editing the private file.
- Built the restored configuration successfully with Next.js 16.5.2. Compilation, TypeScript, and 51/51 static-generation tasks passed. Started the built application bound to `127.0.0.1:3000`; PID 30412 was independently confirmed listening after the startup command completed. Left the server running. No source file, dependency manifest or environment file was changed.
- Customer `/` and `/book`, Admin `/admin/login` and Supervisor `/supervisor/login` returned HTTP 200, including password fields on both login pages. Signed-out portal pages returned the appropriate 307 login redirects. Unsigned access to `/api/dashboard/bookings` returned 401. Simulated Cloudflare preview hostname requests returned 200 for the customer page and 403 for the staff login and protected API. The `localhost` URL also returned 200.
- Database connectivity remains blocked. Two direct, read-only MongoDB pings failed before authentication, and the application health endpoint returned HTTP 503, `status: error`, `connected: false`, `demoMode: false`. DNS resolved all three configured hosts, but every TLS handshake was rejected with `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR`. The expected test database name was verified from configuration, but actual remote database contents and connectivity could not be confirmed. No database records were modified, and staff login submissions and synthetic booking tests were omitted.
- The only project file intentionally edited for this phase is this progress document. A refreshed `apps/web/.next` bundle was generated. No GitHub operation was performed.

Next steps: confirm that the existing Atlas cluster is active and that Atlas Network Access permits the current development machine's network egress IP, then repeat the authenticated read-only ping and `http://127.0.0.1:3000/api/health`. Require HTTP 200, `connected: true`, `demoMode: false` before database-backed testing. Consider explicitly selecting `/test` in the private URI and adding the local site URL to the private environment file for subsequent launches. No Atlas configuration action or database write was taken in this phase.

## Netlify frontend / Vercel backend deployment preparation, 21 December 2026

- Inspected the extracted workspace and the active `apps/web` route tree, including the Admin/Supervisor and alias routes. Git metadata is absent, so Git tracked/untracked status cannot be determined. Kept the historical workspace manifests and shared packages. Updated `README.md` and `PRODUCTION_DEPLOYMENT_GUIDE.md` to reflect the current website-only architecture and requested staging hosting setup.
- Changed `apps/web/next.config.js`, `apps/web/src/lib/auth/session.ts`, and `apps/web/src/middleware.ts` to support a Netlify frontend with same-origin API rewrites to Vercel and live backend session verification for server-rendered staff pages. Configured exact trusted hosting domains while retaining the Cloudflare customer-only preview restriction. Added `apps/web/vercel.json`, updated root `netlify.toml`, and made `npm run build:web` build the shared packages first. The web build uses supported Next.js Webpack mode after local Turbopack Windows junction and loopback worker failures.
- Inspected the actual private environment with the MongoDB driver's URI parser and Next.js env loader. The configured standard MongoDB URI targets three Atlas hosts using TLS and replica-set options, with `admin` authentication source and effective database `test`. `AUTH_SECRET` passed minimum length validation and demo mode is disabled. Removed the private file's fixed development `NODE_ENV` and added the localhost canonical URL. Updated `.env.example` and `.gitignore`; Netlify receives the shared authentication secret and backend origin, and Vercel alone receives the database URI. No credential values were included in the report. `apps/web/src/lib/db/mongodb.ts` and `scripts/db-tool.js` now suppress potentially sensitive raw connection diagnostics. Removed unused storage status from public-facing `apps/web/src/lib/config.ts`.
- Adjusted the new supplier invoice attachment limit to 4 MiB because Vercel's default function request limit is 4.5 MB including multipart data. Updated `apps/web/src/lib/purchase-types.ts`, `apps/web/src/app/api/dashboard/inventory/purchases/route.ts`, and `apps/web/src/components/dashboard/views/supplier-purchases-client.tsx`. Existing stored attachments use a streamed response. No schema or data migration required.
- Updated the web lint command and ESLint flat configuration for Next.js 16, fixed the barcode callback ref and bookings feedback declaration, and documented the deliberate full navigation in the root error boundary. React 18 effect-based loading recommendations remain lint warnings. The full web lint scan returned zero errors and 31 warnings. All five existing RBAC tests passed. Added `apps/web/tests/verify-split-deployment.mjs` for same-origin API forwarding and remote session revocation using a synthetic backend.
- Atlas authenticated read-only ping failed in both the normal and network-enabled runs. All three hosts rejected TLS with `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR` before user authentication. The URI configuration and test database name are structurally confirmed; cluster identity, credential validity and persistence are unverified. No database schema, indexes, settings, staff or customer records were changed. Real GSTIN and provider delivery credentials remain unset.
- Remaining steps: finish the local build and proxy test, confirm Atlas Network Access and cluster availability from the deployment backend, rotate the Atlas password and authentication secret, then verify Vercel `/api/health` and Netlify `/api/health` return 200 and `connected: true`. Run authenticated portal checks with designated synthetic accounts following `TESTING_CHECKLIST.md`. The deployment guide records host dashboard settings and Vercel's commercial-use restrictions. No cloud deployment, subscription purchase, or production cutover was performed.
- Final verification before cloud configuration: the web TypeScript check passed. The split-host synthetic test passed API GET/POST/PATCH forwarding, query strings, cookies, public and staff login pages, anonymous 401/307 responses, Cloudflare header restriction, authenticated dashboard rendering, and live account revocation. Updated `docs/TESTING_CHECKLIST.md` with these deployment regression checks.
- Final production verification: the supported Webpack build passed, including compilation, Next.js TypeScript validation, 51/51 static-generation tasks, and all registered routes. A temporary production loopback server returned 200 for `/`, `/book`, both staff login pages with password fields; 307 for signed-out `/admin`, `/supervisor` and the two login aliases; 401 for an unsigned dashboard API; and 403 for staff login and dashboard API requests with a synthetic Cloudflare header. `/api/health` returned 503 (`connected: false`, `demoMode: false`); a third independent Atlas ping again failed on all three hosts before authentication. The production dependency audit reported zero known vulnerabilities, and a scan of 141 generated browser assets found neither configured credential value. No database records or schema were modified. Temporary test servers were stopped.
- Code preparation and local split-host verification are complete. Next: restore Atlas connectivity, confirm that the staging connection reaches the intended cluster and verify health from the hosted Vercel backend and Netlify origin. Run the live authenticated and persistence checklist with synthetic accounts before any operational use. The full cloud-hosted split and actual staff account workflow remain unverified. React 18 and middleware deprecation notices and 31 lint warnings remain non-blocking maintenance items.

## Atlas URI update, 22 December 2026

- Updated the ignored `apps/web/.env.local` MongoDB URI to the three Atlas hosts and replica-set options supplied by the owner. Preserved the existing private database username and password, explicitly selected `/test`, kept TLS enabled and retained `authSource=admin`. The MongoDB driver parsed the new URI successfully. No credential values were displayed or committed.
- An authenticated read-only ping failed before authentication. All three Atlas hosts returned `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR`. No database records or schema were changed. Next steps: verify Atlas Network Access for the actual connecting IP and active cluster, then repeat the ping and require `/api/health` to report 200 and `connected: true`. Restart any running application process or redeploy Vercel with the updated private URI to load the change. The Netlify frontend configuration does not need the database URI.


## Authentic workshop photography integration, 23 December 2026

- Processed 12 owner-supplied workshop photographs using `sharp` into 9 deduplicated, privacy-protected, optimized WebP assets in `apps/web/public/images/workshop/` (`workshop-entrance.webp`, `hydraulic-lift-bay.webp`, `workshop-driveway.webp`, `customer-lounge-store.webp`, `service-bay-lift.webp`, `bodywork-repair.webp`, `engine-bay-work.webp`, `customer-parking-yard.webp`, `shaded-service-yard.webp`, 57–140 KB each). Removed duplicate driveway shot and redundant angles, applied natural brightness/contrast/sharpness enhancement, cropped edge UI artifacts/clutter, and blurred all visible vehicle registration plates and identifiable faces.
- Updated `apps/web/src/lib/gallery-data.ts` with all 9 authentic workshop views (`isOwnerSupplied: true`, bilingual titles/alt/captions, and 3 matching categories: `bays`, `facility`, `repairs`).
- Updated `apps/web/src/components/public/gallery-client.tsx` with a responsive gallery grid and a native `<dialog>` fullscreen lightbox preview featuring `ArrowLeft`/`ArrowRight` keyboard navigation, prev/next controls, photo counter, and Escape/backdrop light-dismiss.
- Updated `apps/web/src/components/public/home-client.tsx` (workshop showcase section only, preserving the existing geometric hero design), `apps/web/src/components/public/about-client.tsx` (4-card facility showcase), and `apps/web/src/components/public/contact-client.tsx` (entrance & customer lounge landmark card).
- Database impact: None (static public assets and client components only).
- Verification: `npx tsc --noEmit -p apps/web/tsconfig.json` passed (`0` errors), `npm --prefix apps/web run lint` passed (`0` errors), and `npm run build:web` passed (`51/51` static pages + dynamic routes). No git commit or push performed.
- Next steps: Visually review `/`, `/about`, `/gallery`, and `/contact` in a local browser, then stage and commit changes when ready.


## Single full-stack Netlify deployment switch, 23 December 2026

- Switched from split Netlify frontend / Vercel backend to a single full-stack Netlify Next.js deployment.
- Updated `netlify.toml` (removed `SRM_DEPLOYMENT_TARGET = "frontend"`, kept `NODE_VERSION = "22"`, `ALLOW_DEMO_MODE = "false"`, `command = "npm run build:web"`, `publish = "apps/web/.next"`, `@netlify/plugin-nextjs`).
- Updated `apps/web/next.config.js` (removed `SRM_DEPLOYMENT_TARGET`, `BACKEND_URL` validation, and `/api/:path*` external rewrites so native Next.js API routes serve directly).
- Updated `apps/web/src/lib/auth/session.ts` (removed `SRM_DEPLOYMENT_TARGET === 'frontend'` remote `/api/auth/me` fetch; `getServerSession()` now always validates directly against MongoDB via `getLiveUserAuthState`).
- Updated `apps/web/src/middleware.ts` (removed `BACKEND_URL`, `VERCEL_URL`, and `VERCEL_PROJECT_PRODUCTION_URL` from `TRUSTED_PRODUCTION_HOSTNAMES`, retaining Netlify/site hostnames and Cloudflare preview restriction).
- Updated `.env.example` for single-host Netlify server-side environment variables (`MONGODB_URI`, `AUTH_SECRET`, `ALLOW_DEMO_MODE=false`) and deleted `apps/web/vercel.json`.
- Database impact: None (configuration and auth routing only).
- Verification: `npm run build:web` passed (`51/51` static pages + dynamic APIs & middleware), `apps/web/tests/rbac.test.mjs` passed (`5/5`), and local production server verification passed (`0` errors across all public pages, workshop images, validation APIs, and Admin/Supervisor login/redirect/401 checks). No git commit or push performed.
- Next steps: Set `MONGODB_URI`, `AUTH_SECRET`, `ALLOW_DEMO_MODE=false`, `NEXT_PUBLIC_SITE_URL`, and `NEXT_PUBLIC_APP_URL` in Netlify environment variables, then commit and push when ready.


## Phase 8: Public Website Cinematic Hero Video & Visual Asset Upgrade, 23 December 2026

- Copied supplied hero assets (`srm-hero.mp4`, `01-service-lift.webp`, `02-workshop-aerial.webp`, `03-driveway.webp`) into `apps/web/public/images/hero/` and 9 service card images (`srv-gen-01.webp`..`srv-rep-09.webp`) into `apps/web/public/images/services/` while preserving all genuine workshop photos in `apps/web/public/images/workshop/` and keeping `reference/workshop` and `preview.html` outside the deployed site.
- Applied `catalog.patch` to `apps/web/src/lib/i18n/public-translations.ts` (all 9 services mapped to `/images/services/srv-*.webp` with bilingual alt text) and `workshop.patch` across `apps/web/src/app/globals.css`, `apps/web/src/components/public/about-client.tsx`, `apps/web/src/components/public/contact-client.tsx`, `apps/web/src/components/public/gallery-client.tsx`, and `apps/web/src/components/public/home-client.tsx` (`data-srm-photo` crop/tone styling).
- Replaced the hero section in `apps/web/src/components/public/home-client.tsx` with the full-width cinematic hero video (`/images/hero/srm-hero.mp4`, `width={1920}`, `height={1080}`, muted looping inline autoplay, `01-service-lift.webp` immediate poster, Play/Pause control, and selectable manual fallback views `Service Lift`, `Aerial Bay`, `Driveway`) framed with a desktop left-to-right navy gradient keeping the car clearly visible on the right, 16:9 media cleanly stacked above text on mobile, and automatic video skipping for `prefers-reduced-motion: reduce`, `Save-Data`, or `2g`/`slow-2g` connections. Harmonized homepage sections to the navy (`#10243A`), white (`#FFFFFF`/`#F5F6F8`), and orange (`#EA580C`) palette while preserving bilingual EN/HI copy, booking/tracking CTAs, genuine workshop gallery strip, and ERP routes.
- Database impact: None (static public assets, CSS, translations, and public client components only).
- Verification: `npx.cmd tsc -p apps/web/tsconfig.json --noEmit` passed (`0` errors); `npm run build:web` passed (`51/51` static pages + dynamic/API routes); HTTP checks confirmed `200 OK` on `/`, `/services`, `/about`, `/contact`, `/gallery`, `/book`, `/track`, and all hero/service/workshop media files; headless Chrome verification at `1440x900` and `360x800` in English and Hindi confirmed `0` console errors, `0` failed requests, no horizontal overflow (`scrollWidth <= innerWidth`), Play/Pause and fallback toggling, mobile 16:9 video above `<h1>`, reduced-motion video skip, and genuine-only `/gallery` images (`/images/workshop/*.webp`). Note: `chrome_devtools` MCP could not connect directly because remote debugging (`chrome://inspect/#remote-debugging`) was not active in the user's running Chrome instance, so visual verification was completed via automated headless Chrome (`--headless=new`).
- Blockers: None for the public upgrade. Production commit/push and deployment remain intentionally held.
- Next steps: Review the live local preview at `http://localhost:3000`, stage and commit verified changes when ready (excluding `.env.local` and temporary scratch previews).


## Validation Hardening Across Public, Admin & Supervisor Forms, 23 December 2026

- Added canonical shared validation helpers (`packages/validation/src/form-validators.ts`, `packages/validation/src/helpers.ts`, `packages/validation/src/index.ts`, re-exported via `apps/web/src/lib/validation.ts`) enforcing Indian 10-digit mobile numbers (`6–9` prefix, `+91`/`91`/`0` normalization), meaningful Unicode names/labels (supporting English and Hindi Devanagari while rejecting whitespace-only and numeric-only strings), Indian State/UT and Bharat (`BH`) series vehicle registrations (`^\d{2}BH\d{4}[A-Z]{1,2}$`), email format, IST calendar & non-past booking dates (with Friday block for online self-bookings), integer quantities/odometer/year ranges, non-negative/positive rupee amounts & working hours, GSTIN format, and discount caps (negative, `> 100%`, and Supervisor policy thresholds).
- Enforced server-side validation before database writes across public routes (`apps/web/src/app/api/bookings/route.ts`, `apps/web/src/lib/intake.ts`, `apps/web/src/app/api/auth/login/route.ts`, `apps/web/src/app/api/customers/route.ts`, `apps/web/src/app/api/vehicles/route.ts`), dashboard routes (`apps/web/src/app/api/dashboard/{bookings,customers,vehicles,job-cards,job-cards/estimate,inventory,payments,expenses,users,mechanics,settings}/route.ts`), and services (`apps/web/src/lib/services/{workshop-data,workshop-store,purchases}.ts`).
- Upgraded client-side forms with inline field-specific error reporting, `noValidate` + first-invalid focus management, blur/change clearing, and bilingual EN/HI messages where supported (`arrival-fields.tsx`, `book-client.tsx`, `contact-client.tsx`, `track-client.tsx`, `login-form.tsx`, `bookings-client.tsx`, `customers-client.tsx`, `vehicles-client.tsx`, `job-cards-client.tsx`, `job-card-parts-planner.tsx`, `job-card-estimate.tsx`, `inventory-client.tsx`, `supplier-purchases-client.tsx`, `counter-sale-client.tsx`, `counter-return-form.tsx`, `invoices-client.tsx`, `payments-client.tsx`, `expenses-client.tsx`, `team-client.tsx`, `settings-client.tsx`, `payroll-client.tsx`).
- Database impact: None (validation rules only; zero production data modified).
- Verification: `node apps/web/tests/validation.test.mjs` passed; `node apps/web/tests/rbac.test.mjs` passed (`5/5`); `npx.cmd tsc -p apps/web/tsconfig.json --noEmit` passed (`0` errors); `npm run build:web` passed (`51/51` static pages + dynamic/API routes); live `127.0.0.1:3000` invalid API boundary checks returned `400` before DB writes; headless Chrome inline error & focus checks passed on `/book` (EN & HI), `/contact`, and `/admin/login`; ephemeral Demo Mode round-trips verified valid & invalid submissions for `/api/bookings` (with `22 BH 1234 AA` BH-series & Devanagari name), customers, vehicles, inventory, expenses, settings, users, and mechanics with zero MongoDB writes.
- Blockers: None. Production push and deployment remain intentionally held.
- Next steps: Review, stage, and commit verified changes when ready (excluding `.env.local` and temporary scratch scripts).


## Public Contact Actions Routing Update, 23 December 2026

- Added Manager Nilesh (`+91 8810439680`) in centralized brand configuration (`apps/web/src/lib/brand.ts`) while keeping both owner numbers (`+91 9452142157` and `+91 9838346562`) unchanged.
- Updated `WORKSHOP_CONFIG` in `apps/web/src/lib/config.ts` so all public Call Now links (including the mobile sticky bar, desktop header, footer, `/`, `/services`, `/book`, `/track`, and `/contact`) route to `tel:+918810439680` and all public WhatsApp enquiry links route to `https://wa.me/918810439680` with the existing English and Hindi prefilled messages.
- Updated `apps/web/src/components/public/contact-client.tsx` so Manager Nilesh (`+91 8810439680`) and both owner contact numbers (`+91 9452142157`, `+91 9838346562`) remain visibly displayed together in Contact Details.
- Database impact: None (static configuration and public contact display only). ERP, customer invoice sharing, and estimate sharing were left untouched.
- Verification: `npx.cmd tsc -p apps/web/tsconfig.json --noEmit` passed (`0` errors); `npm run build:web` passed (`51/51` static pages + dynamic/API routes); live HTTP checks on `http://127.0.0.1:3000` confirmed `tel:+918810439680` and `https://wa.me/918810439680?text=...` across `/`, `/services`, `/book`, `/track`, and `/contact` in both English and Hindi, with both owner numbers confirmed visible on `/contact`. No push or deploy performed.


## Hero Floating Control Bar Removal, 24 December 2026

- Updated `apps/web/src/components/public/home-client.tsx` to remove the entire floating hero control bar (`Pause`, `Video`, `Service Lift`, `Aerial Bay`, `Driveway`) along with its unused state, handlers, imports, and `HERO_FALLBACK_VIEWS` array.
- Kept automatic muted looping inline playback of `/images/hero/srm-hero.mp4`, the `01-service-lift.webp` poster and error/reduced-motion image fallback (`prefers-reduced-motion: reduce`, `Save-Data`, `slow-2g`/`2g`).
- Retained a separate unobtrusive, accessible circular pause/play icon button (`h-9 w-9`, bottom-right of hero media container, bilingual `aria-label`/`title`, `focus-visible:ring-2`) that toggles background video playback.
- Database impact: None (client UI only).
- Verification: `npx.cmd tsc -p apps/web/tsconfig.json --noEmit` passed (`0` errors); `npm run build:web` passed (`51/51` static pages + dynamic/API routes); headless Chrome verification on `http://127.0.0.1:3000/` confirmed the old control bar is completely removed, automatic muted looping playback (`readyState: 4`), working pause/play toggle with updated `aria-label`, no horizontal overflow on desktop (`1440x900`, `scrollWidth: 1434`) or mobile (`360x800`, `scrollWidth: 360`), mobile video cleanly stacked above `<h1>` (`mediaBottom: 268`, `h1Top: 365`), and `prefers-reduced-motion: reduce` skipping `<video>` in favor of `01-service-lift.webp`. No push or deploy performed.


## Customer Review & Feedback System, 24 December 2026

- **Database & Models:** Added `CustomerFeedbackModel` (`apps/web/src/lib/db/models/feedback.model.ts`, exported in `models/index.ts`) with a unique `jobCardId` index enforcing strictly one submission per delivered job card, 5 category ratings (`overallRating`, `serviceQualityRating`, `staffBehaviourRating`, `pricingRating`, `deliveryRating`), `publicConsent` + `adminApprovedForPublic`, `isLowRatingAlert`, and complaint resolution fields (`resolutionStatus`, `resolutionNotes`, `resolvedBy`, `resolvedAt`). Added `feedbackTokenDigest` / `feedbackTokenExpiresAt` / `feedbackTokenIssuedAt` to `JobCardModel`, `googleReviewUrl` to `BusinessSettingsModel`, and `LOW_RATING_FEEDBACK` to `NotificationModel`.
- **RBAC & Validation:** Added `FEEDBACK_MANAGE` to `ADMIN_ONLY_PERMISSIONS` and `/dashboard/feedback` to `ADMIN_ONLY_ROUTES` in `apps/web/src/lib/auth/permissions.ts`. Added `validateStarRating` and `validateGoogleReviewUrl` to `packages/validation/src/form-validators.ts` and rebuilt `@srm/validation`.
- **Services & APIs:** Implemented `apps/web/src/lib/services/feedback.ts`, `apps/web/src/app/api/feedback-access/route.ts` (rate-limited token read + bilingual server-validated submission + Admin-only `LOW_RATING_FEEDBACK` alert for `overallRating <= 3`), `apps/web/src/app/api/testimonials/route.ts` (only consented + Admin-approved public testimonials with first-name/initial & car model only), `apps/web/src/app/api/dashboard/feedback/link/route.ts` (delivered job card link generator for Admin & authorized Supervisors), and `apps/web/src/app/api/dashboard/feedback/route.ts` (strictly Admin-only dashboard list, customer history, complaint resolution, and testimonial approval). Updated `apps/web/src/app/api/dashboard/settings/route.ts` and `apps/web/src/lib/services/workshop-store.ts` for `googleReviewUrl`, and `apps/web/src/lib/services/workshop-data.ts` (`getInvoiceDetail`) for `jobCardId` / `jobCardStatus` / `feedbackSubmitted`.
- **UI & Sharing:** Added bilingual mobile-friendly `/feedback` page (`apps/web/src/app/(public)/feedback/page.tsx`, `apps/web/src/components/public/feedback-client.tsx`) showing the configurable Google Review link equally to all customers after submission; added consented+approved testimonials section to `apps/web/src/components/public/home-client.tsx`; added WhatsApp feedback link sharing alongside invoice sharing in `apps/web/src/components/dashboard/views/invoices-client.tsx` and on delivered job cards in `apps/web/src/components/dashboard/views/job-cards-client.tsx`; added Admin feedback dashboard (`apps/web/src/app/dashboard/feedback/page.tsx`, `apps/web/src/components/dashboard/views/feedback-client.tsx`, `apps/web/src/app/admin/[section]/page.tsx`, `apps/web/src/components/layout/dashboard-sidebar.tsx`) and `googleReviewUrl` setting in `apps/web/src/components/dashboard/views/settings-client.tsx`.
- **Database impact:** New `customerfeedbacks` collection schema/indexes and optional fields on `jobcards` and `businesssettings`; zero production records modified.
- **Verification:** `node apps/web/tests/validation.test.mjs` passed; `node apps/web/tests/rbac.test.mjs` passed (`5/5`); `npx.cmd tsc -p apps/web/tsconfig.json --noEmit` passed (`0` errors); `npm run build:web` passed (`55/55` static pages + dynamic/API routes); live server checks confirmed `200` on `/feedback`, `307` login redirect on `/dashboard/feedback`, `401` on unauthenticated `/api/dashboard/feedback` (`GET`/`PATCH`) and `/api/dashboard/feedback/link`, `400 VALIDATION_FAILED` in English and Hindi on invalid ratings/whitespace comments/short tokens, and clean desktop (`1440x900`) & mobile (`360x800`) rendering on `/feedback`.
- **Blockers:** Atlas DNS is unreachable from this local sandboxed network (`MongoDB connection failed (dns)`), so live MongoDB write/submission round-trips were not executed against the production database.
- **Next steps:** Configure `googleReviewUrl` in Admin Settings (`/dashboard/settings`) when connected to MongoDB, verify a full end-to-end submission on a synthetic delivered job card in the test database, then commit and push when ready.


## MongoDB DNS Diagnosis & Isolated Full-Workflow E2E Verification, 24 December 2026

- **DNS Root Cause & Fix:** Diagnosed why Next.js production server (`next start`) failed with `querySrv ECONNREFUSED` on Windows/Node 24 even with `dns.setServers(['1.1.1.1', '8.8.8.8'])` at module load: Node c-ares defaulted to `['127.0.0.1']` and `mongodb` uses `dns.promises.resolve(address, 'SRV')`, while `apps/web/src/lib/db/mongodb.ts` did not update `dns.promises.setServers` or re-apply inside `connectToDatabase()`. Updated `ensureDnsWorkaround()` in `apps/web/src/lib/db/mongodb.ts` to conditionally configure both `dns.setServers` and `dns.promises.setServers` to `['1.1.1.1', '8.8.8.8']` whenever OS DNS servers are empty or loopback-only (`127.0.0.1`/`::1`), invoke it inside `connectToDatabase()`, and log safe non-secret DNS metadata (`errorName`, `errorCode`, `syscall`, `dnsServers`, `promisesDnsServers`). Verified `next start` `/api/health` returned `200 healthy` (`connected: true`, `readyState: 1`).
- **Database Impact:** Zero changes to `shree_ram_motors` production data or `apps/web/.env.local`. All E2E persistence tests executed against an isolated temporary Atlas database (`srm_e2e_test`), which was dropped immediately after verification (`0` collections remaining).
- **Verification Results:**
  - `node apps/web/tests/validation.test.mjs`: PASS.
  - `node apps/web/tests/rbac.test.mjs`: PASS (`5/5`).
  - `npx.cmd tsc -p apps/web/tsconfig.json --noEmit`: PASS (`0` errors).
  - `npm --prefix apps/web run build`: PASS (`55/55` static pages + dynamic/API routes).
  - Isolated E2E suite on `srm_e2e_test`: **12/12 PASS** — Atlas DNS health (`200`), Admin & Supervisor login, RBAC & redaction (`403` on Admin routes, `costPricePaise` & `adminSummary` stripped for Supervisor), public booking validations (blank pickup, numeric name, invalid phone/plate, Friday), BH-plate home-pickup booking (`SRM-BK-994431`), linked job card (`hasCustomerLink`/`hasVehicleLink`, reserve 2 parts, `₹1,200` labour, pre-approval issue `409` block), estimate publish + customer token approval + stock issue (`10 -> 8`) + `QUALITY_CHECK` -> `COMPLETED` delivery, invoice (`INV-E2E-090`, `₹2,478.00` incl. `18%` GST & `₹100` discount) + partial & full payment (`udhaar ₹1,478 -> ₹0`), customer history & Admin profitability (`₹1,500.00` gross profit), feedback non-delivered guard (`409`) + tampered/expired link rejection (`404`) + equal Google Review URL, 2★ submission + duplicate `409` block + Admin-only `LOW_RATING_FEEDBACK` alert, and complaint resolution + consent-gated (`409` without consent) masked public testimonial (`Priya V.`, phone/plate omitted).
  - **Scope Notes / Untested in this run:** Counter POS checkout/returns, supplier purchase attachments, and payroll/attendance E2E were covered in prior runs and not re-executed here; local browser UI click-through of `/dashboard/feedback` modal interactions was verified via API + page render rather than interactive authenticated Chrome clicks.
- **Blockers:** None for code; running live DB operations from this environment requires network access (`BypassSandbox: true`) because the standard sandbox blocks external DNS (`1.1.1.1`/`8.8.8.8` timeout). No commit, push, or deploy performed.


## Part-2 Isolated E2E & Browser UI Verification, 24 December 2026

- Executed `run-part2-e2e.mjs` against isolated synthetic database `srm_e2e_test` (`next start` on `127.0.0.1:3009`) and headless Chrome, then dropped `srm_e2e_test` (`0` collections remaining). Zero production data modified and zero external WhatsApp/SMS messages sent.
- **Verification Results (8/8 PASS):**
  - **Walk-In, Multi-Vehicle, Estimate Rejection & Reservation Release:** Created walk-in customer with 2 vehicles (`UP70AA1111`, `24BH2222AB`), verified `POST /api/dashboard/bookings/returning-customer` returned both vehicles, verified manual reservation release (`2 → 0`) and estimate rejection auto-release (`3 → 0`) keeping on-hand stock intact (`10`).
  - **Direct Job Card Purchase:** Purchased & registered unknown barcode `8909998887776` (`E2E-BRK-02`, qty `4`, reserved `2`) inside a Job Card with idempotent replay protection.
  - **Supplier Purchase & PDF Attachment:** Blocked Supervisor (`403`), uploaded multipart PDF bill (`SUP-E2E-101`), downloaded attachment byte-for-byte (`Buffer.compare === 0`), confirmed goods receipt (`10 → 15`), recorded ₹500 UPI payment and 1-unit return (`15 → 14`, ₹916 balance).
  - **Counter Sales & Returns:** Blocked Supervisor credit override (`403`), posted credit counter sale (`14 → 13`, ₹590 incl. GST, ₹200 paid), verified UUID idempotent replay (`200 replayed: true`) and payload-mismatch `409`, blocked Supervisor return (`403`), and processed Admin restocking return (`13 → 14`, ₹200 cash refund).
  - **Attendance & Payroll:** Verified `applyIstCutoffRule` (`10:00 IST → PRESENT`, `10:01 IST → HALF_DAY`), live attendance lock (`locked: true`), Supervisor edit/backdate rejection (`403`), Admin correction requiring reason + `ATTENDANCE_CORRECTION` audit log, Supervisor payroll block (`403`), and full `DAILY_WAGE` + OT + advance recovery + lock + partial disbursement (`₹300` `salaries` expense, `₹200` carry-forward, overpayment rejected `400`).
  - **WhatsApp Fallback:** Verified `mockMode: true` generated `MANUAL_READY` `https://wa.me/...` fallback link without external send, and `consentGiven: false` produced `CONSENT_BLOCKED`.
  - **Chrome UI — Barcode, Estimate QR SVG & PDF Download:** Searched `#jc-part-search` by barcode `8901234567890`, verified camera modal fallback (`Camera unavailable...`), published estimate revision in UI, verified `https://wa.me/...` approval link + Estimate QR code (`699` `<svg><rect>` modules), and downloaded real PDF (`297,263` bytes, `%PDF-` header).
  - **Chrome UI — Authenticated Feedback Dashboard & Homepage:** Logged into `/admin/login`, filtered `/dashboard/feedback` to `≤ 3★`, inspected customer history, resolved 2★ complaint (`Resolved`), approved consented 5★ review (`Published`), and confirmed masked testimonial (`Ananya G.`) rendered on `/` without leaking phone or registration number.
- **Untested Scope:** Physical USB/webcam barcode hardware capture against a live camera device (verified UI camera error fallback + keyboard/input scan path) and live external WhatsApp Business API webhook delivery (intentionally avoided; safe `wa.me` fallback tested instead). No commit, push, or deploy performed.


## Defensive Security, Performance & Responsive UI Review, 24 December 2026

- **Confirmed Issues Fixed:**
  - `apps/web/src/middleware.ts`: Allowlisted public customer `POST /api/feedback-access` and `GET /api/testimonials` in `isBlockedOnPreviewTunnel` so customer feedback links and approved homepage testimonials function on Cloudflare preview links while keeping `/admin`, `/supervisor`, `/dashboard`, `/api/dashboard/*`, and `/api/auth/*` blocked (`403`).
  - `apps/web/src/lib/auth/permissions.ts`: Added `/dashboard/finance`, `/dashboard/payroll`, and `/dashboard/inventory/purchases` to `ADMIN_ONLY_ROUTES` for Edge middleware defense-in-depth (and added assertions to `apps/web/tests/rbac.test.mjs`).
  - `apps/web/src/app/api/dashboard/finance/route.ts` & `apps/web/src/app/api/dashboard/payroll/route.ts`: Enforced explicit `PERMISSIONS.FINANCE_PROFITABILITY_READ` and `PERMISSIONS.STAFF_SALARIES_MANAGE` checks alongside `['OWNER']`, and added spreadsheet formula-injection escaping (`^[=+\-@\t\r]`) in `finance/route.ts` CSV exports.
  - `apps/web/src/components/dashboard/views/feedback-client.tsx`: Fixed horizontal overflow (`1539px > 1440px`) on `/dashboard/feedback` at `1440px` caused by dual `<Input type="date">` controls in a narrow `sm:col-span-2` track by updating the responsive `FilterBar` tracks (`lg:col-span-3` + `min-w-0`).
- **Verification Results:**
  - `node apps/web/tests/validation.test.mjs`: PASS.
  - `node apps/web/tests/rbac.test.mjs`: PASS (`5/5`).
  - `npx.cmd tsc -p apps/web/tsconfig.json --noEmit`: PASS (`0` errors).
  - `npm run build:web`: PASS (`55/55` static pages + dynamic/API routes).
  - Isolated final audit (`run-final-audit.mjs` on `srm_e2e_test`, dropped to `0` collections after completion): **8/8 PASS** — `134` `.next/static` assets scanned (`0` secret/URI/host leaks), `ALLOW_DEMO_MODE=true` ignored when `NODE_ENV=production`, `HttpOnly`/`SameSite=Lax` cookie + expired/tampered HMAC rejection (`401`/`307`) + live deactivation revocation + logout `Max-Age=0`, Supervisor `403`/`307` across all Admin endpoints/pages, CSV formula escape, Cloudflare preview isolation, Estimate/Invoice/Feedback link expiry (`404`) + tamper rejection + `noindex` + `429` rate limit, public website across `360px`/`768px`/`1440px` (`0` overflow, `0` broken images, video `readyState >= 2`, load `61ms–194ms`), 7 Admin routes & 4 Supervisor routes across `360px`/`768px`/`1440px` (`0` overflow), and `0` console errors / uncaught exceptions / `5xx` responses.
  - **Untested Scope:** Multi-instance distributed rate limiting (rate limiter uses single-process memory) and multi-device/Safari TLS client behavior (verified on Chromium/Windows). No production data modified; no commit, push, or deploy performed.



