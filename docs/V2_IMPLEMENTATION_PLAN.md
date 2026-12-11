# Version 2 implementation plan

**Project:** Content Club by Urban Nexus  
**Date:** 2026-12-10  
**Status:** Phase 1 complete · Phase 2 database foundation in progress  

---

## 1. Executive summary

Version 1 delivered the full UI (public site, auth screens, admin/employee/client dashboards, forms, modals) using **mock JSON** and **demo workspace switching** without real Django authentication.

Version 2 connects that UI to a **Django 5.2 ORM backend**, **native auth**, **database-backed sessions**, **RBAC**, **persistent CRUD** for core entities, **file uploads**, and **automated tests**—without redesigning templates or replacing the stack.

---

## 2. V1 audit (current state)

### 2.1 Runtime

| Item | Value |
|------|--------|
| Python | 3.13.x |
| Django | 5.2.20 |
| Database (dev) | SQLite (`db.sqlite3`) |
| CSS | Tailwind local build |
| Frontend | Django templates, HTMX, Alpine.js, Lucide, Chart.js |

### 2.2 Django apps

| App | Purpose (V1) | Models (pre-V2) |
|-----|----------------|-----------------|
| `apps.core` | Mock loading, navigation, dashboard context | Empty |
| `apps.storefront` | Public marketing & order UI | Empty |
| `apps.accounts` | Auth **templates only** + demo workspace | Empty |
| `apps.admin_portal` | Admin UI views | Empty |
| `apps.employee_portal` | Employee UI views | Empty |
| `apps.client_portal` | Client UI views | Empty |
| `apps.orders` | Order URL stubs | Empty |
| `apps.tasks` | Task URL stubs | Empty |

**Migrations before V2:** Only Django built-in (`auth`, `sessions`, `admin`, `contenttypes`). **No custom app migrations.**

**V2 action taken:** Fresh SQLite + `AUTH_USER_MODEL = accounts.User` + initial domain migrations (safe because no production user data).

### 2.3 Simulated / demo behaviour

| Mechanism | Location | V2 replacement |
|-----------|----------|----------------|
| `mock_bundle()` JSON | `apps/core/mock.py`, all portal views | ORM queries + queryset filters |
| `demo_workspace` POST/GET | `apps/accounts/views.py`, `login.html` | Disabled when `V1_DEMO_MODE=False`; real login only |
| `data-demo-form` JS | `static/js/app.js`, modals | Real forms with CSRF + server validation |
| `data-demo-toast` / delete | `app.js`, list components | Real messages + DB actions |
| `attach_session_user` / `demo_user.py` | Header, sidebar, profile | `request.user` + profile relations |
| Hardcoded `CLIENT_ID = "CLT-001"` | `client_portal/views.py` | Authenticated client profile |
| Chart/report demo data | Admin dashboard | Label demo widgets; KPIs from DB where in scope |

### 2.4 Routes requiring authentication (target)

All paths under:

- `/admin-portal/**` (except future explicit public exceptions)
- `/employee/**`
- `/client/**`

Public remain:

- `/`, `/services/**`, `/packages/**`, storefront order **browse** (order **submit** requires auth in V2)
- `/login/**`, `/forgot-password/`, `/reset-password/`, `/register/` (register may stay invite-only)
- `/access-denied/`
- Static/media (media downloads via **authorized views** only)

Full list: `docs/ROUTE_MAP.md`, `scripts/smoke_all_urls.py`.

### 2.5 Reusable V1 components (preserve)

- `templates/layouts/base_dashboard.html`, `base_public.html`, `base_auth.html`
- `templates/components/dashboard_*`, `list_page.html`, `chart_canvas.html`, modals under `templates/forms/`
- `static/src/input.css`, `static/js/app.js` (trim demo interceptors per form as wired)
- `apps/core/navigation.py` (nav + permission filtering in V2)

### 2.6 Form → UI mapping reference

See `docs/FORM_BACKEND_MAPPING.md` (field-level mapping to ModelForms).

---

## 3. Proposed database structure (implemented Phase 2)

Central models:

- **`accounts.User`** — email login, role, status, profile image
- **`core.Organization`** — tenancy boundary
- **Profiles:** `AdministratorProfile`, `EmployeeProfile`, `ClientProfile` (1:1 User)
- **`core.Service`**, **`core.Package`** — catalog (seed from `mock_data/`)
- **`orders.Order`** — `CC-ORD-######` via `SequenceCounter`
- **`tasks.Task`** — `CC-TASK-######`
- **`core.Attachment`** — private files linked to order/task
- **`accounts.OTPChallenge`** — hashed OTP, expiry, attempts
- **`core.ActivityLog`** — security/audit events (no secrets)

