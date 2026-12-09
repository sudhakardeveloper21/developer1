# Auth session fix — root-cause report

**Date:** 2025-12-09  
**Project:** Content Club CRM (`frkldkhdfrrbimqkbqja`)  
**Production:** https://content-club-crm-ef2f.vercel.app  

## Executive summary

The login loop was caused by **two independent production failures**, not a single “bad redirect”:

1. **PostgreSQL privileges:** the `authenticated` role had **no `SELECT` GRANT** on `public.users` (and other app tables). Supabase Auth succeeded (OTP/password), but profile load returned `permission denied` (PostgreSQL `42501`). That was sometimes misclassified as “no session” because parallel workarounds (`cc-auth-uid`, middleware login redirects) fought the official `@supabase/ssr` cookie flow.

2. **Middleware cookie propagation:** session refresh did not follow the **official Supabase SSR pattern** of recreating `NextResponse.next({ request })` inside `cookies.setAll`. Refreshed `Set-Cookie` headers were dropped on some navigations, so `getUser()` failed on the next request even though the user had just signed in.

OTP email errors (`429 over_email_send_rate_limit`) are a **separate** issue: Supabase Auth logs show rapid duplicate `/otp` requests (recovery + resend). SMTP is working when not rate-limited.

## Evidence

### Database (Supabase MCP)

```sql
SELECT has_table_privilege('authenticated', 'public.users', 'SELECT');
-- Result: false (before migration)
```

Runtime logs (Vercel): `ensureDemoPortalProfile users: permission denied for table users` on `/api/auth/session-redirect`.

### Supabase Auth logs (2025-12-09)

- Successful OTP login for `180030633cse@gmail.com` (`user_id` `5742d159-…`) at 11:47 and 11:56 UTC.
- Multiple `429` responses on `/auth/v1/otp` with `over_email_send_rate_limit` when requests were sent within 1–20 seconds (recovery emails share the same endpoint).

### Login UI message mapping

**“We could not verify your session. Please sign in again.”** is shown when `error=auth` or `error=session_invalid` on `/login` (`src/app/login/login-form.tsx`).

Sources of `error=auth`:

- `/auth/callback` code exchange or `token_hash` verification failed.
- Legacy middleware catch redirected to `/login?error=auth` (removed in this fix).

**“We could not send a verification code…”** is `messageForOtpSendError()` default; improved to detect Supabase `over_email_send_rate_limit` / “security purposes” text.

### Production deployment drift

At investigation time, the production alias **content-club-crm-ef2f.vercel.app** was serving Git commit **`f02cf27`**, while `main` contained later auth commits (`16a4e61` password-reset callback, etc.). Git auto-deploys were sometimes **BLOCKED**; manual production deploys are required to align live with `main`.

### Staff page

`/crm/staff` uses the same pattern as other CRM routes: `CrmChrome` → `requireStaff()` → `lookupSessionProfile()` → `supabase.auth.getUser()` + `users` SELECT. No separate client, no `signOut`, no extra hostname. Failure mode is identical to Clients/Tasks: **missing session cookies** or **missing table GRANTs**.

## Previous architecture (problematic)

| Layer | Behavior |
|--------|----------|
| Middleware | Custom `updateSession`, **redirect to `/login`** when `!user`, parallel **`cc-auth-uid`** cookie, merge cookies without always recreating response |
| Server profile | `trustedAuthUserId`, **`createAdminClient()` fallback** for profile, `getSession()` retry paths |
| Login | Mixed browser `signInWithPassword` / fetch / form POST |
| DB | RLS policies present but **`authenticated` lacked table GRANTs** |

## Corrected architecture

Aligned with **@supabase/ssr 0.5.x** and Next.js 15 App Router:

