-- ==============================================================================
-- HobbyCircle — Step 8B: ChatListScreen Performance Optimization
-- ==============================================================================
-- Addresses the N+1 query problem and global activity scan identified in the
-- production-readiness audit (Step 8A follow-up).
--
-- Changes:
-- 1. New composite partial index to accelerate bulk unread-count queries
--    on the messages table. The existing idx_messages_receiver_unread covers
--    (receiver_id, read_at) but omits connection_id, forcing the planner to
--    scan all unread rows for a receiver and filter by connection_id in-memory.
--    This new index enables a single index seek per (receiver_id, connection_id).
--
-- No table schema changes, no RLS changes, no data migrations.
-- ==============================================================================

-- Composite partial index: unread messages grouped by receiver AND connection
-- Supports the ChatListScreen bulk unread-count query:
--   SELECT connection_id FROM messages
--   WHERE receiver_id = ? AND connection_id IN (...) AND read_at IS NULL
CREATE INDEX IF NOT EXISTS idx_messages_unread_by_connection
  ON public.messages(receiver_id, connection_id)
  WHERE read_at IS NULL;
