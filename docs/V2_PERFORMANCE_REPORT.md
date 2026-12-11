# V2 performance report

## Completed

- Dashboard KPIs use aggregated queries (`dashboard_stats`, chart helpers).
- List endpoints use pagination via `apps.crm.listing`.
- File downloads stream via dedicated download view (no public media URLs for private files).
- `select_related` on common portal querysets (`portal_data`, detail loaders).

## Measurements

Formal before/after benchmarks were not captured in CI. Validate locally with Django Debug Toolbar or `assertNumQueries` in tests if tightening hot paths.

## Not in scope

- Redis, Celery, CDN, or horizontal scaling.
- Full N+1 audit on every admin list view (spot-check recommended before production load).