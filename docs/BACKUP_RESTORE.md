# Database backup, restore and private files

## Latest checkpoint

Created on 20 December 2026 before the GitHub production release:

- MySQL dump: `C:\Users\sudha\ContentClubBackup\mysql\content_club_db-2026-12-20T09-42-50-226Z.sql`
- Dump size: 546462 bytes, 33 `CREATE TABLE` statements, completed marker present
- Private files: `C:\Users\sudha\ContentClubBackup\pre-github-cleanup-20261220-151243\storage-private`
- Source checkpoint: `C:\Users\sudha\ContentClubBackup\pre-github-cleanup-20261220-151243\source`
- Environment copy: `C:\Users\sudha\ContentClubBackup\pre-github-cleanup-20261220-151243\env`
- Rollback notes: `C:\Users\sudha\ContentClubBackup\pre-github-cleanup-20261220-151243\ROLLBACK.md`

These copies stay outside the Git repository. Do not upload them to GitHub.

## MySQL export

```powershell
npm run db:backup
```

The dump is written to `%USERPROFILE%\ContentClubBackup\mysql`.

Verify the dump before any Hostinger import:

1. Confirm the file size is greater than zero.
2. Confirm the file contains `-- Dump completed`.
3. Count `CREATE TABLE` statements. The current schema dump contains 33 tables.
4. Keep the dump outside the repository.

## Hostinger database creation

1. In hPanel, create a MySQL database and application user.
2. Grant the application user access to that database only.
3. Copy the hostname, database name, username and password into the Hostinger environment variables.
4. Use `127.0.0.1` unless hPanel shows a different MySQL host.

## Database import

Import only into the intended empty Hostinger database:

```powershell
npm run db:restore -- C:\Users\<you>\ContentClubBackup\mysql\<file>.sql
```

On Hostinger, use the MySQL import tool in hPanel or an equivalent restore command with the hPanel credentials. Preserve table IDs, password hashes and `_prisma_migrations`.

If the Hostinger database already has schema only, compare `_prisma_migrations` before importing a full dump.

Do not restore onto PostgreSQL. Do not use `prisma migrate reset` in production. Do not seed duplicate demo records into the imported database.

## Prisma migration history

The production branch includes:

- `prisma/migrations/20261219153000_init`
- `prisma/migrations/20261219201000_storefront_role`
- `prisma/migrations/20261219233000_user_date_of_birth`
- `prisma/migrations/migration_lock.toml`

After import, run `npm run db:migrate` so any pending migration is applied without resetting data.

## Database connection configuration

Set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` and `DB_PASSWORD` in the private environment. The application builds `DATABASE_URL` from those values.

## Record count verification

After import, compare local and Hostinger counts for users, organizations, orders, tasks, payments and contracts. Also compare payment totals. Confirm `/api/health` returns `database: up`.

## Private files

Local private files live in `storage/private`. Copy that folder to the Hostinger persistent upload directory after deploy. Do not place contracts, deliverables, payment proofs or profile pictures in `public_html`.

The verified private-file archive for this release is:

`C:\Users\sudha\ContentClubBackup\pre-github-cleanup-20261220-151243\storage-private`

## Restore

```powershell
npm run db:restore -- C:\Users\<you>\ContentClubBackup\mysql\<file>.sql
```

Restore only onto the intended MySQL database.

## Rollback

1. Stop the Node app.
2. Restore the latest MySQL dump.
3. Restore the matching `storage/private` copy.
4. Redeploy the previous approved build.
5. Check `/api/health`.

Migration rollback is limited to restoring the dump taken before the change. Do not reverse migrations by dropping production tables.

The original PostgreSQL database remains intact and is not part of this Node.js release.
