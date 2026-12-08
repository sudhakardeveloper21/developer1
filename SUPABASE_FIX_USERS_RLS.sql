-- Run once in Supabase SQL Editor (project frkldkhdfrrbimqkbqja).
-- Fixes "profile_access_denied" when authenticated users cannot SELECT their own public.users row.

DROP POLICY IF EXISTS users_read_self ON public.users;

CREATE POLICY users_read_self ON public.users
  FOR SELECT
  USING ((SELECT auth.uid()) = id);

GRANT SELECT ON public.users TO authenticated;