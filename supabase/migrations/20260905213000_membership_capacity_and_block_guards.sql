-- ==============================================================================
-- HobbyCircle — Production Database Synchronization & Schema Repair
-- File: supabase/migrations/20260905213000_membership_capacity_and_block_guards.sql
--
-- Safe, idempotent script that reconciles missing schema objects in dependency order:
-- 1. public.notifications table + all 11 notification types + RLS + indexes
-- 2. public.messages.delivered_at column (idempotent column check)
-- 3. storage.buckets (avatars, stories, posts) + storage RLS policies
-- 4. public.activity_messages (activity group chat) + RLS + indexes
-- 5. public.user_blocks (safety & privacy) + bidirectional SELECT + RLS
-- 6. public.user_reports (community safety) + self-report guard + RLS
-- 7. public.is_blocked_between(user_a, user_b) helper function (SECURITY DEFINER)
-- 8. Tightened RLS for connections, messages & stories calling is_blocked_between()
-- 9. public.prevent_over_capacity_join() & trg_prevent_over_capacity_join (host-safe)
-- 10. Realtime publication additions
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. NOTIFICATIONS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  activity_id UUID REFERENCES public.activities(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Reconcile notification type constraint to cover all 11 types used in app code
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
      'moment_interaction',
      'recommendation',
      'system'
    )
  );

CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON public.notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, read) WHERE read = false;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their own notifications" ON public.notifications;
CREATE POLICY "Users can read their own notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
CREATE POLICY "Users can update their own notifications"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Authenticated users can insert notifications" ON public.notifications;
CREATE POLICY "Authenticated users can insert notifications"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (true);


-- ------------------------------------------------------------------------------
-- 2. MESSAGES DELIVERY STATUS
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'messages'
      AND column_name = 'delivered_at'
  ) THEN
    ALTER TABLE public.messages ADD COLUMN delivered_at TIMESTAMPTZ;
  END IF;
END $$;


-- ------------------------------------------------------------------------------
-- 3. STORAGE BUCKETS (avatars, stories, posts)
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE SET public = true;

INSERT INTO storage.buckets (id, name, public)
VALUES ('stories', 'stories', true)
ON CONFLICT (id) DO UPDATE SET public = true;

INSERT INTO storage.buckets (id, name, public)
VALUES ('posts', 'posts', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Avatars Public Access" ON storage.objects;
CREATE POLICY "Avatars Public Access"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('avatars', 'stories', 'posts'));

DROP POLICY IF EXISTS "Avatars Authenticated Upload" ON storage.objects;
CREATE POLICY "Avatars Authenticated Upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id IN ('avatars', 'stories', 'posts'));

DROP POLICY IF EXISTS "Avatars Authenticated Update" ON storage.objects;
CREATE POLICY "Avatars Authenticated Update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id IN ('avatars', 'stories', 'posts'));


-- ------------------------------------------------------------------------------
-- 4. ACTIVITY MESSAGES (Activity Group Chat)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activity_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT check_activity_msg_content_not_empty CHECK (length(trim(content)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_act_messages_activity_created ON public.activity_messages(activity_id, created_at ASC);

ALTER TABLE public.activity_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can view activity messages" ON public.activity_messages;
CREATE POLICY "Participants can view activity messages"
  ON public.activity_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = activity_messages.activity_id AND a.creator_id = auth.uid()
    )
    OR
    EXISTS (
      SELECT 1 FROM public.activity_participants ap
      WHERE ap.activity_id = activity_messages.activity_id
        AND ap.user_id = auth.uid()
        AND ap.status = 'joined'
    )
  );

DROP POLICY IF EXISTS "Participants can send activity messages" ON public.activity_messages;
CREATE POLICY "Participants can send activity messages"
  ON public.activity_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND (
      EXISTS (
        SELECT 1 FROM public.activities a
        WHERE a.id = activity_messages.activity_id AND a.creator_id = auth.uid()
      )
      OR
      EXISTS (
        SELECT 1 FROM public.activity_participants ap
        WHERE ap.activity_id = activity_messages.activity_id
          AND ap.user_id = auth.uid()
          AND ap.status = 'joined'
      )
    )
  );


-- ------------------------------------------------------------------------------
-- 5. USER BLOCKS (Safety & Privacy)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_blocker_blocked UNIQUE (blocker_id, blocked_id),
  CONSTRAINT prevent_self_block CHECK (blocker_id != blocked_id)
);

CREATE INDEX IF NOT EXISTS idx_user_blocks_blocker ON public.user_blocks(blocker_id);
CREATE INDEX IF NOT EXISTS idx_user_blocks_blocked ON public.user_blocks(blocked_id);

ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

-- Both blocker and blocked user can view blocks so bidirectional client filters work seamlessly
DROP POLICY IF EXISTS "Users can view own blocks" ON public.user_blocks;
CREATE POLICY "Users can view own blocks"
  ON public.user_blocks FOR SELECT
  TO authenticated
  USING (auth.uid() = blocker_id OR auth.uid() = blocked_id);

