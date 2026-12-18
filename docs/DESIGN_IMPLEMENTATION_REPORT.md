# Original design implementation — progress

Sources used: `Downloads\Content Club — Client Portal & CRM.pdf` and `Downloads\Content Club CRM & Client Portal — Build Spec v0.1 (1).docx` (the `(2)` filenames were not on disk).

## What changed

- Public homepage `/` and `/lp/content-club/` now follow PDF page 1 navigation: Packages, Bundles, How it works, My orders, Start an order.
- Hero copy, Spark / Signature / Campaign cards, three bundles with strikethrough list prices, and the four process cards match the approved wording.
- Creative subscription and AI agent tabs do not invent prices.
- Razorpay is not simulated. Choosing a package opens an order enquiry. The process card still shows the approved “UPI or card via Razorpay” line, with a note that checkout is not live.
- Client portal no longer uses the admin sidebar. `templates/layouts/base_client_portal.html` is a navy header with My orders, Buy more, and the client business name.
- `/client/dashboard/` is “My orders”. Empty clients see the approved empty state. Clients with orders see one progress card mapped onto the eight approved order labels. Subscription calendar and upgrade cards stay hidden because there is no subscription model yet.

## Not done

Checkout Package → Brief → Pay, file briefs, GST invoice, ZIP gallery, calendar approval, studio KPI artboard, and the original eight-stage order enum migration. Current orders still store the existing workflow keys. The client tracker is a display map, not a new lifecycle.

## Blocker

Razorpay credentials are not configured, so paid checkout cannot be verified.
