# Content Club CRM — Integration Setup

Cursor · Supabase · Vercel · GitHub · Next.js 15

## Architecture

```text
GitHub (sudhakardeveloper21/content-club-crm)
    → Vercel build (content-club-crm-ef2f.vercel.app)
        → Next.js App Router + Middleware (Supabase SSR)
            → Supabase PostgreSQL + Auth + Storage (frkldkhdfrrbimqkbqja)
```

## MCP configuration (Cursor)

Project file: **`.cursor/mcp.json`**

| Server | URL | Purpose |
|--------|-----|---------|
| `supabase` | `https://mcp.supabase.com/mcp?project_ref=frkldkhdfrrbimqkbqja&read_only=true` | Schema, RLS, auth, logs (read-only) |
| `vercel` | `https://mcp.vercel.com` | Deployments, env names, logs |

### Authorize MCP (manual — you)

1. **Reload Cursor** after saving `mcp.json` (Command Palette → “Developer: Reload Window”).
2. **Supabase:** Settings → MCP → connect project `frkldkhdfrrbimqja` → complete OAuth when prompted.
3. **Vercel:** Approve Vercel MCP in browser when Cursor requests access → select team → scope to **content-club-crm** if asked.

Until OAuth completes, agents cannot call Supabase/Vercel MCP tools; use Dashboard + CLI instead.

## Project identifiers

| Resource | Value |
|----------|--------|
| GitHub | https://github.com/sudhakardeveloper21/content-club-crm |
| Vercel production | https://content-club-crm-ef2f.vercel.app |
| Supabase ref | `frkldkhdfrrbimqkbqja` |
| Supabase URL | `https://frkldkhdfrrbimqkbqja.supabase.co` |
| Default org (seed) | `11111111-1111-1111-1111-111111111111` |

## Environment variables (no secrets in git)

| Variable | Where | Required | Notes |
|----------|-------|----------|-------|
| `NEXT_PUBLIC_APP_URL` | Vercel, `.env.local` | Yes | Production: `https://content-club-crm-ef2f.vercel.app` |
| `NEXT_PUBLIC_SUPABASE_URL` | Both | Yes | Project URL above |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Both | Yes | Supabase → Settings → API → anon public |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Optional alias | No | Not used by code; map to anon if your team uses new naming |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel, `.env.local` server only | Yes | Never `NEXT_PUBLIC_*` |
| `PAYMENT_MODE` / `NEXT_PUBLIC_PAYMENT_MODE` | Both | Demo phase | Set to `demo` (Razorpay optional) |
| `EMAIL_ENABLED` | Optional | No | Not required for boot; Supabase handles OTP email |
| `WHATSAPP_ENABLED` | Optional | No | Feature-flag style; safe when unset |
| `RAZORPAY_*` | When going live | Optional in demo | |
| `CRON_SECRET` | Vercel | For crons | |
| `RESEND_*` | Optional | No | |

`.env.local` is gitignored. **Do not commit keys.**

### Client usage in app

- **Browser:** `src/lib/supabase/client.ts` → anon key only.
- **Server / RSC / routes:** `src/lib/supabase/server.ts` → anon + cookies.
- **Admin APIs / webhooks / KPIs:** `src/lib/supabase/admin.ts` → service role only.

## Authentication

- Provider: Supabase Email OTP / magic link.
- Callback: `/auth/callback` → role-based redirect via `safeRedirectPathAfterLogin`.
- Roles (`app_role`): `super_admin`, `studio_manager`, `sales_executive`, `account_manager`, `producer`, `quality_analyst`, `client`.
- Staff → `/crm` · Client → `/portal` (see `src/lib/constants/roles.ts`).
- Missing `public.users` row → `/login?error=profile_missing` (no redirect loop).

### Supabase Auth URLs

| Setting | Production |
|---------|------------|
| Site URL | `https://content-club-crm-ef2f.vercel.app` |
| Redirect URLs | `https://content-club-crm-ef2f.vercel.app/auth/callback`, `http://localhost:3000/auth/callback` |

## Database

- SQL one-shot (empty DB): **`SUPABASE_SETUP.sql`**
- Super Admin: **`SUPER_ADMIN_SETUP.sql`**
- Incremental sources: `supabase/migrations/*.sql`

Types: `npm run db:types` (Supabase CLI linked) or generate after schema is applied.

## Deployment workflow

1. Change code locally → `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
2. Commit on a branch or `main` (your choice).
3. **Ask for approval before push** to production branch if policy requires.
4. Push → Vercel auto-deploy.
5. Verify `/`, `/login`, role dashboards, demo checkout.

### Rollback

- Vercel → Deployments → previous deployment → **Promote to Production**.
- Database: no destructive rollback in docs; restore from Supabase backup if needed.

## Troubleshooting

| Symptom | Likely cause | Action |
|---------|--------------|--------|
| `MIDDLEWARE_INVOCATION_FAILED` | Missing Supabase public env on Vercel | Set URL + anon key, redeploy |
| `ERR_TOO_MANY_REDIRECTS` on `/portal` | Auth session without `users` profile, or wrong `next` URL | Run `SUPER_ADMIN_SETUP.sql`; sign out via `/api/auth/logout` |
| CRM KPIs empty | DB not seeded or service role missing | Run `SUPABASE_SETUP.sql`; set service role |
| Demo checkout 401 | Not signed in as client | Login + `clients` row linked to `user_id` |
| OTP not received | Supabase Auth email limits / provider | Supabase Auth → Email templates / SMTP |

## Security

- RLS enabled on business tables; never disable in production.
- Service role only on server.
- Demo payments: `payment_status=simulated`, excluded from revenue KPIs.
- MCP Supabase URL uses `read_only=true` until you approve write migrations.

## Manual steps still required from you

- [ ] MCP OAuth for Supabase and Vercel in Cursor
- [ ] Paste API keys into Vercel Environment Variables (if not already)
- [ ] Run `SUPABASE_SETUP.sql` if database is empty
- [ ] Complete Super Admin + optional client rows (`SUPER_ADMIN_SETUP.sql`)
- [ ] Approve git push when ready for latest auth fixes on production