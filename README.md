# Shree Ram Motors — Workshop Management Platform

Responsive customer website and staff ERP built with Next.js, TypeScript, Tailwind CSS, and MongoDB Atlas/Mongoose.

## Architecture

| Component | Directory |
| --- | --- |
| Customer website, Admin and Supervisor portals | `apps/web/src/app` |
| Server-side API | `apps/web/src/app/api` |
| MongoDB models and services | `apps/web/src/lib` |
| Shared types | `packages/types` |
| Shared validation | `packages/validation` |
| Shared configuration | `packages/config` |

`apps/web` is the active application. The other app directories are historical workspace manifests. Owner accounts use `OWNER`; Supervisor accounts use `SUPERVISOR`. Mechanics are workshop records.

## Local setup

Use Node.js 22 or 24 and npm 11. From the repository root:

```powershell
npm ci
```

Copy `.env.example` to `apps/web/.env.local` if the private file does not already exist. Configure the private Atlas test database URI and a random `AUTH_SECRET`. Leave `ALLOW_DEMO_MODE=false`. Never commit the private environment file.

```powershell
npm run build:web
npm run start:web
```

The application is available at `http://localhost:3000`; use `/admin/login` or `/supervisor/login` for staff. For development use `npm run dev:web`.

## Verification

```powershell
npm run lint --workspace=@srm/web
npm run typecheck --workspace=@srm/web
node --test apps/web/tests/rbac.test.mjs
node scripts/db-tool.js test
```

See [portal and booking verification](docs/TESTING_CHECKLIST.md), [master requirements](docs/MASTER_REQUIREMENTS.md), [development progress](docs/DEVELOPMENT_PROGRESS.md), and [repository conventions](docs/conventions.md).

## Hosting

Follow the [Netlify + Vercel + Atlas deployment guide](PRODUCTION_DEPLOYMENT_GUIDE.md) for exact build settings, environment variables, and staging verification. Use the existing test database and synthetic records until production hosting and tax configuration are approved.
