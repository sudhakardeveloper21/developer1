-- =============================================================================
-- Content Club CRM — SUPER_ADMIN_SETUP.sql
-- Run AFTER SUPABASE_SETUP.sql on project frkldkhdfrrbimqkbqja
-- =============================================================================
-- Creates the first Super Admin by linking Supabase Auth to public.users.
-- Never commit real emails or passwords in git.
-- =============================================================================

-- Step 1 — Supabase Dashboard → Authentication → Users → Invite user (work email).

-- Step 2 — Copy the user UUID:
-- SELECT id, email FROM auth.users ORDER BY created_at DESC LIMIT 5;

-- Step 3 — Insert profile (replace placeholders, run once):
/*
INSERT INTO public.users (id, org_id, email, full_name, role, is_active)
VALUES (
  '00000000-0000-0000-0000-000000000000', -- auth.users.id
  '11111111-1111-1111-1111-111111111111', -- default org from seed
  'you@yourdomain.com',
  'Super Admin',
  'super_admin',
  true
);
*/

-- Step 4 — Sign in at your Vercel URL /login → you should be redirected to /crm.

-- Optional client account for demo checkout (PAYMENT_MODE=demo):
/*
-- Invite client@example.com in Auth, then:
INSERT INTO public.users (id, org_id, email, full_name, role, is_active)
VALUES (
  '<CLIENT_AUTH_UUID>',
  '11111111-1111-1111-1111-111111111111',
  'client@example.com',
  'Demo Client',
  'client',
  true
);

INSERT INTO public.clients (org_id, user_id, business_name, contact_email, contact_name)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  '<CLIENT_AUTH_UUID>',
  'Demo D2C Brand',
  'client@example.com',
  'Demo Client'
);
*/

-- Verify:
-- SELECT u.email, u.role, o.name FROM public.users u JOIN public.organizations o ON o.id = u.org_id;