-- ==============================================================================
-- HobbyCircle — H-02: Story Viewer Reply Integration
-- ==============================================================================
-- Adds story_id to public.messages to associate direct messages originating
-- from a 24-hour Story reply.
-- - Nullable because normal 1-on-1 DMs do not originate from stories.
-- - ON DELETE SET NULL so deleting an expired or removed story preserves the DM history.
-- ==============================================================================

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS story_id UUID REFERENCES public.stories(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_messages_story_id ON public.messages(story_id) WHERE story_id IS NOT NULL;
