# Shree Ram Motors ERP requirements

Approved scope recovered on 2026-12-14. Feature lists are acceptance criteria for future phases. See DEVELOPMENT_PROGRESS.md for implementation evidence.

## 3. TECHNOLOGY REQUIREMENTS

- Preserve existing Next.js and TypeScript architecture.
- Preserve existing MongoDB Atlas integration.
- Preserve existing customer website design.
- Website-based responsive ERP only.
- Do not introduce Supabase.
- Do not create a separate mobile application.
- Do not purchase paid services.
- Do not deploy to production.

## 4. APPROVED BUSINESS INFORMATION

Business: SHREE RAM MOTORS

Tagline: A Complete Car Workshop

Address: B.B.S. Engineering College Road, Gaddopur, Phaphamau, Prayagraj, Uttar Pradesh, India.

Primary phone: +91 9452142157

Secondary phone: +91 9838346562

Both numbers support WhatsApp.

GST registration: Registered.

GSTIN: Pending owner configuration.

Branding: Navy blue and orange, approved SRM horizontal logo and shield watermark.

Document printing: Black-and-white A4 by default.

## 5. APPROVED ERP DEVELOPMENT ROADMAP

Preserve the following requirements for subsequent implementation phases:

### Customer Management
- Online service booking.
- Home pickup and self drop-off.
- Pickup staff assignment and tracking.
- Walk-in customers.
- Returning customer lookup.
- Secure vehicle tracking.
- Digital vehicle service history.
- Service reminders.

### Workshop Management
- Digital and physical job cards.
- Job card view, print and PDF.
- Vehicle inspection and photographs.
- Smart spare parts selection.
- Barcode, SKU and product name search.
- Labour charges.
- Repair estimates.
- Online and in-person customer approval.
- Revised estimate approval.
- Service progress.
- Quality check.
- Vehicle delivery.

### Inventory and Purchases
- Barcode inventory management.
- USB and Bluetooth scanner support.
- Mobile camera scanning.
- Product registration.
- Stock movement history.
- Stock reservation, issue and return.
- Supplier management.
- Detailed item-wise purchase invoices.
- Original supplier invoice upload.
- Goods received confirmation.
- Supplier payments.
- Purchase returns.
- Low-stock alerts.
- Spare parts counter sale and POS billing.

### Invoice Management
- Automatic invoice generation from job cards.
- Approved SRM monochrome A4 invoice template.
- View, print and PDF download.
- WhatsApp sharing.
- Configurable GST calculations.
- Partial payments.
- Customer outstanding balances.
- Payment history.
- Credit notes and authorized corrections.

Do not issue real GST tax invoices until valid GSTIN and tax configuration are supplied.

### Attendance and Payroll
- Daily attendance.
- One-tap marking.
- Mark All Present.
- At or before 10 AM IST: Full Day.
- After 10 AM IST: Automatic Half Day.
- Trusted server time.
- Admin-only attendance editing and backdating.
- Mandatory correction reason and audit history.
- Missing attendance detection.
- Configurable lawful salary deductions.
- Employee profiles.
- Monthly salary and daily wages.
- Overtime, bonuses and incentives.
- Salary advance ledger.
- Salary revisions.
- Payroll approval and locking.
- Partial salary payments.
- Salary slips with view, print and PDF.

### Financial Management
- Digital cashbook.
- Income and expenses.
- Customer udhaar khata.
- Supplier outstanding ledger.
- Cash, UPI and bank transactions.
- Payment reconciliation.
- Daily closing.
- Profit and loss.
- GST reports.
- Accountant Excel and CSV exports.
- Integrated financial ledger without duplicate accounting entries.

### Communication
- Automatic booking confirmation.
- WhatsApp and SMS notifications.
- Secure tracking links.
- Repair approval requests.
- Invoice sharing.
- Service reminders.
- Manual WhatsApp fallback.
- Notification delivery history.
- Clickable internal notifications opening related records.

### Dashboard
- Complete Owner/Admin dashboard.
- Simple Supervisor operations dashboard.
- Detailed clickable records instead of superficial overview cards.
- Responsive layouts.
- Search, filters and validation.
- Real MongoDB-driven statistics.
- Clear and readable interface.

Tools and Equipment Management is ON HOLD. Do not implement it.

## 7. SECURITY AND RELIABILITY

- Use real MongoDB persistence.
- Preserve existing test database configuration.
- Enforce backend authorization.
- Prevent duplicate financial transactions.
- Prevent negative inventory.
- Use atomic or transactional updates.
- Maintain audit logs.
- Protect internal dashboards.
- Use synthetic test data only.
- Never expose secrets.
- Require credential rotation before production deployment.

