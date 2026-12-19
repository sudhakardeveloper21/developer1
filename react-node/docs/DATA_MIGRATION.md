# PostgreSQL to MySQL data migration

The PostgreSQL database stays intact. Do not reset it.

1. Keep the existing archive at `%USERPROFILE%\ContentClubBackup\content_club_db.backup`.
2. Media files were copied to `%USERPROFILE%\ContentClubBackup\media`.
3. Replace the MySQL placeholder password and write it only to `react-node/.env`.
4. Create tables with `npm.cmd run db:push`. Production deploys should use `npm.cmd run db:migrate`.
5. Export Django records with the read-only script:

```powershell
npm.cmd run db:export-postgres
```

The export is written to `%USERPROFILE%\ContentClubBackup\mysql-migration\django-export.json`. That file contains password hashes and must stay outside the repository.

6. Import into MySQL:

```powershell
npm.cmd run db:import-mysql
```

The importer writes organizations, users, profiles, catalogue, leads, subscriptions, applications, orders, tasks, histories, deliverables, revisions, time logs, credit logs, payments, contracts, attachments, notifications, activity logs and invitations. Copy Django `password` hashes as-is. The Node login verifies `pbkdf2_sha256` and rehashes on success. Never export plaintext passwords.

7. Copy private files from `%USERPROFILE%\ContentClubBackup\media` into `react-node/storage/private`, keeping the stored relative paths used by imported records, including `private/contracts/...` and `private/deliverables/...`.

## Local migration result on 19 December 2026

The local MySQL database `content_club_db` was initialized and imported.

| Record | Count |
|---|---|
| Organizations | 2 |
| Users | 14 |
| Administrators | 1 |
| Employees | 7 |
| Clients | 6 |
| Services | 4 |
| Packages | 13 |
| Leads | 22 |
| Subscription applications | 15 |
| Subscriptions | 5 |
| Orders | 18 |
| Tasks | 34 |
| Payments | 20 |
| Contracts | 10 |
| Deliverables | 20 |

Payment totals and order totals matched the PostgreSQL export. All seven roles are present. Demo-domain accounts kept the shared demo password. The original Super Admin, the non-demo account manager and the non-demo client kept their existing password hashes.

Uploaded contracts and deliverables were copied into `storage/private`. Client downloads of a released deliverable, contract PDF and invoice PDF succeeded.

Do not run `npm.cmd run db:seed` after a Django import unless a catalogue row is actually missing. The importer already brought across the live packages.

If MySQL is empty and you are not importing Django users, create the first Super Admin with `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` in the private environment, then run `npm.cmd run db:bootstrap`.
