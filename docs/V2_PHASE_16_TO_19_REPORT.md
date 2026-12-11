# V2 Phases 16–19 — completion report

Date: 2026-12-11

## Phase status

| Phase | Status |
|-------|--------|
| 16 Email & notifications | **Done (core)** |
| 17 Dashboards | **Done (core)** |
| 18 Profile & settings | **Done** |
| 19 Frontend & security gaps | **Partial** — modals, profile, header; browser E2E not run |

## Migrations

- `core.0005_phase16_notifications` — notification metadata, email delivery fields, dedupe constraint

## Tests

Run: `.\.venv\Scripts\python.exe manage.py test tests --keepdb`

Expected: **111+ tests** (97 baseline + notifications, dashboards, security, account settings).

## Phase 16 highlights

- `apps/core/notifications/service.py` — centralized `notify()`, dedupe, on-commit email, retry helper
- Email templates: `order_update`, `task_update`, `account_status`, `generic_notification`
- Header unread badge + dropdown; mark read / mark all read
- Lifecycle hooks: order stage, account status, client task submission

## Phase 17 highlights

- Expanded admin KPIs and financial split (order value / recorded / outstanding)
- Real Chart.js data via `dashboard_charts.py`
- Employee/client dashboard extras wired

## Phase 18 highlights

- Shared profile component with real POST to `accounts:profile_*` and `change_password`
- Private profile image upload/remove

## Phase 19 highlights

- Modals: lead, payment, contract, task (admin base layout)
- `tests/test_crm_security.py` — CSRF, cross-org, cross-client order
- Client order detail access fix

## Remaining / polish

- Browser automation not executed (manual URLs below)
- Lead/payment/contract **inline edit** on detail pages (POST routes exist for some)
- Task assignment email on employee reassignment (in-app only today)
- Order confirmation email on create (not yet hooked)
- Administrator profile edit fields (studio managers)
- Employee portal mark-all-read URL parity
- Deliverable upload UI on employee/client task pages (admin task upload exists)

## Mock references

- `apps/core/mock.py` — seed/demo JSON only
- `demo_user.py` — unauthenticated header fallback only
- No production dashboard mock data

## Manual URLs

- http://127.0.0.1:8000/login/
- http://127.0.0.1:8000/admin-portal/dashboard/
- http://127.0.0.1:8000/admin-portal/notifications/
- http://127.0.0.1:8000/admin-portal/profile/ (via header)
- http://127.0.0.1:8000/employee/dashboard/
- http://127.0.0.1:8000/client/dashboard/

## Security

- Cross-client order detail blocked
- CSRF enforced on CRM POST actions
- Notification detail scoped to recipient org + user