# Netlify frontend, Vercel backend, and MongoDB Atlas

The active application is `apps/web`. Deploy the same private Git repository to both providers. The other app folders are historical workspace manifests. Keep the existing Next.js App Router because staff pages render on the server and require live session checks.

## 1. Prepare the source

From the repository root, use Node.js 22 and npm 11 (Node.js 24 also works locally).

```powershell
npm ci
npm run build:web
node --test apps/web/tests/rbac.test.mjs
node apps/web/tests/verify-split-deployment.mjs
```

The build script compiles all three shared packages before the web application using Next.js Webpack mode. The app contains the customer website, Admin and Supervisor dashboards, and all `/api` route handlers. Upload the source to a private Git repository, excluding `.env*` private files, `node_modules`, `.next`, `.next-dev`, `dist`, and database backups. Keep the root lockfile, root `netlify.toml`, `apps/web/vercel.json`, and the shared packages. This extracted folder does not currently contain a `.git` directory. The split deployment test runs with a synthetic HTTP backend and requires no Atlas writes.

## 2. MongoDB Atlas staging configuration

The private `apps/web/.env.local` is used by Next.js locally. Its current URI parses as a standard TLS Atlas replica-set connection with three MongoDB Atlas hosts, an admin authentication source and effective database `test`. The variable is read by `apps/web/src/lib/db/mongodb.ts`. The application has no configured production database credentials in this repository.

In Atlas, open `SRM-Staging` → `srm-staging` → Connect → Drivers, select Node.js, and compare the connection string with your local private configuration. If replacing it, use the actual database user's password (URL-encoded when necessary) and explicitly select the existing `/test` database. Preserve Atlas-supplied options. The Atlas login password and database user password are separate credentials.

Check that the cluster is active and its Network Access list permits your current public IP. The local authenticated ping on December 21 failed during TLS with all three hosts, so the configured credential could not be verified. A local IP entry alone will not authorize Vercel's outbound addresses. Allow the Vercel backend's actual outbound IP/range according to its network configuration. Dynamic serverless egress may require broader Atlas access for staging. Prefer a restricted range where possible and a dedicated, least-privilege test database user. Rotate the previously exposed Atlas password before any production use.

Run a read-only probe locally without printing secrets:

```powershell
node scripts/db-tool.js test
```

Then use the health endpoint and require HTTP 200 with `connected: true` and `demoMode: false` before testing data persistence.

## 3. Deploy the backend first (Vercel)

Import the private repository into Vercel. Configure:

| Setting | Value |
| --- | --- |
| Framework preset | Next.js |
| Root directory | `apps/web` |
| Include source files outside Root Directory | Enabled |
| Install command | `npm --prefix ../.. ci` |
| Build command | `npm --prefix ../.. run build:web` |
| Output directory | Next.js default (`.next`) |
| Node.js | 22.x |
| Function region | Mumbai (`bom1`) |

The install/build commands and region are in `apps/web/vercel.json`. Set these variables in the intended staging environment in the Vercel dashboard:

| Variable | Value |
| --- | --- |
| `MONGODB_URI` | Private Atlas URI for the existing `test` database |
| `AUTH_SECRET` | Newly generated random secret of at least 32 characters |
| `ALLOW_DEMO_MODE` | `false` |
| `SRM_DEPLOYMENT_TARGET` | `backend` |
| `NEXT_PUBLIC_SITE_URL` | Actual Netlify frontend origin, HTTPS |
| `NEXT_PUBLIC_APP_URL` | Same Netlify frontend origin |
| `BACKEND_URL` | Stable Vercel backend origin once assigned |

Reserve the Netlify site name before selecting the final frontend origin. Deploy the backend and use its stable HTTPS domain, rather than an individual protected preview URL, for `BACKEND_URL`. Configure the staging endpoint to allow requests from Netlify without a Vercel login screen. All protected application endpoints still require an active authorized staff session. Set the public URL variables on both hosts and redeploy after any change because Next.js embeds public settings at build time.

