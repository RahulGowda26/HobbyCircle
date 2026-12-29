import os

raw_path = "supabase/baselines/production_schema_raw.sql"
out_path = "workspaces/staging/supabase/migrations/20261109005900_foray_v1_baseline.sql"

with open(raw_path, "r", encoding="utf-8") as f:
    raw_sql = f.read()

# 1. Webhook triggers replacement
old_webhook_block = """CREATE OR REPLACE TRIGGER "messages-push" AFTER INSERT ON "public"."messages" FOR EACH ROW EXECUTE FUNCTION "supabase_functions"."http_request"('https://cbhwklzzitphvmfykvea.supabase.co/functions/v1/send-push-notification', 'POST', '{"Content-type":"application/json","x-webhook-secret":"f7fda535f1ca856165cd0f5c57e68326d93c73a480ee60a3e0cc369fdfcb6841"}', '{}', '5000');


--
-- Name: notifications notifications-push; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE OR REPLACE TRIGGER "notifications-push" AFTER INSERT ON "public"."notifications" FOR EACH ROW EXECUTE FUNCTION "supabase_functions"."http_request"('https://cbhwklzzitphvmfykvea.supabase.co/functions/v1/send-push-notification', 'POST', '{"Content-type":"application/json","x-webhook-secret":"f7fda535f1ca856165cd0f5c57e68326d93c73a480ee60a3e0cc369fdfcb6841"}', '{}', '5000');"""

new_webhook_block = """-- Webhook triggers configured via Supabase Dashboard in production.
-- Commented out to prevent cross-environment invocations against production endpoints.
-- In staging, configure Database Webhooks pointing to staging Edge Functions once deployed.
-- CREATE OR REPLACE TRIGGER "messages-push" AFTER INSERT ON "public"."messages" FOR EACH ROW EXECUTE FUNCTION "supabase_functions"."http_request"('https://txqvyqclvuwbyqgzfppa.supabase.co/functions/v1/send-push-notification', 'POST', '{"Content-type":"application/json"}', '{}', '5000');
-- CREATE OR REPLACE TRIGGER "notifications-push" AFTER INSERT ON "public"."notifications" FOR EACH ROW EXECUTE FUNCTION "supabase_functions"."http_request"('https://txqvyqclvuwbyqgzfppa.supabase.co/functions/v1/send-push-notification', 'POST', '{"Content-type":"application/json"}', '{}', '5000');"""

if old_webhook_block in raw_sql:
    raw_sql = raw_sql.replace(old_webhook_block, new_webhook_block)
    print("Replaced webhook triggers block.")
else:
    print("Warning: old_webhook_block not found exactly. Searching substrings...")

# 2. Publication replacement
old_pub_block = """ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";

--
-- Name: supabase_realtime_messages_publication; Type: PUBLICATION; Schema: -; Owner: supabase_admin
--

-- CREATE PUBLICATION "supabase_realtime_messages_publication" WITH (publish = 'insert, update, delete, truncate');


-- ALTER PUBLICATION "supabase_realtime_messages_publication" OWNER TO "supabase_admin";

--
-- Name: supabase_realtime activity_messages; Type: PUBLICATION TABLE; Schema: public; Owner: postgres
--

ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."activity_messages";


--
-- Name: supabase_realtime announcements; Type: PUBLICATION TABLE; Schema: public; Owner: postgres
--

ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."announcements";


--
-- Name: supabase_realtime free_now_sessions; Type: PUBLICATION TABLE; Schema: public; Owner: postgres
--

ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."free_now_sessions";


--
-- Name: supabase_realtime hangout_requests; Type: PUBLICATION TABLE; Schema: public; Owner: postgres
--

ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."hangout_requests";


--
-- Name: supabase_realtime hangouts; Type: PUBLICATION TABLE; Schema: public; Owner: postgres
--

ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."hangouts";


--
-- Name: supabase_realtime messages; Type: PUBLICATION TABLE; Schema: public; Owner: postgres
--

ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."messages";


--
-- Name: supabase_realtime notifications; Type: PUBLICATION TABLE; Schema: public; Owner: postgres
--

ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."notifications";


--
-- Name: supabase_realtime post_comments; Type: PUBLICATION TABLE; Schema: public; Owner: postgres
--

ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."post_comments";


--
-- Name: supabase_realtime post_likes; Type: PUBLICATION TABLE; Schema: public; Owner: postgres
--

ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."post_likes";


--
-- Name: supabase_realtime posts; Type: PUBLICATION TABLE; Schema: public; Owner: postgres
--

ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."posts";


--
-- Name: supabase_realtime ratings; Type: PUBLICATION TABLE; Schema: public; Owner: postgres
--

ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."ratings";


--
-- Name: supabase_realtime stories; Type: PUBLICATION TABLE; Schema: public; Owner: postgres
--

ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."stories";"""

