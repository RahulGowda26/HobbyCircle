-- ==============================================================================
-- HobbyCircle — Fix: Global Community Visibility
-- Ensures all public communities are discoverable by any authenticated user,
-- regardless of who created them.
-- ==============================================================================

-- 1. Ensure profiles are readable by all authenticated users
--    (needed for the communities.owner join in getCommunities)
DROP POLICY IF EXISTS "Profiles are viewable by authenticated users" ON public.profiles;
CREATE POLICY "Profiles are viewable by authenticated users"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

-- 2. Ensure the communities SELECT RLS allows viewing public communities
--    by ANY authenticated user, not just the owner or members.
DROP POLICY IF EXISTS "Communities are viewable based on visibility and membership" ON public.communities;
CREATE POLICY "Communities are viewable based on visibility and membership"
  ON public.communities FOR SELECT
  TO authenticated
  USING (
    visibility = 'public'
    OR owner_id = auth.uid()
    OR is_community_member(id, auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.community_invites
      WHERE community_id = id AND invitee_id = auth.uid() AND status = 'pending'
    )
  );

-- 3. Ensure community_members rows are readable for public communities
--    (so member counts work for all communities)
DROP POLICY IF EXISTS "Community members viewable by members or public community visitors" ON public.community_members;
CREATE POLICY "Community members viewable by members or public community visitors"
  ON public.community_members FOR SELECT
  TO authenticated
  USING (
    is_community_member(community_id, auth.uid())
    OR (SELECT visibility FROM public.communities WHERE id = community_id) = 'public'
  );
