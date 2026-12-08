# Content Club by Urban Nexus — Cursor implementation PRD

## 1. Mission and implementation contract
Build a single production-oriented web application for Studio staff and clients. Preserve the supplied design canvas and build specification. The public shop window remains public; payment links are used until v1.0. Do not build multi-tenant administration or AI generation before v1.0. Implement releases in sequence; do not mark a feature complete without passing its tests. Use the source appendix as the baseline; the implementation decisions below are proposed resolutions, not approved business policy.

## 2. Design system
Use Poppins, primary navy #163C6D, accent #6E95D1, cream #F6EDED. Proposed supporting tokens: ink #101D30, white #FFFFFF, CRM canvas #F3F4F8, pale blue #DCE5F5, border #E1DFE2. Use a dark navy top navigation, cream public/client backgrounds, white cards, subtle borders, 8–12px radii, compact pills and navy primary buttons. Avoid gradients, glass effects, oversized shadows and generic dashboard styling. Use 4/8px spacing increments, 16px body baseline, 44px mobile touch targets, visible focus and accessible contrast. Desktop storefront: two-column hero with 2x2 sample grid, three package cards, three bundle cards, four process cards. Checkout reference: brief card left, summary and add-on right; hide in-app payment before v1.0. Client dashboard: eight-stage tracker, calendar preview, delivery gallery and navy upgrade card. CRM: dark header, five KPI cards, horizontal kanban, upsell table; horizontal scrolling or list alternative on mobile. Never display sample metrics as real data. No separate PPTX was supplied; PDF canvas is the visual reference.

## 3. Technical implementation decisions
Next.js App Router, TypeScript strict, Tailwind CSS, accessible headless UI components, Supabase PostgreSQL/Auth/Storage, Zod server validation, Vercel. Use SQL migrations and generated DB types. Use server components for reads, server actions or route handlers for mutations. Use integer paise and UTC timestamps; display Asia/Kolkata. Keep secrets server-only. Suggested structure: app/(public), app/(client), app/(studio), app/api/webhooks/razorpay, app/api/jobs, components/ui, components/domain, lib/auth, lib/db, lib/domain, lib/integrations, supabase/migrations, tests. Provide .env.example, README, seed script and CI checks. No fake production integrations.

## 4. Route and feature contract
| Route | Access | Behavior |
|---|---|---|
| / | Public | Packages, bundles, how it works, start order; link to payment links until v1.0 |
| /login | Public | Email OTP, safe redirect, rate limiting |
| /portal/orders | Client | Own orders, status, due dates, revision balance |
| /portal/orders/[id]/brief | Client | Line-specific form, private uploads, consent, submit |
| /portal/orders/[id] | Client | Tracker, deliverables, versions, approval/revision, ZIP |
| /portal/subscriptions | Client | Calendar approval, upcoming work, upgrade |
| /studio | Staff | Real KPIs, overdue work, capacity and credit usage |
| /studio/leads | Staff | Kanban, CRUD, CSV import, notes, follow-up filters, won workflow |
| /studio/orders | Staff | Eight-stage kanban, filters, alerts |
| /studio/orders/[id] | Staff | Brief, assignment, transitions, QA, delivery, logs, activity |
| /studio/clients/[id] | Staff | Client profile, orders, subscriptions, consent, LTV |
| /studio/clients | Staff | Search and filter clients |
| /studio/packages | Admin | Catalog and pricing configuration |
| /studio/subscriptions | Staff | Monthly orders and billing status |
| /studio/capacity | Staff | Hours and credits against budgets |

All pages require loading, empty, error and success states; destructive actions require confirmation. Server-side authorization must be enforced even when navigation is hidden.

