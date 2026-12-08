# Security

## Authentication

- Supabase Auth with magic link / OTP
- Session cookies via `@supabase/ssr`
- Middleware enforces `/crm` vs `/portal` by `users.role`

## Authorization

- Server routes call `requireStaff` / `requireClient`
- Permission map in `src/lib/permissions.ts`
- **RLS** on org-scoped tables (`supabase/migrations/20251208000002_rls.sql`)

## Data isolation

- All business rows include `org_id` (single-org v1, tenant-ready)
- Clients see only rows tied to `clients.user_id`

## Payments

- Amounts computed server-side from `packages.regular_price_paise`
- Razorpay webhook HMAC verification
- `webhook_events` deduplication
- Duplicate `razorpay_payment_id` rejected

## Files

- Private Supabase Storage; signed URLs (implement in `/api/files/*` before production file rollout)
- Validate MIME type and size on upload

## Cron

- `/api/cron/*` requires `Authorization: Bearer $CRON_SECRET`

## Secrets

- Never commit `.env.local`
- Service role key server-only (`SUPABASE_SERVICE_ROLE_KEY`)

## Audit

- `activities` and `audit_logs` tables for workflow events
- Extend admin settings UI to browse audit logs