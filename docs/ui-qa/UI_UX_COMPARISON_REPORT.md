# Content Club UI/UX comparison report

Date: 22 December 2026  
Branch: `feature/production-clean-launch`  
Status: local implementation ready for approval. Not committed, not pushed, not deployed.

## Reference documents

The requested file `Content Club — Client Portal & CRM(2).pdf` was not found in the workspace or Downloads.

Visual inspection used the two available client PDFs:

- `Content Club — Client Portal & CRM.pdf` — public storefront, brief, client orders, CRM pipeline
- `Content Club — Client Portal & CRM-selection.pdf` — later client portal, Admin Today, Admin order, Team My work

Requirement priority used for every screen:

1. Latest client-approved P0 requirements
2. Package-based order management
3. Confirmed workflows and security
4. Original PDF visual design
5. Existing application functionality

Pre-change application screenshots were not saved. The “existing application” column is based on the previous local UI before this alignment pass.

## Design system

Implemented tokens:

- Poppins
- Navy `#163C6D`
- Accent `#6E95D1`
- Cream `#F6EDED`
- CRM canvas `#F3F4F8`
- Text `#101D30`
- White `#FFFFFF`
- Pale blue `#DCE5F5`
- Border `#E1DFE2`

Shared pieces include AppShell, AuthLayout, PackageCard, OrderCard, WorkflowTracker, EmployeeAvatar, ClientLogo, status badges, tables, filters, modals and empty/loading/error states.

## Screen comparison

### Public website

| Item | Detail |
| --- | --- |
| PDF reference | Navy header, two-column hero, sample grid, package cards, how it works, footer |
| Existing application | Mixed public layout, older headings, prices and Choose buttons still present in earlier e2e copy |
| Updated screenshot | `docs/ui-qa/screenshots/public-home-1440.png`, `public-home-768.png`, `public-home-390.png` |
| Changes | Branded navy header, cream canvas, Vizag hero, Spark/Signature/Campaign cards, Enquire buttons, process section, legal footer |
| Deviations | Public prices, bundles, Razorpay and “fixed price” copy are hidden |
| Reason | P0 pricing review. Bundles stay unpublished. No online payment gateway |
| Pending | Final public prices, bundle publication, approved legal copy |

Enquiry dialog requires WhatsApp. Verified in the browser.

### Authentication

| Item | Detail |
| --- | --- |
| PDF reference | Navy brand header, cream canvas, simple form card |
| Existing application | Functional login, OTP, activation and reset screens with older styling |
| Updated screenshot | `docs/ui-qa/screenshots/auth-login-1440.png` |
| Changes | Cream background, navy header, white sign-in card, password and email-code options retained |
| Deviations | Both password and OTP remain available |
| Reason | Client has not confirmed the final login method |
| Pending | OTP versus password decision; activation email deliverability |

### Admin Today

| Item | Detail |
| --- | --- |
| PDF reference | Navy sidebar, Today’s queue, compact KPIs, orders table, requests, hours |
| Existing application | Admin dashboard with older card styling and mixed metrics |
| Updated screenshot | `docs/ui-qa/screenshots/admin-today-1440.png`, `admin-today-768.png`, `admin-today-390.png` |
| Changes | Eight-item navy navigation, Today default, real database KPIs, package column, requests, hours and credits |
| Deviations | No sample pipeline counts, revenue or margin figures |
| Reason | Do not introduce fictional dashboard statistics. Original CRM PDF used sample data |
| Pending | None for layout. Live numbers depend on production data |

### Package management

| Item | Detail |
| --- | --- |
| PDF reference | Package cards with name, inclusions and navy actions |
| Existing application | Package list without configured order templates |
| Updated screenshot | `docs/ui-qa/screenshots/admin-packages-1440.png`, `admin-package-detail-1440.png` |
| Changes | Package cards with category, type, internal price, GST, deliverables, configured order count and status. Package details include order templates with name, description, quantity, deliverables, turnaround, active status, edit and remove |
| Deviations | Admin still sees internal prices. Public site does not |
| Reason | Admin needs catalogue pricing. Public pricing remains under review |
| Pending | Final package types and deliverable counts from the client |

If a package has no templates, approval creates one order named after the package.

### Admin Orders

| Item | Detail |
| --- | --- |
| PDF reference | Order pipeline / board and order detail with tracker |
| Existing application | Order list without package grouping filters |
| Updated screenshot | `docs/ui-qa/screenshots/admin-orders-1440.png` |
| Changes | Order ID, name, client, package, team, stage, due date. Search plus package, client, stage and assignment filters |
| Deviations | Table layout instead of the original eight-column pipeline board. Internal production stages retained |
| Reason | Latest approved workflow uses current internal stages. The older eight-stage client tracker was not restored |
| Pending | None |