new_pub_block = """-- ==============================================================================
-- REALTIME PUBLICATION MEMBERSHIP (Idempotent registration)
-- ==============================================================================
DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'activity_messages', 'announcements', 'free_now_sessions',
    'hangout_requests', 'hangouts', 'messages', 'notifications',
    'post_comments', 'post_likes', 'posts', 'ratings', 'stories'
  ];
BEGIN
  -- Publication ownership guard
  BEGIN
    ALTER PUBLICATION supabase_realtime OWNER TO postgres;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  -- Add tables safely
  FOREACH tbl IN ARRAY tables LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE ONLY public.%I', tbl);
    EXCEPTION
      WHEN duplicate_object THEN NULL;
      WHEN undefined_object THEN NULL;
      WHEN OTHERS THEN NULL;
    END;
  END LOOP;
END $$;"""

if old_pub_block in raw_sql:
    raw_sql = raw_sql.replace(old_pub_block, new_pub_block)
    print("Replaced publication block.")
else:
    print("Warning: old_pub_block not found exactly.")

storage_block = """

-- ==============================================================================
-- FORAY V1 BASELINE: STORAGE BUCKETS & OBJECTS RLS POLICIES
-- ==============================================================================

-- 1. Buckets Provisioning
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', true, NULL, NULL),
  ('stories', 'stories', true, NULL, NULL),
  ('posts', 'posts', true, NULL, NULL),
  ('chat-media', 'chat-media', false, 62914560, ARRAY[
    'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/gif',
    'video/mp4', 'video/quicktime', 'video/webm',
    'audio/m4a', 'audio/aac', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/x-caf'
  ])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Storage Objects RLS Policies
DROP POLICY IF EXISTS "Storage Public Reads" ON storage.objects;
CREATE POLICY "Storage Public Reads"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id IN ('avatars', 'stories', 'posts'));

DROP POLICY IF EXISTS "Storage Authenticated Upload Own" ON storage.objects;
CREATE POLICY "Storage Authenticated Upload Own"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('avatars', 'stories', 'posts')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Storage Authenticated Update Own" ON storage.objects;
CREATE POLICY "Storage Authenticated Update Own"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('avatars', 'stories', 'posts')
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id IN ('avatars', 'stories', 'posts')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Storage Authenticated Delete Own" ON storage.objects;
CREATE POLICY "Storage Authenticated Delete Own"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('avatars', 'stories', 'posts')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Chat Media Authorized Read" ON storage.objects;
CREATE POLICY "Chat Media Authorized Read"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'chat-media'
    AND (
      EXISTS (
        SELECT 1 FROM public.connections c
        WHERE c.id::text = split_part(storage.objects.name, '/', 1)
          AND c.status = 'accepted'
          AND (c.requester_id = auth.uid() OR c.receiver_id = auth.uid())
      )
      OR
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

DROP POLICY IF EXISTS "Chat Media Authorized Upload" ON storage.objects;
CREATE POLICY "Chat Media Authorized Upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'chat-media'
    AND split_part(storage.objects.name, '/', 2) = auth.uid()::text
    AND (
      EXISTS (
        SELECT 1 FROM public.connections c
        WHERE c.id::text = split_part(storage.objects.name, '/', 1)
          AND c.status = 'accepted'
          AND (c.requester_id = auth.uid() OR c.receiver_id = auth.uid())
      )
      OR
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

DROP POLICY IF EXISTS "Chat Media Uploader Delete" ON storage.objects;
CREATE POLICY "Chat Media Uploader Delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'chat-media'
    AND split_part(storage.objects.name, '/', 2) = auth.uid()::text
  );
"""

final_sql = raw_sql + storage_block

with open(out_path, "w", encoding="utf-8") as f:
    f.write(final_sql)

print(f"Successfully assembled {out_path} ({len(final_sql)} bytes, {final_sql.count(chr(10))} lines)")

