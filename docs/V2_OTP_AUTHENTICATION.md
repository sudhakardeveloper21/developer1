# V2 Phase 6 — Email OTP authentication

## Workflow

1. **Request** — `/login/otp/` or Email OTP tab on `/login/` (POST, CSRF).
2. **Verify** — `/login/verify/` (six-digit code, CSRF).
3. **Resend** — POST `/login/verify/resend/` (server enforces 60s cooldown).
4. **Session** — On success, `auth_login` + 30-day rolling DB session (same as password login).
5. **Routing** — `dashboard_reverse_for_user` + existing workspace middleware.

Unknown, inactive, or undeliverable addresses receive the same generic request message. A challenge is stored in session only when an active user receives a delivered email.

## Security

| Control | Implementation |
|---------|----------------|
| OTP generation | `secrets.randbelow` → 6 digits (leading zeros) |
| Storage | Django `make_password` / `check_password` on `OTPChallenge.otp_digest` |
| Purpose isolation | `OTPPurpose.LOGIN` vs `password_reset` / `invite` |
| Session binding | `OTPChallenge.session_key` must match current session |
| Invalidation | New issue/resend invalidates prior login challenges |
| Expiry | `OTP_EXPIRY_SECONDS` (default 300) |
| Resend cooldown | `OTP_RESEND_SECONDS` (default 60), backend + UI timer |
| Max verify attempts | `OTP_MAX_ATTEMPTS` (default 5) per challenge |
| Rate limits | `apps/accounts/otp_rate_limit.py` (IP + email/subject) |
| Enumeration | Generic copy; no auth on request alone |
| SMTP failure | Transaction rollback; no challenge persisted |
| Logging | No OTP values; masked recipients in email logs |

## Environment

| Variable | Default |
|----------|---------|
| `OTP_EXPIRY_SECONDS` | 300 |
| `OTP_RESEND_SECONDS` | 60 |
| `OTP_MAX_ATTEMPTS` | 5 |
| `OTP_REQUEST_RATE_LIMIT_ATTEMPTS` | 8 |
| `OTP_VERIFY_RATE_LIMIT_ATTEMPTS` | 15 |
| `OTP_RATE_LIMIT_WINDOW` | 900 |

## Email

- Templates: `templates/emails/login_otp.html`, `login_otp.txt`
- Subject: **Content Club — Your Login Verification Code**
- Delivery: `EmailService` (SMTP in production; `locmem` during `manage.py test`)

## Manual verification (local)

1. Run the dev server: `.\.venv\Scripts\python.exe manage.py runserver`
2. Open **http://127.0.0.1:8000/login/** (or **http://127.0.0.1:8000/login/otp/**).
3. Request OTP for your registered Super Admin email.
4. Check Gmail; enter the code on `/login/verify/`.
5. Confirm admin dashboard, logout, password login still works, resend after 60s.

Do not run automated tests against live SMTP; tests force `locmem` when `test` is in `sys.argv`.

## Code map

- `apps/accounts/otp.py` — issue, resend, verify
- `apps/accounts/views.py` — `login_otp`, `login_verify`, `login_otp_resend`
- `apps/accounts/models.py` — `OTPChallenge` (+ `session_key`, `invalidated_at`)
- `tests/test_otp_login.py` — Phase 6 automated coverage