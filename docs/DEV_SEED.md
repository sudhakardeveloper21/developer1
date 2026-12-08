# Development seed & first admin

## 1. Apply SQL seed

Run `supabase/migrations/20251208000003_seed.sql` after schema + RLS.

Default organization id: `11111111-1111-1111-1111-111111111111`.

## 2. Create Supabase Auth user

In Supabase Dashboard → Authentication → Users → Invite user (email).

## 3. Link profile row

```sql
INSERT INTO public.users (id, org_id, email, full_name, role, is_active)
VALUES (
  '<auth.users uuid>',
  '11111111-1111-1111-1111-111111111111',
  'admin@example.com',
  'Super Admin',
  'super_admin',
  true
);
```

## 4. Role test accounts

Repeat invite + insert for each role:

| Role | `app_role` value |
|------|------------------|
| Studio Manager | `studio_manager` |
| Sales Executive | `sales_executive` |
| Account Manager | `account_manager` |
| Producer | `producer` |
| Quality Analyst | `quality_analyst` |
| Client | `client` |

For **client**, also insert:

```sql
INSERT INTO public.clients (org_id, user_id, business_name, contact_email)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  '<client auth uuid>',
  'Demo D2C Brand',
  'client@example.com'
);
```

## 5. Do not

- Hardcode production credentials in the repo
- Use seed org id in production without rotating UUIDs