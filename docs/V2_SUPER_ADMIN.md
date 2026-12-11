# V2 Super Admin setup

## Prerequisites

- PostgreSQL `content_club_db` migrated
- `AUTH_USER_MODEL = accounts.User`

## Create Super Admin (interactive)

```powershell
cd "C:\urban nexus projects\content club crm"
.\.venv\Scripts\python manage.py create_super_admin
```

Prompts:

1. Full name  
2. Email address  
3. Password (hidden)  
4. Confirm password  
5. Organization name (default: Urban Nexus)

The command validates email format, applies Django password validators, rejects duplicate emails, creates `AdministratorProfile`, and adds the Django auth `Super Admin` group.

## Verify

```powershell
.\.venv\Scripts\python manage.py verify_super_admin
.\.venv\Scripts\python manage.py verify_super_admin --test-auth
```

`--test-auth` prompts for email/password once to confirm `authenticate()` (nothing is logged).

## Module access (current status)

| Area | V2 Phase 3 status |
|------|-------------------|
| Admin dashboard UI | V1 mock views — **no login gate yet** |
| Employee / client / administrator management | UI modals — **backend CRUD not wired** |
| Orders / tasks | Models exist — **portal still mock data** |
| Services / packages | DB models — **seed optional, admin UI mock** |
| Application settings | UI shell only |

Super Admin has Django `is_superuser` (full Django admin + future RBAC). Custom dashboard authorization lands in **Phase 4–6**.