-- ==============================================================================
-- HobbyCircle — Fix Chat Messages RLS Policy
-- ==============================================================================
-- Resolves column shadowing in the messages INSERT policy where receiver_id
-- in the subquery resolved to connections.receiver_id rather than messages.receiver_id,
-- which prevented the connection receiver from sending replies.

-- 1. FIX INSERT POLICY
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

-- 2. FIX SELECT POLICY (ensure messages.connection_id is explicitly qualified)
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
