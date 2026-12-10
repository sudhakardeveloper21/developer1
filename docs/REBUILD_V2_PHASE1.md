# Rebuild Phase 1 (in progress)

**Stack:** Next.js 15 + Supabase (same Hostinger Git / Node deploy)  
**Database:** Unchanged — all CRM data retained  

## Done in Phase 1

1. **Auth:** Supabase `@supabase/ssr` only — no `cc_session` on login (`finish-login` → `createSessionRedirectResponse`).  
2. **`createClient()`:** Cookie-based SSR only (`src/lib/supabase/server.ts`).  
3. **Plans:** `POST /api/plans/activate` — client signs in, activates package (reuses `placeDemoCheckoutOrder`), redirects to `/portal/subscription`.  
4. **Checkout UI:** “Continue — activate plan” (no Razorpay in this flow).  
5. **Storefront hero:** New gradient hero (same package copy).  
6. **whoami:** `authBuild: 20251210-v2-supabase-only`

## Still on old code (Phase 2+)

- Legacy `cc_session` files (`app-session-*`) — safe to delete after production verify  
- CRM / portal page visual redesign module-by-module  
- Razorpay routes (unused in checkout; can remove later)

## Deploy

Push `main` → Hostinger redeploy. Test:

1. `/login` → OTP → `/crm` (staff)  
2. Client: `/checkout` → login → **Continue** → `/portal/subscription?activated=1`  
3. `/api/auth/whoami` → `authMode: "supabase_ssr_only"`, `routeGetUser: true` after login

## Env

- `NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`  
- `SESSION_SECRET` **not required** for login in Phase 1  