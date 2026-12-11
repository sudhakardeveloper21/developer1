# V2 Phase 5 — Gmail SMTP and email service

## Environment variables

Loaded via `config/env.load_dotenv` and `config/email.build_email_settings()`:

| Variable | Purpose |
|----------|---------|
| `EMAIL_BACKEND` | Use `django.core.mail.backends.smtp.EmailBackend` for Gmail |
| `EMAIL_HOST` | `smtp.gmail.com` |
| `EMAIL_PORT` | `587` (TLS) |
| `EMAIL_USE_TLS` | `True` |
| `EMAIL_USE_SSL` | `False` (set in settings; do not enable with TLS on 587) |
| `EMAIL_TIMEOUT` | `30` seconds |
| `EMAIL_HOST_USER` | Gmail address |
| `EMAIL_HOST_PASSWORD` | Gmail App Password (never committed or logged) |
| `DEFAULT_FROM_EMAIL` | From address (defaults to `EMAIL_HOST_USER`) |
| `EMAIL_SENDER_NAME` | Display name in From header |

Startup and `manage.py check` validate SMTP settings when the SMTP backend is selected. Missing credentials raise `ImproperlyConfigured` — there is **no** automatic fallback to the console backend.

## CRM notification emails (Phase 16)

Transactional CRM emails use the same `EmailService` via `apps/core/notifications/service.py` (`notify(..., send_email=True)`). Delivery is attempted **after** `transaction.on_commit`. Status is stored on `InAppNotification.email_status` (`accepted` = SMTP accepted, not inbox-confirmed). See `docs/V2_NOTIFICATION_SYSTEM.md`.

## Centralized service

`apps.core.email.EmailService`:

- Renders `templates/emails/<name>.html` with optional `.<name>.txt`
- Plain-text fallback from HTML when `.txt` is missing
- Single or multiple recipients
- Configurable `sender_name` and template `context`
- Returns `EmailDeliveryResult` (success, error type/message, backend)
- Logs masked recipient addresses only

**Login OTP** uses this service (`templates/emails/login_otp.*`) — see `docs/V2_OTP_AUTHENTICATION.md`.

Future workflows (password reset, invitations, orders, tasks) should call the same service.

## Manual SMTP verification

```powershell
.\.venv\Scripts\python.exe manage.py test_smtp --to you@example.com
```

Credentials are read from `.env` only; the command does not print the app password.

## Automated tests

`tests/test_email_service.py` uses `locmem` backend — no live Gmail calls in CI/local test runs.