ER details: `docs/DATABASE_SCHEMA.md`.

---

## 4. Authentication architecture

- Django `authenticate()` / `login()` / `logout()`
- **One** `User` model; role from DB only
- **Sessions:** `SESSION_ENGINE = db`, 30-day rolling cookie, `SESSION_SAVE_EVERY_REQUEST`
- **OTP:** 6-digit, HMAC-hashed, 5 min TTL, resend cooldown, max attempts
- **Password reset:** Django token generator + email
- **Rate limiting:** cache-backed throttling (login, OTP send/verify, reset request)
- **Redirects:** role → dashboard URL names (`admin_portal:dashboard`, etc.)
- **Logout:** CSRF POST only

Service module (planned): `apps/accounts/services/auth.py`, `otp.py`, `password_reset.py`.

---

## 5. Development phases

| Phase | Scope | Status |
|-------|--------|--------|
| **1** | Audit + this plan + checkpoint | **Done** |
| **2** | Env, models, migrations, seed command | **In progress** |
| **3** | Password login + protect dashboards | Pending |
| **4** | Sessions + logout POST | Pending |
| **5** | OTP + forgot/reset password | Pending |
| **6** | RBAC + org isolation | Pending |
| **7** | Add Client / Employee / Administrator | Pending |
| **8** | Orders, tasks, uploads, listings | Pending |
| **9** | Dashboard KPIs from DB | Pending |
| **10** | Full regression + Playwright | Pending |

---

## 6. Affected files (rolling)

**New / major:**

- `config/env.py`, `config/settings.py`
- `apps/accounts/models.py`, `managers.py`, `services/*`, `forms/*`, `views.py`
- `apps/core/models.py`, `authorization.py`, `management/commands/seed_demo_data.py`
- `apps/orders/models.py`, `apps/tasks/models.py`
- `tests/test_auth.py`, `tests/test_sessions.py`, …
- `e2e/` Playwright specs (to be reintroduced)
- `docs/V2_*`, `docs/AUTHENTICATION_GUIDE.md`, etc.

**Templates (wire only, minimal markup changes):**

- `templates/authentication/*.html` — form actions, CSRF, errors, remove/hide demo selector
- `templates/forms/add_*.html` — `name=` attributes, POST endpoints
- `templates/components/dashboard_header.html` — logout POST form
- `templates/components/dashboard_profile_page.html` — real profile form

**Unchanged visually:** layouts, Tailwind components, sidebar structure.

---

## 7. Testing strategy

### 7.1 Django `TestCase`

- Auth (password, OTP, reset, rate limits)
- Sessions (persist, logout, inactive user)
- RBAC (403, cross-org, object-level)
- Forms (create client/employee/admin/order/task)
- Uploads (validation, authorized download)

### 7.2 Playwright

- Isolated test users (created in test setup, no secrets in repo)
- 30+ navigations per dashboard without login bounce
- E2E create flows

### 7.3 PostgreSQL

- Optional CI job: `DATABASE_URL=postgresql://...` + migrate + test suite

### 7.4 SMTP

- Tests use `locmem` / console backend
- `manage.py test_smtp` for manual Gmail verification (developer credentials in `.env` only)

---

## 8. Local developer workflow

```powershell
cd "C:\urban nexus projects\content club crm"
copy .env.example .env
# Set DJANGO_SECRET_KEY (generate with: python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())")

.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\python manage.py migrate
.\.venv\Scripts\python manage.py create_super_admin   # interactive (to be added)
.\.venv\Scripts\python manage.py seed_demo_data       # optional demo org/catalog
npm run build:css
.\.venv\Scripts\python manage.py runserver
```

**Fresh DB / custom user:** delete `db.sqlite3`, run `migrate` (documented for dev only).

---

## 9. Git checkpoint

Before V2 backend edits: commit/tag **V1 UI complete** on branch `main` (local). Subsequent work on `feature/v2-backend` recommended.

---

## 10. Risks and mitigations

| Risk | Mitigation |
|------|------------|
| Session loss on restart | Stable `DJANGO_SECRET_KEY`, DB sessions, tests in Phase 4 |
| Privilege escalation via forms | Server-side role checks, no role fields on client-submitted forms |
| Mixed mock/real data | `seed_demo_data` flags; dashboard labels for demo charts |
| Pillow/DB driver missing | Document in `requirements.txt` |

---

## 11. Version 3 (explicitly out of scope)

8-stage production automation, payments, contracts workflow, WhatsApp, advanced reports, cloud storage — UI may remain as **demo** per `docs/V3_PENDING_FEATURES.md`.