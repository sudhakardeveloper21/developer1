# Deployment

## Vercel

1. Import the repository in Vercel.
2. Set environment variables from `.env.example`.
3. Set `CRON_SECRET` and configure Vercel Cron (see `vercel.json`). Cron requests must send `Authorization: Bearer <CRON_SECRET>` — use a Vercel cron middleware or edge config to inject the header.
4. Deploy; verify `npm run build` passes in CI.

## Supabase

1. Create project (Mumbai region recommended for India).
2. Run migrations in `supabase/migrations/` sequentially.
3. Enable Email OTP / Magic Link in Auth settings.
4. Set Site URL and redirect URLs to your Vercel domain + `/auth/callback`.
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