### Client Home and My Orders

| Item | Detail |
| --- | --- |
| PDF reference | Cream portal, navy navigation, welcome, next step, order cards, five-stage tracker |
| Existing application | Client dashboard without package grouping |
| Updated screenshot | `docs/ui-qa/screenshots/client-home-1440.png`, `client-orders-1440.png`, `client-home-768.png`, `client-home-390.png` |
| Changes | Greeting, company logo, profile initials, next-step card, orders grouped by package, five-stage tracker, required action, View order |
| Deviations | Original PDF used an eight-stage tracker and public prices. Current portal uses five client stages and no prices |
| Reason | Later client portal PDF and P0 both require five client-facing stages |
| Pending | None |

On smaller screens the tracker stacks vertically so labels stay readable.

### Client order details and brief

| Item | Detail |
| --- | --- |
| PDF reference | Order title, tracker, file gallery, package inclusions, brief, activity |
| Existing application | Order detail with upload control and less structured brief |
| Updated screenshot | `docs/ui-qa/screenshots/client-order-detail-1440.png` |
| Changes | Tracker, approved-file gallery, package and order identity, Fill the brief form, attachments, reference links, activity |
| Deviations | Launch Kit brief fields from the original PDF are not added. Client invoices hide amounts |
| Reason | Launch Kit fields are still pending confirmation. P0 currently hides client invoice amounts |
| Pending | Final Launch Kit brief fields |

Only QA-approved deliverables are shown to clients. Files stay on authenticated endpoints.

### Team workspace

| Item | Detail |
| --- | --- |
| PDF reference | My work board, assigned orders only, hours and credits |
| Existing application | Employee dashboard with older styling |
| Updated screenshot | `docs/ui-qa/screenshots/team-my-work-1440.png`, `team-my-work-768.png`, `team-my-work-390.png` |
| Changes | My work heading, assigned-order metrics, four-column board, assigned-only copy |
| Deviations | Calendar remains a list rather than a full month grid |
| Reason | Existing calendar data is due-date based. Full phone redesign remains P2 |
| Pending | None |

Team navigation stays My work, Calendar, My time and credits, Profile. Admin menus are not shown.

### Team, clients, requests, payments, help, profile

| Screen | Screenshot | Notes |
| --- | --- | --- |
| Team directory | `admin-team-1440.png` | Initials avatar, employee ID, department, designation, status |
| Clients | `admin-clients-1440.png` | Rounded logo container, circular personal initials, client reference, status |
| Requests | `admin-requests-1440.png` | Empty state when no enquiries exist |
| Payments | `admin-payments-1440.png` | Manual billing only. No gateway |
| Client invoices | `client-invoices-1440.png` | Invoice reference, package, order reference, status, download. Amounts hidden for clients |
| Help | `client-help-1440.png` | Uses configured studio email. WhatsApp appears only after it is set |
| Profile | `client-profile-1440.png` | Profile picture, company logo, personal information, password change |

### Email

Existing templates now use the navy header, white card, cream/CRM background, branded footer and plain-text alternatives. OTP, activation, password reset, package and order notifications remain in place.

## Conflicts resolved in favour of P0

- Public prices and bundles stay hidden
- Razorpay stays off
- Client tracker uses five stages
- Admin menu stays at eight items
- Team access stays assigned-work only
- Sample dashboard data was not restored
- Legal pages remain placeholders until approved copy is supplied
- Support WhatsApp and addresses were not invented

## Local QA

| Check | Result |
| --- | --- |
| Server and client TypeScript | Passed |
| Prisma validate | Passed |
| Vitest | 18 files, 56 tests passed |
| Playwright | 27 tests passed |
| Production build | Passed |
| Production startup on port 3010 | Health OK, homepage 200, login 200, public catalog 3 packages with prices hidden |

`scripts/smoke-api.mjs` still expects older Team access to Admin APIs. Those calls now correctly return 403 under the P0 role lockdown.

## Pending client approvals

- Resend versus SES and DNS for activation email
- Final admin and developer login accounts
- OTP versus password
- WhatsApp and support contacts
- Approved terms, privacy and refund copy
- Launch Kit brief fields
- Package type and deliverable counts
- Public pricing and bundle publication

## Deployment

No production push, migration or Hostinger update was made. After approval, apply only non-destructive migrations, including `20261222140000_package_order_templates` and `20261221151000_user_deleted_at`, then update the existing Hostinger application.
