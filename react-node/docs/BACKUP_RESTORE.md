# Database backup, restore and private files

## Latest checkpoint

Created on 20 December 2026 before the final local release work:

- MySQL dump: `C:\Users\sudha\ContentClubBackup\mysql\content_club_db-2026-12-19T18-13-41-731Z.sql`
- Dump size: 364964 bytes, 33 `CREATE TABLE` statements, completed marker present
- Private files: `C:\Users\sudha\ContentClubBackup\pre-final-20261219\storage-private` (55 files)
- Source checkpoint: `C:\Users\sudha\ContentClubBackup\pre-final-20261219\source`

These copies stay outside the Git repository.

## Backup

```powershell
cd react-node
npm.cmd run db:backup
```

The dump is written to `%USERPROFILE%\ContentClubBackup\mysql`.

## Restore

```powershell
npm.cmd run db:restore -- C:\Users\<you>\ContentClubBackup\mysql\<file>.sql
```

Restore only onto the intended MySQL database. Do not restore onto PostgreSQL. Do not use `prisma migrate reset` in production.

## Private files

Local private files live in `react-node/storage/private`. Copy that folder to the Hostinger persistent upload directory after deploy. Do not place contracts or deliverables in `public_html`.

## Rollback

1. Stop the Node app.
2. Restore the latest MySQL dump.
3. Restore the matching `storage/private` copy.
4. Redeploy the previous approved build.
5. Check `/api/health`.

Migration rollback is limited to restoring the dump taken before the change. Do not reverse migrations by dropping production tables.
