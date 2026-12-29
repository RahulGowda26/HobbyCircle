-- ==============================================================================
-- HobbyCircle — Phase 4: Chat & Messaging Database Migration
-- ==============================================================================

-- 1. MESSAGES TABLE
-- Stores 1-on-1 direct messages strictly belonging to an accepted connection
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL REFERENCES public.connections(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ,
  CONSTRAINT check_sender_receiver_diff CHECK (sender_id != receiver_id),
  CONSTRAINT check_content_not_empty CHECK (length(trim(content)) > 0)
);

-- Performance indexes for message fetching and unread counter
CREATE INDEX IF NOT EXISTS idx_messages_connection_created ON public.messages(connection_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_messages_receiver_unread ON public.messages(receiver_id, read_at) WHERE read_at IS NULL;

-- 2. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- 2.1 SELECT Policy:
-- A user can only read messages belonging to a connection where they are one of the two participants
DROP POLICY IF EXISTS "Users can read messages in their connections" ON public.messages;
CREATE POLICY "Users can read messages in their connections"
  ON public.messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.connections c
      WHERE c.id = messages.connection_id
        AND c.status = 'accepted'
        AND (c.requester_id = auth.uid() OR c.receiver_id = auth.uid())
    )
  );

-- 2.2 INSERT Policy:
-- A user can ONLY send messages if they are the sender AND the connection is accepted
DROP POLICY IF EXISTS "Users can send messages in accepted connections" ON public.messages;
CREATE POLICY "Users can send messages in accepted connections"
  ON public.messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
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

-- 2.3 UPDATE Policy:
-- Only the receiver can update messages (specifically marking read_at timestamp)
DROP POLICY IF EXISTS "Receiver can mark messages as read" ON public.messages;
CREATE POLICY "Receiver can mark messages as read"
  ON public.messages FOR UPDATE
  TO authenticated
  USING (auth.uid() = receiver_id)
  WITH CHECK (auth.uid() = receiver_id);

-- 3. SUPABASE REALTIME REPLICATION
-- Enable real-time websocket broadcasting for messages
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
EXCEPTION
  WHEN duplicate_object THEN
    RAISE NOTICE 'public.messages already in supabase_realtime publication';
  WHEN OTHERS THEN
    RAISE NOTICE 'Could not add to publication: %', SQLERRM;
END $$;
