-- ==============================================================================
-- FORAY — Posts, Threaded Replies, Mentions & Notifications Migration
-- ==============================================================================

-- 1. ADD PARENT COMMENT ID AND MENTIONS TO POST COMMENTS
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'post_comments'
      AND column_name = 'parent_comment_id'
  ) THEN
    ALTER TABLE public.post_comments 
      ADD COLUMN parent_comment_id UUID REFERENCES public.post_comments(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'post_comments'
      AND column_name = 'mentions'
  ) THEN
    ALTER TABLE public.post_comments 
      ADD COLUMN mentions JSONB DEFAULT '[]'::jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'post_comments'
      AND column_name = 'likes_count'
  ) THEN
    ALTER TABLE public.post_comments 
      ADD COLUMN likes_count INT NOT NULL DEFAULT 0;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_post_comments_parent ON public.post_comments(parent_comment_id);

-- 2. ADD MENTIONS COLUMN TO POSTS TABLE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'posts'
      AND column_name = 'mentions'
  ) THEN
    ALTER TABLE public.posts 
      ADD COLUMN mentions JSONB DEFAULT '[]'::jsonb;
  END IF;
END $$;

-- 3. COMMENT LIKES TABLE
CREATE TABLE IF NOT EXISTS public.post_comment_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id UUID NOT NULL REFERENCES public.post_comments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_comment_user_like UNIQUE (comment_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_comment_likes_comment ON public.post_comment_likes(comment_id);
CREATE INDEX IF NOT EXISTS idx_comment_likes_user ON public.post_comment_likes(user_id);

ALTER TABLE public.post_comment_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Comment likes viewable by authenticated" ON public.post_comment_likes;
CREATE POLICY "Comment likes viewable by authenticated"
  ON public.post_comment_likes FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Users can like comments" ON public.post_comment_likes;
CREATE POLICY "Users can like comments"
  ON public.post_comment_likes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can unlike comments" ON public.post_comment_likes;
CREATE POLICY "Users can unlike comments"
  ON public.post_comment_likes FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 4. UPDATE NOTIFICATION TYPE CONSTRAINT TO SUPPORT 'mention'
ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_type_check;

ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_type_check
  CHECK (
    type IN (
      'activity_joined',
      'activity_left',
      'activity_join_requested',
      'activity_request_accepted',
      'activity_request_declined',
      'activity_participant_removed',
      'activity_starting',
      'activity_cancelled',
      'connection_requested',
      'connection_accepted',
      'new_message',
      'story_mention',
      'mention',
      'task_assigned',
      'task_completed',
      'task_nudge',
      'booking_confirmed',
      'booking_cancelled',
      'booking_refund_initiated',
      'booking_refund_completed',
      'system',
      'recommendation',
      'community_invite',
      'community_join_requested',
      'community_join_accepted',
      'community_join_rejected'
    )
  );

-- 5. ENSURE NOTIFICATIONS TABLE HAS POST_ID, COMMENT_ID AND DATA
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'notifications'
      AND column_name = 'data'
  ) THEN
    ALTER TABLE public.notifications 
      ADD COLUMN data JSONB DEFAULT '{}'::jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'notifications'
      AND column_name = 'post_id'
  ) THEN
    ALTER TABLE public.notifications 
      ADD COLUMN post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'notifications'
      AND column_name = 'comment_id'
  ) THEN
    ALTER TABLE public.notifications 
      ADD COLUMN comment_id UUID REFERENCES public.post_comments(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 6. RPC TO SAFELY INSERT MENTION NOTIFICATIONS WITH SECURITY DEFINER
CREATE OR REPLACE FUNCTION public.create_mention_notification(
  p_recipient_id UUID,
  p_post_id UUID,
  p_comment_id UUID DEFAULT NULL,
  p_content_type TEXT DEFAULT 'post',
  p_snippet TEXT DEFAULT ''
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_actor_name TEXT;
  v_notif_id UUID;
  v_title TEXT;
  v_body TEXT;
BEGIN
  -- Do not notify self
  IF v_actor_id IS NULL OR v_actor_id = p_recipient_id THEN
    RETURN NULL;
  END IF;

  -- Get actor display name
  SELECT COALESCE(first_name, username, 'Someone')
  INTO v_actor_name
  FROM public.profiles
  WHERE id = v_actor_id;

  -- Compose title & body
  IF p_content_type = 'comment' THEN
    v_title := v_actor_name || ' mentioned you in a comment';
    v_body := CASE WHEN p_snippet <> '' THEN '"' || left(p_snippet, 80) || '"' ELSE 'Mentioned you in a comment.' END;
  ELSIF p_content_type = 'reply' THEN
    v_title := v_actor_name || ' mentioned you in a reply';
    v_body := CASE WHEN p_snippet <> '' THEN '"' || left(p_snippet, 80) || '"' ELSE 'Mentioned you in a reply.' END;
  ELSE
    v_title := v_actor_name || ' mentioned you in a post';
    v_body := CASE WHEN p_snippet <> '' THEN '"' || left(p_snippet, 80) || '"' ELSE 'Mentioned you in a post.' END;
  END IF;

  -- Prevent duplicate notifications for same event
  SELECT id INTO v_notif_id
  FROM public.notifications
  WHERE user_id = p_recipient_id
    AND actor_id = v_actor_id
    AND (
      (p_comment_id IS NOT NULL AND comment_id = p_comment_id) OR
      (p_comment_id IS NULL AND post_id = p_post_id AND (data->>'content_type') = p_content_type)
    )
  LIMIT 1;

  IF v_notif_id IS NOT NULL THEN
    RETURN v_notif_id;
  END IF;

  -- Insert notification
  INSERT INTO public.notifications (
    user_id,
    actor_id,
    type,
    title,
    body,
    read,
    post_id,
    comment_id,
    data,
    created_at
  ) VALUES (
    p_recipient_id,
    v_actor_id,
    'mention',
    v_title,
    v_body,
    false,
    p_post_id,
    p_comment_id,
    jsonb_build_object(
      'post_id', p_post_id,
      'comment_id', p_comment_id,
      'content_type', p_content_type,
      'snippet', p_snippet
    ),
    now()
  )
  RETURNING id INTO v_notif_id;

  RETURN v_notif_id;
END;
$$;

