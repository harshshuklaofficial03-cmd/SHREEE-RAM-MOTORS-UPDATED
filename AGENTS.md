# Working on Shree Ram Motors

Start with docs/DEVELOPMENT_PROGRESS.md and docs/MASTER_REQUIREMENTS.md. Inspect the working tree, including untracked routes, before editing. Read docs/conventions.md for repository conventions.

The active application is apps/web. Use the existing Next.js, TypeScript and Mongoose stack. Staff accounts use OWNER or SUPERVISOR. Mechanics are workshop records. Public Cloudflare previews support customer traffic only. Keep session and permission checks on the server.

Use synthetic data in the existing test database. Keep credentials out of output, source control and test reports. Rotate credentials before production. Keep real GST invoicing disabled until the owner supplies valid tax configuration. Tools and equipment management is on hold.

After each phase update docs/DEVELOPMENT_PROGRESS.md with changed paths, database impact, verification results, blockers and exact next steps. Follow docs/TESTING_CHECKLIST.md when checking portal access.