| Component | Role |
|-----------|------|
| `createBrowserClient` (`src/lib/supabase/client.ts`) | OTP **send** and password **reset request** only in browser |
| `createServerClient` (`src/lib/supabase/server.ts`) | Server Components / actions — **`getUser()` only** for auth |
| `createRouteHandlerClient` (`src/lib/supabase/route-handler.ts`) | Sign-in, OTP verify, logout, callback, session-redirect, update-password — **cookies on the returned `NextResponse`** |
| `refreshSession` (`src/lib/supabase/middleware.ts`) | **Session refresh only** — official `setAll` → recreate `NextResponse.next({ request })` |
| `middleware.ts` | **No login redirects** — authorization in `requireStaff` / `requireClient` in layouts |
| `lookupSessionProfile` | `getUser()` + `users` SELECT; explicit `db_error` vs `no_session` |
| Removed | `cc-auth-uid`, `x-auth-user-id`, service-role profile bypass in session path |

Cookie settings: **host-only**, `path=/`, `Secure` on HTTPS, `SameSite=Lax` — delegated to `@supabase/ssr` (no custom domain on cookies).

Protected layouts: `export const dynamic = "force-dynamic"` on `/login`, `/crm`, `/portal`.

Diagnostics: set **`AUTH_DEBUG=1`** on Vercel (preview only) for sanitized server logs via `src/lib/auth/diagnostics.ts`.

## Files modified (this fix)

- `src/lib/supabase/middleware.ts` — official session refresh
- `src/middleware.ts` — session maintenance only
- `src/lib/supabase/server.ts` — stripped parallel auth
- `src/lib/auth/session.ts` — single-path `getUser` + profile; no admin bypass
- `src/lib/auth/diagnostics.ts` — new
- `src/lib/auth/otp-errors.ts` — rate-limit messaging
- `src/app/api/auth/*` — route-handler cookies only
- `src/app/auth/callback/route.ts` — cookie-safe exchange; profile on same Supabase client
- `src/app/crm/layout.tsx`, `src/app/portal/layout.tsx`, `src/app/login/page.tsx` — `force-dynamic`
- `supabase/migrations/20251209183000_authenticated_table_grants.sql` — **required DB fix**
- Removed: `src/lib/auth/middleware-user.ts`, `src/lib/supabase/route-session.ts`

## Mandatory production step (database)

**Apply migration in Supabase SQL Editor** (or `supabase db push`):

`supabase/migrations/20251209183000_authenticated_table_grants.sql`

Without this, authenticated users will still see **profile_access** or broken CRM queries even when cookies are correct.

## OTP / forgot-password

- **Do not** spam “Send code” or “Forgot password” — wait **60 seconds** between attempts (Supabase enforces backoff).
- Recovery and OTP both hit `/auth/v1/otp`; logs showed `user_recovery_requested` returning 200 when not rate-limited.

## Testing performed

| Check | Result |
|--------|--------|
| `npm run build` | Pass |
| `npm run lint` | Pass (after fixes) |
| Production browser OTP navigation | **Requires your OTP entry** — not automated (per policy) |
| Supabase MCP privilege check | Confirmed missing GRANT |
| Supabase auth logs | OTP success + 429 rate limit evidence |

### Recommended manual tests (after DB migration + deploy)

**Test A — Super Admin OTP:** login → Dashboard → Staff → Clients → Tasks → Settings → refresh → new tab `/crm/staff`.  
**Test B — Password:** same path after setting password via reset link.  
**Test C — Client:** `portal.demo@contentclub.in` portal navigation.  

## Deployment

- **Code:** commit on `main` after this report (see `git log -1`).
- **Production:** deploy latest `main` to `content-club-crm-ef2f` and confirm alias SHA matches `git rev-parse main`.
- **Env:** optionally `AUTH_DEBUG=1` on a preview deployment only.

## Remaining issues

1. **DB migration must be applied** on project `frkldkhdfrrbimqkbqja` (cannot be applied via read-only MCP in this environment).
2. **Vercel Git deploy BLOCKED** events — continue manual production `create_deployment` until team/Git integration is fixed.
3. **Full Test A–E sign-off** pending your OTP run on production after steps 1–2.