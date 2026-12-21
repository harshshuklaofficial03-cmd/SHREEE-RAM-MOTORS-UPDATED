# Project Audit — Shree Ram Motors (Phase 1)

**Audit Date:** 2026-12-08  
**Git Checkpoint:** Branch `checkpoint-pre-phase-1` / Tag `pre-phase-1-audit` (commit `4b0fb5b`)  
**Target Business:** Shree Ram Motors, 24, Phaphamau, Prayagraj Pratapgarh Road, Shantipuram, Prayagraj, UP - 211013  
**Scope Constraint:** Strictly website-only platform (`apps/web`), MongoDB + Mongoose primary database, no separate mechanic login (mechanics managed internally by Supervisor).

---

## 1. Repository & Stack Inventory

### 1.1 Workspace Structure
- **Primary Web Application (`apps/web`, `@srm/web`):**
  - Framework: Next.js `^14.2.15` (running `14.2.35`), React `^18.3.1`, TypeScript `^5.7.0`, Tailwind CSS `^3.4.14`.
  - Database ODM: Mongoose `^9.11.2`.
  - UI Helpers: `lucide-react`, `clsx`, `tailwind-merge`.
- **Shared Packages (`packages/`):**
  - `packages/types` (`@srm/types`): Enums (`UserRole`, `BookingStatus`, `JobCardStatus`, `PaymentStatus`, `InvoiceStatus`, `FuelType`, `StockLevel`, `ServiceCategory`), domain interfaces (`models.ts`), API wrapper types (`api.ts`).
  - `packages/config` (`@srm/config`): Brand design tokens (`theme.ts`), business constants (`TIME_SLOTS`, `GST_RATE`, `BUSINESS_HOURS`, `formatCurrency` in `constants.ts`).
  - `packages/validation` (`@srm/validation`): Zod schemas (`auth.ts`, `booking.ts`, `vehicle.ts`) and helpers (`indianPhoneSchema`, `normalizePhone`, `vehicleRegistrationSchema`).
- **Legacy / Unused Monorepo Scaffolds (`apps/`):**
  - `apps/mobile/package.json` (React Native / Expo placeholder — **out of scope** for website-only requirement).
  - `apps/owner-dashboard/package.json` (placeholder `echo` scripts — **superseded** by `apps/web/src/app/dashboard`).
  - `apps/supervisor-dashboard/package.json` (placeholder `echo` scripts — **superseded** by `apps/web/src/app/dashboard`).
- **Tooling & Scripts:**
  - `turbo.json` orchestrates `build`, `dev`, `lint`, `typecheck`, `clean`.
  - `scripts/db-tool.js` provides MongoDB Atlas/local connectivity tests, user seeding (`OWNER` and `SUPERVISOR`), and CRUD verification.
  - `scratch/verify-site.js` and `scratch/test-urls.js` are ad-hoc Node HTTP verification scripts (not automated test suites).

### 1.2 Routes & API Surface (`apps/web/src/app/`)
- **Public Routes (`(public)/`):**
  - `/` — Landing page (hero, workshop operational card, 4 featured services, 4 gallery previews, standards, 4-step process, Prayagraj location block, CTA).
  - `/services` — 6 static service packages with category filter pills, hash navigation (`#brakes`, etc.), and FAQ.
  - `/about` — Workshop story, mission/vision, equipment cards, verified Justdial profile block.
  - `/gallery` — 8 Unsplash benchmark photos with category filters and lightbox modal.
  - `/contact` — Workshop address/hours/WhatsApp/map card + inquiry form.
  - `/book` — Online service booking form (`POST /api/bookings` + `localStorage` demo fallback).
- **Dashboard Routes (`dashboard/`):**
  - `/dashboard/login` — Staff login UI (`OWNER` / `SUPERVISOR` tabs).
  - `/dashboard` — Workshop overview KPIs, Owner financial summary card, hardcoded 4-bay status, recent bookings table.
  - `/dashboard/bookings` — Booking table, search/status filter, detail modal, manual booking modal.
  - `/dashboard/customers` — Customer table, search, profile modal, add modal.
  - `/dashboard/vehicles` — Vehicle table, search/fuel filter, detail modal, add modal.
  - `/dashboard/job-cards` — Job card table, search/status filter, inspection modal (parts + labor + 18% GST calculation), create modal.
  - `/dashboard/inventory` — Inventory SKU table, low-stock alert banner, category filter, add modal.
  - `/dashboard/invoices` — Invoices table, printable modal with CGST/SGST breakdown, "Mark as Paid" button.
  - `/dashboard/payments` — Payments ledger table, method breakdown KPIs, record payment modal.
  - `/dashboard/expenses` — Expenses table, category KPIs, record expense modal.
  - `/dashboard/reports` — Revenue/margin/inventory KPIs, category distribution bars, export buttons.
