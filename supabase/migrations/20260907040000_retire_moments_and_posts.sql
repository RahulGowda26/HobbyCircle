-- HobbyCircle — Step 5B: Retire Moments & Posts Architecture
-- Permanently retires obsolete permanent Moments and Posts tables, views, publications, and policies.
-- Stories (24h temporary social layer), Profiles, Avatars, and Activities remain 100% active.
-- Safe, explicit dependency ordering: Realtime -> View -> Child Tables -> Parent Table -> Storage Policies.

-- 1. REALTIME PUBLICATION CLEANUP
-- Remove obsolete tables from supabase_realtime publication if present
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.post_comments;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.post_likes;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.posts;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.moments;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
END $$;

-- 2. DROP OBSOLETE VIEW
-- public.moments was a backward-compatibility view over public.posts
DROP VIEW IF EXISTS public.moments;

-- 3. DROP CHILD TABLES (Foreign keys reference public.posts)
-- Explicit child-first deletion order
DROP TABLE IF EXISTS public.post_likes;
DROP TABLE IF EXISTS public.post_comments;

-- 4. DROP PARENT POSTS TABLE
DROP TABLE IF EXISTS public.posts;

-- 5. DROP POSTS-SPECIFIC STORAGE POLICIES
DROP POLICY IF EXISTS "Posts Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Posts Authenticated Upload" ON storage.objects;
DROP POLICY IF EXISTS "Posts Authenticated Delete" ON storage.objects;

-- 6. UPDATE SHARED STORAGE POLICIES
-- Narrow bucket scope from ('avatars', 'stories', 'posts') strictly to ('avatars', 'stories')
DROP POLICY IF EXISTS "Allow authenticated uploads" ON storage.objects;
CREATE POLICY "Allow authenticated uploads"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id IN ('avatars', 'stories'));

DROP POLICY IF EXISTS "Allow public reads" ON storage.objects;
CREATE POLICY "Allow public reads"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id IN ('avatars', 'stories'));

DROP POLICY IF EXISTS "Allow authenticated delete own" ON storage.objects;
CREATE POLICY "Allow authenticated delete own"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id IN ('avatars', 'stories'));