DROP POLICY IF EXISTS "Users can block users" ON public.user_blocks;
CREATE POLICY "Users can block users"
  ON public.user_blocks FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = blocker_id);

DROP POLICY IF EXISTS "Users can unblock users" ON public.user_blocks;
CREATE POLICY "Users can unblock users"
  ON public.user_blocks FOR DELETE
  TO authenticated
  USING (auth.uid() = blocker_id);


-- ------------------------------------------------------------------------------
-- 6. USER REPORTS (Community Safety)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reported_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT prevent_self_report CHECK (reporter_id != reported_id)
);

ALTER TABLE public.user_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can submit reports" ON public.user_reports;
CREATE POLICY "Users can submit reports"
  ON public.user_reports FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Users can view submitted reports" ON public.user_reports;
CREATE POLICY "Users can view submitted reports"
  ON public.user_reports FOR SELECT
  TO authenticated
  USING (auth.uid() = reporter_id);


-- ------------------------------------------------------------------------------
-- 7. BIDIRECTIONAL BLOCK CHECK FUNCTION
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_blocked_between(user_a UUID, user_b UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_blocks ub
    WHERE (ub.blocker_id = user_a AND ub.blocked_id = user_b)
       OR (ub.blocker_id = user_b AND ub.blocked_id = user_a)
  );
$$;


-- ------------------------------------------------------------------------------
-- 8. TIGHTENED RLS POLICIES FOR CONNECTIONS, MESSAGES & STORIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can send connection requests" ON public.connections;
CREATE POLICY "Users can send connection requests"
  ON public.connections FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = requester_id
    AND NOT public.is_blocked_between(requester_id, receiver_id)
  );

DROP POLICY IF EXISTS "Users can send messages in accepted connections" ON public.messages;
CREATE POLICY "Users can send messages in accepted connections"
  ON public.messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND NOT public.is_blocked_between(sender_id, receiver_id)
    AND EXISTS (
      SELECT 1 FROM public.connections c
      WHERE c.id = messages.connection_id
        AND c.status = 'accepted'
        AND (
          (c.requester_id = auth.uid() AND c.receiver_id = messages.receiver_id)
          OR
          (c.receiver_id = auth.uid() AND c.requester_id = messages.receiver_id)
        )
    )
  );

-- Ensure blocked users cannot see stories
DROP POLICY IF EXISTS "Stories are viewable by authenticated users if active" ON public.stories;
CREATE POLICY "Stories are viewable by authenticated users if active"
  ON public.stories FOR SELECT
  TO authenticated
  USING (
    expires_at > now()
    AND NOT public.is_blocked_between(auth.uid(), user_id)
  );


-- ------------------------------------------------------------------------------
-- 9. ACTIVITY CAPACITY TRIGGER (Host-safe & Waitlist-preserving)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_over_capacity_join()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_max_participants INTEGER;
  v_joined_count INTEGER;
  v_is_host BOOLEAN;
BEGIN
  -- Only enforce capacity on joined status (waitlist and left bypass this check)
  IF NEW.status <> 'joined' THEN
    RETURN NEW;
  END IF;

  -- Determine max capacity and whether the user is the host/creator
  SELECT (creator_id = NEW.user_id), max_participants 
  INTO v_is_host, v_max_participants
  FROM public.activities
  WHERE id = NEW.activity_id
    AND status IN ('open', 'full');

  IF v_max_participants IS NULL THEN
    RAISE EXCEPTION 'Activity is not open for joining';
  END IF;

  -- Hosts are always permitted to participate in their own activity lifecycle
  IF v_is_host THEN
    RETURN NEW;
  END IF;

  -- Count existing joined participants excluding current record (ensures update idempotency)
  SELECT COUNT(*) INTO v_joined_count
  FROM public.activity_participants
  WHERE activity_id = NEW.activity_id
    AND status = 'joined'
    AND id IS DISTINCT FROM NEW.id;

  IF v_joined_count >= v_max_participants THEN
    RAISE EXCEPTION 'Activity is full';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_over_capacity_join ON public.activity_participants;
CREATE TRIGGER trg_prevent_over_capacity_join
  BEFORE INSERT OR UPDATE OF status ON public.activity_participants
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_over_capacity_join();


-- ------------------------------------------------------------------------------
-- 10. REALTIME PUBLICATIONS
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION
  WHEN duplicate_object THEN
    NULL;
  WHEN OTHERS THEN
    RAISE NOTICE 'Could not add notifications to publication: %', SQLERRM;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.activity_messages;
EXCEPTION
  WHEN duplicate_object THEN
    NULL;
  WHEN OTHERS THEN
    RAISE NOTICE 'Could not add activity_messages to publication: %', SQLERRM;
END $$;
