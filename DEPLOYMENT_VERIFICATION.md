# Deployment Verification — Content Club CRM

## Infrastructure connections (this audit)

| Service | Status | Notes |
|---------|--------|--------|
| Supabase MCP | **Connected** | Project `frkldkhdfrrbimqkbqja` |
| Vercel MCP | **Connected** | Team `urban-nexus2` |

## Vercel project

- **Production app:** `content-club-crm-ef2f` (`prj_oKon5HgEBkmpwaIX9fntVTCujB6L`)
- **URL:** https://content-club-crm-ef2f.vercel.app
- **GitHub:** `sudhakardeveloper21/content-club-crm` (branch `main`)

### Latest production deployment (MCP, verified)

| Field | Value |
|-------|--------|
| State | `READY` |
| Commit | `3368c4008340e09d121522a2a65fc4e7335ef43a` |
| Message | ESLint / webhook typing build fix |

**Live commit:** `3368c40` — includes middleware CRM/portal ping-pong (causes `ERR_TOO_MANY_REDIRECTS` when `public.users` is missing in Edge).

**Fix pushed:** `d1f1619` on GitHub `main` (middleware role checks removed).

**Deploy blocker (verified):** Production deploys for `ac26a8f` and `d1f1619` are Vercel state **`BLOCKED`** (`errorLink`: [team collaboration](https://vercel.com/docs/deployments/troubleshoot-project-collaboration#team-configuration)). Aliases stay on `3368c40` until you approve/promote or redeploy from the Vercel dashboard.

### Blocked deployment (MCP, verified)

| Commit | `ac26a8f` — middleware env / role routing fix |
| State | `BLOCKED` |

Investigate in Vercel → Project → Deployments if new pushes fail.

### Production environment variables (names only, MCP)

Present: `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `PAYMENT_MODE`, `EMAIL_ENABLED`, `WHATSAPP_ENABLED`

**Recommended manual add:** `NEXT_PUBLIC_PAYMENT_MODE=demo` (align client with server demo checkout).

**Not present:** `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (optional; anon JWT key in use).

## Supabase

- **URL:** https://frkldkhdfrrbimqkbqja.supabase.co
- **Super Admin (SQL verified):**

| Field | Value |
|-------|--------|
| Auth UID | `5742d159-047a-49a3-9b5d-88be4ef3bb8a` |
| Email | `180030633cse@gmail.com` |
| Role | `super_admin` |
| Active | `true` |
| Org | `11111111-1111-1111-1111-111111111111` |
| Email confirmed | `true` |

## Local build gate (run after changes)

```powershell
npm run lint
npm run typecheck
npm run build
```

Record results in this section after each release.

| Check | Status |
|-------|--------|
| `npm run lint` | **Pass** (no warnings) |
| `npm run typecheck` | **Pass** |
| `npm run build` | **Pass** (Next.js 15.5.29, 31 routes) |

## Production smoke tests (post-deploy)

| URL | Expected |
|-----|----------|
| `/` | 200 storefront |
| `/login` | OTP login UI |
| `/crm` | Redirect login if anonymous |
| `/portal` | Redirect login if anonymous |
| Super Admin OTP login | Redirect `/crm` |

**OTP inbox test:** Not automated — pause for user to enter code from Gmail.

## Rollback

1. Vercel → Deployments → Promote previous `READY` deployment.
2. Git: revert commit on `main` and push (with approval).

## Remaining manual steps

1. Supabase Auth Site URL + redirect URLs (see `AUTHENTICATION_GUIDE.md`).
2. Email template HTML + subject with `{{ .Token }}`.
3. Push local auth/routing fixes and confirm deployment not `BLOCKED`.
4. Optional: add `NEXT_PUBLIC_PAYMENT_MODE` on Vercel.
5. Create a `client` user + `clients` row for full portal testing (no production data deletion).