- **API Route Handlers (`api/`):**
  - `GET /api/health` — Checks `isMongoConfigured()` and `connectToDatabase()`.
  - `POST /api/auth/login` — Authenticates `UserModel` (`scrypt` + HMAC-SHA256 cookie `srm_session`).
  - `POST /api/auth/logout` — Clears `srm_session` cookie.
  - `GET /api/auth/me` — Returns decoded session payload from cookie.
  - `POST /api/bookings`, `GET /api/bookings` — Public booking creation (with Customer/Vehicle upsert when DB configured) + protected staff listing.
  - `GET /api/bookings/[id]`, `PATCH /api/bookings/[id]` — Protected booking detail and status/notes update.
  - `GET /api/customers`, `POST /api/customers` — Protected customer search/list and creation.
  - `GET /api/vehicles`, `POST /api/vehicles` — Protected vehicle search/list and creation.

### 1.3 Database & Authentication Architecture
- **Database (`apps/web/src/lib/db/`):**
  - `mongodb.ts` implements global-cached Mongoose connection (`bufferCommands: false`, `maxPoolSize: 10`).
  - 10 Mongoose models exist in `apps/web/src/lib/db/models/`: `UserModel`, `CustomerModel`, `VehicleModel`, `BookingModel`, `JobCardModel`, `EstimateModel`, `InventoryItemModel`, `InvoiceModel`, `PaymentModel`, `ExpenseModel`.
  - **Current Environment Status:** `MONGODB_URI` is currently empty in `.env.local` and `apps/web/.env.local`; the app runs in fallback demo/mock mode.
- **Auth (`apps/web/src/lib/auth/`):**
  - `password.ts` uses Node `crypto.scrypt` with 16-byte random salt and `crypto.timingSafeEqual`.
  - `token.ts` signs and verifies base64url payloads with HMAC-SHA256 (`AUTH_SECRET`, 7-day expiry).
  - `session.ts` reads `srm_session` HttpOnly cookie and provides `requireAuth(allowedRoles)`.

---

## 2. Feature Matrix: Working, Incomplete, Broken, Missing

