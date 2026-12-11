# V2 test report (final acceptance)

**Date:** 2026-12-11

| Metric | Value |
|--------|-------|
| Tests discovered | 125 |
| Passed | 125 |
| Failed | 0 |
| Skipped | 0 |
| Command | `.\.venv\Scripts\python.exe manage.py test tests --keepdb` |
| Database | `content_club_test_db` |
| Coverage | Not measured |

## Breakdown

- Core application modules: auth, OTP, recovery, CRM, files, notifications, security, dashboards, permissions, email templates
- E2E: `tests/e2e/test_browser_smoke.py` (2), `tests/e2e/test_v2_acceptance.py` (6)

## Gmail

Not verified in a real inbox; see `docs/V2_EMAIL_MANUAL_VERIFICATION.md`