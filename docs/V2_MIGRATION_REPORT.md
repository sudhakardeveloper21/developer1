# V2 migration report — Phase 2

**Date:** 2026-12-10  
**Database:** `content_club_db` @ PostgreSQL 19.0  
**User:** `content_club_user`

## Pre-migration review

| Item | Status |
|------|--------|
| Custom `accounts.User` (email login) | OK |
| `AUTH_USER_MODEL = accounts.User` | OK |
| Unique email on `accounts_user` | OK |
| Password hashing via `UserManager` / `set_password` | OK |
| Seven `UserRole` values | OK |
| Organization + profiles + OTP + catalog + order/task/attachment | OK |
| No duplicate model apps | OK |

**Gaps (non-blocking for migrations):**

- `AdministratorProfile` has no explicit `permission_groups` M2M yet (planned with Django Groups in RBAC phase).
- Profile type exclusivity (one user → one profile kind) is **application-enforced** in later phases, not a DB constraint.

## Commands

| Command | Result |
|---------|--------|
| `manage.py check` | No issues |
| `makemigrations --check --dry-run` | No changes detected |
| `migrate` | All applied successfully |
| `showmigrations` | All `[X]` for accounts, auth, admin, contenttypes, core, orders, sessions, tasks |

## Applied app migrations

**accounts:** `0001_initial`, `0002_initial`  
**core:** `0001_initial`, `0002_initial`  
**orders:** `0001_initial`  
**tasks:** `0001_initial`  
**sessions:** `0001_initial`  
**auth / admin / contenttypes:** Django defaults (support swappable `accounts.User`)

## Post-migration schema

- **22** tables in `public`
- **36** foreign-key constraints
- **107** indexes (including PK/unique)
- Required business tables present (user, profiles, OTP, orders, tasks, attachments, session)

## CRUD verification

`scripts/verify_db_crud_rollback.py` — create/read relationships + duplicate-email rejection inside a transaction rolled back with `transaction.set_rollback(True)` — **OK**, no leftover rows.

## UI

No template, CSS, or JavaScript files modified in Phase 2.