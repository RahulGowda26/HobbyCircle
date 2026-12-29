-- ==============================================================================
-- HobbyCircle — Step 8A Corrections
-- ==============================================================================
-- 1. Storage Ownership: Explicitly drop legacy conflicting policies that bypassed
--    isolation, then enforce strict UID path isolation for avatars and stories.
-- 2. RPC Visibility: Fix PostgREST schema caching by using lowercase `uuid[]`
--    and ensuring the `authenticator` role has EXECUTE permissions.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. STORAGE OBJECTS RLS CORRECTIONS
-- ------------------------------------------------------------------------------
-- Drop ALL policies that affect avatars and stories, particularly those lacking 
-- folder ownership checks or `WITH CHECK` clauses.

-- Drops legacy combined policies that were missing folder checks.
-- Note: These legacy policies also included the 'posts' bucket. Dropping them removes 
-- over-permissive UPDATE/INSERT/SELECT from posts as well, which is necessary to 
-- secure avatars and stories.
DROP POLICY IF EXISTS "Avatars Authenticated Update" ON storage.objects;
DROP POLICY IF EXISTS "Avatars Authenticated Upload" ON storage.objects;
DROP POLICY IF EXISTS "Avatars Public Access" ON storage.objects;

-- Drops legacy avatar-specific policies
DROP POLICY IF EXISTS "Avatar images are publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own avatar" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own avatar" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload their own avatar" ON storage.objects;

-- Drops legacy story-specific policies that lacked folder checks
DROP POLICY IF EXISTS "Stories Authenticated Delete" ON storage.objects;
DROP POLICY IF EXISTS "Stories Authenticated Upload" ON storage.objects;
DROP POLICY IF EXISTS "Stories Public Access" ON storage.objects;

-- Drop any previous attempts at unified policies to ensure a clean slate
DROP POLICY IF EXISTS "Storage Public Reads" ON storage.objects;
DROP POLICY IF EXISTS "Storage Authenticated Upload Own" ON storage.objects;
DROP POLICY IF EXISTS "Storage Authenticated Update Own" ON storage.objects;
DROP POLICY IF EXISTS "Storage Authenticated Delete Own" ON storage.objects;

-- Create the final strict unified policies for avatars and stories
CREATE POLICY "Storage Public Reads"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id IN ('avatars', 'stories'));

CREATE POLICY "Storage Authenticated Upload Own"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('avatars', 'stories')
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );

CREATE POLICY "Storage Authenticated Update Own"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('avatars', 'stories')
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  )
  WITH CHECK (
    bucket_id IN ('avatars', 'stories')
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );

CREATE POLICY "Storage Authenticated Delete Own"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('avatars', 'stories')
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );


-- ------------------------------------------------------------------------------
-- 2. RPC VISIBILITY CORRECTIONS
-- ------------------------------------------------------------------------------
-- PostgREST requires the parameter to be explicitly `uuid[]` (lowercase) for JSON array resolution.
-- It also requires the `authenticator` role to retain EXECUTE privilege to cache the function.

