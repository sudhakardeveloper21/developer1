# V2 account settings

## Endpoints

- `POST /accounts/profile/update/` — name, phone
- `POST /accounts/profile/image/` — profile image upload (validated)
- `POST /accounts/profile/image/remove/`
- `POST /accounts/profile/change-password/` — current + new + confirm; validates strength; `update_session_auth_hash`; clears other sessions; sends `password_changed` email

## UI

Shared component: `templates/components/dashboard_profile_page.html` on all portal profile pages.

## Tests

`tests/test_account_settings.py`