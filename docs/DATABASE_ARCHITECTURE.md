# Database architecture

The web app loads MONGODB_URI through Next.js configuration. lib/db/mongodb.ts caches a Mongoose connection and chooses MongoDB whenever configured. Demo storage is an explicit non-production mode. A demo response cannot establish Atlas persistence.

| Records | Purpose |
| --- | --- |
| User, Mechanic | Staff login with salted password hashes, role, permissions and active status. Mechanic is a separate operational record. |
| Customer, Vehicle, Booking | Customer contact, vehicle registration and workshop service request. Booking code identifies the request when looking it up in the dashboard. |
| JobCard, Estimate | Repair work and proposed charges. |
| InventoryItem | Parts availability and pricing. |
| Invoice, Payment, Expense | Customer billing, receipts and workshop expenses. |
| BusinessSettings, AuditLog | Workshop configuration and staff activity. |

Schemas live in apps/web/src/lib/db/models. The public POST /api/bookings handler records customer bookings. The staff bookings view loads GET /api/dashboard/bookings, which requires a live session and BOOKINGS_MANAGE. Both portals use the shared bookings view. getServerSession rechecks the current database user, active flag, role and permissions on each server authorization.

This recovery introduces no schema or index migration. Future stock and financial writes must enforce nonnegative balances where required, prevent duplicate postings, use atomic updates or transactions and retain the audit history.

## Customer intake

Booking records store `arrivalMode` (SELF_DROP_OFF or HOME_PICKUP) and `pickupAddress`. New home pickups require a nonblank address of up to 500 characters. Staff views treat a missing mode on older records as self drop-off. No data backfill is required.

Pickup assignment stores the internal Mechanic roster ID and its display name on the booking. An atomic conditional update checks that the booking is a pending or confirmed home pickup. The staff service validates the selected roster entry is active and records assignment changes in the audit log. Clearing the assignment keeps the pickup request and address.

The staff intake lookup queries Customer by normalized phone and Vehicle by customer ID. Its response contains the name, phone and vehicle choices. Selecting a match fills the staff form, whose booking write uses the existing customer and vehicle records.