-- 2.1 Distance RPC
CREATE OR REPLACE FUNCTION public.get_candidate_distances(candidate_user_ids uuid[])
RETURNS TABLE (
  user_id UUID,
  city TEXT,
  distance_km NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID;
  v_caller_lat NUMERIC;
  v_caller_lon NUMERIC;
BEGIN
  -- Verify authentication
  v_caller_id := auth.uid();
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Guard against abuse: limit array size
  IF array_length(candidate_user_ids, 1) > 100 THEN
    RAISE EXCEPTION 'Maximum 100 candidate IDs per request';
  END IF;

  -- Fetch caller coordinates from public.user_locations
  SELECT latitude, longitude
  INTO v_caller_lat, v_caller_lon
  FROM public.user_locations
  WHERE public.user_locations.user_id = v_caller_id;

  -- Return candidate distances without raw coordinates
  RETURN QUERY
  SELECT
    ul.user_id,
    ul.city,
    CASE
      WHEN v_caller_lat IS NOT NULL AND v_caller_lon IS NOT NULL
           AND ul.latitude IS NOT NULL AND ul.longitude IS NOT NULL THEN
        round(
          (6371.0 * 2.0 * asin(
            sqrt(
              sin(radians(ul.latitude - v_caller_lat) / 2.0)^2 +
              cos(radians(v_caller_lat)) * cos(radians(ul.latitude)) *
              sin(radians(ul.longitude - v_caller_lon) / 2.0)^2
            )
          ))::numeric,
          1
        )
      ELSE NULL::numeric
    END AS distance_km
  FROM public.user_locations ul
  WHERE ul.user_id = ANY(candidate_user_ids)
    AND ul.user_id != v_caller_id
    AND NOT EXISTS (
      SELECT 1 FROM public.user_blocks ub
      WHERE (ub.blocker_id = v_caller_id AND ub.blocked_id = ul.user_id)
         OR (ub.blocker_id = ul.user_id AND ub.blocked_id = v_caller_id)
    );
END;
$$;

-- Ensure only authenticated users can execute it via API
REVOKE EXECUTE ON FUNCTION public.get_candidate_distances(uuid[]) FROM public;
REVOKE EXECUTE ON FUNCTION public.get_candidate_distances(uuid[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_candidate_distances(uuid[]) TO authenticated;


-- 2.2 Story Mention RPC
CREATE OR REPLACE FUNCTION public.notify_story_mentions(
  p_story_id uuid,
  p_mentioned_user_ids uuid[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID;
  v_author_name TEXT;
  v_target_id UUID;
BEGIN
  v_caller_id := auth.uid();
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF array_length(p_mentioned_user_ids, 1) > 10 THEN
    RAISE EXCEPTION 'Maximum 10 mentions per story';
  END IF;

  -- Verify story exists, belongs to caller, and is active
  IF NOT EXISTS (
    SELECT 1 FROM public.stories
    WHERE id = p_story_id
      AND user_id = v_caller_id
      AND expires_at > pg_catalog.now()
  ) THEN
    RAISE EXCEPTION 'Story not found, expired, or unauthorized';
  END IF;

  SELECT first_name INTO v_author_name
  FROM public.profiles
  WHERE id = v_caller_id;

  FOREACH v_target_id IN ARRAY p_mentioned_user_ids
  LOOP
    IF v_target_id != v_caller_id THEN
      IF EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = v_target_id)
         AND NOT EXISTS (
           SELECT 1 FROM public.user_blocks ub
           WHERE (ub.blocker_id = v_caller_id AND ub.blocked_id = v_target_id)
              OR (ub.blocker_id = v_target_id AND ub.blocked_id = v_caller_id)
         ) THEN
        IF NOT EXISTS (
          SELECT 1 FROM public.notifications n
          WHERE n.user_id = v_target_id
            AND n.actor_id = v_caller_id
            AND n.type = 'story_mention'
            AND n.created_at > (pg_catalog.now() - INTERVAL '1 hour')
        ) THEN
          INSERT INTO public.notifications (
            user_id,
            actor_id,
            type,
            title,
            body,
            read
          ) VALUES (
            v_target_id,
            v_caller_id,
            'story_mention',
            'Story Mention',
            COALESCE(v_author_name, 'Someone') || ' mentioned you in their story!',
            false
          );
        END IF;
      END IF;
    END IF;
  END LOOP;
END;
$$;

-- Ensure only authenticated users can execute it via API
REVOKE EXECUTE ON FUNCTION public.notify_story_mentions(uuid, uuid[]) FROM public;
REVOKE EXECUTE ON FUNCTION public.notify_story_mentions(uuid, uuid[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.notify_story_mentions(uuid, uuid[]) TO authenticated;
