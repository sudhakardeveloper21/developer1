# Demo test report

Date: 2026-12-18

## Executed

- `manage.py check` — no issues
- `manage.py makemigrations --check --dry-run` — no pending model changes after the new migrations were created
- Migrations applied to local PostgreSQL `content_club_db` on `127.0.0.1`
- `tests.test_subscription_uat` — 4 tests, OK
- `tests.test_lp_content_club`, `tests.test_demo_phase2`, and the previously failing CRM modules — OK after public-id allocation skipped existing ids
- Unit modules `tests/test_*.py` — 136 tests, OK
- Full suite including Playwright earlier: 140 tests, 9 errors, all Playwright browser launch failures because Chromium is not installed
- `seed_demo` run twice; second run did not duplicate the demo organization records
- `reset_demo --dry-run` — no rows deleted

## Not executed

- Playwright scenarios, because the browser executable is missing
- A full 32-step manual UAT walkthrough in the browser
- `manage.py check --deploy` against a production secret and host list

## Demo counts after seed

- Clients: 5
- Employees: 6
- Subscription requests: 15
- Subscriptions: 5
- Orders: 17
- Tasks: 33
- Payments: 20
- Contracts: 10
- Deliverables: 20
- Revision requests: 5
