# Authentication Guide — Content Club CRM

## Architecture

- **Provider:** [Supabase Auth](https://supabase.com/docs/guides/auth) with `@supabase/ssr` in Next.js 15 App Router.
- **Login methods:** Email **numeric OTP** *or* **password** (user choice on `/login`).
- **Session:** HTTP-only cookies refreshed in `middleware` via `updateSession`.
- **Authorization:** Server-side profile + role from `public.users` (`requireProfile`, `requireStaff`, `requireClient`).

## Sign-in workflows

### Verification code (OTP)

1. User opens `/login` → tab **Verification code**.
2. `signInWithOtp({ email, options: { shouldCreateUser: false } })`.
3. Email contains `{{ .Token }}` (see `docs/SUPABASE_EMAIL_OTP_TEMPLATE.html`).
4. `verifyOtp({ email, token, type: 'email' })` → `GET /api/auth/session-redirect` → role-based dashboard.

### Password

1. Tab **Password** → `signInWithPassword({ email, password })` → session redirect.

### Forgot / set password

1. **Forgot password** → `resetPasswordForEmail` with `redirectTo` → `/auth/callback?next=/auth/update-password`.
2. **Update password** page → `updateUser({ password })` → session redirect.
3. Same path used after **post-checkout magic link** (Part 2 — planned automation).

## API surface

| Route | Purpose |
|-------|---------|
| `POST` (client) `signInWithOtp` / `verifyOtp` | Supabase JS in browser |
| `GET /api/auth/session-redirect` | Resolve dashboard after OTP |
| `GET /api/auth/logout` | Sign out + redirect `/login` |
| `GET /auth/callback` | PKCE / legacy code exchange only (not primary OTP path) |

## Role-based routing

| Role | Default dashboard |
|------|-------------------|
| `super_admin`, `studio_manager`, `sales_executive`, `account_manager`, `producer`, `quality_analyst` | `/crm` |
| `client` | `/portal` |

`CrmChrome` calls `requireStaff()`; `PortalChrome` calls `requireClient()`. Cross-area access performs a **single** redirect (no middleware role ping-pong).

## Supabase Dashboard configuration (manual)

MCP cannot edit auth templates or site URL. Configure in [Supabase Dashboard](https://supabase.com/dashboard/project/frkldkhdfrrbimqkbqja/auth/url-configuration):

1. **Site URL:** `https://content-club-crm-ef2f.vercel.app`
2. **Redirect URLs:**  
   - `https://content-club-crm-ef2f.vercel.app/**`  
   - `http://localhost:3000/**` (local dev)
3. **Email template (Magic Link):** Paste HTML from `docs/SUPABASE_EMAIL_OTP_TEMPLATE.html`  
   - **Subject:** `Your Content Club Login Verification Code`
4. **Auth settings:** Confirm OTP length (default **6**), OTP expiry, and email rate limits match `EMAIL_OTP_LENGTH` / `OTP_RESEND_SECONDS` in code.
5. **Disable public signups** if not already; registration remains via admin/checkout flows.

### SMTP (production)

If built-in Supabase email limits block delivery, configure **Custom SMTP** (e.g. Resend SMTP credentials only in Dashboard — no separate app OTP).

## Error handling

User-safe messages live in `src/lib/auth/otp-errors.ts`. Profile gaps use `?error=profile_missing` or `profile_inactive` on `/login`.

## Rollback

1. Revert Git deploy on Vercel to prior `READY` deployment (`3368c40` or earlier).
2. Restore previous Supabase email template from Dashboard history.
3. No RLS or user deletion required for auth UI rollback.

## Testing status

- **Verified (DB):** Super Admin profile and `auth.users` alignment (see `DEPLOYMENT_VERIFICATION.md`).
- **Not verified in this session:** Live OTP email delivery and inbox test (requires manual Gmail/code entry).