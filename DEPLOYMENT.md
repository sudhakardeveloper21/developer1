# Deployment

## Vercel

1. Import the repository in Vercel.
2. Set environment variables from `.env.example` (checklist below).
3. Set `CRON_SECRET` and configure Vercel Cron (see `vercel.json`). Cron requests must send `Authorization: Bearer <CRON_SECRET>` — use a Vercel cron middleware or edge config to inject the header.
4. Use Node.js **20.19+** or **22.13+** in Project Settings → General.
5. Deploy; verify `npm run build` passes in CI.
6. After first deploy, open `/` and `/login`. A `500 MIDDLEWARE_INVOCATION_FAILED` almost always means `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` is missing in **Production** (not only Preview).
7. Run `SUPABASE_SETUP.sql` in Supabase SQL Editor on an empty database, then `SUPER_ADMIN_SETUP.sql` steps for the first admin.
8. For checkout without Razorpay, set `PAYMENT_MODE=demo` and `NEXT_PUBLIC_PAYMENT_MODE=demo` on Vercel. Clients must sign in and have a `clients` row linked to their user id.

### Vercel environment variable checklist

| Variable | Production | Preview | Notes |
|----------|------------|---------|--------|
| `NEXT_PUBLIC_APP_URL` | **Required** | Recommended | `https://your-domain.vercel.app` or custom domain |
| `NEXT_PUBLIC_SUPABASE_URL` | **Required** | **Required** | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Required** | **Required** | `anon` `public` key only |
| `SUPABASE_SERVICE_ROLE_KEY` | **Required** | **Required** | Server-only; never `NEXT_PUBLIC_` |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | **Required** for payments | Test keys OK | |
| `RAZORPAY_WEBHOOK_SECRET` | **Required** for webhooks | | |
| `CRON_SECRET` | **Required** for crons | | |
| `RESEND_API_KEY` / `EMAIL_FROM` | When sending mail | | |
| `GST_RATE_BPS` | Optional | | Defaults to `1800` |

Redeploy after changing any variable (Vercel → Deployments → Redeploy).

## Supabase

1. Create project (Mumbai region recommended for India).
2. Run migrations in `supabase/migrations/` sequentially.
3. Enable Email OTP / Magic Link in Auth settings.
4. Set **Site URL** to `NEXT_PUBLIC_APP_URL` (e.g. `https://content-club-crm-ef2f.vercel.app`).
5. Add **Redirect URLs**: `https://<your-domain>/auth/callback` and `http://localhost:3000/auth/callback` for local dev.
5. Configure daily backups (Pro plan) and document restore in runbooks.

## Razorpay

1. Use test keys in preview environments.
2. Create webhook pointing to `https://<domain>/api/webhooks/razorpay` with events: `payment.captured`, subscription events when enabled.
3. Store `RAZORPAY_WEBHOOK_SECRET` in Vercel.

## Resend / WhatsApp

1. Verify sender domain for Resend.
2. Connect WhatsApp Cloud API; set verify token for future webhook route.

## Post-deploy checks

- Staff login → `/crm`
- Client login → `/portal`
- Razorpay test payment → order `payment_status=captured`
- Webhook replay → single order (dedupe)
- RLS: client cannot read another client order by ID tampering