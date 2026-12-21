# Content Club clean launch

This release prepares a fresh production workspace. It does not delete live data until the owner approves the dry-run report.

## What stays

- Primary Super Admin account, password hash, profile and organization
- Storefront organization, services, packages, prices and features
- Authentication roles, SMTP configuration, schema and Prisma migration history

## What the maintenance script removes after approval

Operational employees, clients, departments, job roles, leads, applications, subscriptions, orders, tasks, payments, contracts, notifications and related files.

## Commands

```powershell
npm run maintenance:reset-data -- --dry-run --retain-email=ADMIN_EMAIL --database=DB_NAME
npm run maintenance:reset-data -- --execute --confirm=DELETE-OPERATIONAL-DATA --backup=PATH_TO_DUMP --retain-email=ADMIN_EMAIL --database=DB_NAME
npm run maintenance:reset-data -- --execute-files --confirm=DELETE-OPERATIONAL-DATA --backup=PATH_TO_DUMP --retain-email=ADMIN_EMAIL --database=DB_NAME --manifest=PATH_TO_EXECUTE_REPORT
```

Dry-run is the default. Production execution also requires `--production-approved=true` after explicit owner approval.

Do not run this script during install, build, startup or Hostinger redeploy.

## Business IDs

Existing prefixes are preserved: `EMP`, `CLT`, `APP`, `ORD`, `TSK`, `PAY`, `CON`, `DEL`, `LED`, `SUB`.
Departments and job roles now use `DEP-0001` and `ROLE-0001`.
Invoices use payment references because the schema has no separate invoice table.

After the approved cleanup, sequence counters reset to 0 so the next record receives `0001`. Sequences are not reset on application restart.

## Emails

Templates live in `server/src/email`. Previews:

```powershell
npm run email:preview
```

Previews are written outside the repository under `ContentClubBackup/email-previews`.
