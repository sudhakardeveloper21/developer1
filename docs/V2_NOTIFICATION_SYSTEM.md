# V2 notification system

## In-app (`InAppNotification`)

- Extended fields: `notification_type`, `action_url`, `related_public_id`, `dedupe_key`, `email_status`, `email_error`, `email_sent_at`.
- Service: `apps/core/notifications/service.py` — `notify()`, `retry_notification_email()`.
- Queries: `apps/core/notifications/queries.py` — unread count, header list, pagination.
- UI: dashboard header badge + dropdown; list pages with read/unread filter; mark read / mark all read.

## Email

- Sent via existing `EmailService` after `transaction.on_commit` when `send_email=True`.
- States: `skipped`, `queued`, `accepted` (SMTP accepted), `failed` — not inbox-confirmed delivery.
- Templates: `generic_notification`, `order_update`, `task_update`, `account_status` (+ existing invitation, OTP, password_changed).

## Triggers (examples)

- Account status change, order workflow transition (client-facing), client task submission, invitation resend (existing invitation email).

## Tests

`tests/test_notifications.py`