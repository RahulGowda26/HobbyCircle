-- Migration: 20261102000000_optimize_hobby_filtering_profiles.sql
-- Optimizes user hobby filtering, profile lookups, and matching performance.
-- Prepared per FORAY specifications without remote deployment.

-- 1. Composite Index on user_hobbies for fast reverse user lookup by hobby
CREATE INDEX IF NOT EXISTS idx_user_hobbies_hobby_user
  ON public.user_hobbies(hobby_id, user_id);

-- 2. Index on user_hobbies user_id with skill_level
CREATE INDEX IF NOT EXISTS idx_user_hobbies_user_skill
  ON public.user_hobbies(user_id, skill_level);

-- 3. Case-insensitive index on hobbies name for instant name resolution
CREATE INDEX IF NOT EXISTS idx_hobbies_name_lower
  ON public.hobbies (lower(name));

-- 4. Partial index on onboarded profiles for faster candidate discovery
CREATE INDEX IF NOT EXISTS idx_profiles_onboarding_active
  ON public.profiles(id)
  WHERE onboarding_completed = true;

-- 5. Composite index on connections for fast bilateral relationship lookups
CREATE INDEX IF NOT EXISTS idx_connections_requester_receiver_status
  ON public.connections(requester_id, receiver_id, status);

CREATE INDEX IF NOT EXISTS idx_connections_receiver_requester_status
  ON public.connections(receiver_id, requester_id, status);

