# Gmail / SMTP manual verification (authorized recipient only)

Automated tests use `locmem` email. **Inbox delivery is not confirmed** until you run this procedure yourself with a recipient you control.

## Prerequisites

- `.env` configured with Gmail SMTP placeholders (never commit real secrets).
- `EMAIL_BACKEND` set to SMTP for this test only in a **local shell**, not in shared CI.
- A single **test recipient** address you own (e.g. a dedicated Gmail alias).

## Procedure

1. Stop the dev server. In a temporary shell session, set:
   - `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`
   - Valid `EMAIL_HOST_USER` / `EMAIL_HOST_PASSWORD` (app password).
   - `DEFAULT_FROM_EMAIL` matching the SMTP user.

2. Start server: `.\.venv\Scripts\python.exe manage.py runserver`

3. Trigger each flow **once** to the test recipient account only:

   | Flow | How to trigger |
   |------|----------------|
   | Invitation | Admin → invite new employee/client to test email |
   | Login OTP | Login → Email OTP tab → test user email |
   | Password recovery | Forgot password → test user email |
   | Order confirmation | Admin creates order for that client |
   | Task assignment | Admin creates task with employee assignee (employee email) |
   | Task reassignment | Admin changes assignee on task detail |
   | Order status | Admin advances order stage |
   | Deliverable | Upload deliverable + client visible on task |
   | Order completed | Advance order to **Completed** |

4. In Gmail, confirm subject lines and links (activation, login, client order URL). Mark checklist in `docs/V2_RELEASE_CHECKLIST.md`.

5. Restore prior `.env` / restart server if you changed email backend for the test.

**Do not** bulk-send or use production client emails for this test.