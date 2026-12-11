# V2 security report (local verification)

## Authentication

- Password + OTP login with rate limits; OTP hashed, purpose-isolated (login vs recovery).
- Invitations and recovery tokens expire; sessions DB-backed with rotation on login.

## Authorization

- Seven roles enforced via `require_permission` and access helpers (`user_can_access_order`, `user_can_access_task`).
- Organization and client isolation covered in `tests/test_crm_security.py`.
- CSRF enforced on POST routes (verified in security tests).

## Files

- Private storage; downloads via `/files/<uuid>/download/` with `user_can_download_attachment`.
- Upload validation (extension, MIME, size) in `apps.core.files.validation`.

## Credentials

- `.env` not committed; use `.env.example` placeholders only.
- Tests use locmem email; no real SMTP in automated runs.

## `manage.py check --deploy` (local)

Expected warnings while `DEBUG=True` and HTTP dev: HSTS, SSL redirect, secure cookies, CSRF cookie secure. Enable in production settings module only.

## Residual / V3

- `data-demo-toast` buttons on some list/filter UIs (cosmetic only; no auth impact).
- Malware scanning not implemented (document limitation in file module).
- Full penetration test and production TLS not performed in V2 scope.