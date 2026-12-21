# Production Database Setup (`shree_ram_motors`)

> **Important:** The active local development environment remains on the `test` database. Do **not** switch `MONGODB_URI` to `shree_ram_motors` until all steps below are completed.

## 1. Manual MongoDB Atlas Configuration
1. **Create a Dedicated Production Database User** in **Atlas → Security → Database Access**:
   - Role: `readWrite` on database `shree_ram_motors` only (least privilege).
   - Generate a strong alphanumeric password (20+ chars). Never paste it into chat or commit it to Git.
2. **Network Access** in **Atlas → Security → Network Access**:
   - Restrict IP allowlist to production hosting egress IPs (remove broad `0.0.0.0/0` where possible).
3. **Production Environment Variables** (configure only in your production host):
   - `MONGODB_URI`: standard connection string explicitly ending with `/shree_ram_motors?...`
   - `AUTH_SECRET`: newly generated 64-byte random hex secret (`node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`)
   - `ALLOW_DEMO_MODE=false`
   - Optional official notification API vars (`WHATSAPP_API_URL`, `WHATSAPP_API_TOKEN`, `SMS_API_URL`, `SMS_API_TOKEN`) — leave unset to use free manual WhatsApp fallback.

## 2. Initialize Production Indexes & Settings
```powershell
$env:PROD_MONGODB_URI="<paste-production-uri-ending-in-/shree_ram_motors>"
node scripts/init-prod-db.js
```
This script:
- Refuses to run unless the URI explicitly targets `/shree_ram_motors`.
- Creates unique/lookup indexes across all operational collections.
- Seeds only default `BusinessSettings` (no synthetic customer data, no `.test` users, `gstin` blank until configured).

## 3. Create Real Owner & Supervisor Accounts
- Do **not** migrate `.test` accounts from the `test` database.
- Seed real staff accounts privately with strong passwords using masked input.

## 4. Backup & Restore Procedure
- **Backup:**
  ```powershell
  $env:PROD_MONGODB_URI="<paste-production-uri>"
  node scripts/backup-prod-db.js
  ```
  Move the generated folder from `scratch/backups/` into encrypted off-site storage (e.g. encrypted Drive/S3) and delete local unencrypted copies. Never commit backups to Git.
- **Restore (to an isolated recovery database first):**
  Verify collection counts and document integrity in a staging/recovery database before swapping production traffic.
