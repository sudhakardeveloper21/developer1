# Hostinger — deploy Content Club CRM (Node.js / GitHub)

## Repository
- **GitHub:** `sudhakardeveloper21/content-club-crm`
- **Branch:** `main`
- **Production URL:** `https://sunny-yellowgreen-hedgehog-44.hostingersite.com`

## Required environment variables (Hostinger hPanel → Node app → Environment)

| Variable | Example |
|----------|---------|
| `NEXT_PUBLIC_APP_URL` | `https://sunny-yellowgreen-hedgehog-44.hostingersite.com` |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://frkldkhdfrrbimqkbqja.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | *(Supabase → Settings → API)* |
| `SUPABASE_SERVICE_ROLE_KEY` | *(server only)* |
| `SESSION_SECRET` | 64-char hex from `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `NODE_ENV` | `production` |

Run **`supabase/sql/APP_SESSIONS_MIGRATION.sql`** once in Supabase SQL Editor if not already applied.

## Deploy from Hostinger (Git connected)

1. **hPanel** → **Websites** → your site → **Advanced** → **Git** (or **Deployments**).
2. Connect **GitHub** → repo `content-club-crm`, branch **`main`**.
3. **Build command:** `npm ci && npm run build` (use `npm install && npm run build` if `package-lock.json` was regenerated for security-only bumps)
4. **Start command:** `npm run start` (or `npx next start -p $PORT`)
5. **Node version:** 22.x
6. Click **Deploy** / **Redeploy** after pushes to `main`.

## Verify after deploy

1. Open `/api/auth/whoami` — `config.resolvedAppUrl` must start with `https://`.
2. Incognito OTP login → should redirect to `/crm` or `/portal`, not JSON `500`.
3. Navigate **Staff** / **Orders** without returning to `/login`.

## Latest auth fixes (commits)

- `38aa575` — normalize `NEXT_PUBLIC_APP_URL` without `https://`
- `755831c` — no 500 on missing secrets; Hostinger-safe auth errors
- `90f8500` — `cc_session` server-side sessions