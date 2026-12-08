# Connect Supabase to Content Club CRM

Project ref: **frkldkhdfrrbimqkbqja**  
Dashboard: https://supabase.com/dashboard/project/frkldkhdfrrbimqkbqja

## 1. Database (one time)

1. Open **SQL Editor** → New query.
2. Paste and run the full **`SUPABASE_SETUP.sql`** from the repo root (empty database only).
3. Follow **`SUPER_ADMIN_SETUP.sql`** to create your Super Admin user.

## 2. API keys → local app

1. Supabase → **Project Settings** → **API**.
2. Copy **Project URL**, **anon public** key, and **service_role** key (server only).
3. In the repo root, edit **`.env.local`** (never commit):

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://frkldkhdfrrbimqkbqja.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<paste anon key>
SUPABASE_SERVICE_ROLE_KEY=<paste service_role key>

PAYMENT_MODE=demo
NEXT_PUBLIC_PAYMENT_MODE=demo
```

4. Restart dev server: `npm run dev`.

## 3. Auth redirect URLs

Supabase → **Authentication** → **URL configuration**:

| Setting | Value |
|---------|--------|
| Site URL | `http://localhost:3000` (dev) or your Vercel URL |
| Redirect URLs | `http://localhost:3000/auth/callback` |
| | `https://content-club-crm-ef2f.vercel.app/auth/callback` |

Enable **Email** provider (magic link / OTP).

## 4. Vercel (production)

Project → **Settings** → **Environment Variables** — same names as `.env.local`, with production URLs and keys.

Redeploy after changes.

## 5. Verify connection

```powershell
npm run dev
```

- `/` and `/login` load (no middleware 500).
- Sign in as Super Admin → `/crm` shows KPIs when data exists.

Optional CLI:

```bash
supabase link --project-ref frkldkhdfrrbimqkbqja
```