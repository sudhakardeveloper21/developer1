# Manual testing guide (local)

Base URL: `http://127.0.0.1:8000` (set `APP_URL` in `.env` accordingly).

## Start server

```powershell
cd "C:\urban nexus projects\content club crm"
.\.venv\Scripts\python.exe manage.py runserver
```

Use existing Super Admin credentials (do not reset production account).

## Checklist

1. **Login** — `/login/` password and OTP; logout clears session.
2. **Admin dashboard** — `/admin-portal/dashboard/` KPIs non-zero with real data.
3. **Clients** — create invite; detail inline edit; activate/deactivate.
4. **Orders** — create order; client receives confirmation email (check test inbox); edit requirements; upload attachment; advance all eight workflow stages.
5. **Tasks** — create + assign; employee notification; reassign; upload deliverable with client visible; client download.
6. **Files** — `/files/<uuid>/download/` denied when logged out or wrong role.
7. **Notifications** — header badge; mark read; mark all read (admin, client, employee).
8. **Profile** — `/admin-portal/profile/` image upload and password change.
9. **Public** — `/`, services, package order form (no live payment).
10. **Employee / client portals** — role-appropriate menus only.

## Regression

```powershell
.\.venv\Scripts\python.exe manage.py test tests --keepdb -v 2
```