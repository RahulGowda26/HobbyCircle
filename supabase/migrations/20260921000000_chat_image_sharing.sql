-- ==============================================================================
-- HobbyCircle — Task 5: Chat Image Sharing Migration
-- ==============================================================================
-- Supports secure image sharing in 1-on-1 personal chats and activity group chats.
-- Enforces private Supabase Storage authorization tied to active chat membership.

-- 1. ADD COLUMNS TO public.messages
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS message_type TEXT NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image')),
  ADD COLUMN IF NOT EXISTS media_path TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'check_messages_media_path'
  ) THEN
    ALTER TABLE public.messages
      ADD CONSTRAINT check_messages_media_path
      CHECK (message_type != 'image' OR media_path IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_messages_media_path ON public.messages(media_path) WHERE media_path IS NOT NULL;

-- 2. ADD COLUMNS TO public.activity_messages
ALTER TABLE public.activity_messages
  ADD COLUMN IF NOT EXISTS message_type TEXT NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image')),
  ADD COLUMN IF NOT EXISTS media_path TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'check_activity_messages_media_path'
  ) THEN
    ALTER TABLE public.activity_messages
      ADD CONSTRAINT check_activity_messages_media_path
      CHECK (message_type != 'image' OR media_path IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_activity_messages_media_path ON public.activity_messages(media_path) WHERE media_path IS NOT NULL;

-- 3. CREATE PRIVATE STORAGE BUCKET: chat-media
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'chat-media',
  'chat-media',
  false,
  10485760, -- 10MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/gif'];

-- 4. STORAGE RLS POLICIES ON storage.objects
-- Note: object name pattern is '{conversation-or-activity-id}/{user-id}/{file-id}.ext'

-- 4.1 SELECT (Read / Signed URL generation)
DROP POLICY IF EXISTS "Chat Media Authorized Read" ON storage.objects;
CREATE POLICY "Chat Media Authorized Read"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'chat-media'
    AND (
      -- 1-on-1 personal chat: only accepted participants in connection
      EXISTS (
        SELECT 1 FROM public.connections c
        WHERE c.id::text = split_part(storage.objects.name, '/', 1)
          AND c.status = 'accepted'
          AND (c.requester_id = auth.uid() OR c.receiver_id = auth.uid())
      )
      OR
      -- Activity group chat: creator or accepted/joined participant
      EXISTS (
        SELECT 1 FROM public.activities a
        WHERE a.id::text = split_part(storage.objects.name, '/', 1)
          AND a.creator_id = auth.uid()
      )
      OR
      EXISTS (
        SELECT 1 FROM public.activity_participants ap
        WHERE ap.activity_id::text = split_part(storage.objects.name, '/', 1)
          AND ap.user_id = auth.uid()
          AND ap.status IN ('accepted', 'joined')
      )
    )
  );

-- 4.2 INSERT (Upload)
-- Requires matching auth.uid() in folder path AND active participation in the chat
DROP POLICY IF EXISTS "Chat Media Authorized Upload" ON storage.objects;
CREATE POLICY "Chat Media Authorized Upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'chat-media'
    AND split_part(storage.objects.name, '/', 2) = auth.uid()::text
    AND (
      -- 1-on-1 personal chat: user must be accepted participant in connection
      EXISTS (
        SELECT 1 FROM public.connections c
        WHERE c.id::text = split_part(storage.objects.name, '/', 1)
          AND c.status = 'accepted'
          AND (c.requester_id = auth.uid() OR c.receiver_id = auth.uid())
      )
      OR
      -- Activity group chat: creator or accepted/joined participant
      EXISTS (
        SELECT 1 FROM public.activities a
        WHERE a.id::text = split_part(storage.objects.name, '/', 1)
          AND a.creator_id = auth.uid()
      )
      OR
      EXISTS (
        SELECT 1 FROM public.activity_participants ap
        WHERE ap.activity_id::text = split_part(storage.objects.name, '/', 1)
          AND ap.user_id = auth.uid()
          AND ap.status IN ('accepted', 'joined')
      )
    )
  );

-- 4.3 DELETE (Uploader rollback / cleanup)
-- Uploader can delete their own files if message creation fails
DROP POLICY IF EXISTS "Chat Media Uploader Delete" ON storage.objects;
CREATE POLICY "Chat Media Uploader Delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'chat-media'
    AND split_part(storage.objects.name, '/', 2) = auth.uid()::text
  );
