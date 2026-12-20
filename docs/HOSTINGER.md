# Hostinger managed Node.js deployment

Target: Hostinger managed Node.js hosting, no VPS. Use Node.js 24 LTS.

Verified from Hostinger documentation on 19 December 2026:

- Node.js 18, 20, 22 and 24 are supported. Use 24.
- Managed hosting provides MySQL.
- Connect with host `127.0.0.1` unless hPanel shows a different MySQL hostname. Do not hardcode a production hostname in source.
- Build command must finish. Use `npm run build`.
- Entry file must be JavaScript. Use `server.js`. That file loads the compiled Express server at `dist/server/src/index.js`.
- The app must listen on `process.env.PORT`.
- Environment variables are set in hPanel and persist across deploys.
- Cron jobs are supported, run in UTC, and stop after 30 minutes.

## Prepared Hostinger settings

- GitHub repository: `https://github.com/sudhakardeveloper21/developer1.git`
- Branch: `production`
- Application root: repository root
- Node.js version: 24
- Install command: `npm ci`
- Build command: `npm run build`
- Start command: `npm start`
- Entry file: `server.js`
- After first deploy: `npm run db:migrate` then `npm run db:storefront-roles`

## Required production environment variables

- `NODE_ENV=production`
- `PORT` (provided by Hostinger)
- `APP_URL` (the public HTTPS URL)
- `DB_HOST`
- `DB_PORT=3306`
- `DB_NAME`
- `DB_USER`
- `DB_PASSWORD`
- `SESSION_SECRET`
- `STOREFRONT_ORGANIZATION_NAME=urban nexus`
- `DEMO_ORGANIZATION_NAME=Content Club Demo`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASSWORD`
- `SMTP_FROM`
- `UPLOAD_DIR`
- `PUBLIC_UPLOAD_DIR`
- `COOKIE_SECURE=true`

`DB_HOST` must come from hPanel. Local development uses `127.0.0.1`.

Prisma uses `DATABASE_URL` internally. The application builds that URL from `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` and `DB_PASSWORD`. CSRF uses a session token. `CSRF_SECRET` is not required.

## Database transfer

1. Back up the local MySQL database and verify the dump.
2. Create the Hostinger database and user in hPanel.
3. Import the verified dump if the target database is empty, preserving IDs, password hashes and `_prisma_migrations`.
4. If the target already has schema only, do not also import a full dump without comparing migration history.
5. Copy `storage/private` to the persistent upload directory.
6. Do not run `prisma migrate reset` or seed demo data into production.
7. Compare record counts and payment totals after import.

See `docs/BACKUP_RESTORE.md` for export, import and record-count checks.

## Storefront ownership

Public requests with a real email go to the organization named by `STOREFRONT_ORGANIZATION_NAME` and marked `storefront_role=business`.

Public requests with a demo-domain email go to `DEMO_ORGANIZATION_NAME` and marked `storefront_role=demo`.

The app never selects the first organization.

## GitHub integration

1. Connect Hostinger to `https://github.com/sudhakardeveloper21/developer1.git`.
2. Deploy from the `production` branch.
3. Set the application root to the repository root.
4. Do not upload `.env`, `demo_credentials.local`, `storage/private` or database dumps.

Historical Django code remains on `main` and `django-stable-backup`. Do not deploy those branches to this Node.js application.

## ZIP upload

1. From the repository root, run `npm run package:hostinger`. The ZIP is written to `%USERPROFILE%\ContentClubBackup\content-club-react-node-hostinger.zip` and excludes secrets, uploads and build output.
2. Upload the ZIP.
3. Set environment variables in hPanel.
4. Run install, build, migrate, then start.

## Private files

Contracts and deliverables must live in `UPLOAD_DIR`, outside the build output. Copy existing files from the local `storage/private` archive after deploy if Hostinger provides a persistent private directory.

## Backup and restore

```powershell
npm run db:backup
npm run db:restore -- C:\path\to\backup.sql
```

Keep dumps outside the repository.

## Rollback

1. Keep the previous Hostinger build and the latest MySQL dump.
2. Restore the dump with `db:restore` if schema or data changed.
3. Redeploy the previous approved commit.
4. Confirm `/api/health` returns `ok` and `database: up`.

## Still requires hPanel verification

- Persistent private upload directory outside `hbuilds` / `public_html`
- Exact MySQL hostname and version on the plan
- SMTP egress to Gmail
- HTTPS certificate and reverse-proxy headers

Do not deploy until those checks pass and the owner connects the repository.
