-- ==============================================================================
-- HobbyCircle — Phase 6: Activity Group Messages, User Blocks & User Reports
-- ==============================================================================

-- 1. ACTIVITY MESSAGES (Group chat for activities)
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

-- 1.1 SELECT Policy: Viewable by anyone who is creator or joined participant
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

-- 1.2 INSERT Policy: Senders must be joined participant or creator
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

-- 1.3 Add to Realtime
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.activity_messages;
EXCEPTION
  WHEN duplicate_object THEN
    RAISE NOTICE 'public.activity_messages already in publication';
  WHEN OTHERS THEN
    RAISE NOTICE 'Could not add activity_messages to publication: %', SQLERRM;
END $$;


-- 2. USER BLOCKS (Safety & Privacy)
CREATE TABLE IF NOT EXISTS public.user_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_blocker_blocked UNIQUE (blocker_id, blocked_id),
  CONSTRAINT prevent_self_block CHECK (blocker_id != blocked_id)
);

CREATE INDEX IF NOT EXISTS idx_user_blocks_blocker ON public.user_blocks(blocker_id);

ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own blocks" ON public.user_blocks;
CREATE POLICY "Users can view own blocks"
  ON public.user_blocks FOR SELECT
  TO authenticated
  USING (auth.uid() = blocker_id);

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


-- 3. USER REPORTS (Community Safety)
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
