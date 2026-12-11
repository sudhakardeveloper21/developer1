# Content Club by Urban Nexus (Version 1)

Version 1 is a **UI-only** Django foundation for a content production CRM: public website, unified authentication screens (demo), and admin, employee, and client dashboard workspaces backed by local JSON mock data.

## Requirements

- Python 3.13+
- Node.js (Tailwind CSS build only)

## Setup

```powershell
cd "C:\urban nexus projects\content club crm"
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
npm install
npm run build:css
.\.venv\Scripts\python manage.py migrate
```

Regenerate mock data (optional):

```powershell
.\.venv\Scripts\python scripts\generate_mock_data.py
```

## Run

```powershell
.\.venv\Scripts\python manage.py runserver
```

Open: **http://127.0.0.1:8000/**

## Demo workspaces

Visit **http://127.0.0.1:8000/login/** and use **Demo Workspace selector** (no real authentication):

- Admin: `/admin-portal/dashboard/`
- Employee: `/employee/dashboard/`
- Client: `/client/dashboard/`

## Tests

```powershell
.\.venv\Scripts\python manage.py check
.\.venv\Scripts\python manage.py test tests.test_routes
.\.venv\Scripts\python scripts\smoke_all_urls.py
```

## Version 1 boundaries

No real auth, payments, email, file persistence, or business database models. See `docs/V1_SCOPE.md`.

## Documentation

- `docs/PROJECT_OVERVIEW.md`
- `docs/ROUTE_MAP.md`
- `docs/DESIGN_SYSTEM.md`
- `docs/V1_TEST_REPORT.md`