Verify `https://<backend>.vercel.app/api/health` (200, connected true, demoMode false) and `/api/dashboard/bookings` without a session (401). If the backend URL changes, update Netlify's `BACKEND_URL`.

Vercel Hobby is limited to personal/non-commercial use under its current terms. The existing project requirements prohibit purchasing services or production deployment, so deploy only permitted non-commercial synthetic staging within those constraints. Actual workshop operation requires a commercial-eligible hosting plan and owner approval.

## 4. Deploy the frontend (Netlify)

Connect the **same** repository to Netlify. Use Git-based Next.js deployment with the OpenNext adapter, because the application uses server-rendered pages, middleware and HttpOnly cookies.

| Setting | Value |
| --- | --- |
| Base directory | Repository root (`.`) |
| Package directory | `apps/web` |
| Build command | `npm run build:web` |
| Publish directory | `apps/web/.next` |
| Node version | 22 |

The root `netlify.toml` supplies these build values and the Next.js plugin. Set the following in Netlify's Environment variables dashboard for both Builds and Functions (or all scopes where scope selection is unavailable):

| Variable | Value |
| --- | --- |
| `SRM_DEPLOYMENT_TARGET` | `frontend` |
| `BACKEND_URL` | Stable HTTPS Vercel backend origin, with no path (`https://<backend>.vercel.app`) |
| `AUTH_SECRET` | Exactly the same private value as Vercel |
| `ALLOW_DEMO_MODE` | `false` |
| `NEXT_PUBLIC_SITE_URL` | Actual Netlify frontend origin |
| `NEXT_PUBLIC_APP_URL` | Same Netlify frontend origin |

Do not paste `MONGODB_URI` into Netlify. Next.js rewrites `/api/*` to Vercel while preserving the browser's Netlify URL, so cookies and API requests stay same-origin. Netlify-rendered staff pages also verify the signed cookie and make a server-to-server request to Vercel for live account status and permissions. Vercel independently enforces the API permissions and owns the Atlas connection. Public workshop contact variables from `.env.example` can be set on both hosts, as needed. Leave GSTIN and notification provider credentials unset pending authorized configuration. Let the hosting provider set `NODE_ENV`.

## 5. Verify staging before operational use

- Open the frontend homepage, `/book`, `/track`, `/admin/login`, and `/supervisor/login`. The staff login forms must load and signed-out staff pages must redirect to their respective sign-in page.
- Open the frontend `/api/health`. It must report the same healthy MongoDB backend as Vercel.
- Verify `/api/dashboard/bookings` without a cookie returns 401 from each host. Verify that a `.trycloudflare.com` preview still refuses staff routes.
- Use two designated synthetic staff accounts to verify sign-in, secure HttpOnly cookie delivery through Netlify, dashboard rendering, Supervisor permission denials, and session revocation. Follow `docs/TESTING_CHECKLIST.md` for a synthetic booking and a separate database read. Use only the existing test database.
- New supplier invoice file uploads are capped at 4 MiB to leave room below Vercel's 4.5 MB request limit. The download endpoint streams existing stored attachments. Verify upload and download through the deployed frontend.
- Do not use real customer records or issue live GST invoices during staging. Before production, rotate credentials, confirm commercial hosting authorization, supply valid workshop tax settings, and complete the outstanding acceptance checks.

## Official hosting references

- [Netlify Next.js support](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/)
- [Netlify runtime environment variables](https://docs.netlify.com/build/functions/environment-variables/)
- [Vercel monorepo configuration](https://vercel.com/docs/monorepos)
- [Vercel function limits](https://vercel.com/docs/functions/limitations)
- [Vercel terms](https://vercel.com/legal/terms)
- [Atlas connection troubleshooting](https://www.mongodb.com/docs/atlas/troubleshoot-connection/)
