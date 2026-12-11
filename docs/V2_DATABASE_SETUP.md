# V2 database setup (PostgreSQL)

## Requirements

- PostgreSQL **14+** (project verified on **19.0** for development)
- Application user with **CONNECT** on `content_club_db` and **CREATE** on schema `public` (for migrations)
- **Do not** use the `postgres` superuser for Django

## Environment (`.env`)

```dotenv
DB_NAME=content_club_db
DB_USER=content_club_user
DB_PASSWORD=your_password
DB_HOST=127.0.0.1
DB_PORT=5432
```

SQLite is disabled when `DB_NAME` is set (`config/env.py`).

## Migrate

```powershell
cd "C:\urban nexus projects\content club crm"
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\python manage.py check
.\.venv\Scripts\python manage.py migrate
```

## Verify connection

```powershell
.\.venv\Scripts\python scripts\verify_postgres_connection.py
.\.venv\Scripts\python scripts\verify_db_schema.py
.\.venv\Scripts\python scripts\verify_db_crud_rollback.py
```

## Automated tests (separate database)

`content_club_user` does **not** have `CREATEDB`. Ask your DBA to create:

- Database: `content_club_test_db`
- Owner or grants: `CONNECT`, `CREATE` on schema `public` for `content_club_user`

Then:

```powershell
$env:DJANGO_TEST_DATABASE="content_club_test_db"
.\.venv\Scripts\python manage.py migrate
.\.venv\Scripts\python manage.py test tests.test_models --keepdb
```

## Fresh development reset (destructive — dev only)

Only when explicitly approved: drop all tables or drop database and re-run `migrate`. **Not** used in V2 Phase 2 on `content_club_db`.