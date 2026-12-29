-- ==============================================================================
-- Hobbimate — Phase 5: Moments & Photo Sharing Database Migration
-- ==============================================================================

-- 1. MOMENTS TABLE
-- Allows users to share real-world activity moments, photos, and updates
CREATE TABLE IF NOT EXISTS public.moments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  activity_id UUID REFERENCES public.activities(id) ON DELETE SET NULL,
  hobby_id UUID REFERENCES public.hobbies(id) ON DELETE SET NULL,
  photo_url TEXT NOT NULL,
  caption TEXT,
  location_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_moments_created_at ON public.moments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_moments_user_id ON public.moments(user_id);
CREATE INDEX IF NOT EXISTS idx_moments_activity_id ON public.moments(activity_id);
CREATE INDEX IF NOT EXISTS idx_moments_hobby_id ON public.moments(hobby_id);

-- 2. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.moments ENABLE ROW LEVEL SECURITY;

-- 2.1 SELECT Policy:
-- All authenticated users can read moments for social discovery
DROP POLICY IF EXISTS "Authenticated users can view moments" ON public.moments;
CREATE POLICY "Authenticated users can view moments"
  ON public.moments FOR SELECT
  TO authenticated
  USING (true);

-- 2.2 INSERT Policy:
-- Users can only insert their own moments
DROP POLICY IF EXISTS "Users can insert own moments" ON public.moments;
CREATE POLICY "Users can insert own moments"
  ON public.moments FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- 2.3 DELETE Policy:
-- Users can delete their own moments
DROP POLICY IF EXISTS "Users can delete own moments" ON public.moments;
CREATE POLICY "Users can delete own moments"
  ON public.moments FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 3. SUPABASE REALTIME REPLICATION
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.moments;
EXCEPTION
  WHEN duplicate_object THEN
    RAISE NOTICE 'public.moments already in supabase_realtime publication';
  WHEN OTHERS THEN
    RAISE NOTICE 'Could not add moments to publication: %', SQLERRM;
END $$;
