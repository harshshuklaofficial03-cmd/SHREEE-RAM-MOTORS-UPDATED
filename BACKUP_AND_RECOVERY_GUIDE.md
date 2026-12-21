# Backup & Recovery Guide — Shree Ram Motors ($0 Strategy)

**Target Database:** MongoDB Atlas Free Tier (`M0`, `512 MB` storage limit)  
**Cost Target:** **$0 initial & $0 recurring** (no credit card / Atlas M0 paid snapshot add-on assumed)

---

## 1. Zero-Cost Data Protection Architecture

Because **MongoDB Atlas M0 Free clusters do NOT include automated snapshots by default without opting in with a payment method**, Shree Ram Motors requires a disciplined **zero-cost external backup pipeline** combining:

1. **Automated / Scheduled Encrypted Logical Backups (`mongodump` + AES-256)**
2. **In-App CSV Financial & Operations Exports (`/api/dashboard/reports?export=financial_csv`)**
3. **Strict Environment Isolation** (Development, Staging, and Production NEVER share the same database or credentials)

> [!CAUTION]
> **NEVER** store database backups, `.archive`, `.gz`, `.enc`, `.csv` customer exports, `MONGODB_URI`, or decryption keys inside GitHub (public OR private) or inside any web-accessible directory (`apps/web/public/`).

---

## 2. Environment Separation Policy

| Environment | Database Name | Purpose |
| :--- | :--- | :--- |
| **Development (`local`)** | `ALLOW_DEMO_MODE=true` OR `shree_ram_motors_dev` | Local UI & feature development only; synthetic/isolated test records only. |
| **Staging (`*.workers.dev`)** | `shree_ram_motors_staging` | Pre-deploy verification (`verify-db-e2e.mjs`), backup restore drills, schema testing. |
| **Production** | `shree_ram_motors_prod` | Live commercial workshop customers, vehicles, job cards, GST invoices, payments, expenses. |

Rules:
- Development demo seed records (`INITIAL_*`) are **never** copied into `shree_ram_motors_prod`.
- `db-tool.js seed` only creates Admin/Manager accounts and baseline `BusinessSettings`, never fake customer/booking/financial entries.

---

## 3. Daily Encrypted Backup Workflow (Using Free GitHub Actions Private Repo OR Owner PC)

### Prerequisites & Built-In Zero-Cost CLI (`scripts/backup-db.js`)
The repository includes a dependency-free encrypted backup & isolated restore-verification CLI (`scripts/backup-db.js`) built on Node `crypto` (AES-256-GCM + `scrypt`), `zlib` gzip, and MongoDB Extended JSON (`EJSON`), eliminating Windows `mongodump`/`openssl` dependency setup:

```powershell
# Inspect commands and safety rules
node scripts/backup-db.js --help

# Export all 13 workshop collections into an AES-256-GCM archive outside the repo
$env:SRM_BACKUP_PASSPHRASE="replace-with-strong-offline-passphrase"
node scripts/backup-db.js export

# Decrypt & restore into an isolated verification database and confirm counts
node scripts/backup-db.js restore-verify --file "$HOME\shree-ram-motors-backups\srm-backup-YYYY.srmbak.enc" --target-db shree_ram_motors_restore_test --cleanup
```

*Alternative native CLI workflow (`mongodump` / `mongorestore` + OpenSSL if installed on Linux/CI):*
- MongoDB Database Tools (`mongodump` / `mongorestore`)
- OpenSSL (`openssl enc`) or `age` encryption with a strong backup passphrase stored offline (e.g., owner password manager — **never in `.env.local` in Git**).

### Automated Private Backup Script (Example CLI Runbook)

```bash
# 1. Dump production database cleanly to compressed archive (no plaintext files left behind)
mongodump --uri="$PROD_MONGODB_URI" --archive="srm_prod_$(date +%F).archive.gz" --gzip

# 2. Encrypt with AES-256-CBC + PBKDF2 before storing anywhere off-machine
openssl enc -aes-256-cbc -salt -pbkdf2 -iter 100000 \
  -in "srm_prod_$(date +%F).archive.gz" \
  -out "srm_prod_$(date +%F).archive.gz.enc" \
  -pass env:SRM_BACKUP_PASSPHRASE

# 3. Verify encrypted file integrity, then delete unencrypted archive immediately
rm -f "srm_prod_$(date +%F).archive.gz"
```

### Zero-Cost Off-Site Storage Options
- Upload ONLY `.archive.gz.enc` (encrypted binary) to:
  1. **Encrypted GitHub Actions Artifact / Private Cloud Drive** (e.g., workshop owner's private Google Drive / Microsoft OneDrive synced folder outside the Git workspace — **never** inside `project_srm/` git tree!) + offline USB backup once a month.
  2. *(Optional future if approved with billing card)*: Private **Cloudflare R2** bucket (`10 GB` free storage, zero egress).

---

## 4. Retention Policy & Atlas `512 MB` Storage Monitoring

- **Backup Retention Schedule:**
  - **Daily Backups:** Retain last **7** daily encrypted archives (`Day-1` to `Day-7`).
  - **Weekly Backups:** Retain Sunday archives for **4** weeks (`Week-1` to `Week-4`).
  - **Monthly Accounting Backups:** Retain 1st-of-month encrypted archives + Admin financial CSV export (`/api/dashboard/reports?export=financial_csv`) for **12** months for GST/tax filing.
- **Storage Quota Monitoring (`512 MB` Atlas M0 Cap):**
  - Check Atlas UI Metrics monthly (or run `db.stats()` via `mongosh` / `db-tool`): alert owner at **`350 MB` (`~70%`)** used.
  - Typical workshop document size is `< 2 KB`; `512 MB` easily stores hundreds of thousands of bookings/job cards/invoices as long as photos are NEVER stored in MongoDB and old `AuditLog` entries (`> 180` days) are archived to encrypted backups before pruning.

---

## 5. Restoration Runbook & Mandatory Isolation Test

> [!IMPORTANT]
> Never practice `mongorestore --drop` directly on `shree_ram_motors_prod`. **Always restore and inspect into an isolated database (`shree_ram_motors_restore_test`) first.**

### Step-by-Step Restore Verification Procedure (Perform Monthly & Before Cutover)

```bash
# 1. Decrypt archive into temporary file outside repository
openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 \
  -in "srm_prod_YYYY-MM-DD.archive.gz.enc" \
  -out "restore_tmp.archive.gz" \
  -pass env:SRM_BACKUP_PASSPHRASE

# 2. Restore into isolated verification namespace (remapping prod DB -> restore_test DB)
mongorestore --uri="$STAGING_MONGODB_URI" \
  --archive="restore_tmp.archive.gz" --gzip \
  --nsFrom="shree_ram_motors_prod.*" \
  --nsTo="shree_ram_motors_restore_test.*" \
  --drop

# 3. Verify restored document counts across critical collections:
#    users, bookings, customers, vehicles, jobcards, estimates,
#    inventoryitems, invoices, payments, expenses, businesssettings, auditlogs

# 4. Clean up temporary unencrypted archive immediately
rm -f "restore_tmp.archive.gz"
```

*Status (2026-12-13): `scripts/backup-db.js` encrypted export (`4.4 KiB`, `SRMBK1`, AES-256-GCM) and isolated restore verification (`shree_ram_motors_restore_test`, 13/13 collections matched and cleaned up) were executed cleanly against MongoDB Atlas (`2.77 MB / 512 MB` M0 cap = `0.5%`). Monthly backup/restore drills should continue against `/shree_ram_motors_prod` after production cutover.*
