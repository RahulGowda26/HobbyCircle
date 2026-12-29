-- ==============================================================================
-- HobbyCircle — Task 2 Performance Fix: FIND-01
-- ==============================================================================
-- Provides an optimized stored function to fetch only the single latest message
-- per connection for ChatListScreen.
--
-- Replaces the unbounded client-side query:
--   SELECT connection_id, content, created_at FROM messages
--   WHERE connection_id IN (...) ORDER BY created_at DESC
-- which streamed all historical messages across all user connections to client JS.
--
-- Reuses the existing B-tree index:
--   idx_messages_connection_created (connection_id, created_at ASC)
-- which PostgreSQL efficiently scans backward for DESC ordering. No redundant
-- index is created.
--
-- Security:
-- - Runs as SECURITY INVOKER to enforce caller identity.
-- - Explicitly joins public.connections and verifies c.status = 'accepted'
--   AND (c.requester_id = auth.uid() OR c.receiver_id = auth.uid()).
-- - Cross-user data leakage is strictly prevented: querying a connection_id
--   belonging to other users returns 0 rows.
--
-- Ordering:
-- - Uses DISTINCT ON (m.connection_id) with deterministic tie-breaking:
--   ORDER BY m.connection_id, m.created_at DESC, m.id DESC.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.get_last_messages_for_connections(p_connection_ids UUID[])
RETURNS TABLE (
  connection_id UUID,
  content TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT DISTINCT ON (m.connection_id)
    m.connection_id,
    m.content,
    m.created_at
  FROM public.messages m
  JOIN public.connections c ON c.id = m.connection_id
  WHERE m.connection_id = ANY(p_connection_ids)
    AND c.status = 'accepted'
    AND (c.requester_id = auth.uid() OR c.receiver_id = auth.uid())
  ORDER BY m.connection_id, m.created_at DESC, m.id DESC;
$$;

-- Grant execution to authenticated users
GRANT EXECUTE ON FUNCTION public.get_last_messages_for_connections(UUID[]) TO authenticated;