## 5. Business rules and unresolved decisions
- Use the 13 domain tables and fields in the appendix. Add technical constraints, foreign keys, indexes, unique payment IDs and org-scoped relationships. Proposed auxiliary records: webhook event receipts, notification outbox, calendar items, order price/entitlement snapshots; document migrations and justify additions. No tenant-switching UI.
- Staff can manage their organization; clients can access only their own business records and permitted files. Admin alone edits catalog. Internal notes, cost and credit logs must never leak to clients. Service-role keys never reach browsers. Restrict storage paths by org/client/order; validate MIME, size and extension; signed links expire in seven days.
- Implement transactional order transitions, audit events and actor checks. QA reviewer must differ from producer. Revision requests reopen the order but only the affected deliverable enters revision production. Enforce revision limit atomically. Proposed interpretation: one submitted revision request consumes one order-level round; confirm multi-asset batching with Uday.
- Source conflict: Mark won creates a draft order in screen description but paid order in release checklist. Proposed safe rule: mark won creates client and unpaid draft; admin may mark paid only after verifying external payment. Do not count unpaid orders as revenue. Confirm before release.
- Source conflict: public design says pick/pay then brief, checkout artboard shows brief before pay. Follow build spec for v0.2: paid payment link then brief. Confirm v1.0 sequence.
- Working-day calculation: proposed Mon–Fri, configurable holidays; confirm calendar and cutoff. Auto-approval only for delivered orders with no open revisions; scheduled job rechecks eligibility transactionally. Source places auto-approval in both v0.2 checklist and v0.3 scope: implement core job in v0.2, operational notifications in v0.3.
- Razorpay: verify signature against raw request body, reject invalid signature, deduplicate payment ID, validate currency, amount and package code against authoritative offer, create payment/order/client transactionally; unknown or ambiguous payments go to reconciliation. Never trust client-side success callback. Test mode first. Preserve original price snapshots. GST 18% as shown in source; define rounding with finance (sample rounds to whole rupees).
- Dashboard: paid ex-GST revenue, recurring revenue, gross profit = price minus hours × ₹450 minus credits × ₹4.5; gross margin % = gross profit / revenue × 100. Proposed MRR definition: normalized active monthly subscription value excluding GST. Use actual records, not artboard numbers. Capacity and budget thresholds configurable; reference 420 hours, 12,000 credits, 55% margin target and 300h for two months hiring trigger are sample plan values.
- Notifications: durable outbox, retries, dedupe, delivery status. Brief reminders 24h and 72h, delivery notice, auto-approval reminder, monthly input reminder on 1st, delivery by 25th, upsell follow-up 14 days after approval. WhatsApp templates require approval. Never send real messages in tests.
- Missing inputs: full ten-package catalog, founding prices, credit budgets, Launch Kit B/C brief fields, 40-contact CSV, paid revision price, subscription calendar rules, domain and credentials. Do not invent these. Seed only verified values, mark incomplete packages inactive, provide configuration/import workflow. A-line form uses the PDF fields: business name, category, 3–10 product photos, PNG/SVG logo, desired impression, channels, voice-over, optional reference brands and ownership/AI consent. B/C forms require approved Launch Kit definitions.

## 6. Verified storefront seed values
| Package | Ex-GST price | Turnaround | Revisions | Deliverables |
|---|---:|---|---:|---|
| Spark | ₹12,999 | 5 working days | 1 | 15 images, one 15s 1080p video |
| Signature | ₹34,999 | 7 working days | 2 | 30 images across 3 scenes, two 15s videos, one 30s film |
| Campaign | ₹74,999 | 10 working days | 2 | 80 images, 4 ads with 3 hooks each, 2 films, scripts and copy |
| Startup Launch bundle | ₹59,999 | TBD | TBD | Spark + Creative Lite 3 months + AI Marketing Assistant |
| D2C Growth bundle | ₹1,14,999 | TBD | TBD | Signature + Creative Growth 3 months + AI Marketing Assistant |
| Manufacturer Lead Starter | ₹1,14,999 | TBD | TBD | Signature products/plant + AI Lead & Sales Agent |
Creative Growth shown at ₹24,999/month, 24 pieces including 4 reels. Extra 15s video ₹4,999. Bundle fulfillment and entitlements require confirmation before enabling purchase.

