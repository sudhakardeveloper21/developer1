-- =============================================================================
-- Demo portal login: portal.demo@contentclub.in / ContentClubDemo2025!
-- Run in Supabase Dashboard → SQL Editor (writable). Then sign out and sign in again.
-- =============================================================================

INSERT INTO public.users (id, org_id, email, full_name, role, is_active)
VALUES (
  '573e5461-29f7-4948-b671-9cee32a5200d',
  '11111111-1111-1111-1111-111111111111',
  'portal.demo@contentclub.in',
  'Demo Portal Client',
  'client',
  true
)
ON CONFLICT (id) DO UPDATE
SET
  role = 'client',
  is_active = true,
  email = EXCLUDED.email,
  full_name = EXCLUDED.full_name,
  org_id = EXCLUDED.org_id;

INSERT INTO public.clients (org_id, user_id, business_name, business_category, contact_name, contact_email)
SELECT
  '11111111-1111-1111-1111-111111111111',
  '573e5461-29f7-4948-b671-9cee32a5200d',
  'Demo Bakery Co.',
  'Food & beverage',
  'Demo Client',
  'portal.demo@contentclub.in'
WHERE NOT EXISTS (
  SELECT 1 FROM public.clients WHERE user_id = '573e5461-29f7-4948-b671-9cee32a5200d'
);

-- Optional sample order (task cards on /portal/tasks):
-- SELECT * FROM public.create_demo_checkout_order(
--   '11111111-1111-1111-1111-111111111111'::uuid,
--   'spark',
--   (SELECT id FROM public.clients WHERE user_id = '573e5461-29f7-4948-b671-9cee32a5200d' LIMIT 1),
--   false
-- );