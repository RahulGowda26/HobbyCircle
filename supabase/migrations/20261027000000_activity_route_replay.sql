-- supabase/migrations/20261027000000_activity_route_replay.sql
-- HobbyCircle Connected Activity Tracking, Social Feed & Automatic Route Replay
-- Schema extension for Route Replay persistence, Video Export references, and Privacy Zones.
-- Prepared for database administrator review. Do NOT deploy automatically.

DO $$
BEGIN
  -- 1. Video asset reference for exported MP4 replay
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'replay_video_url'
  ) THEN
    ALTER TABLE public.tracked_activities ADD COLUMN replay_video_url TEXT;
  END IF;

  -- 2. Replay generation status ('ready', 'processing', 'completed', 'failed')
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'replay_status'
  ) THEN
    ALTER TABLE public.tracked_activities ADD COLUMN replay_status TEXT DEFAULT 'ready';
  END IF;

  -- 3. Replay metadata (duration, resolution, sample count, export timestamps)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'replay_metadata'
  ) THEN
    ALTER TABLE public.tracked_activities ADD COLUMN replay_metadata JSONB DEFAULT '{}'::jsonb;
  END IF;

  -- 4. Privacy-redacted route representation for public circle posts
  -- (Start & finish 200m redacted to protect home/work locations; original route preserved in canonical route_summary)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'privacy_redacted_route'
  ) THEN
    ALTER TABLE public.tracked_activities ADD COLUMN privacy_redacted_route JSONB DEFAULT NULL;
  END IF;

  -- 5. Opt-in Live Location broadcast token and expiry
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'live_location_token'
  ) THEN
    ALTER TABLE public.tracked_activities ADD COLUMN live_location_token TEXT DEFAULT NULL;
    ALTER TABLE public.tracked_activities ADD COLUMN live_location_expires_at TIMESTAMPTZ DEFAULT NULL;
  END IF;
END $$;

-- Indexes for replay status queries and performance
CREATE INDEX IF NOT EXISTS idx_tracked_activities_replay_status ON public.tracked_activities(replay_status);
CREATE INDEX IF NOT EXISTS idx_tracked_activities_live_token ON public.tracked_activities(live_location_token) WHERE live_location_token IS NOT NULL;

-- Comment on columns for clear documentation
COMMENT ON COLUMN public.tracked_activities.replay_video_url IS 'Public or signed storage URL of the rendered replay MP4 video';
COMMENT ON COLUMN public.tracked_activities.replay_status IS 'State of automatic route replay video generation: ready (in-app interactive), processing, completed, or failed';
COMMENT ON COLUMN public.tracked_activities.privacy_redacted_route IS 'Publicly safe version of route with start/finish privacy zones redacted for social circle feeds';
COMMENT ON COLUMN public.tracked_activities.live_location_token IS 'Ephemeral token for user-consented live tracking; automatically cleared upon session finish';
