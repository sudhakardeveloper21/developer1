# Content Club migration matrix

Django remains the functional reference on `main`. This matrix maps the live Django application to the React and Node.js application in `react-node/`.

## Roles

| Django role | Node role | Portal |
|---|---|---|
| super_admin | SUPER_ADMIN | Admin |
| studio_manager | STUDIO_MANAGER | Employee |
| sales_executive | SALES_EXECUTIVE | Employee |
| account_manager | ACCOUNT_MANAGER | Employee |
| producer | PRODUCER | Employee |
| quality_analyst | QUALITY_ANALYST | Employee |
| client | CLIENT | Client |

## Models

| Django model | Prisma model |
|---|---|
| Organization | Organization |
| User | User |
| AdministratorProfile | AdministratorProfile |
| EmployeeProfile | EmployeeProfile |
| ClientProfile | ClientProfile |
| AccountInvitation | AccountInvitation |
| PasswordResetGrant | PasswordResetGrant |
| OTPChallenge | OtpChallenge |
| Service | Service |
| Package | Package |
| PackageDeliverable | PackageDeliverable |
| BundleComponent | BundleComponent |
| SequenceCounter | SequenceCounter |
| Lead | Lead |
| SubscriptionApplication | SubscriptionApplication |
| Subscription | Subscription |
| Order | Order |
| OrderStatusHistory | OrderStatusHistory |
| Task | Task |
| TaskStatusHistory | TaskStatusHistory |
| TaskAssignmentHistory | TaskAssignmentHistory |
| Attachment | Attachment |
| Deliverable | Deliverable |
| RevisionRequest | RevisionRequest |
| TimeLog | TimeLog |
| CreditLog | CreditLog |
| PaymentRecord | PaymentRecord |
| Contract | Contract |
| InAppNotification | InAppNotification |
| ActivityLog | ActivityLog |

## Public and auth routes

| Django route | React route | API |
|---|---|---|
| `/` | `/` | `GET /api/public/catalog` |
| `/services/` | `/services` | `GET /api/public/services` |
| `/packages/` | `/packages/:slug` | `GET /api/public/packages/:slug` |
| subscription POST | modal on `/` | `POST /api/public/subscription-requests` |
| `/lp/content-club/enquiry/<id>/` | `/request-received/:id` | `GET /api/public/subscription-requests/:id` |
| `/login/` | `/login` | `POST /api/auth/login` |
| `/login/otp/` | `/login/otp` | `POST /api/auth/otp/request` |
| `/login/verify/` | `/login/verify` | `POST /api/auth/otp/verify` |
| `/forgot-password/` | `/forgot-password` | `POST /api/auth/password/forgot` |
| `/reset-password/` | `/reset-password` | `POST /api/auth/password/reset` |
| `/activate/<token>/` | `/activate/:token` | `POST /api/auth/activate` |
| `/logout/` | account menu | `POST /api/auth/logout` |
| `/files/<id>/download/` | download button | `GET /api/files/:id` |

## Admin routes

| Django route | React route |
|---|---|
| `/admin-portal/dashboard/` | `/admin` |
| `/admin-portal/subscription-requests/` | `/admin/subscription-requests` |
| `/admin-portal/subscriptions/` | `/admin/subscriptions` |
| `/admin-portal/leads/` | `/admin/leads` |
| `/admin-portal/clients/` | `/admin/clients` |
| `/admin-portal/employees/` | `/admin/employees` |
| `/admin-portal/administrators/` | `/admin/administrators` |
| `/admin-portal/orders/` | `/admin/orders` |
| `/admin-portal/tasks/` | `/admin/tasks` |
| `/admin-portal/production/` | `/admin/production` |
| `/admin-portal/approvals/` | `/admin/approvals` |
| `/admin-portal/deliverables/` | `/admin/deliverables` |
| `/admin-portal/services/` | `/admin/services` |
| `/admin-portal/packages/` | `/admin/packages` |
| `/admin-portal/payments/` | `/admin/payments` |
| `/admin-portal/contracts/` | `/admin/contracts` |
| `/admin-portal/reports/` | `/admin/reports` |
| `/admin-portal/notifications/` | `/admin/notifications` |
| `/admin-portal/activity-logs/` | `/admin/activity` |
| `/admin-portal/settings/` | `/admin/settings` |

## Employee routes

| Django route | React route |
|---|---|
| `/employee/dashboard/` | `/employee` |
| `/employee/tasks/` | `/employee/tasks` |
| `/employee/orders/` | `/employee/orders` |
| `/employee/production/` | `/employee/production` |
| `/employee/calendar/` | `/employee/calendar` |
| `/employee/deliverables/` | `/employee/deliverables` |
| `/employee/revisions/` | `/employee/revisions` |
| `/employee/notifications/` | `/employee/notifications` |
| `/employee/profile/` | `/employee/profile` |
| time and credit logs | `/employee/time-logs`, `/employee/credit-logs` |

## Client routes

| Django route | React route |
|---|---|
| `/client/dashboard/` | `/client` |
| `/client/packages/` | `/client/package` |
| `/client/orders/` | `/client/orders` |
| `/client/tasks/` | `/client/tasks` |
| `/client/deliverables/` | `/client/deliverables` |
| `/client/payments/` | `/client/payments` |
| `/client/contracts/` | `/client/contracts` |
| `/client/reports/` | `/client/reports` |
| `/client/notifications/` | `/client/notifications` |
| `/client/profile/` | `/client/profile` |
| `/client/settings/` | `/client/settings` |

## Workflows

| Workflow | Node service |
|---|---|
| Public subscription request | `subscriptionService.submit` |
| Admin approval and activation | `subscriptionService.approve` |
| Client task creation | `taskService.createForClient` |
| Client order request | `orderService.requestForClient` |
| Manual payment recording | `paymentService.record` |
| Contract upload and download | `contractService` |
| Reports CSV/PDF | `reportService` |
| Package duplicate/archive | `packageService` |

## Permission rules

Backend middleware enforces the Django permission matrix. React route guards only hide navigation.

- Super Admin: all admin permissions
- Studio Manager: employees, clients, orders, tasks, services
- Sales Executive: clients and orders
- Account Manager: clients, orders, tasks
- Producer: assigned orders and tasks
- Quality Analyst: assigned tasks
- Client: own records only

Organization isolation is applied on every protected query.

## Known Django gaps carried forward

- Client notification, settings, and approvals pages in Django currently render only a description. The React pages list the signed-in user's records.
- Django public requests attached to the first organization. The Node app uses explicit storefront ownership instead.
- Real public requests go to `STOREFRONT_ORGANIZATION_NAME` with `storefront_role=business`.
- Demo-domain requests go to `DEMO_ORGANIZATION_NAME` with `storefront_role=demo`.
- Historical `workflow_stage` values stay unchanged. `lifecycle_stage` remains the commercial tracker.
