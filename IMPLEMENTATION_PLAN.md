# Implementation Plan — Shree Ram Motors Platform

**Target:** Commercial, client-ready, website-only automotive workshop platform for **Shree Ram Motors (Shantipuram, Phaphamau, Prayagraj)** powered by **Next.js + MongoDB (Mongoose)**.  
**Core Constraints:**
- Strictly **website-only** (`apps/web`). No Android, iOS, React Native, or separate mobile apps.
- **MongoDB** is the sole primary database (no Supabase or PostgreSQL).
- **No separate mechanic login** — mechanics are managed internally as non-login technician profiles by the Manager/Supervisor.
- **Two Staff Roles:** **Admin (`OWNER`)** = Business Owner (full business, financial, settings, and operational control) and **Manager (`SUPERVISOR`)** = Daily Workshop Operations (strictly restricted from confidential profitability, inventory cost/margins, supplier payments, staff salaries, tax settings, user management, and sensitive business settings; discounts capped by Owner-configured limits).

---

## Phase 1: Audit, Checkpoint & Critical Baseline Stabilization (Completed)
- [x] Inspect repository, routes, APIs, DB models, and auth.
- [x] Create safe Git checkpoint (`checkpoint-pre-phase-1` / `pre-phase-1-audit`).
- [x] Fix critical baseline bugs (Prayagraj address, sticky header CSS, regex injection escaping, API phone normalization & `ObjectId` checks, booking error handling).
- [x] Author `PROJECT_AUDIT.md`, `IMPLEMENTATION_PLAN.md`, and `IMPLEMENTATION_STATUS.md`.

## UI/UX Redesign Phase (Completed & Verified)
- [x] Establish agency-grade design system (`#0F172A`, `#1E293B`, `#EA580C`, `#F8FAFC`, `Manrope` + `Inter`).
- [x] Redesign all public pages, header, footer, login pages (`/dashboard/login`, `/login`), and shared dashboard shell/tables/modals (`<dialog>`).
- [x] Add Customer Service Tracking UI (`/track`).
- [x] Verify across `360px`, `390px`, `768px`, `1024px`, and `1440px` viewports and production `next build`.

## Phase 2: Role Architecture, Server-Side RBAC & Auth Enforcement (Current)
**Goal:** Enforce strict server-side Admin (`OWNER`) vs Manager (`SUPERVISOR`) authentication, route/API protection, sensitive field redaction, Admin governance consoles, and distinct role-tailored dashboard experiences.
1. **Server Authentication & Edge/Route Enforcement:**
   - Replace client-side `localStorage` role spoofing (`RoleContext` switcher) with server-verified HMAC-SHA256 HttpOnly `srm_session` cookies (supporting both MongoDB `UserModel` auth when `MONGODB_URI` is set and verified demo staff sessions when `MONGODB_URI` is unset).
   - Add Next.js `middleware.ts` (Web Crypto verification) plus Server Component `requirePageRole()` guards across `/dashboard/*`.
   - Enforce `requireAuth` & granular permission checks on all API routes, with **server-side DTO redaction** (stripping `costPricePaise`, profit margins, supplier payments, salaries, and owner financial P&L from Manager payloads).
2. **Role Models, Settings & Audit Foundation:**
   - Extend `UserModel` (`permissions`, `lastLoginAt`), `ExpenseModel` (`supplier_payment`, `salaries`), `JobCardModel` (`assignedMechanicName`), `InvoiceModel` (discount approval tracking).
   - Add `BusinessSettingsModel`, `AuditLogModel`, and `MechanicModel` (internal non-login technician roster).
3. **Distinct Admin vs Manager Dashboards & Governance Modules:**
   - Distinct sidebar navigation, `/dashboard` overview KPIs/quick actions, and role-scoped `/dashboard/reports` (Owner P&L/export vs Manager Daily Operational Report).
   - **Owner-Configured Manager Discount Caps & Admin Discount Approvals:** Managers can apply discounts within Owner limits; excess discounts require Admin approval.
   - **Admin-Only Governance Modules:**
     - `/dashboard/expenses` (Supplier Payments, Staff Salaries & Operational Expenses — strictly Admin-only).
     - `/dashboard/team` (Manager Account Creation, Permission Management & Internal Mechanic Roster).
     - `/dashboard/settings` (Business Settings, Tax/GST & Invoice Config, Service Pricing, Manager Discount Caps & Approval Queue).
     - `/dashboard/audit-logs` (Manager & Admin Activity Monitoring).
4. **Automated RBAC Verification:**
   - Add automated unit and API permission tests covering route protection, endpoint authorization, discount cap enforcement, and sensitive field redaction.

## Phase 3: Public Website Backend Integration (`/contact`, `/track`, Estimates Approval)
- Wire `/contact` inquiry form to MongoDB (`ContactInquiryModel`).
- Wire `/track` to live MongoDB lookup (`GET /api/track`) and customer online estimate approval/rejection (`POST /api/estimates/[id]/respond`).
- Add Friday slot / bay availability checks to `/book`.

## Phase 4: Full MongoDB CRUD for Core Workshop Operations
- Replace remaining demo fallback state on `/dashboard/bookings`, `/dashboard/customers`, `/dashboard/vehicles`, and `/dashboard/job-cards` with full MongoDB persistence, booking-to-job-card conversion, and internal mechanic assignment workflows.
- Clean up unused legacy scaffolds (`apps/mobile`, `apps/owner-dashboard`, `apps/supervisor-dashboard`) for strict website-only alignment.

## Phase 5: Estimates, Inventory Stock Deduction, GST Invoices & Payments
- Live MongoDB CRUD for `/api/estimates`, `/api/inventory` (with atomic stock deduction on job card parts consumption), `/api/invoices`, and `/api/payments` (with automatic invoice settlement updates and `@media print` tax invoice formatting).

## Phase 6: Live Financial Aggregations, Notifications & Service Reminders
- Live MongoDB aggregation queries for Admin P&L and Manager daily ops reports, real-time in-app workshop notifications, and customer WhatsApp/SMS reminder logs for service due dates.

## Phase 7: E2E Testing, Security Hardening & Production Launch
- Playwright E2E test suite across public & role-protected dashboard flows, rate limiting, security headers, and production deployment checklist.
