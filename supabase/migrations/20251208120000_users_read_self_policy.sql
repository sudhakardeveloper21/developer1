-- Allow every signed-in user to read their own users row (bootstrap for RLS helpers).
-- Does not expose other org members unless users_read_org already permits it.
CREATE POLICY users_read_self ON public.users
  FOR SELECT
  USING ((SELECT auth.uid()) = id);