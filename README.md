# Content Club CRM

Content Club CRM is a multi-role production workspace for subscription onboarding, client orders, employee assignment, quality review, client approval, payments, contracts and reports.

This repository is the standalone React and Node.js application. Historical Django code remains on the `main` and `django-stable-backup` branches.

## Technology stack

- React 19 and TypeScript
- Vite 7 and Tailwind CSS 4
- Node.js 24 and Express 5
- Prisma ORM 6
- MySQL 8
- Session authentication with CSRF protection
- SMTP email through Nodemailer

## Architecture

```
client/          React application
server/          Express API, authentication and file handling
prisma/          MySQL schema and migrations
scripts/         Backup, restore, seed and packaging utilities
tests/           Unit, integration and Playwright tests
docs/            Deployment, backup and workflow notes
```

Express serves `/api` and the compiled React app from `client/dist`. Private uploads stay in `UPLOAD_DIR` and are not served as public static files.

## Installation

1. Use Node.js 24.
2. Copy `.env.example` to `.env`.
3. Set a real MySQL application password in `DB_PASSWORD`. Do not use `root`.
4. Set `SESSION_SECRET` to at least 32 characters.
5. Install dependencies:

```powershell
npm ci
```

`postinstall` generates the Prisma client.

## Environment variables

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development` or `production` |
| `PORT` | HTTP port. Hostinger provides this value. |
| `APP_URL` | Public application URL used in emails and cookie security |
| `DB_HOST` | MySQL host |
| `DB_PORT` | MySQL port, usually `3306` |
| `DB_NAME` | MySQL database name |
| `DB_USER` | MySQL application user |
| `DB_PASSWORD` | MySQL application password |
| `DATABASE_URL` | Optional. Built automatically from the `DB_*` values |
| `SESSION_SECRET` | Session signing secret, at least 32 characters |
| `SMTP_HOST` | SMTP host |
| `SMTP_PORT` | SMTP port |
| `SMTP_USER` | SMTP username |
| `SMTP_PASSWORD` | SMTP password |
| `SMTP_FROM` | From address |
| `UPLOAD_DIR` | Private upload directory |
| `PUBLIC_UPLOAD_DIR` | Public catalogue upload directory |
| `COOKIE_SECURE` | Set `true` when the public URL is HTTPS |
| `STOREFRONT_ORGANIZATION_NAME` | Organization that receives real public subscription requests |
| `DEMO_ORGANIZATION_NAME` | Organization that receives demo-domain subscription requests |

CSRF uses a session token. `CSRF_SECRET` is not required.

Do not commit `.env` or `demo_credentials.local`.

## Database configuration

Create an empty MySQL database and application user, then apply migrations:

```powershell
npm run db:migrate
```

Local development can also use `npm run db:push` on an empty database. Production deploys must use `npm run db:migrate`. Do not run `prisma migrate reset` against production data.

If MySQL already contains the imported Content Club records, keep those records and apply only pending Prisma migrations.

To create the first Super Admin on an empty database, set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` in the private environment and run `npm run db:bootstrap`. Seed the approved catalogue only when those packages are missing:

```powershell
npm run db:seed
```

## Development commands

```powershell
npm run dev
npm run dev:client
```

The API listens on `http://127.0.0.1:3000`. The Vite client listens on `http://127.0.0.1:5173` and proxies `/api`.

## Production build commands

```powershell
npm ci
npm run build
npm start
```

The production entry point is `server.js`. That file loads the compiled Express server at `dist/server/src/index.js`. The process listens on `process.env.PORT`.

## Hostinger deployment

Use the `production` branch and Node.js 24.

- Application root: repository root
- Install command: `npm ci`
- Build command: `npm run build`
- Start command: `npm start`
- Entry file: `server.js`

Set the environment variables in hPanel. After the first deploy, run `npm run db:migrate` and `npm run db:storefront-roles`. Import the verified MySQL dump only into an empty Hostinger database. Copy private files to the persistent upload directory.

See `docs/HOSTINGER.md`, `docs/BACKUP_RESTORE.md` and `docs/PRODUCTION_RELEASE_CHECKLIST.md`.

## Testing commands

```powershell
npm test
npm run test:e2e
```

Playwright against a running production server:

```powershell
$env:E2E_SERVER="1"
$env:APP_URL="http://127.0.0.1:3000"
npm run test:e2e
```

Demo accounts use `@demo.contentclub.example`. The shared demo password belongs in the gitignored file `demo_credentials.local`. The original Super Admin account keeps its existing password.

## Security considerations

- Keep `.env`, database dumps, private uploads and demo credentials out of Git.
- Use HTTPS in production and set `COOKIE_SECURE=true`.
- Keep `UPLOAD_DIR` outside the public web root.
- The application trusts the reverse proxy and sets `trust proxy` to `1`.
- Migrated accounts can still sign in with existing `pbkdf2_sha256` hashes. Successful logins rehash to bcrypt.
- Rotate any credential that was ever stored outside the private environment.

## Business workflow

1. A visitor submits a subscription enquiry.
2. An administrator approves the request.
3. The client receives an activation email and activates the account.
4. The client signs in, creates an order and creates a task under that order.
5. The client uploads documents.
6. An administrator assigns an employee.
7. The employee produces the work and submits it for quality check.
8. An administrator can reject the work for correction. The employee resubmits.
9. After administrator approval, the work is submitted to the client.
10. The client approves the delivery and the task is completed.

The seven roles are Super Admin, Studio Manager, Sales Executive, Account Manager, Producer, Quality Analyst and Client.