## 7. Quality gates and Cursor execution
1. Inspect repository, produce implementation plan and identify missing inputs. Do not overwrite unrelated files.
2. Scaffold theme, layouts, auth, migrations, RLS, fixtures and CI. Test cross-client and cross-org isolation including storage and direct API calls.
3. Implement v0.1 internal flows; test lead import, duplicate handling, paid verification, all stage guards, assignment, QA separation and logs.
4. Implement v0.2 portal; test invalid/duplicate webhook, missing brief fields, consent, uploads, due dates, download permissions, revision exhaustion, concurrent approvals, auto-approval and mobile 360px layout.
5. Implement v0.3 subscriptions, KPI queries, outbox and scheduled jobs. Test monthly order dedupe, retries, cancellation behavior (confirm policy), credit alerts and 500-order dashboard under 2 seconds in representative environment.
6. Implement v1.0 checkout and subscription webhooks; test failed payments, tampered prices, duplicate events, OTP rate limits and RLS. Run lint, typecheck, unit, integration and Playwright tests. Provide deployment and rollback instructions. Uday signs off each release.
7. Post-v1.0 only: Claude creative routes/shot lists and automatic Higgsfield credit tracking.

## 8. Cursor kickoff prompt
Read this entire PRD and the source appendix. First inspect the repository and propose a file-by-file implementation plan for v0.1. List blockers and assumptions, create a task checklist, then implement the foundation and v0.1 only. Preserve the design tokens and business rules. Do not invent missing catalog data, use mock production payments or bypass RLS. Run tests and report actual results, changed files and remaining blockers. Wait for approval before advancing releases.

## Appendix A — Original functional specification (text extraction)
Content Club CRM & Client Portal — Build Spec v0.1



We are building Content Club's own CRM and client portal as one web app. The Studio team uses it to run leads, orders, delivery and upsells. Clients use it to fill briefs, track orders, download files, approve work and renew. It replaces the WooCommerce storefront in the launch plan. The public Content Club page stays as the shop window, and Razorpay payment links handle checkout until v1.0.



| Release | Date | What's in it |

| --- | --- | --- |

| v0.1 internal | 12 Dec | Login for the Studio team, package catalog, Leads pipeline, Orders board with the 8 stages |

| v0.2 client portal | 22 Dec | Client login, brief forms, order tracker, file delivery, approve or request a revision, Razorpay webhook creates orders |

| v0.3 operations | 9 Jan | Subscriptions, dashboards (revenue, MRR, margin, capacity, credits), email and WhatsApp notifications, auto-approval job |

| v1.0 | 23 Jan | Checkout inside the app, Razorpay Subscriptions, polish, security review |

Recommended stack: Next.js (App Router) + Supabase (Postgres, Auth, Storage, row-level security), hosted on Vercel at app.[Content Club domain]. If Sudhakar is faster in Laravel/PHP, the same data model and screens apply. Speed to v0.2 matters more than the framework.

Build it as a product from day one: every table carries an org_id, even though v1 has only one org (Studio). That costs nothing now, and it lets the same codebase later power the Growth OS Lead Intelligence Agent for manufacturing clients. Don't build any multi-tenant screens yet.

Architecture

There's one Next.js app with two faces: the client portal and the internal CRM. Supabase holds the data, logins and files. Razorpay's webhook creates orders, and notifications go out by email and WhatsApp.



Studio app architecture · v0.1 to v1.0

The dashed box comes after v1.0: Claude drafts creative routes and shot lists from briefs, and Higgsfield credits are logged automatically.

Data model

There are 13 tables. Each has id (uuid), org_id, created_at and updated_at, which aren't repeated below. Money is stored as integer paise, ex-GST, with GST computed when shown.

| Table | Key fields | Notes |

| --- | --- | --- |

| users | name, email, phone, role (admin, studio, client), client_id | Supabase Auth. Clients log in by email OTP or magic link |

| clients | business_name, segment (local_smb, startup_d2c, manufacturing), gstin, whatsapp, email, consent_on_file, consent_file_url, lifetime_value, next_upsell_date, source | One row per business. A lead becomes a client on its first paid order |

