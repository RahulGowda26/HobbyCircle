-- ============================================================================
-- Migration: 20261103000000_fix_profiles_and_participants_rls.sql
-- Description: Allow authenticated users to view profiles of onboarded users or themselves.
--              Allow authenticated users to leave activities (delete their own participant row).
-- ============================================================================

-- 1. Profiles View Policy
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Profiles viewable by authenticated users" ON public.profiles;

CREATE POLICY "Profiles viewable by authenticated users"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    onboarding_completed = true
    OR auth.uid() = id
  );

-- 2. Activity Participants Leave Policy
DROP POLICY IF EXISTS "Participants can leave activity" ON public.activity_participants;

CREATE POLICY "Participants can leave activity"
  ON public.activity_participants FOR DELETE
  TO authenticated
  USING (
    auth.uid() = user_id
  );

