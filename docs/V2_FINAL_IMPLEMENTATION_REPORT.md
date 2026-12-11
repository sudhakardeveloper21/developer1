# Version 2 — final acceptance report

**Date:** 2026-12-11 (final acceptance pass)

## Acceptance tasks completed

| Task | Outcome |
|------|---------|
| 1 Placeholder removal | `data-demo-toast` removed from templates; row edit links to detail; export labeled V3; client filters wired; employee deliverables link to tasks; client approve/revision wired |
| 2 Permission matrix | Read-only matrix from `permissions.py` + `permission_matrix.py` on administrator detail |
| 3–4 Playwright | Extended suite: login, OTP, invitation page, 8-stage workflow + deliverable, responsive login, unauthorized client |
| 5 Email | Template render tests + `docs/V2_EMAIL_MANUAL_VERIFICATION.md` |
| 6 Responsive | Playwright viewports 1440/1280/768/390 on login |
| 7 Regression | `check`, `makemigrations --check`, `migrate --plan`, full test suite |

## Functional defects resolved

- Demo toast buttons on client/employee/admin list actions
- Fake client task stats (now computed from DB)
- Client task approve/revision (backend `client_task_review_action`)
- Administrator permission matrix (was decorative; now reflects RBAC)
- Playwright + Django `TransactionTestCase` compatibility (`tests/e2e/base.py`)

## Remaining placeholders (V3 or cosmetic)

- Bulk list export (labeled V3 on admin lists)
- `demo_user` attach only when unauthenticated (production uses real session user)
- `mock_bundle` isolated in `apps/core/mock.py` (not used in production views)
- `V1_DEMO_MODE` off by default; login demo workspace gated

## Testing summary

| Metric | Value |
|--------|-------|
| Total automated tests | **125** |
| Passed | **125** (after acceptance fixes) |
| Failed | 0 |
| Skipped | 0 |
| Application (Django) | ~117 |
| Playwright e2e | 8 |

Command: `.\.venv\Scripts\python.exe manage.py test tests --keepdb -v 2`

## Browser coverage (automated)

- Landing + login smoke (2)
- Password admin login, client denied admin portal
- OTP login (mocked OTP code)
- Invitation activation page
- Full order eight-stage workflow + client deliverable visibility + authorized download (HTTP)
- Responsive login layouts (4 sizes)

**Not fully automated in browser:** every modal create flow, forgot-password UI walkthrough, profile image upload UI, all seven roles each action, Gmail inbox.

## Role permissions

- Central matrix tested in `tests/test_permission_matrix.py`
- E2E verifies client cannot access admin dashboard
- Remaining roles covered by existing `tests/test_permissions.py` and `tests/test_crm_security.py`

## Gmail / SMTP

- **Not confirmed in inbox.** Locmem + template tests pass. Manual procedure: `docs/V2_EMAIL_MANUAL_VERIFICATION.md`

## Final V2 acceptance decision

**Accepted for local development completion** with automated regression (125 tests) and extended Playwright coverage for core auth, workflow, and downloads.

**Not accepted for production release** until manual Gmail verification, full manual role checklist (`docs/V2_MANUAL_TESTING_GUIDE.md`), and production security settings are complete.

Super Admin credentials and application database records were not modified.