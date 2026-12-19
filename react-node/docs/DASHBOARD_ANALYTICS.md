# Dashboard analytics

Analytics are calculated from authorized MySQL records. No growth rates or pipeline values are invented.

## Endpoints

- `GET /api/admin/analytics`
- `GET /api/employee/analytics`
- `GET /api/client/analytics`

## Filters

Supported presets: today, last 7 days, last 30 days, this month, last month, this quarter, this year and custom range. Order, task and payment status filters are applied on the server.

## Authorization

- Super Admin, Studio Manager and Sales Executive see organization-scoped records.
- Account Managers see assigned clients only.
- Producers and Quality Analysts see assigned work and do not receive financial totals.
- Clients see only their own records.

Period comparisons appear only when the previous period contains records.
