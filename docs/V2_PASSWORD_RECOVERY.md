# V2 Phase 7 — Password recovery

## Flow

1. **http://127.0.0.1:8000/forgot-password/** — enter email (generic response).
2. **http://127.0.0.1:8000/forgot-password/verify/** — enter 6-digit recovery OTP.
3. **http://127.0.0.1:8000/reset-password/** — new password + confirm (requires `PasswordResetGrant` in session).

Recovery OTP uses `OTPPurpose.PASSWORD_RESET`. It **does not** call `auth_login`.

After reset: password hashed, all Django sessions cleared for the user, recovery challenges invalidated, confirmation email sent, redirect to login.

## Settings

- `PASSWORD_RESET_GRANT_SECONDS` (default 900) — reset form authorization TTL.
- Shares OTP expiry, resend, and rate limits with login OTP env vars.

## Manual test

Use a test account (not production Super Admin unless you intend to change that password). Request recovery → Gmail code → verify → set new password → login with new password.