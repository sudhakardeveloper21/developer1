# V2 audit logging

## Storage

`ActivityLog` (`apps.core.models`) records organization-scoped events with optional `metadata` (sanitized).

Helper: `apps.core.audit.audit_log()` — strips sensitive keys from metadata.

## Events (Phase 20 expansion)

Includes: account/client/employee lifecycle, orders/tasks, leads, payments, contracts, services/packages, file upload/removal, role changes.

## Writers

- `apps.crm.services` — creates (order, task, client, etc.)
- `apps.crm.lifecycle` — updates, transitions, attachments soft-delete
- `apps.core.files.post_upload.after_attachment_saved` — file uploads

## Visibility

- Admin activity widgets use `_activity_rows()` from real `ActivityLog` rows.
- `admin_portal:activity_logs` lists org logs for authorized admins.
- Records are not editable via user-facing forms.

## Exclusions

Passwords, OTPs, tokens, and file contents are never stored in audit metadata.