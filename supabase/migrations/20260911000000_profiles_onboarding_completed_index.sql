-- ==============================================================================
-- HobbyCircle — Task 1 Performance Fix: FIND-04
-- ==============================================================================
-- Adds a partial B-Tree index on public.profiles(id) filtered by
-- onboarding_completed = true to accelerate candidate selection in MatchingService.
--
-- Target Queries:
-- 1. General discovery matching (HomeScreen & ExploreScreen):
--    SELECT * FROM public.profiles
--    WHERE id != $1 AND onboarding_completed = true
--    LIMIT 50;
--
-- 2. Hobby-filtered matching (ExploreScreen with active hobby filter):
--    SELECT * FROM public.profiles
--    WHERE id = ANY($1) AND onboarding_completed = true
--    LIMIT 50;
--
-- Rationale for Partial Index:
-- - Non-onboarded profiles (onboarding_completed = false) are excluded from the
--   index, saving index storage and eliminating index maintenance during initial
--   profile creation steps.
-- - Enables PostgreSQL to perform index scans/seeks on candidate profiles without
--   a full sequential table scan across all registered accounts.
--
-- No schema changes, no RLS modifications, no application code changes.
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_profiles_onboarded_completed
  ON public.profiles(id)
  WHERE onboarding_completed = true;