| Feature / Module | Status | Findings |
| --- | --- | --- |
| Public marketing pages (`/`, `/services`, `/about`, `/gallery`) | **Working (with UI/copy issues)** | Renders cleanly, responsive layout, Next.js `Image` optimization configured; however exposes raw placeholder/developer text (`[Owner Phone Needed...]`, `[Configurable GSTIN...]`, Justdial copyright banner, drop-in folder path). |
| Online Service Booking (`/book` + `/api/bookings`) | **Working (partially wired)** | Calls `POST /api/bookings` and persists to `localStorage` (`srm_bookings`) for demo dashboard visibility. Does not validate Indian holiday/closed day (Friday) or slot capacity. |
| Contact Inquiry Form (`/contact`) | **Broken / Stub** | `handleSubmit` only flips local `submitted = true` state; does not call any backend API or persist inquiries. |
| Staff Authentication & RBAC (`/dashboard/login`, `RoleContext`) | **Broken / Bypassed** | `/dashboard/login` never calls `POST /api/auth/login` or verifies passwords; it only stores `srm_dashboard_role` in `localStorage`. `DashboardHeader` lets any user toggle between `OWNER` and `SUPERVISOR` client-side. No middleware or server guard protects `/dashboard/*`. "Sign Out" does not call `POST /api/auth/logout`. |
| Dashboard Overview (`/dashboard`) | **Incomplete (Mock-only)** | Reads static `INITIAL_*` constants from `mock-data.ts`; 4-bay status cards are hardcoded JSX; `View` link passes `?id=` which `/dashboard/bookings` ignores. |
| Bookings Management (`/dashboard/bookings`) | **Incomplete (Local state only)** | Reads `srm_bookings` from `localStorage` on mount, but status changes and manually created bookings stay in React state only (never persisted to `localStorage` or `/api/bookings`). |
| Customers & Vehicles (`/dashboard/customers`, `/dashboard/vehicles`) | **Incomplete (API exists, UI disconnected)** | Backend `GET/POST /api/customers` and `/api/vehicles` exist, but UI pages use static `INITIAL_CUSTOMERS` / `INITIAL_VEHICLES` in React state with no API calls and no edit/delete/history detail. |
| Digital Job Cards (`/dashboard/job-cards`) | **Incomplete (Model exists, no API/CRUD)** | `JobCardModel` exists in Mongoose, but there is no `/api/job-cards` route. UI cannot edit items, add parts from inventory, deduct stock, assign internal mechanic name/bay notes, or convert to Estimate/Invoice. |
| Repair Estimates & Customer Approvals | **Missing (UI & API)** | `EstimateModel` exists in Mongoose, but there are no `/api/estimates` routes, no UI to create/send estimates, and no customer approval link/portal. |
| Customer Vehicle Service Tracking | **Missing** | No public `/track` page or `/api/track` lookup (by booking code / vehicle registration + phone) for customers to check live job card status, approve estimates, and view invoices. |
| Inventory & Spare Parts (`/dashboard/inventory`) | **Incomplete (Model exists, no API)** | `InventoryItemModel` exists (with pre-save `stockLevel` hook), but no `/api/inventory` routes exist, and UI cannot adjust stock, edit SKUs, or link consumption to job cards. |
| Billing & Payment Records (`/dashboard/invoices`, `/dashboard/payments`) | **Incomplete (Models exist, no API)** | `InvoiceModel` and `PaymentModel` exist, but no `/api/invoices` or `/api/payments` routes exist. Creating/paying invoices does not sync across invoices, payments, or job cards. |
| Expenses & Business Reports (`/dashboard/expenses`, `/dashboard/reports`) | **Incomplete / Stub** | `ExpenseModel` exists with no API. `/dashboard/reports` uses hardcoded static percentages/bars (`₹42,500 (45%)`), and `Export CSV` / `Download Summary` buttons only show a fake toast without generating files. |
| Workshop Notifications & Service Reminders | **Missing** | No notification/reminder model, API, queue/log, or UI for booking confirmations, estimate approvals, ready-for-delivery alerts, or periodic service due reminders. |
| Automated Test Suite | **Missing** | No Vitest, Jest, or Playwright test setup exists in `package.json` or `apps/web/package.json`. |

---

## 3. Critical Bugs, Security, Performance & UI/UX Findings

### 3.1 Critical Bugs (Fixed in Phase 1 vs Remaining)
1. **Wrong Workshop City in `.env.local` (Fixed in Phase 1):** `NEXT_PUBLIC_WORKSHOP_ADDRESS` in `.env.local` and `apps/web/.env.local` was set to `Main Workshop Road, SRM Campus, Jaipur, Rajasthan`, overriding `WORKSHOP_CONFIG.address` (Shantipuram, Phaphamau, Prayagraj).
2. **Broken Sticky Header CSS (Fixed in Phase 1):** `PublicHeader` (`public-header.tsx`) combined `sticky top-0` with `relative`, causing `position: relative` to override sticky positioning.
3. **Broken WhatsApp Links & Hardcoded `isDemoMode: true` (Fixed in Phase 1):** `WORKSHOP_CONFIG.whatsappNumber` defaulted to empty string (`https://wa.me/?text=...`), and `isDemoMode` was hardcoded `true`.
4. **Booking Phone Normalization & Fuel Enum Mismatches (Fixed in Phase 1):** `POST /api/bookings` did not normalize phones to 10 digits (causing mismatch with `/api/customers`), did not trim string inputs before validation, and crashed if lowercase `fuelType` was sent.
5. **ReDoS / MongoDB Regex Injection & Missing ObjectId Validation (Fixed in Phase 1):** `GET /api/customers` and `GET /api/vehicles` passed unescaped user query strings into `$regex`; `GET/PATCH /api/bookings/[id]` and `GET/POST /api/vehicles` did not validate `ObjectId` format or required `customerId`, causing `500 CastError`/`ValidationError`.
6. **Booking Form Silent Failure on Error (Fixed in Phase 1):** `book/page.tsx` used a 2.5s `AbortSignal.timeout` and ignored `!res.ok` / `json.success === false`, showing "Appointment Registered!" even when the server rejected the request.
7. **Schema & Package Drift (Remaining — Phase 2):** `packages/types/src/models.ts` and `packages/validation` still reflect an older SQL/UUID schema (`snake_case` fields, `z.string().uuid()`, lowercase `FuelType`), diverging from Mongoose models (`camelCase`, `ObjectId`, uppercase `FuelType`) and from `docs/conventions.md` (`BIGINT` / `RLS` SQL terminology).
8. **Static Operating Hours Mismatch (Remaining):** `packages/config/src/constants.ts` defines `BUSINESS_HOURS` as `09:00–19:00` Mon–Sat (`TIME_SLOTS` starts at `09:00`), whereas `WORKSHOP_CONFIG.operatingHours` states `10:00 AM – 06:30 PM` Mon–Thu, Sat–Sun (Friday closed).