| leads | client_id (nullable), contact_name, business_name, whatsapp, email, source, segment, line_interest (A, B, C), lead_offer (package_id), est_value, stage, owner_id, next_followup_at, lost_reason | Pipeline stages: new, contacted, replied, call_booked, price_sent, won, not_now |

| packages | code (A1…C3, CARE), line, name, price, founding_price, turnaround_days, revisions_included, credit_budget, is_subscription, active | Seed from the catalog. Prices are editable by admin only |

| orders | client_id, package_id, lead_id, status, price_paid, is_founding, razorpay_payment_id, brief_completed_at, due_at, producer_id, qa_by_id, revisions_used, delivered_at, approved_at, auto_approve_at | One row per paid order. due_at = brief_completed_at + turnaround in working days |

| briefs | order_id, line, answers (jsonb), files[], submitted_at | Form fields per line come from the Launch Kit. The jsonb keeps the forms flexible |

| deliverables | order_id, kind (image, video, carousel, post, doc, skill), file_url, preview_url, version, status (draft, in_qa, delivered, approved, revision_requested) | Files in Supabase Storage, in a private bucket per client |

| revisions | deliverable_id, requested_by, note, round_no, resolved_at | Blocked when round_no > the package's revisions_included, which prompts a paid add-on |

| subscriptions | client_id, package_id, status, start_date, month_no, next_billing_at, razorpay_subscription_id, input_form_received_for_month | One row per subscriber. Each month creates an order |

| payments | client_id, order_id, subscription_id, razorpay_payment_id, amount, gst_amount, status, paid_at, raw (jsonb) | Written by the Razorpay webhook. Never edited by hand |

| credit_logs | order_id, model, credits, purpose (draft, final), logged_by | Higgsfield credits per job, compared with packages.credit_budget |

| time_logs | order_id, user_id, minutes, note | Hours per order, used for margin and capacity |

| activities | entity_type, entity_id, actor_id, kind (note, stage_change, message, upload), body | Timeline on every lead, order and client. Also the audit log |

Order lifecycle

An order moves through 8 stages in one direction. The only way back is a revision, which returns a single deliverable to production.

| # | Stage | Moved by | Rule |

| --- | --- | --- | --- |

| 1 | paid | Razorpay webhook (or admin by hand in v0.1) | Creates the order and sends the client the brief link |

| 2 | brief_complete | Client submits the brief | Sets due_at from the package turnaround in working days. Reminders at 24h and 72h if not done |

| 3 | brief_checked | Studio AM | Or sends 1 round of questions back to the client |

| 4 | queued | Studio Lead (Uday) | Assigns the producer |

| 5 | in_production | Producer | Logs time and credits. An alert fires at 120% of credit_budget |

| 6 | qa | Producer | QA must be done by someone else. Block qa_by_id = producer_id |

| 7 | delivered | QA owner | Notifies the client. Sets auto_approve_at = +5 working days |

| 8 | approved | Client clicks Approve, or the auto-approval job runs | Creates an upsell follow-up lead 14 days later |

A revision request on a deliverable sets that deliverable to revision_requested and the order back to in_production, with revisions_used + 1. If the included rounds are used up, the client sees "Buy an extra revision" instead.

Screens

The look and layout follow the Client Portal & CRM design canvas: Navy #163C6D, Accent #6E95D1, Cream #F6EDED, Poppins.

Internal (Studio team)

Dashboard: revenue this month, recurring revenue, gross margin, hours booked against capacity, credits used against budget, orders by stage, overdue items. Matches the "Studio CRM" artboard.

Leads board: a kanban by stage. Cards show business, lead offer, value and next follow-up. There's a "Follow-ups due today" filter, a quick note box, and "Mark won" creates a client and a draft order.

Orders board: a kanban by the 8 stages, with filters by line and producer. Flags show for brief overdue, past due date and over credit budget.

Order detail: brief answers and files, deliverables with versions, revisions, time and credit logs, activity timeline, plus Assign, Move stage and Deliver buttons.

Clients: a list and a detail view with orders, subscriptions, lifetime value, consent file and next upsell date.

Packages: admin only. Edit prices, founding prices, turnaround, revisions and credit budgets.

Client portal

