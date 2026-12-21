# Portal and booking verification

1. Inspect active Node processes and port 3000 before starting a server. Run the production build before dev, since both write apps/web/.next. From the root run `npm run build:web` and `node --test apps/web/tests/rbac.test.mjs`.
2. In apps/web run `node ../../node_modules/next/dist/bin/next dev -H 127.0.0.1 -p 3000`. Check /, /book, /admin/login and /supervisor/login. The login routes should render password fields. Signed-out dashboard requests should redirect to the matching login. An unsigned request to /api/dashboard/bookings should return 401.
3. Check preview policy locally with a synthetic cf-ray header. Staff routes and protected APIs should return 403. The customer website and the two allowed public POST endpoints should remain accessible.
4. Check /api/health on loopback. Require HTTP 200, connected true and demoMode false before claiming persistence. Suppress raw driver diagnostics and full environment output.
5. For two new synthetic accounts use unique test emails and independently generated passwords from a password manager. Confirm the existing Atlas test target first. The seeder skips existing accounts and initializes settings if missing. In a private PowerShell session, enter the values at the prompts. Only the exit status should be displayed.

```powershell
$env:SEED_OWNER_EMAIL = Read-Host 'Synthetic Admin email'
$env:SEED_SUPERVISOR_EMAIL = Read-Host 'Synthetic Supervisor email'
$env:SEED_OWNER_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Admin password' -AsSecureString)).Password
$env:SEED_SUPERVISOR_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Supervisor password' -AsSecureString)).Password
node scripts/db-tool.js seed *> $null
if ($LASTEXITCODE -ne 0) { throw 'Test account setup failed' }
$env:E2E_OWNER_EMAIL = $env:SEED_OWNER_EMAIL
$env:E2E_OWNER_PASSWORD = $env:SEED_OWNER_PASSWORD
$env:E2E_SUP_EMAIL = $env:SEED_SUPERVISOR_EMAIL
$env:E2E_SUP_PASSWORD = $env:SEED_SUPERVISOR_PASSWORD
node apps/web/tests/verify-portals.mjs
```

6. Close the private shell when finished. The portal test signs in through both role-specific APIs, opens both dashboards and the shared bookings page, checks permission denials, posts one synthetic customer booking, reads it through a separate MongoDB connection and checks the booking feed for both sessions. It retains the synthetic record for inspection. In a browser, sign in to each portal and check that the new row renders in Bookings. Record HTTP checks and browser checks separately.
7. Check revocation with a designated synthetic account. Disable it using an authorized owner session, then reopen its dashboard and login page using its existing cookie. The dashboard must redirect and the sign-in form must remain reachable.

## Customer intake regression

1. Restart the development server after changing a Mongoose schema. Confirm the app is using the test database.
2. Open /book with a new synthetic phone and registration. Confirm self drop-off is the default. Select home pickup, enter an address and submit. Read the booking independently in MongoDB and verify the address and mode.
3. As Supervisor, select an active internal roster member in the pickup booking row. Reload the Admin bookings page and check the same selected person and address. Check that a drop-off booking rejects pickup assignment and that an invalid roster ID is rejected.
4. In staff intake, find the synthetic customer by their complete phone number. Select the saved vehicle and check the populated fields. Submit another booking with self drop-off and a different appointment slot. Compare customerId and vehicleId on the two MongoDB records.
5. Request the returning-customer endpoint while signed out and check for 401. Submit a pickup with a blank address and check for 400.

## Split-host staging regression

1. Run `npm run build:web`, `node --test apps/web/tests/rbac.test.mjs` and `node apps/web/tests/verify-split-deployment.mjs`. The split test runs a temporary local Next.js frontend and a synthetic upstream HTTP backend. It checks same-origin request routing, cookies, signed-out protection and revocation without creating Atlas data.
2. Configure the same authentication secret and canonical Netlify origin on both hosts. Verify Vercel and Netlify `/api/health` return 200, connected true and demoMode false. Verify the anonymous dashboard API returns 401 on both hosts.
3. Repeat the signed-in customer booking and both staff portal checks above using the Netlify origin and synthetic Atlas accounts. Inspect the secure HttpOnly session cookie in the browser and verify revocation removes dashboard access. Use a synthetic supplier purchase to check a 4 MiB or smaller attachment and its download.
