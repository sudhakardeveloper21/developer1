# Resend + Supabase for login OTP emails

Content Club uses **Supabase Auth** (`signInWithOtp` / `verifyOtp`) for login.  
Resend delivers those emails via **custom SMTP in Supabase** — you do **not** need `RESEND_API_KEY` in the Next.js app for login.

Official reference: [Resend — Send with Supabase SMTP](https://resend.com/docs/send-with-supabase-smtp)

---

## Part 1 — Resend

### 1. Verify a domain (required for production)

1. Open [Resend → Domains](https://resend.com/domains) → **Add Domain**.
2. Enter your domain (e.g. `urbannexus.in` or a subdomain like `mail.urbannexus.in`).
3. Add the DNS records Resend shows (SPF + DKIM; follow Resend’s UI) at your DNS host (Cloudflare, Vercel DNS, etc.).
4. Click **Verify** and wait until status is **Verified**.

> Without a verified domain, Resend may only allow sending to limited test addresses. Use a verified `noreply@yourdomain.com` for real OTP mail.

### 2. Create an API key (used as SMTP password)

1. [Resend → API Keys](https://resend.com/api-keys) → **Create API Key**.
2. Name: e.g. `supabase-auth-smtp`.
3. Permission: **Sending access** (scoped to your verified domain if prompted).
4. Copy the key once (`re_...`) — store it in a password manager.

---

## Part 2 — Supabase custom SMTP

Project: **frkldkhdfrrbimqkbqja**

1. Open [Authentication → SMTP](https://supabase.com/dashboard/project/frkldkhdfrrbimqkbqja/auth/smtp) (or **Project Settings → Authentication → SMTP**).
2. Enable **Custom SMTP**.
3. Fill in:

| Field | Value |
|--------|--------|
| **Sender email** | Address on your verified domain, e.g. `noreply@yourdomain.com` |
| **Sender name** | `Content Club by Urban Nexus` |
| **Host** | `smtp.resend.com` |
| **Port** | `465` (SSL) — or `587` (STARTTLS) if 465 fails |
| **Username** | `resend` |
| **Password** | Your Resend API key (`re_...`) |
| **Minimum interval between emails** | `60` (seconds) — matches app resend cooldown |

4. **Save**.

Built-in Supabase email caps (e.g. very low sends per hour) no longer apply once custom SMTP is enabled and working.

---

## Part 3 — Auth email template (OTP code)

1. [Authentication → Email Templates](https://supabase.com/dashboard/project/frkldkhdfrrbimqkbqja/auth/templates) → **Magic Link** (used for OTP emails).
2. **Subject:** `Your Content Club Login Verification Code`
3. **Body:** paste HTML from `docs/SUPABASE_EMAIL_OTP_TEMPLATE.html` — must include `{{ .Token }}` for the numeric code.
4. Save.

Also check:

- [URL configuration](https://supabase.com/dashboard/project/frkldkhdfrrbimqkbqja/auth/url-configuration): Site URL `https://content-club-crm-ef2f.vercel.app`
- [Rate limits](https://supabase.com/dashboard/project/frkldkhdfrrbimqkbqja/auth/rate-limits): reasonable OTP limits after SMTP is live

---

## Part 4 — Test login

1. Wait until any earlier **email rate limit** window has passed (~1 hour after heavy testing).
2. Open `https://content-club-crm-ef2f.vercel.app/login` (or local `/login` after deploy).
3. Use registered Super Admin: `180030633cse@gmail.com`.
4. Send **one** code; check inbox and spam.
5. Enter the 6-digit code on the OTP screen (after production deploy `d1f1619`+).

Check [Authentication → Logs](https://supabase.com/dashboard/project/frkldkhdfrrbimqkbqja/auth/logs) if mail does not arrive.

---

## Optional — `RESEND_API_KEY` in the Next.js app

`.env.example` lists `RESEND_API_KEY` and `EMAIL_FROM` for **future** app emails (order notifications, etc.).  
Those are **not** used for login OTP today. Do **not** put the Resend API key in `NEXT_PUBLIC_*` variables.

When you add server-side notifications later:

- Set `RESEND_API_KEY` and `EMAIL_FROM=Content Club <noreply@yourdomain.com>` in **Vercel** (server-only).
- Set `EMAIL_ENABLED=true` only when that code path exists.

`SUPABASE_SERVICE_ROLE_KEY` stays server-only on Vercel.

---

## Troubleshooting

| Symptom | Check |
|---------|--------|
| `email rate limit exceeded` | Wait ~1h; Auth logs; rate limits |
| No email | Domain verified in Resend; SMTP saved in Supabase; sender on verified domain |
| Spam folder | SPF/DKIM green in Resend; consistent sender |
| Login still magic-link UI | Promote Vercel deploy with OTP login (`d1f1619`+) |