Login: email OTP, no passwords.

My orders: each order with the 8-stage progress bar, due date and revisions left. Matches the "Client dashboard" artboard.

Brief form: one form per line, with uploads to Storage. Matches the "Checkout + brief" artboard, minus payment until v1.0.

Deliveries: a gallery of files with download-all as ZIP, Approve, and Request revision (with a note).

Subscription: approve this month's calendar, see what's coming, and an upgrade card (Lite → Growth → Pro).

Integrations and requirements

| Integration | Release | How |

| --- | --- | --- |

| Razorpay payment links | v0.2 | Webhook payment_link.paid → verify signature → create payments + orders (status paid). Match the client by email or phone, or create a new one. Put package_code in the link's notes |

| Email | v0.2 | Resend or AWS SES: brief link, delivered, auto-approval reminder, OTP login |

| WhatsApp | v0.3 | Meta WhatsApp Cloud API or AiSensy/Interakt templates: payment received, brief reminder, delivered. Template approval takes days, so apply early |

| Razorpay Subscriptions | v1.0 | Monthly billing for Lite, Growth, Pro and Care. Webhook creates the month's order |

| Claude (Anthropic API) | After v1.0 | Brief → creative routes and shot list inside the order page, using the studio-brand-shoot skill's logic |

| Higgsfield | After v1.0 | Log credits automatically from job IDs. Until then producers log credits by hand |

Must-haves

Security: Supabase row-level security on every table. Clients can only read their own client_id's rows. Storage buckets are private, served by signed URLs that expire in 7 days.

India compliance: collect only the personal data you need, record consent on the brief form, and allow a client to request deletion (DPDP Act 2023). GST invoices come from Razorpay until the app issues its own.

Reliability: daily database backups, idempotent webhook handling (a duplicate payment ID is ignored), and an audit trail in activities.

Performance: dashboard under 2 seconds with 500 orders. Image previews are thumbnails, never the full files.

Mobile: the client portal must work fully on a phone, since most SMB owners will open it from WhatsApp.

Release plan

Each release is done only when its checklist passes. Uday signs it off.

v0.1 internal: 12 Dec

☐ Studio team logs in. Roles: admin and studio

☐ All 10 packages seeded with prices, founding prices, turnaround, revisions and credit budgets

☐ Leads board: create, move stage, add note, set follow-up, "Follow-ups due today" filter

☐ The 40-contact target list imported from CSV

☐ "Mark won" creates a client and an order in paid

☐ Orders board with all 8 stages, assign producer, log time and credits, QA can't be the producer

v0.2 client portal: 22 Dec

☐ Razorpay webhook creates an order from a payment-link payment (tested on test mode, then live)

☐ Client gets an email with an OTP login and the brief link

☐ 3 brief forms (A, B, C) with uploads; submitting sets due_at

☐ Client sees the order progress bar and due date

☐ Studio uploads deliverables; client downloads, approves or requests a revision. The revision counter is enforced

☐ Auto-approval after 5 working days

☐ Works on a phone

v0.3 operations: 9 Jan

☐ Subscriptions: monthly order created, input-form reminder on the 1st, delivery by the 25th

☐ Dashboard: revenue, recurring revenue, gross margin per order (price − hours × ₹450 − credits × ₹4.5), capacity, credits

☐ WhatsApp notifications live (templates approved)

☐ Upsell follow-up created 14 days after approval

v1.0: 23 Jan

☐ Checkout inside the app (Razorpay Checkout), replacing payment links

☐ Razorpay Subscriptions for monthly plans

☐ Security review: RLS tests, signed URLs, rate limits on OTP

☐ The Content Club page links straight into the app

Until the app is ready

Selling starts on 9 Dec, before v0.1. Bridge the gap without adding tools:

| Need | 9–12 Dec | 12–22 Dec |

| --- | --- | --- |

| Leads | Target list table in the Launch Kit doc | Leads board (v0.1) |

| Payments | Razorpay payment links + Razorpay dashboard | Same; Studio adds the order by hand with "Mark won" |

