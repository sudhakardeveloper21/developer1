# V2 frontend functionality audit (Phase 19)

## Wired in this pass

- Admin modals: lead, payment, contract, task (in `base_dashboard.html`)
- Profile: real forms → `accounts:profile_update`, image upload/remove, `change_password`
- Notifications: header badge, dropdown, mark all read (admin/client)
- List search/filter/pagination (GET)
- Order workflow form on detail page

## Not browser-automated

Automated browser verification was not run in this environment. Manual smoke:

1. Login as Super Admin → admin dashboard charts load (non-zero or empty).
2. Create lead via Leads → Add Lead modal.
3. Bell icon shows unread count after client task submission.
4. Profile → change password → re-login with new password.
5. Client user cannot open another client's order URL (redirect).

## Phase 20–25 updates

- Detail inline edit: client, employee, order, lead, service, package, contract (admin); task edit on task detail.
- Uploads: admin order/task (purpose + client visibility), employee task upload, client order requirements.
- Employee notifications list + mark all read.
- Playwright smoke: landing + login (`tests/e2e/test_browser_smoke.py`).

## Remaining UI polish

- List row `data-demo-toast` edit/export stubs.
- Client task detail approve/revision buttons (demo toasts).
- Administrator permission matrix checkboxes (visual only).