# AUTH_FINAL_FIX_REPORT — Session persistence (Hostinger)

**Date:** 2025-12-10  
**Production:** https://sunny-yellowgreen-hedgehog-44.hostingersite.com  
**Supabase project:** `frkldkhdfrrbimqkbqja`  
**Deploy marker:** `authBuild: "20251210-ssr-dual-cookie"` on `/api/auth/whoami`

---

## Executive summary

Users could sign in (OTP/password) but **lost authentication on the next navigation**. Hostinger logs mentioned PostgreSQL **`42501`**. Investigation traced **two contributing causes**:

1. **Application session layer (`cc_session`) without paired `@supabase/ssr` cookies** — login set `cc_session` on `/auth/complete`, but **did not write Supabase auth-token cookies**. Middleware **skipped** `updateSession()` whenever any `cc_session` cookie was present, so the official SSR refresh path never ran. If `cc_session` refresh failed on a request, `createClient()` fell back to an **empty** cookie jar → `getUser()` failed → `requireStaff()` → `/login`.

2. **Historical PostgreSQL `42501` (permission denied)** — documented in `AUTH_SESSION_FIX_REPORT.md`: `authenticated` role lacked table **GRANTs** before RLS. **`complete-sign-in` does not INSERT into `activities`** (only OTP verify + profile read + `app_sessions` via service role). Activities inserts in CRM use **service role** (`orders.ts`, `leads.ts`) or staff-only paths. Live DB check (2025-12-10): `has_table_privilege('authenticated', 'public.users', 'SELECT')` = **true**.

The Hostinger **`/auth/complete/page.tsx` crash** (cookies in a page component) was fixed earlier by moving cookie writes to **`/auth/complete/route.ts`**.

---

## Step 1 — Failure chain (login → CRM navigation)

| Step | Component | What happens |
|------|-----------|----------------|
| 1 | `POST /api/auth/complete-sign-in` | `verifyOtp` → `finishLoginWithSession()` |
| 2 | `finishLoginWithSession` | Bearer-authed `users` SELECT; `persistServerAppSession` → `app_sessions` (v3) |
| 3 | Handoff | HTML redirect to `/auth/complete?cc=…` (no cookies on API response) |
| 4 | `GET /auth/complete` | **Route handler** sets `cc_session` + **Supabase auth cookies** (this fix) |
| 5 | CRM layout | `requireStaff()` → `lookupSessionProfile()` → `createClient()` → `getUser()` + `users` SELECT |
| 6 | Failure before fix | Middleware skipped refresh; only `cc_session`; refresh fail → `no_session` → `/login` |

### PostgreSQL 42501

| Item | Detail |
|------|--------|
| **Code** | `42501` / `permission denied for table users` |
| **When** | JWT present but role lacks `SELECT` **GRANT** (RLS never evaluated) |
| **Not from** | `complete-sign-in` activities INSERT (none in auth routes) |
| **Profile path** | `src/lib/auth/session.ts` → `loadProfileForUserId` → `.from("users").select(...)` |
| **Auth client** | `src/lib/supabase/server.ts` `createClient()` |
| **DB role** | `authenticated` when bearer/cookies valid; `anon` when session missing |
| **Mis-route** | `db_error` → `/auth/account-issue` (`profile_access`), **not** `/login` (`session.ts`) |

---

## Step 2–6 — Code changes (this commit)

### Dual cookies at login

- `src/app/auth/complete/route.ts` — `supabaseSessionFromAppPayload()` then `htmlRedirectWithAppSession(..., supabaseSession, supabaseUrl)`.
- `src/lib/auth/app-session-store.ts` — `supabaseSessionFromAppPayload()` refreshes refresh token and returns full `Session`.
- `src/lib/supabase/persist-session-cookies.ts` — `clearSupabaseAuthCookiesOnResponse()` for logout.

### Middleware

- **Removed** early return when `hasAppSessionCookie()` — **always** run official `updateSession()` (`@supabase/ssr` pattern in `src/lib/supabase/update-session.ts`).

### Server client fallback

- `src/lib/supabase/server.ts` — if `cc_session` present but access token hydration fails, **fall through** to `createServerClient` (cookie-based SSR) instead of stopping.

### Logout

- `src/app/api/auth/logout/route.ts` — revoke v3 row, clear `cc_session`, clear Supabase auth cookies, `signOut()`.

### Auth guards (unchanged, verified)

- **Login redirect:** only `profileStatus === "no_session"` in `requireProfile()`.
- **DB errors:** `profile_access` account-issue page, not login.
- **No** `signOut` on navigation in layouts/components.

### `/api/auth/complete-sign-in`

- DB ops: Supabase Auth OTP verify (external); `users` SELECT (authenticated bearer); `app_sessions` INSERT (service role only). **No** activities/audit INSERT on this path.

---

## Step 7 — Testing

| Check | Command / action |
|-------|------------------|
| Typecheck | `npm run typecheck` |
| Unit tests | `npm test` (15 passed) |
| Build | `npm run build` |
| Browser (optional) | `E2E_LOGIN_EMAIL=… E2E_LOGIN_PASSWORD=… npm run test:e2e -- e2e/auth-persistence.spec.ts` — 30 CRM navigations |
| Production | Incognito OTP → `/auth/complete` → CRM → Staff/Clients/refresh → whoami `routeGetUser: true` |

**Production browser sign-off:** run after Hostinger deploys this commit; append results below.

### Production verification (fill after deploy)

- [ ] whoami shows `authBuild: 20251210-ssr-dual-cookie`
- [ ] 30× CRM navigation without `/login`
- [ ] Hostinger/Supabase logs: no `42501` on profile load for super admin

---

## Step 8 — Deploy

```text
git push origin main
```

Redeploy Hostinger Node app from `main`. Confirm commit contains this report and `authBuild` marker.

---

## Files touched (summary)

- `src/middleware.ts`
- `src/lib/supabase/server.ts`
- `src/lib/auth/app-session-store.ts`
- `src/lib/auth/app-session-redirect.ts`
- `src/app/auth/complete/route.ts`
- `src/app/api/auth/logout/route.ts`
- `src/lib/auth/finish-login.ts`
- `src/lib/supabase/persist-session-cookies.ts`
- `e2e/auth-persistence.spec.ts`

UI, RLS policies, and existing CRM/portal features unchanged.