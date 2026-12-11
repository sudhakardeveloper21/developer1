# V2 E2E test report (final acceptance)

## Automated (Playwright + test DB)

| Test | Result |
|------|--------|
| Landing page | Pass |
| Login page | Pass |
| Admin password login → dashboard | Pass |
| Client blocked from admin portal | Pass |
| OTP login (controlled OTP mock) | Pass |
| Invitation `/activate/<token>/` page | Pass |
| Eight-stage order workflow + deliverable link + download (client session) | Pass |
| Login at 1440, 1280, 768, 390 | Pass |

Run: `.\.venv\Scripts\python.exe manage.py test tests.e2e --keepdb`  
Or full suite: `manage.py test tests --keepdb`

## Partial / manual

- Browser-only create administrator/employee/client modals
- Forgot password / reset password UI clicks
- Employee production upload through file picker UI
- All seven roles exercised in browser
- Console audit on every dashboard page

See `docs/V2_MANUAL_TESTING_GUIDE.md`

## Gmail inbox

**Not verified** in automation.