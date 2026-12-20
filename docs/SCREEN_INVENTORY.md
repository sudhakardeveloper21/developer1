# Screen inventory

## Public

| Route | Screen |
| --- | --- |
| `/` | Homepage, packages, bundles, FAQ, enquiry modal |
| `/services` | Published services |
| `/packages/:slug` | Public package detail |
| `/request-received/:id` | Enquiry confirmation |

## Authentication

| Route | Screen |
| --- | --- |
| `/login` | Password login |
| `/login/otp` | OTP request, verify and resend |
| `/forgot-password` | Password recovery |
| `/reset-password` | New password |
| `/activate/:token` | Account activation |

## Super Admin `/admin`

Dashboard, subscription requests and detail, leads, clients, employees, administrators, orders, tasks, production, approvals, deliverables, services, packages, subscriptions, payments, contracts, reports, notifications, activity logs, settings, profile.

## Employee `/employee`

Dashboard, my tasks, assigned orders, production board, calendar, deliverables, revisions, time logs, credit logs, notifications, profile, settings.

Permission-gated CRM screens: subscription requests, leads, clients, employees, services, packages, payments, contracts, reports.

Role emphasis:

- Studio Manager: production workload and CRM operations
- Sales Executive: leads and subscription enquiries
- Account Manager: assigned clients, orders and contracts
- Producer: assigned production tasks
- Quality Analyst: review queue and task review

## Client `/client`

Dashboard, explore services, my package, orders, tasks, deliverables, approvals, payments, contracts, reports, notifications, profile, settings, support.

## Seven roles

`SUPER_ADMIN`, `STUDIO_MANAGER`, `SALES_EXECUTIVE`, `ACCOUNT_MANAGER`, `PRODUCER`, `QUALITY_ANALYST`, `CLIENT`.

Navigation items with a permission are hidden when the signed-in role does not have that permission.
