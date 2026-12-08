# Authentication Guide — Content Club CRM

## Architecture

- **Provider:** [Supabase Auth](https://supabase.com/docs/guides/auth) with `@supabase/ssr` in Next.js 15 App Router.
- **Login method:** Email **numeric OTP only** (no passwords, no magic-link primary flow).
- **Session:** HTTP-only cookies refreshed in `middleware` via `updateSession`.
- **Authorization:** Server-side profile + role from `public.users` (`requireProfile`, `requireStaff`, `requireClient`).

## Email OTP workflow

1. User opens `/login`.
2. User enters a **registered** email and clicks **Send verification code**.
3. Client calls `signInWithOtp({ email, options: { shouldCreateUser: false } })`.
4. Supabase sends email containing `{{ .Token }}` (see `docs/SUPABASE_EMAIL_OTP_TEMPLATE.html`).
5. User enters the code in the OTP UI (`verifyOtp({ email, token, type: 'email' })`).
6. On success, client calls `GET /api/auth/session-redirect?next=…` for a **server-trusted** dashboard path.
7. User is redirected per role (`safeRedirectPathAfterLogin`).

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