# CSRF and session lifecycle

## Previous symptom

After logout, the next login could fail with `Invalid CSRF token` unless the browser was refreshed.

## Root cause

The CSRF token lives in the MySQL-backed session. Logout destroys that session. The browser client previously kept the old in-memory token and could submit it with the next login. Login also reused the anonymous session ID.

## Fix

- Login and OTP verification now call `session.regenerate()`, issue a new CSRF token, and save the authenticated session.
- The login page clears the cached token and fetches a fresh token before submit.
- Logout destroys the session, clears `cc.sid`, then the shell fetches a new CSRF token before returning to login.
- The API client no longer retries mutating requests after a CSRF failure.
- CSRF protection remains enabled. Stale tokens are still rejected.

## Verification

- Integration: stale CSRF after logout returns 403; a fresh token logs in again.
- Playwright: 10 consecutive login/logout cycles without a browser refresh.
