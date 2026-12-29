-- ==============================================================================
-- HobbyCircle — Step 8A: Security & Privacy Blockers Migration
-- ==============================================================================
-- 1. Storage Ownership: Strict folder path isolation for avatars & stories
-- 2. Location Privacy: Server-side distance RPC & strict user_locations RLS
-- 3. Notification Generation: Direct message trigger, story mention RPC,
--    and comprehensive notifications_type_check update.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. STORAGE OBJECTS RLS HARDENING (C-01)
-- ------------------------------------------------------------------------------
-- Clean up all legacy and broad policies on storage.objects
DROP POLICY IF EXISTS "Avatars Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Avatars Authenticated Upload" ON storage.objects;
DROP POLICY IF EXISTS "Avatars Authenticated Update" ON storage.objects;
DROP POLICY IF EXISTS "Stories Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Stories Authenticated Upload" ON storage.objects;
DROP POLICY IF EXISTS "Stories Authenticated Delete" ON storage.objects;
DROP POLICY IF EXISTS "Posts Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Posts Authenticated Upload" ON storage.objects;
DROP POLICY IF EXISTS "Posts Authenticated Delete" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public reads" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated delete own" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated update own" ON storage.objects;
DROP POLICY IF EXISTS "Storage Public Reads" ON storage.objects;
DROP POLICY IF EXISTS "Storage Authenticated Upload Own" ON storage.objects;
DROP POLICY IF EXISTS "Storage Authenticated Update Own" ON storage.objects;
DROP POLICY IF EXISTS "Storage Authenticated Delete Own" ON storage.objects;

-- 1.1 Public Read for avatars and stories
CREATE POLICY "Storage Public Reads"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id IN ('avatars', 'stories'));

-- 1.2 Authenticated Upload: First path component MUST equal auth.uid()
CREATE POLICY "Storage Authenticated Upload Own"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('avatars', 'stories')
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );

-- 1.3 Authenticated Update: First path component MUST equal auth.uid()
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

-- 1.4 Authenticated Delete: First path component MUST equal auth.uid()
CREATE POLICY "Storage Authenticated Delete Own"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('avatars', 'stories')
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );


-- ------------------------------------------------------------------------------
-- 2. EXACT LOCATION PRIVACY & DISTANCE RPC (C-02)
-- ------------------------------------------------------------------------------
-- 2.1 Restrict direct SELECT on user_locations to own row ONLY
ALTER TABLE public.user_locations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "User locations viewable by authenticated" ON public.user_locations;
DROP POLICY IF EXISTS "Users can view own location" ON public.user_locations;
CREATE POLICY "Users can view own location"
  ON public.user_locations FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 2.2 Secure Server-Side Distance Calculation RPC
-- Computes Haversine distance server-side using caller's registered location.
-- NEVER exposes raw latitude or longitude of candidates.
CREATE OR REPLACE FUNCTION public.get_candidate_distances(candidate_user_ids UUID[])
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
  WHERE user_id = v_caller_id;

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

REVOKE EXECUTE ON FUNCTION public.get_candidate_distances(UUID[]) FROM public;
REVOKE EXECUTE ON FUNCTION public.get_candidate_distances(UUID[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_candidate_distances(UUID[]) TO authenticated;


-- ------------------------------------------------------------------------------
-- 3. SECURE NOTIFICATION GENERATION (C-03)
-- ------------------------------------------------------------------------------
-- 3.1 Reconcile notification type constraint to cover all active types
ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_type_check;

ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_type_check
  CHECK (
    type IN (
      'activity_joined',
      'activity_left',
      'activity_starting',
      'activity_cancelled',
      'connection_requested',
      'connection_accepted',
      'new_message',
      'story_mention',
      'task_assigned',
      'task_completed',
      'task_nudge',
      'recommendation',
      'system'
    )
  );

-- 3.2 Direct Message Notification Trigger
CREATE OR REPLACE FUNCTION public.handle_message_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_sender_name TEXT;
  v_snippet TEXT;
BEGIN
  -- Never notify self
  IF NEW.sender_id = NEW.receiver_id THEN
    RETURN NEW;
  END IF;

  -- Fetch sender name
  SELECT first_name INTO v_sender_name
  FROM public.profiles
  WHERE id = NEW.sender_id;

  -- Truncate snippet to 80 chars max
  IF length(NEW.content) > 80 THEN
    v_snippet := substring(NEW.content FROM 1 FOR 77) || '...';
  ELSE
    v_snippet := NEW.content;
  END IF;

  -- Insert notification for receiver
  INSERT INTO public.notifications (
    user_id,
    actor_id,
    type,
    title,
    body,
    read
  ) VALUES (
    NEW.receiver_id,
    NEW.sender_id,
    'new_message',
    COALESCE(v_sender_name, 'New message'),
    v_snippet,
    false
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_message_notification ON public.messages;
CREATE TRIGGER trg_message_notification
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_message_notification();


-- 3.3 Secure Story Mention RPC
CREATE OR REPLACE FUNCTION public.notify_story_mentions(
  p_story_id UUID,
  p_mentioned_user_ids UUID[]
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

REVOKE EXECUTE ON FUNCTION public.notify_story_mentions(UUID, UUID[]) FROM public;
REVOKE EXECUTE ON FUNCTION public.notify_story_mentions(UUID, UUID[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.notify_story_mentions(UUID, UUID[]) TO authenticated;
