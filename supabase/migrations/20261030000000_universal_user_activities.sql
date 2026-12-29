-- supabase/migrations/20261030000000_universal_user_activities.sql
-- Foray Universal Activity Tracker — User Activities & Custom Metrics Definition
-- Ready for review and execution by project administrator.
-- Strict change control: Do NOT run against production without review.

-- 1. USER ACTIVITIES TABLE
-- Represents user-configured activity instances (from built-in templates or custom created)
CREATE TABLE IF NOT EXISTS public.user_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  template_id TEXT,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'other',
  icon TEXT NOT NULL DEFAULT 'fitness-outline',
  cover_image TEXT,
  configuration JSONB NOT NULL DEFAULT '{
    "supports_live_tracking": true,
    "supports_manual_logging": true,
    "default_units": {},
    "goals": [],
    "reminders": []
  }'::jsonb,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_activities_user_id ON public.user_activities(user_id) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_user_activities_category ON public.user_activities(category);
CREATE INDEX IF NOT EXISTS idx_user_activities_template_id ON public.user_activities(template_id);

-- Enable RLS
ALTER TABLE public.user_activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own activities"
  ON public.user_activities
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own activities"
  ON public.user_activities
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own activities"
  ON public.user_activities
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own activities"
  ON public.user_activities
  FOR DELETE
  USING (auth.uid() = user_id);


-- 2. METRIC DEFINITIONS TABLE
-- Allows custom metric schemas per user activity
CREATE TABLE IF NOT EXISTS public.metric_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.user_activities(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  key TEXT NOT NULL,
  data_type TEXT NOT NULL CHECK (data_type IN (
    'integer',
    'decimal',
    'duration',
    'distance',
    'boolean',
    'rating',
    'text',
    'count',
    'weight',
    'repetitions'
  )),
  unit TEXT,
  is_required BOOLEAN NOT NULL DEFAULT false,
  configuration JSONB NOT NULL DEFAULT '{
    "min_value": null,
    "max_value": null,
    "target_value": null,
    "default_value": null,
    "allow_multiple": false
  }'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for metric definitions
CREATE INDEX IF NOT EXISTS idx_metric_definitions_activity_id ON public.metric_definitions(activity_id, sort_order ASC);
CREATE INDEX IF NOT EXISTS idx_metric_definitions_user_id ON public.metric_definitions(user_id);

-- Enable RLS
ALTER TABLE public.metric_definitions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own metric definitions"
  ON public.metric_definitions
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own metric definitions"
  ON public.metric_definitions
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own metric definitions"
  ON public.metric_definitions
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own metric definitions"
  ON public.metric_definitions
  FOR DELETE
  USING (auth.uid() = user_id);


-- 3. LINK TRACKED_ACTIVITIES TO USER_ACTIVITIES
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tracked_activities' AND column_name = 'user_activity_id'
  ) THEN
    ALTER TABLE public.tracked_activities 
      ADD COLUMN user_activity_id UUID REFERENCES public.user_activities(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tracked_activities_user_activity ON public.tracked_activities(user_activity_id);

