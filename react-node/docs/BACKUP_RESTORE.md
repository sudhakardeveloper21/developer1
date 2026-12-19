# Database backup, restore and private files

## Backup

```powershell
cd react-node
npm.cmd run db:backup
```

The dump is written to `%USERPROFILE%\ContentClubBackup\mysql`. It stays outside the repository.

## Restore

```powershell
npm.cmd run db:restore -- C:\Users\<you>\ContentClubBackup\mysql\<file>.sql
```

Restore only onto the intended MySQL database. Do not restore onto PostgreSQL.

## Private files

Local private files live in `react-node/storage/private`. Copy that folder to the Hostinger persistent upload directory after deploy. Do not place contracts or deliverables in `public_html`.

## Rollback

1. Stop the Node app.
2. Restore the latest MySQL dump.
3. Restore the matching `storage/private` copy.
4. Redeploy the previous approved build.
5. Check `/api/health`.
