# Security audit

## Fixed in this release

- Nested API payloads no longer include `passwordHash`.
- Date of birth is stripped from JSON except `/api/auth/me`.
- Login regenerates the session ID.
- Mutating CSRF retries were removed.
- Profile images are served only from the private upload root.
- Profile uploads check JPG/PNG/WEBP magic bytes.
- Admin uploads and attachment deletes require `task.manage`.
- Password reset revokes existing sessions.
- Helmet Content Security Policy is enabled.
- Production responses no longer include demo activation paths.
- Approval releases only the latest deliverable version files to the client.
- Quality submission requires at least one work file.

## Still verified as present

- CSRF on mutating routes
- HttpOnly SameSite session cookies
- Organization and client scoping on the main CRM routes
- Hashed activation and password-change tokens
- Private file storage
- Rate limits on login, OTP and password-change requests

## Remaining notes

- `CSRF_SECRET` is unused. CSRF uses a session-bound token.
- Magic-byte checks are applied to profile images. Other uploads still use extension and size checks.
- Full independent penetration testing was not performed.