### 3.2 Security Issues
- **No Server-Side Protection on Dashboard Routes:** `/dashboard` and all sub-pages are accessible without authentication.
- **Client-Side Role Spoofing:** `RoleContext` reads/writes `localStorage('srm_dashboard_role')` and exposes an in-header switcher allowing anyone to assume `OWNER` view.
- **Owner vs Supervisor Route Authorization:** Supervisor currently has full UI visibility to `/dashboard/reports` and financial totals (when switching role or accessing direct URLs); server-side route guards and UI filtering must enforce role boundaries once auth is wired.
- **Dev Secret Fallback:** `apps/web/src/lib/auth/token.ts` falls back to a hardcoded string when `AUTH_SECRET` is unset in non-production environments; must be documented and strictly forbidden in production.
- **No Rate Limiting or Brute-Force Protection:** `POST /api/auth/login` and `POST /api/bookings` have no rate limiting or input length caps on several fields.
- **Client-Side `window.print()` / Invoice Data:** Printable tax invoices rely on browser print of a modal rather than a clean dedicated print stylesheet.

### 3.3 Performance & Tooling Issues
- **Turborepo Auth Error in Restricted Environments:** Root `npm run lint` / `npm run typecheck` execute `turbo run ...`, which failed when attempting to read `%APPDATA%\turborepo\auth.json` in sandboxed shells. Running workspace scripts directly (`--workspace=@srm/web`) succeeds cleanly.
- **Dashboard Fetches Nothing / Loads All Mock Arrays:** Every dashboard route bundles `mock-data.ts` (862 lines) directly into client components.
- **External Image Dependency:** All public service/gallery images load from `images.unsplash.com`; local assets in `apps/web/public/images/gallery/` are not yet populated.
- **Unused Monorepo Apps:** `apps/mobile`, `apps/owner-dashboard`, `apps/supervisor-dashboard` add confusion and clutter workspace scripts.

### 3.4 UI/UX & Client-Readiness Issues
- **Developer/Placeholder Artifacts Visible to Customers:**
  - Footer displays `"Note: Contact numbers, address, and compliance credentials will reflect verified workshop values upon deployment."`, `"Staff Management Portal Login"`, and `[Configurable GSTIN: 09AAAAA0000A1Z5]`.
  - Gallery displays a large amber legal/developer banner explaining Justdial copyright and `/apps/web/public/images/gallery/` folder paths.
  - About & Home pages display `"Owner confirmation pending"` / `"Confirmation Needed"` badges and raw `WORKSHOP_CONFIG.phone` fallback brackets if env vars are missing.
  - Dashboard header displays `"Phase 1 UI Platform"` and `"Interactive Demo Data"`.
- **Visual Polish Opportunities:** Hero right-hand card is text-heavy; contact page map preview is a static box with bouncing pin rather than an interactive/embedded map or richer workshop card; `/dashboard` navigation lacks a dedicated Customer Tracking preview, Estimates/Approvals workflow, and Notifications center.
- **Strict Website-Only Alignment:** `README.md` and `apps/mobile` still advertise a React Native Expo app and separate `owner-dashboard`/`supervisor-dashboard` apps, which contradicts the strictly website-only requirement.