| Briefs | 3 Google Forms, link sent on WhatsApp after payment | Same, with answers pasted into the order. Portal forms replace them on 22 Dec |

| Files | Shared Google Drive folder per client | Same, until deliveries go live in v0.2 |

Open questions for Sudhakar

Stack: are you comfortable with Next.js + Supabase, or faster in Laravel? 

Speed-up: use Claude Code to scaffold the schema, row-level-security policies, the Razorpay webhook and the boards from this spec. That should save several days of v0.1 and v0.2.

Accounts: who creates the Supabase, Vercel, Resend and WhatsApp Business accounts? They should be owned by Urban Nexus, not personal emails. Budget: Supabase Pro about $25/month once real client data is in. Vercel and Resend are free at this volume.

Razorpay: API keys and webhook secret from Uday. Test mode first.

Domain: the name is Content Club, so app.[Content Club domain] now waits only on the domain choice.

## Appendix B — Design canvas text extraction

```text
Content Club by Urban Nexus                                                                                Packages       Bundles        How it works      My orders         Start an order




AI RUNS FAST. HUMANS RUN DEEP.



Brand shoots, creatives
and AI agents at a fixed                                                                                    [Sample AI product shot]                     [Sample 15s reel]

price.
Pick a package, fill one brief, track every step online. Made in
Visakhapatnam by the Urban Nexus team.


   Start with Spark · ₹12,999            See all packages                                                  [Sample carousel]                             [Sample brand film still]




Packages                                                                                                         AI Brand Shoots            Creative subscriptions           AI agent setups


Product images and short videos made with Claude and Higgsfield, finished by our designers. No studio, no models.




    Spark                               Most popular                 Signature                               Best value                Campaign                               For launches



    ₹12,999 one-time                                                 ₹34,999 one-time                                                  ₹74,999 one-time
    15 AI product and lifestyle images, 1 product                    30 images across 3 scenes, 2 videos (15s), 1                      80 images, 4 ads with 3 hooks each, 2 brand
    video (15s, 1080p)                                               brand film (30s)                                                  films, scripts and ad copy

    5 working days · 1 revision round                                7 working days · 2 revision rounds                                10 working days · 2 revision rounds


                      Choose Spark                                                  Choose Signature                                                 Choose Campaign



All prices exclude 18% GST.




Bundles

    Startup Launch                                                   D2C Growth                                                        Manufacturer Lead Starter
    Spark shoot + Creative Lite for 3 months + AI                    Signature shoot + Creative Growth for 3 months                    Signature shoot of your products and plant + AI
    Marketing Assistant                                              + AI Marketing Assistant                                          Lead & Sales Agent


    ₹59,999 ₹72,995                                                  ₹1,14,999 ₹1,39,995                                               ₹1,14,999 ₹1,34,998




How it works

   1                                                2                                                3                                                4
   Pick and pay                                     Fill one brief                                   Track every step                                 Download and approve
   Fixed price, UPI or card via                     Upload product photos and your                   See your order move from brief to                Revisions counted, files ready to
   Razorpay.                                        logo.                                            delivery.                                        post.
Content Club by Urban Nexus                                                                                                       1 · Package ✓     2 · Brief   3 · Pay




                                                                                                                        Brand Shoot · Spark
   Tell us about your brand                                                                                             15 images + 1 product video (15s) · 5
   Takes about 6 minutes. Your 5-day turnaround starts when this brief is complete.                                     working days · 1 revision round


   Business name                                               Category                                                 Package                           ₹12,999

                                                                                                                        GST 18%                            ₹2,340


                                                                                                                        Total                           ₹15,339
   Product photos (3–10, plain background is fine)             Logo (PNG or SVG)


                      Drop photos or browse                                       Drop logo or browse                       Pay ₹15,339 with Razorpay

                                                                                                                         UPI, cards and netbanking. GST invoice by
                                                                                                                                           email.


   What should people feel or notice first?


                                                                                                                        Add for ₹4,999
                                                                                                                        One more 15s video, same products.


                                                                                                                          Add extra video
   Where will you use these?


         Instagram             Meta ads           Website           Amazon / Flipkart            WhatsApp catalogue


   Video voice-over                                            Brands you like the look of (optional)




       I own these photos and logo. I understand the visuals are AI-generated, will not use any real person's face or
       voice without consent, and may need an AI label on some platforms.
Content Club by Urban Nexus                                                                                                                  My orders    Buy more       Coastal Bakes (sample)




My orders

  Brand Shoot · Spark
                                                                                                                                                                                 In production
  Order UNS-1042 · paid 2 Dec · due 9 Dec


  Order paid              Brief complete          Brief checked           Queued                     In production           Quality check          Delivered              Approved


  Creative route chosen: Festive morning kitchen           Revisions left: 1 of 1      Your producer: Content Club motion team




  Creative Lite · January pack
                                                                                                                                                                 Approve January calendar
  Month 2 of 3 · 12 pieces · delivery by 25 Dec


    1 Jan                                  6 Jan                                    13 Jan                                14 Jan                                 + 8 more in calendar
    New Year offer · static                Plum cake range · carousel               Sankranti specials · static           Sankranti greeting · static


  No reply by 7 Dec counts as approval.




                                                                                                                                                  FOR YOUR NEXT MONTH
  December pack · delivered                                                                                       Download all (ZIP)

                                                                                                                                                  Add 4 AI reels with
                                                                                                                                                  Creative Growth
                                                                                                                                                  24 pieces a month including 4 reels (15s).
                                                                                                                                                  ₹24,999/month from February.




   Post 1 · approved               Post 2 · approved                 Post 3 · revision 1 of 2            Carousel 1 · approved                                  Upgrade to Growth
Content Club CRM internal · sample data at month-3 plan values                                                                                                               Pipeline   Subscriptions        Clients     Capacity




  Revenue this month                          Gross margin                                 Studio hours booked                           Higgsfield credits                               Active clients

  ₹6.05 L                                     60%                                          394 / 420                                     11,455                                           32
  ₹3.10 L recurring                           target ≥ 55%                                                                               about ₹51,500 · budget 12,000                    5 due for upsell
                                                                                           94% · hire trigger at 300 h for 2
                                                                                           months




Order pipeline                                                                                                                                                            All       A · Shoots        B · Subs         C · Agents



 Paid, brief pending        2   Brief checked            1   Queued                    1        In production                  2   Quality check           1     Delivered                     1      Approved · upsell         1


   Vizag Spice Co.               Coastal Bakes                Arka Textiles                        Coastal Bakes                    Gajuwaka                       Nova Skin                            Arka Textiles
   (sample)                      (sample)                     (sample)                             (sample)                         Interiors (sample)             (sample)                             (sample)
   A1 Spark · ₹12,999            B1 Lite · Jan pack           A2 Signature · ₹34,999               A1 Spark · ₹12,999               B2 Growth · Jan pack           C1 AI Marketing                      A1 Spark
                                                                                                                                                                   Assistant
   Paid 1 Dec · Studio AM        Calendar sent 4 Dec          Due 11 Dec · Ramesh                  Due 9 Dec · Ramesh               QA by Studio Lead                                                   Offer: B2 Growth
                                                                                                                                                                   Auto-approves 8 Dec
    Brief 48h overdue                                                                               Credits 520 / 435




   Nova Skin                                                                                       Steelline
   (sample)                                                                                        Fabricators
   Startup Launch ·                                                                                (sample)
   ₹59,999                                                                                         C3 Lead Agent ·
   Paid 2 Dec · Studio AM                                                                          ₹99,999
                                                                                                   Day 9 of 21 · Uday




  Upsell queue · subscribers at month 3

   Client                                                    Current                              Offer                                                                  Revisions used                 Owner


   Coastal Bakes (sample)                                    B1 Lite                              B2 Growth · +4 reels                                                   9 of 24                        Studio AM


   Gajuwaka Interiors (sample)                               B2 Growth                            Managed retainer (Urban Nexus)                                         14 of 48                       Studio AM


   Steelline Fabricators (sample)                            C3 Lead Agent                        Growth Diagnostic                                                      —                              Uday

```
