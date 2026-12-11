# Content Club advertising landing page

**Primary URL:** `/` (site root)

**Aliases:** `/lp/content-club/` (same landing page)

**Previous V1 public homepage:** `/classic/`

## Purpose

Campaign-ready storefront for three service lines (AI Brand Shoots, Creative Subscriptions, AI Agent Setups) with package-led conversion via enquiry — not online payment.

## Data sources

| Content | Source |
|--------|--------|
| Spark / Signature / Campaign | Verified catalogue (`apps/storefront/verified_catalog.py`) — matches PRD excerpt in project transcript |
| Bundles (Startup Launch, D2C Growth, Manufacturer Lead Starter) | Same verified catalogue + MRP compare-at values |
| Subscriptions & agents (standalone) | Names referenced in bundle copy only; pricing on enquiry until admin catalog is configured |
| Eight-stage tracker | `apps/core/workflow.py` |
| FAQ | Factual copy aligned with V2 (no Razorpay, GST excludes) |

## Enquiry flow

1. Visitor selects package (UI) and submits the form on `#enquire`.
2. `apps/storefront/public_enquiry.py` creates a `Lead` on the first active `Organization`, source `content_club_lp`, metadata in `notes` JSON.
3. Redirect to `/lp/content-club/enquiry/<LED-xxxx>/`.

Rate limiting: 8 POSTs per hour per IP (cache).

## Related files

- View: `apps/storefront/views.py` → `content_club_landing`
- Template: `templates/storefront/lp_content_club.html`
- CSS: `static/css/lp-content-club.css`
- Tests: `tests/test_lp_content_club.py`

## Admin catalogue

PostgreSQL `Service` / `Package` from `mock_data` may still show V1 demo names on `/` and `/order/`. The landing page intentionally uses verified_catalog; reconcile DB seeds separately if order journey should match Spark/Signature/Campaign slugs.