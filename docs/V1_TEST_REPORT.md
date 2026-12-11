# V1 test report

Executed on local development environment:

| Check | Result |
|-------|--------|
| `python manage.py check` | Pass |
| `python manage.py test tests.test_routes` | Pass (4 tests) |
| `npm run build:css` | Pass |
| `scripts/smoke_all_urls.py` | Run after `sys.path` fix (see README) |

## Notes

- Playwright browser matrix not automated in CI for this drop; manual responsive pass recommended.
- Authentication, payments, and file uploads are demonstration-only.