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

## New architecture

| Layer | Responsibility |
|--------|----------------|
| **Middleware** | Refresh Supabase session; propagate `Set-Cookie` only |
| **Route handlers** | OTP/password sign-in; synchronous cookie persist; `session-redirect` |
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
3. `GET /api/auth/whoami` → `authCookieCount >= 1`, `routeGetUser: true`, `profileStatus: "ok"`  
4. Navigate Staff, Clients, Tasks, Settings; refresh each; open `/crm/staff` in a new tab  

**Manual OTP:** complete the code entry in the browser when prompted during automation.

## Remaining limitations

- Full Playwright E2E against production OTP requires manual code entry or test-only auth secrets.
- `@supabase/ssr` still uses deferred storage in generic server clients; sign-in routes **must** call `persistSupabaseSessionOnResponse` after session creation.
- Leaked-password protection in Supabase Auth remains disabled (security advisor WARN).

## Production deployment

Record the commit SHA from the deploy triggered after this rebuild (`git log -1 --oneline` on `main`).