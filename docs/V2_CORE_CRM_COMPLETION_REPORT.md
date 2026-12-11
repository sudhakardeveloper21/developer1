# Content Club V2 — Core CRM completion report (Phases 8–15)

Date: 2026-12-11

## Test results

| Command | Result |
|---------|--------|
| `manage.py check` | OK |
| `makemigrations --check --dry-run` | No pending migrations |
| `manage.py test tests --keepdb` | **97 passed**, 0 failed |

## Migrations applied (this cycle)

- `accounts.0007_alter_user_profile_image` — private profile path
- `core.0004_*` — Lead, PaymentRecord, Contract, InAppNotification; Attachment purpose/visibility/soft delete; Contract FK
- `tasks.0002_*` — `internal_notes`, TaskStatusHistory, TaskAssignmentHistory

## Task 1 — User management

| Capability | Status |
|------------|--------|
| Create admin / employee / client + invitation | Done (existing + modals) |
| View lists + detail (PostgreSQL) | Done |
| Activate / deactivate | `action_set_user_active` (org-scoped, Super Admin protected) |
| Resend invitation | `action_resend_invitation` |
| Account activation | Existing `/accounts/activate/<token>/` |
| Edit client / employee | POST `action_update_client`, `action_update_employee` |
| Account manager on client / order | Create + update flows |
| Search / filter / pagination | GET `q`, `status`, `page` on list pages |

## Task 2 — Order management

| Capability | Status |
|------------|--------|
| Create order | Done |
| Order detail + status history | Done |
| Edit priority, requirements, account manager | `action_update_order` |
| Eight-stage workflow | `apps/orders/workflow.py` + detail transition form |
| Authorized transitions | Role checks in `user_may_transition_order` |
| Assignment fields | `assigned_account_manager`, dates on model + create |

## Task 3 — Task management

| Capability | Status |
|------------|--------|
| Add Task modal → PostgreSQL | Admin + client POST actions |
| Task detail + upload | Done |
| Edit / reassignment / status | `action_update_task` + history models |
| Internal notes | Staff-only field on Task |
| Employee portal assigned tasks | `portal_data.employee_tasks` |
| Client task submission | `client_portal:action_create_task` |

## Task 4 — Admin mock data removed

| Area | Data source |
|------|-------------|
| Leads | `Lead` model + `extra_data` |
| Payments | `PaymentRecord` (manual pending/recorded only) |
| Contracts | `Contract` metadata |
| Notifications | `InAppNotification` per recipient + mark read |
| Activity logs | `ActivityLog` |
| Production / approvals / deliverables | Org task lists |
| Services / packages detail | ORM |

**Remaining mock references:** `apps/core/mock.py` (JSON loaders for seeds/demo only), `demo_user.py` fallback when unauthenticated — not used on authenticated dashboards.

## Task 5 — File management (Phase 15)

| Capability | Status |
|------------|--------|
| Private paths + authorized download | Done |
| Purpose / client_visible / soft delete | Model + service |
| Task upload | Admin task detail |
| Profile images | Private `User.profile_image` + `/profile-image/<uuid>/` |
| Attachment delete | `action_delete_attachment` |

**Follow-up:** Dedicated UI for order/requirement uploads on all portals; contract document upload wiring.

## Task 6 — Security

- RBAC via `require_permission` on CRM POST endpoints
- Org scoping in `lifecycle` and `access.py`
- CSRF on all forms
- Clients cannot set `internal_notes`
- Payment “recorded” only via explicit staff action (no gateway simulation)
- Private files not served under public `/media/` for `private/` paths

## Manual URLs (local)

| Area | URL |
|------|-----|
| Login | http://127.0.0.1:8000/login/ |
| Admin dashboard | http://127.0.0.1:8000/admin-portal/dashboard/ |
| Clients / orders / tasks | `/admin-portal/clients/`, `orders/`, `tasks/` |
| Leads / payments / contracts | `/admin-portal/leads/`, `payments/`, `contracts/` |
| Notifications | `/admin-portal/notifications/` |
| Employee / client | `/employee/dashboard/`, `/client/dashboard/` |

## Pending (within 8–15 polish, not Phase 16+)

- Lead/payment/contract **create modals** on list pages (POST endpoints exist; add UI buttons)
- Rich **edit forms** on all detail pages (partial: account actions + order workflow on detail template)
- Order **cancel** via `order_status` (workflow has no cancelled stage by design)
- Unread notification **badge** in dashboard header
- Cross-org security test module (`test_crm_security.py`)
- Administrator **edit** (non–Super Admin profile fields)