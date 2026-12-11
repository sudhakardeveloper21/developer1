# V2 Phase 4 — Authentication & sessions

## Implemented

- Password login at `/login/` (`EmailAuthBackend`, case-insensitive email)
- `authenticate()` + `login()` + DB sessions (30-day rolling, env-controlled secure cookies)
- Role-based redirect per `apps/accounts/routing.py`
- `DashboardAccessMiddleware` protects `/admin-portal/`, `/employee/`, `/client/`
- Logout via **POST** + CSRF (`components/logout_form.html`)
- Login rate limiting (cache, env `LOGIN_RATE_LIMIT_*`)
- Demo workspace hidden when `V1_DEMO_MODE=False`

## Manual verification

1. Start server: `.venv\Scripts\python.exe manage.py runserver`
2. Open `/login/` — sign in with your Super Admin email
3. Expect redirect to `/admin-portal/dashboard/`
4. Refresh, new tab, navigate — session persists
5. Log out from profile menu (POST) — redirected to login; `/admin-portal/` redirects to login

## Automated tests

- `tests/test_routing.py` — pass (no DB)
- `tests/test_auth_login.py` — requires PostgreSQL test database (`content_club_test_db`) with `--keepdb` because `content_club_user` lacks `CREATEDB`