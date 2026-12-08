-- =============================================================================
-- ONE-TIME FIX: demo portal login (portal.demo@contentclub.in)
-- Supabase Dashboard → SQL Editor → paste all → Run
-- Then sign out at /login and sign in again with Password tab.
-- =============================================================================

-- Service role API access (if bootstrap from Vercel failed)
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- CRM profile for existing Auth user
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
SET role = 'client', is_active = true, email = EXCLUDED.email,
    full_name = EXCLUDED.full_name, org_id = EXCLUDED.org_id;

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

-- Optional: auto-link on future sign-ins without re-running this script
CREATE OR REPLACE FUNCTION public.link_demo_portal_profile()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT := lower(trim(auth.jwt() ->> 'email'));
BEGIN
  IF v_uid IS NULL OR v_email IS DISTINCT FROM 'portal.demo@contentclub.in' THEN
    RAISE EXCEPTION 'Demo profile linking is only available for the portal demo account';
  END IF;

  INSERT INTO public.users (id, org_id, email, full_name, role, is_active)
  VALUES (
    v_uid,
    '11111111-1111-1111-1111-111111111111',
    'portal.demo@contentclub.in',
    'Demo Portal Client',
    'client',
    true
  )
  ON CONFLICT (id) DO UPDATE
  SET role = 'client', is_active = true, email = EXCLUDED.email, org_id = EXCLUDED.org_id;

  IF NOT EXISTS (SELECT 1 FROM public.clients WHERE user_id = v_uid) THEN
    INSERT INTO public.clients (
      org_id, user_id, business_name, business_category, contact_name, contact_email
    ) VALUES (
      '11111111-1111-1111-1111-111111111111',
      v_uid,
      'Demo Bakery Co.',
      'Food & beverage',
      'Demo Client',
      'portal.demo@contentclub.in'
    );
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.link_demo_portal_profile() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.link_demo_portal_profile() TO authenticated;