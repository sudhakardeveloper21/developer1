# V2 Phase 8 — Role permissions (default matrix)

Implemented in `apps/accounts/permissions.py`. Enforce in views/services/querysets — not UI alone.

| Role | Default capabilities (summary) |
|------|--------------------------------|
| Super Admin | Full org admin, users, clients, employees, orders, tasks, services |
| Studio Manager | Team, clients, orders, tasks, services (no Super Admin flag) |
| Sales Executive | Clients + orders (sales scope) |
| Account Manager | Clients, orders, tasks |
| Producer | Assigned tasks/orders |
| Quality Analyst | Assigned QA tasks |
| Client | Own client portal data only |

Organization and object-level filtering will be applied in CRM querysets (Phases 9–17).

Super Admin Django `is_superuser` is reserved for the existing bootstrap account; ordinary administrators use `UserRole` + profiles without automatic `is_superuser`.