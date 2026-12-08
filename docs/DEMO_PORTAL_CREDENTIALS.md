# Demo client portal login

Use these credentials to sign in with **email + password** and review the redesigned **My Tasks** page at `/portal/tasks`.

| Field    | Value |
|----------|--------|
| **Email** | `portal.demo@contentclub.in` |
| **Password** | `ContentClubDemo2025!` |
| **Portal URL** | `/portal/tasks` (after login) |

## One-time setup in Supabase (required before login works)

1. **Authentication** user must exist (already created for `portal.demo@contentclub.in` if you used the seed script).
2. In **Supabase → SQL Editor**, run **`supabase/sql/06_demo_portal_client_profile.sql`**.  
   This adds `public.users` (active **client**) and `public.clients`. Without this step you will see *profile missing* or *inactive* after sign-in.
3. **Sign out** on the login page, then sign in again with **Password** tab.
4. (Optional) Apply migration `supabase/migrations/20251208180000_client_tasks.sql` for **Add Task**.

### Alternative: local seed script

From the project root (with `.env.local` containing `SUPABASE_SERVICE_ROLE_KEY`):

```bash
node --env-file=.env.local scripts/seed-demo-portal-client.mjs
```

This script:

- Creates or updates the auth user and sets the password above.
- Inserts `public.users` (role `client`) and `public.clients` rows.
- Attempts a demo **Spark** order via `create_demo_checkout_order` so order-based task cards appear on `/portal/tasks`.

Override defaults with `DEMO_PORTAL_EMAIL`, `DEMO_PORTAL_PASSWORD`, `DEMO_ORG_ID`, or `DEMO_PACKAGE_CODE` if needed.

## Notes

- Do not use this account in production with live payments.
- OTP login still works for other users; this demo account is intended for password login testing.
- Super admin CRM access remains separate (`180030633cse@gmail.com`).