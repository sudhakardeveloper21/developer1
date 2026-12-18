# Current application audit

Date: 2026-12-17. Branch `main` at `98b15b4`.

## Stack

Django 5.2, PostgreSQL, templates, Tailwind, HTMX, Alpine, Chart.js, Lucide, Gmail SMTP, database sessions. Not Next.js.

## What is already in the codebase

- Three workspaces: admin, employee, client. Seven roles in `apps/accounts`.
- OTP login, password recovery, invitations, activation at `accounts:activate_account` (`/activate/<token>/`).
- Account deletion for administrators, employees and clients in `apps/admin_portal/delete_records.py` and `crm_actions.py`. Super Admin and the signed-in user are protected. Email reuse after delete is covered by tests.
- CRM leads, orders, tasks, notifications, files, and a public enquiry that creates a `Lead`.
- Advertising homepage at `/` and `/lp/content-club/`. Classic storefront remains at `/classic/`.
- Verified shoot and bundle prices live in `apps/storefront/verified_catalog.py`. Subscription and agent standalone prices are intentionally unpublished.

## PowerShell installers

`install_employee_delete.py`, `install_account_delete_only.py`, and `install_account_delete_v2.py` exist at the repo root. They are one-off patchers. The behavior they targeted is already in source (`delete_records.py`, invitation path, activation `ValidationError` handling). Do not re-run them.

## Fixes applied in this pass

- Invitation emails now build the activation URL with `reverse("accounts:activate_account")` plus `APP_URL`.
- Homepage rebuilt to the approved section structure (navy header, cream hero, service cards, package tabs, bundles, process, portal, portfolio, FAQ, enquiry).
- `seed_approved_catalog` management command creates the ten approved packages idempotently. Unpublished subscription and agent prices stay inactive at ₹0.

## Not completed in this pass

Original v0.1–v1.0 items that still need product work: Razorpay live checkout and webhooks, WhatsApp, recurring subscription billing, full Kanban sales stages matching the original seven-stage pipeline, gross-margin dashboard formula, Playwright screenshot pack, and a 500-order performance run. These are blocked or too large to claim as done without credentials and a dedicated implementation pass. See `docs/DEVELOPMENT_PROGRESS.md`.
