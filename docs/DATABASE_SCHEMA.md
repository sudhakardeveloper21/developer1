# Database schema (V2)

PostgreSQL application database: `content_club_db` (see `.env`). Test DB: `content_club_test_db`.

## Core (`apps.core`)

| Model | Notes |
|-------|--------|
| `Organization` | Tenant root; unique `name` |
| `Service` / `Package` | Catalog; `(service, slug)` unique on packages |
| `SequenceCounter` | `select_for_update` public IDs (`ORD-`, `TSK-`, etc.) |
| `ActivityLog` | Audit trail; `event`, `message`, `metadata` JSON |
| `Attachment` | Private files; FK to order/task/contract; `purpose`, `client_visible`, soft delete |
| `Lead`, `PaymentRecord`, `Contract` | Org-scoped CRM extensions |
| `InAppNotification` | Recipient, dedupe_key, email delivery state |

## Accounts (`apps.accounts`)

| Model | Notes |
|-------|--------|
| `User` | Email login; `role`; `account_status`; optional `profile_image` |
| `AdministratorProfile` / `EmployeeProfile` / `ClientProfile` | FK `organization`; public IDs on employee/client |
| `AccountInvitation`, OTP models | Activation / login / recovery purposes isolated |

## Orders & tasks

| Model | Notes |
|-------|--------|
| `Order` | Client, service, package snapshots, workflow stage, totals |
| `OrderStatusHistory` | Stage transitions |
| `Task` | Order, client, assignee, status histories |
| `TaskAssignmentHistory` / `TaskStatusHistory` | Assignment and status audit |

## Indexes & integrity

- Org filters applied in queryset helpers (`org_filter`, portal listings).
- Monetary fields use `DecimalField`; workflow stages use `TextChoices`.
- Migrations applied through `core.0006_phase20_audit_events` (ActivityLog event choices).

Full ERD generation is not automated; inspect models under `apps/*/models.py`.