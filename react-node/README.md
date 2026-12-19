# Content Club React and Node.js

This folder is the migration target. The Django application in the repository root stays intact.

## Local setup

1. Copy `.env.example` to `.env`.
2. Replace `DB_PASSWORD` with the real MySQL application password. Do not use `root`. Do not leave the placeholder password.
3. Set `SESSION_SECRET` to at least 32 characters.
4. Install and generate:

```powershell
npm.cmd install
npm.cmd run db:generate
```

5. Create tables:

```powershell
npm.cmd run db:push
```

For a production-style schema apply, use `npm.cmd run db:migrate`.

6. Import the existing Django data, or seed only when MySQL is empty:

```powershell
npm.cmd run db:export-postgres
npm.cmd run db:import-mysql
```

Copy `%USERPROFILE%\ContentClubBackup\media` into `storage/private` after the import.

If you are not importing Django users, set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` in `.env` and run `npm.cmd run db:bootstrap`. Seed the approved catalogue only when those packages are missing:

```powershell
npm.cmd run db:seed
```

7. Run the API and the Vite client in two terminals:

```powershell
npm.cmd run dev
npm.cmd run dev:client
```

The production build serves the compiled React app from the same Express process:

```powershell
npm.cmd run build
npm.cmd start
```

Local production URL: `http://127.0.0.1:3000`

## Demo logins

Demo accounts use `@demo.contentclub.example`. The shared demo password is in the gitignored file `demo_credentials.local` at the repository root.

| Role | Email |
|---|---|
| Studio Manager | studio@demo.contentclub.example |
| Sales Executive | sales@demo.contentclub.example |
| Account Manager | account@demo.contentclub.example |
| Producer | producer@demo.contentclub.example |
| Quality Analyst | qa@demo.contentclub.example |
| Client, Coastal | coastal@demo.contentclub.example |

The original Super Admin account was preserved and still uses its existing password. It is not the shared demo password.

Real public subscription requests attach to `STOREFRONT_ORGANIZATION_NAME` (`urban nexus`). Demo-domain requests attach to `DEMO_ORGANIZATION_NAME` (`Content Club Demo`). The app never selects the first organization.

## Tests

```powershell
npm.cmd test
npm.cmd run test:e2e
```

Hostinger entry file: `dist/server/src/index.js`.
Hostinger build command: `npm run build`.
Use Node.js 24. Set `DB_HOST` from hPanel. Do not hardcode a production database hostname.
Create a Hostinger ZIP with `npm run package:hostinger`.

Do not deploy until the owner approves.
