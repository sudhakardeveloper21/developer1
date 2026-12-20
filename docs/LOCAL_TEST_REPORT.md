# Local test report — 19 December 2026

Application URL: `http://127.0.0.1:3000`

Local production server was started with Node.js 24.24.0. The workstation also has Node.js 26.15.0.

## Database

- MySQL connection as `content_club_user` succeeded.
- Prisma schema is valid. Migrations `20261219153000_init` and `20261219201000_storefront_role` are present.
- PostgreSQL was exported read-only and imported into MySQL in the previous session. Counts and payment totals matched at import time.
- Storefront roles: `urban nexus` = `business`, `Content Club Demo` = `demo`.
- Backup and restore succeeded with dumps stored outside the repository.

## Organization routing

- Real public requests attach to `urban nexus`.
- Demo-domain requests attach to `Content Club Demo`.
- Super Admin could open the business request and could not open the demo request.
- Demo studio staff could open the demo request and could not open the business request.
- Demo request approval and activation succeeded.
- Isolated QA records were removed after testing.

## Authentication

- Super Admin account is active on `urban nexus`. The original password hash was preserved. The shared demo password does not match that account.
- Super Admin APIs and screens were verified with a local signed session. Interactive password login still requires the original owner password.
- Demo password login succeeded for studio manager, sales executive, account manager, producer, quality analyst and client.

## Email

- SMTP accepted the confirmation and activation messages for an owner-controlled plus-address.
- The same messages were found in the owner inbox.
- The activation link used the configured `APP_URL`.
- No test mail was sent to existing client addresses.

## Automated tests

- TypeScript server and client checks passed on Node.js 24 and Node.js 26.
- Prisma validate passed.
- Vitest: 19 passed on Node.js 24 and Node.js 26.
- Playwright: 16 passed against the production server, including Super Admin screens, all seven roles, client notifications/settings/approvals, search, and desktop/mobile checks.
- Production build succeeded on Node.js 24.
- Production smoke: `/api/health` returned `ok` and `database: up`. SPA routes returned the React app.
- `npm audit`: 0 vulnerabilities.

## Remaining items

- Super Admin interactive login needs the original owner password.
- Hostinger persistent private storage, MySQL hostname, SMTP egress and HTTPS headers still need hPanel verification.
- Do not deploy until the owner approves.
