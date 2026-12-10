# Authentication root cause and fix

**Recovery branch:** `backup/auth-pre-rebuild-20251209`  
**Pre-rebuild production commit:** `532b4e6534da9a27f06a49f1a9d99a5f62b03d91`  
**Supabase project:** `frkldkhdfrrbimqkbqja`  
**Production URL:** https://content-club-crm-ef2f.vercel.app  

## Exact root cause

Two independent failures combined to make the CRM unusable after login:

### 1. Session cookies never reached the browser (OTP path)

`@supabase/ssr` applies `Set-Cookie` inside an **async** `onAuthStateChange(SIGNED_IN)` handler. The OTP route (`complete-sign-in`) redirected **before** that handler flushed cookies. Production `GET /api/auth/whoami` showed:

`authCookieCount: 0`, `routeGetUser: false`, `profileStatus: no_session`

**Evidence:** repeated whoami JSON from the user; Supabase `createServerClient` source (`applyServerStorage` only runs on auth events).

**Fix:** `persistSupabaseSessionOnResponse()` writes Supabase-format auth cookies **synchronously** from the `verifyOtp` / `setSession` session object onto the redirect response. Used in `complete-sign-in`, `sign-in`, and `establish-session`.

### 2. Middleware destroyed cookie forwarding and forced login redirects

Custom middleware rebuilt `NextResponse.next({ request: { headers } })` after `getUser()`, which **dropped refreshed auth cookies** on the internal request to Server Components. A second guard redirected unauthenticated users from `/crm/*` and `/portal/*` when `getUser()` returned null—even when the browser still had cookies—producing:

`/login?next=/crm/staff` (no `error` param)

**Evidence:** redirect URL pattern matches `src/middleware.ts` guard; Supabase docs require returning the same `NextResponse.next({ request })` from `setAll` without header-only rebuilds.

**Fix:** `updateSession()` follows the official Supabase middleware pattern only. **Removed** middleware login redirects; layouts and `requireProfile` handle authz.

## Previous architecture problems

- Duplicate session paths: `pendingCookies`, attestation headers (`x-auth-user-id`), service-role profile fallback masking RSC cookie loss.
- Middleware acting as authorization layer (duplicate of CRM layout guards).
- Profile / DB errors redirected to `/login` with `session_invalid` / `profile_access`, conflating auth and authz.
- `session-redirect` using RSC `cookies()` instead of route-handler cookie binding on redirects.

## PHP-style session on Vercel (final fix)

Vercel cannot run PHP for this app. Login now sets a **single signed HttpOnly cookie** `cc_session` (HMAC-SHA256 payload with Supabase access + refresh tokens), similar to `PHPSESSID` + server-side session data.

| Piece | Path |
|--------|------|
| Sign / verify | `src/lib/auth/app-session-core.ts` |
| Server-only re-export | `src/lib/auth/app-session.ts` |
| Login redirect | `src/lib/auth/app-session-redirect.ts` → headers `X-Session-Mode: cc_session`, `X-Auth-Cookies-Set: 1` |
| Finish login | `src/lib/auth/finish-login.ts` (OTP + password) |
| Supabase on server | `src/lib/supabase/server.ts` uses `Authorization: Bearer` from `cc_session` |
| Middleware | Skips Supabase refresh when `cc_session` is present (`app-session-cookie.ts`, edge-safe) |
| Secret | `SESSION_SECRET` or fallback `CRON_SECRET` on Vercel |

OTP and password both call `finishLoginWithSession()` → one `Set-Cookie: cc_session=...` on the 303 to `/crm` or portal.

## New architecture

| Layer | Responsibility |
|--------|----------------|
| **Middleware** | If `cc_session` present, pass through; else refresh Supabase cookies |
| **Route handlers** | `createAuthApiClient()` + `finishLoginWithSession` → `cc_session` |
| **`createClient()` (server)** | Prefer `cc_session` bearer; else Supabase SSR cookies |
| **`requireProfile` / layouts** | Authentication + profile authorization |
| **`/auth/account-issue`** | Signed-in user, profile/DB problems (not login) |
| **`/access-denied`** | Wrong role (client vs staff) |

## Files modified (auth rebuild)

- `src/lib/supabase/update-session.ts` — official middleware refresh
- `src/middleware.ts` — session refresh only
- `src/lib/auth/session.ts` — separated auth vs authz; removed attestation/admin bypass
- `src/lib/supabase/persist-session-cookies.ts` — synchronous cookie writer
- `src/app/api/auth/complete-sign-in/route.ts` — persist + session-redirect chain
- `src/app/api/auth/session-redirect/route.ts` — route-handler profile gate
- `src/app/api/auth/sign-in/route.ts` — `getAppUrl()` + persist
- `src/app/api/auth/logout/route.ts`, `establish-session/route.ts`
- `src/app/auth/account-issue/page.tsx`, `src/app/access-denied/page.tsx`

## Database

- Super Admin profile verified: `5742d159-047a-49a3-9b5d-88be4ef3bb8a`, `super_admin`, active.
- `GRANT SELECT` on `public.users` for `authenticated`: **true**.
- No RLS changes in this rebuild (existing grants sufficient for profile SELECT).

## Infrastructure

- Vercel `NEXT_PUBLIC_SUPABASE_URL` → `frkldkhdfrrbimqkbqja`
- Vercel `NEXT_PUBLIC_APP_URL` → `https://content-club-crm-ef2f.vercel.app`

## Rollback

```bash
git checkout backup/auth-pre-rebuild-20251209
# or reset main to 532b4e6534da9a27f06a49f1a9d99a5f62b03d91
git push origin main --force-with-lease  # only if deploy must revert
```

Redeploy that commit in Vercel dashboard.

## Browser testing (production)

**Super Admin OTP / password:**

1. Incognito → https://content-club-crm-ef2f.vercel.app/login  
2. Sign in → land on `/crm`  
3. `GET /api/auth/whoami` → `appSession: true`, `routeGetUser: true`, `profileStatus: "ok"` (Supabase chunk cookies may be `0` when using `cc_session`)
4. On `POST /api/auth/complete-sign-in`, response headers include `X-Session-Mode: cc_session` and `X-Auth-Cookies-Set: 1`; Application cookies show `cc_session`.  
5. Navigate Staff, Clients, Tasks, Settings; refresh each; open `/crm/staff` in a new tab  

**Manual OTP:** complete the code entry in the browser when prompted during automation.

## Remaining limitations

- Full Playwright E2E against production OTP requires manual code entry or test-only auth secrets.
- Primary session is `cc_session`; legacy Supabase cookie persist remains for older paths (`establish-session`, etc.).
- Leaked-password protection in Supabase Auth remains disabled (security advisor WARN).

## Production deployment

**Auth rebuild commit:** `b31652454de5e5699f26117f89932caf2daecee1` (`main`)