# Department and job role migration

This release adds department and job-role management without changing login roles or task-assignment permissions.

## What changes

- New tables: `departments`, `job_roles`
- New nullable columns on `employee_profiles`: `department_id`, `job_role_id`
- Existing `department` and `designation` text columns stay in place
- Existing employees keep their current records; the new relationships start empty until assigned

## Local backup and migrate

```powershell
npm run db:backup
npx prisma validate
npm run db:migrate
```

`npm run db:migrate` runs `prisma migrate deploy`. Do not use `prisma migrate reset` or `prisma db push --force-reset`.

## Hostinger production migrate

After the production branch is approved and deployed:

1. Back up the Hostinger MySQL database.
2. Confirm `/api/health` reports the database is up.
3. On the Hostinger account, from the current application directory, run:

```sh
npm run db:migrate
```

That command applies pending Prisma migrations only. It does not reset, replace or overwrite existing data.

4. Restart the Node.js application if Hostinger did not already restart it.
5. Confirm `/api/health`, admin login, department creation, job-role creation, and employee assignment.

## Rollback

Application rollback: redeploy the previous production commit `64716a4`.

Database rollback, only if the new tables must be removed after a verified backup:

```sql
ALTER TABLE `employee_profiles` DROP FOREIGN KEY `employee_profiles_department_id_fkey`;
ALTER TABLE `employee_profiles` DROP FOREIGN KEY `employee_profiles_job_role_id_fkey`;
ALTER TABLE `employee_profiles` DROP COLUMN `department_id`;
ALTER TABLE `employee_profiles` DROP COLUMN `job_role_id`;
DROP TABLE `job_roles`;
DROP TABLE `departments`;
DELETE FROM `_prisma_migrations` WHERE `migration_name` = '20261221120000_department_job_roles';
```

Restore the pre-migration dump if a full database rollback is required. Do not restore over production unless the backup has been verified.
