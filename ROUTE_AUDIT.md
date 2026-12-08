# Route Audit — Content Club CRM

Generated from `src/app` filesystem (Next.js App Router).

## Public pages (no login required)

| URL | File | Notes |
|-----|------|--------|
| `/` | `src/app/page.tsx` | Storefront |
| `/login` | `src/app/login/page.tsx` | Email OTP login |
| `/checkout` | `src/app/checkout/page.tsx` | Demo checkout brief |
| `/checkout/success` | `src/app/checkout/success/page.tsx` | Post-checkout |

## Auth

| URL | File | Notes |
|-----|------|--------|
| `/auth/callback` | `src/app/auth/callback/route.ts` | PKCE / recovery code exchange |
| `/auth/update-password` | `src/app/auth/update-password/page.tsx` | Set password after reset or invite |

## CRM (staff roles; `requireStaff`)

| URL | File |
|-----|------|
| `/crm` | `src/app/crm/page.tsx` |
| `/crm/leads` | `src/app/crm/leads/page.tsx` |
| `/crm/leads/[id]` | `src/app/crm/leads/[id]/page.tsx` |
| `/crm/orders` | `src/app/crm/orders/page.tsx` |
| `/crm/orders/[id]` | `src/app/crm/orders/[id]/page.tsx` |
| `/crm/packages` | `src/app/crm/packages/page.tsx` |
| `/crm/payments` | `src/app/crm/payments/page.tsx` |
| `/crm/subscriptions` | `src/app/crm/subscriptions/page.tsx` |
| `/crm/clients` | `src/app/crm/clients/page.tsx` |
| `/crm/production` | `src/app/crm/production/page.tsx` |
| `/crm/team` | `src/app/crm/team/page.tsx` |
| `/crm/reports` | `src/app/crm/reports/page.tsx` |
| `/crm/settings` | `src/app/crm/settings/page.tsx` |

## Client portal (`requireClient`)

| URL | File | Notes |
|-----|------|--------|
| `/portal` | `src/app/portal/page.tsx` | Redirect → `/portal/orders` |
| `/portal/orders` | `src/app/portal/orders/page.tsx` |
| `/portal/orders/[id]` | `src/app/portal/orders/[id]/page.tsx` |
| `/portal/deliverables` | `src/app/portal/deliverables/page.tsx` |
| `/portal/calendar` | `src/app/portal/calendar/page.tsx` |
| `/portal/subscription` | `src/app/portal/subscription/page.tsx` |
| `/portal/settings` | `src/app/portal/settings/page.tsx` |

## API routes

| URL | File |
|-----|------|
| `POST /api/payments/create-order` | `api/payments/create-order/route.ts` |
| `POST /api/webhooks/razorpay` | `api/webhooks/razorpay/route.ts` |
| `POST /api/cron/[job]` | `api/cron/[job]/route.ts` |
| `POST /api/orders/[id]/brief` | `api/orders/[id]/brief/route.ts` |
| `POST /api/orders/[id]/transition` | `api/orders/[id]/transition/route.ts` |
| `GET /api/files/signed-url` | `api/files/signed-url/route.ts` |
| `POST /api/staff/invite` | `api/staff/invite/route.ts` |
| `POST /api/leads/[id]/won` | `api/leads/[id]/won/route.ts` |
| `GET /api/auth/logout` | `api/auth/logout/route.ts` |
| `GET /api/auth/session-redirect` | `api/auth/session-redirect/route.ts` |

## Middleware (`src/middleware.ts`)

- **Public pages:** `/`, `/login`, `/checkout`, `/checkout/success`, `/auth/callback`
- **Public API prefixes:** `/api/webhooks`, `/api/cron`, `/api/payments`, `/api/auth`
- **Protected prefixes:** `/crm`, `/portal` → unauthenticated users → `/login?next=…`
- **Role checks:** Layouts only (not middleware DB lookups)

## Issues found and fixes

| Issue | Root cause | Fix |
|-------|------------|-----|
| `ERR_TOO_MANY_REDIRECTS` on `/portal` | Production middleware (pre-fix commits) bounced `/crm` ↔ `/portal` when `public.users` profile was missing | Remove role DB logic from middleware; enforce in layouts |
| Magic-link login | `emailRedirectTo` on `signInWithOtp` | Numeric OTP UI + `verifyOtp`; `shouldCreateUser: false` |
| `/portal/orders` from public nav for guests | Direct link hit protected route | Nav → `/login?next=/portal/orders` |
| `/crm/notifications` 404 | No page | Notifications icon disabled until module exists |
| `/crm/search` 404 | No page | Header search form → `/crm/leads` temporarily |
| Session cookies dropped on login redirect | New `NextResponse.redirect` without copying refreshed cookies | `mergeSessionCookies` in middleware |

## Not implemented routes (by design)

- `/services`, `/packages` as standalone pages — packages are `/#packages` on home.
- Password reset / register pages — OTP + controlled onboarding only.