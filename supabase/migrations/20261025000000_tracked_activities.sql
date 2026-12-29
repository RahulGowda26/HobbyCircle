-- Migration: 20261025000000_tracked_activities.sql
-- Description: Schema and RLS policies for GPS Activity Tracker (Walk, Run, Cycle, Hike)
-- Ready for review and execution by project administrator

CREATE TABLE IF NOT EXISTS public.tracked_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL CHECK (activity_type IN ('run', 'walk', 'cycle', 'hike')),
  title TEXT NOT NULL DEFAULT 'Activity',
  notes TEXT,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  distance_meters NUMERIC(10, 2) NOT NULL DEFAULT 0,
  avg_pace_seconds_per_km NUMERIC(10, 2),
  avg_speed_kmh NUMERIC(10, 2),
  calories INTEGER DEFAULT 0,
  elevation_gain_meters NUMERIC(10, 2) DEFAULT 0,
  location_name TEXT,
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'followers', 'community', 'public')),
  community_id UUID REFERENCES public.communities(id) ON DELETE SET NULL,
  post_id UUID REFERENCES public.posts(id) ON DELETE SET NULL,
  route_storage_path TEXT,
  route_summary JSONB DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('in_progress', 'paused', 'completed', 'discarded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for efficient queries and aggregations
CREATE INDEX IF NOT EXISTS idx_tracked_activities_user_id ON public.tracked_activities(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_tracked_activities_type ON public.tracked_activities(activity_type);
CREATE INDEX IF NOT EXISTS idx_tracked_activities_community_id ON public.tracked_activities(community_id);
CREATE INDEX IF NOT EXISTS idx_tracked_activities_status ON public.tracked_activities(status);

-- Optional foreign key on posts table if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'posts' AND column_name = 'tracked_activity_id'
  ) THEN
    ALTER TABLE public.posts ADD COLUMN tracked_activity_id UUID REFERENCES public.tracked_activities(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Enable Row Level Security (RLS)
ALTER TABLE public.tracked_activities ENABLE ROW LEVEL SECURITY;

-- 1. SELECT policy: Own sessions, public sessions, connections (followers), or shared community members
CREATE POLICY "Users can view authorized tracked activities"
  ON public.tracked_activities
  FOR SELECT
  USING (
    auth.uid() = user_id
    OR visibility = 'public'
    OR (
      visibility = 'followers'
      AND EXISTS (
        SELECT 1 FROM public.connections
        WHERE status = 'accepted'
          AND (
            (requester_id = tracked_activities.user_id AND receiver_id = auth.uid())
            OR (receiver_id = tracked_activities.user_id AND requester_id = auth.uid())
          )
      )
    )
    OR (
      visibility = 'community'
      AND community_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.community_members
        WHERE community_members.community_id = tracked_activities.community_id
          AND community_members.user_id = auth.uid()
      )
    )
  );

-- 2. INSERT policy: Users can only record their own activities
CREATE POLICY "Users can create their own tracked activities"
  ON public.tracked_activities
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- 3. UPDATE policy: Users can only update their own activities
CREATE POLICY "Users can update their own tracked activities"
  ON public.tracked_activities
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 4. DELETE policy: Users can only delete their own activities
CREATE POLICY "Users can delete their own tracked activities"
  ON public.tracked_activities
  FOR DELETE
  USING (auth.uid() = user_id);
