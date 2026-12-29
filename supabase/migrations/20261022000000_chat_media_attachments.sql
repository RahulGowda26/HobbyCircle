-- Multi-attachment and voice-message metadata for the existing private chat-media bucket.
-- `media_path` remains populated with the first attachment for backwards-compatible clients.

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS media_paths JSONB,
  ADD COLUMN IF NOT EXISTS media_metadata JSONB,
  ADD COLUMN IF NOT EXISTS client_message_id TEXT;

ALTER TABLE public.activity_messages
  ADD COLUMN IF NOT EXISTS media_paths JSONB,
  ADD COLUMN IF NOT EXISTS media_metadata JSONB,
  ADD COLUMN IF NOT EXISTS client_message_id TEXT;

-- A client retry must resolve to the original message rather than create a duplicate.
CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_client_message_id
  ON public.messages (connection_id, sender_id, client_message_id)
  WHERE client_message_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_activity_messages_client_message_id
  ON public.activity_messages (activity_id, sender_id, client_message_id)
  WHERE client_message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_messages_media_paths
  ON public.messages USING GIN (media_paths);

CREATE INDEX IF NOT EXISTS idx_activity_messages_media_paths
  ON public.activity_messages USING GIN (media_paths);

-- The previous image-only 10 MB bucket setting conflicts with the app's supported
-- video and voice limits. Objects are still private and governed by the existing RLS.
UPDATE storage.buckets
SET
  public = false,
  file_size_limit = 62914560,
  allowed_mime_types = ARRAY[
    'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/gif',
    'video/mp4', 'video/quicktime', 'video/webm',
    'audio/m4a', 'audio/aac', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/x-caf'
  ]
WHERE id = 'chat-media';
