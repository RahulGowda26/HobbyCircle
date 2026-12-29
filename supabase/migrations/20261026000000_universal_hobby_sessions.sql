-- supabase/migrations/20261026000000_universal_hobby_sessions.sql
-- HobbyCircle Universal Hobby Tracking Engine — Schema Extension & Canonical Session Model
-- Ready for review and execution by project administrator
-- Note: Do NOT deploy automatically; keep migrations reviewable as requested.

-- 1. Extend `public.tracked_activities` to serve as the canonical session store for all hobbies
DO $$
BEGIN
  -- Loosen legacy activity_type check if present so arbitrary hobbies can be tracked
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tracked_activities_activity_type_check'
  ) THEN
    ALTER TABLE public.tracked_activities DROP CONSTRAINT tracked_activities_activity_type_check;
  END IF;

  -- Add hobby reference if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'hobby_id'
  ) THEN
    ALTER TABLE public.tracked_activities ADD COLUMN hobby_id UUID REFERENCES public.hobbies(id) ON DELETE SET NULL;
  END IF;

  -- Add canonical hobby_name
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'hobby_name'
  ) THEN
    ALTER TABLE public.tracked_activities ADD COLUMN hobby_name TEXT DEFAULT 'General';
  END IF;

  -- Add category
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'category'
  ) THEN
    ALTER TABLE public.tracked_activities ADD COLUMN category TEXT DEFAULT 'other';
  END IF;

  -- Add tracking_mode ('gps', 'timer', 'structured_metrics', 'project_progress', 'match_result')
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'tracking_mode'
  ) THEN
    ALTER TABLE public.tracked_activities ADD COLUMN tracking_mode TEXT DEFAULT 'timer';
  END IF;

  -- Add recording_type ('live', 'manual')
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'recording_type'
  ) THEN
    ALTER TABLE public.tracked_activities ADD COLUMN recording_type TEXT DEFAULT 'live';
  END IF;

  -- Add template_id & version
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'template_id'
  ) THEN
    ALTER TABLE public.tracked_activities ADD COLUMN template_id TEXT DEFAULT 'generic';
    ALTER TABLE public.tracked_activities ADD COLUMN template_version INTEGER DEFAULT 1;
  END IF;

  -- Add flexible JSONB payloads for hobby-specific metrics and structured data (gym sets, match scores, project details)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'metrics_payload'
  ) THEN
    ALTER TABLE public.tracked_activities ADD COLUMN metrics_payload JSONB DEFAULT '{}'::jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'structured_data'
  ) THEN
    ALTER TABLE public.tracked_activities ADD COLUMN structured_data JSONB DEFAULT '{}'::jsonb;
  END IF;

  -- Add media_urls array
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'media_urls'
  ) THEN
    ALTER TABLE public.tracked_activities ADD COLUMN media_urls TEXT[] DEFAULT '{}'::text[];
  END IF;

  -- Add challenge / task linkage for deduplication
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'task_id'
  ) THEN
    ALTER TABLE public.tracked_activities ADD COLUMN task_id UUID REFERENCES public.tasks(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 2. Indexes for fast retrieval by user, hobby, category, and challenge
CREATE INDEX IF NOT EXISTS idx_tracked_activities_hobby_name ON public.tracked_activities(hobby_name);
CREATE INDEX IF NOT EXISTS idx_tracked_activities_category ON public.tracked_activities(category);
CREATE INDEX IF NOT EXISTS idx_tracked_activities_tracking_mode ON public.tracked_activities(tracking_mode);
CREATE INDEX IF NOT EXISTS idx_tracked_activities_task_id ON public.tracked_activities(task_id);

-- 3. Canonical Hobby Sessions View
-- Exposes clean camelCase/standardized fields without breaking existing tracked_activities consumers
CREATE OR REPLACE VIEW public.hobby_sessions AS
SELECT
  id,
  user_id,
  hobby_id,
  COALESCE(hobby_name, initcap(activity_type)) AS hobby_name,
  COALESCE(category, 'sports') AS category,
  COALESCE(tracking_mode, CASE WHEN distance_meters > 0 THEN 'gps' ELSE 'timer' END) AS tracking_mode,
  COALESCE(recording_type, 'live') AS recording_type,
  COALESCE(template_id, activity_type) AS template_id,
  COALESCE(template_version, 1) AS template_version,
  title,
  notes,
  started_at,
  ended_at,
  duration_seconds,
  distance_meters,
  avg_pace_seconds_per_km,
  avg_speed_kmh,
  calories,
  elevation_gain_meters,
  COALESCE(metrics_payload, '{}'::jsonb) AS metrics_payload,
  COALESCE(structured_data, '{}'::jsonb) AS structured_data,
  COALESCE(media_urls, '{}'::text[]) AS media_urls,
  location_name,
  visibility,
  community_id,
  post_id,
  task_id,
  route_storage_path,
  route_summary,
  status,
  created_at,
  updated_at
FROM public.tracked_activities;

-- 4. Verify RLS remains active and least-privilege
ALTER TABLE public.tracked_activities ENABLE ROW LEVEL SECURITY;

-- Note: Existing RLS policies from 20261025000000_tracked_activities.sql guarantee:
-- - Private sessions are visible ONLY to the user (auth.uid() = user_id)
-- - Followers visibility is visible only to accepted connections
-- - Community visibility is visible only to members of that specific community
-- - Public visibility is visible to all
-- - Inserts, updates, and deletes are strictly restricted to auth.uid() = user_id
