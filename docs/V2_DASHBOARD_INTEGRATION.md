# V2 dashboard integration

## Admin

- KPIs: `apps/core/dashboard_stats.py` — clients, employees, orders, tasks, leads, contracts, payments, order value vs recorded payments vs outstanding.
- Charts: `apps/core/dashboard_charts.py` — monthly order trend, task status bar, production doughnut (real counts).
- Template: `templates/admin_portal/dashboard.html` uses `json_script` + Chart.js.

## Employee

- `employee_dashboard_extra()` — assigned tasks, due today, overdue, completed count, assigned orders.

## Client

- `client_dashboard_extra()` — own orders/tasks, pending approvals, active package name from latest order.

## Tests

`tests/test_dashboards.py`