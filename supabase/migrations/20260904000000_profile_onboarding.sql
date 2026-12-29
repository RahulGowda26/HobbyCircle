-- ==============================================================================
-- HobbyCircle — Slice #2: Profile Onboarding Database Migration
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
-- PostGIS for geographic calculations (if available on the Supabase project)
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS postgis;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'PostGIS extension not available, standard numeric coordinates will be used.';
END $$;

-- 2. PROFILES TABLE
-- Authenticated users have a 1-to-1 profile record where profiles.id matches auth.users.id
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL,
  date_of_birth DATE NOT NULL,
  avatar_url TEXT,
  bio TEXT,
  onboarding_completed BOOLEAN NOT NULL DEFAULT false,
  onboarding_step VARCHAR(30) NOT NULL DEFAULT 'profile',
  discovery_radius_km INTEGER NOT NULL DEFAULT 10 CHECK (discovery_radius_km IN (2, 5, 10, 25, 50, 100)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT check_age_18_plus CHECK (date_of_birth <= CURRENT_DATE - INTERVAL '18 years')
);

-- Trigger for profiles.updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_profiles_updated_at ON public.profiles;
CREATE TRIGGER set_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- 3. HOBBIES CATALOG TABLE
-- Seeded static catalog of hobbies for matching and discovery
CREATE TABLE IF NOT EXISTS public.hobbies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. USER HOBBIES TABLE
-- Connects user with their chosen hobbies and individual skill level
CREATE TABLE IF NOT EXISTS public.user_hobbies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  hobby_id UUID NOT NULL REFERENCES public.hobbies(id) ON DELETE CASCADE,
  skill_level TEXT NOT NULL CHECK (skill_level IN ('new_to_it', 'beginner', 'intermediate', 'advanced', 'expert')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, hobby_id)
);

-- 5. USER HOBBY PLAYSTYLES TABLE
-- Granular playstyle selections per hobby (e.g. casual, competitive, social)
CREATE TABLE IF NOT EXISTS public.user_hobby_playstyles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  hobby_id UUID NOT NULL REFERENCES public.hobbies(id) ON DELETE CASCADE,
  playstyle TEXT NOT NULL CHECK (playstyle IN ('casual', 'competitive', 'social', 'skill_focused', 'beginner_friendly')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, hobby_id, playstyle)
);

-- 6. USER AVAILABILITY TABLE
-- Structured recurring availability: Day of week (0=Mon .. 6=Sun) and time periods
CREATE TABLE IF NOT EXISTS public.user_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  time_period TEXT NOT NULL CHECK (time_period IN ('morning', 'afternoon', 'evening')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, day_of_week, time_period)
);

-- 7. USER MOTIVATIONS TABLE
-- Motivations for joining HobbyCircle
CREATE TABLE IF NOT EXISTS public.user_motivations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  motivation TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, motivation)
);

-- 8. USER LOCATIONS TABLE (Protected Private Location Architecture)
-- Exact GPS coordinates are isolated from the public profiles table for privacy
CREATE TABLE IF NOT EXISTS public.user_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
  latitude NUMERIC(10, 7) NOT NULL,
  longitude NUMERIC(10, 7) NOT NULL,
  city TEXT,
  country TEXT,
  location_updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. PERFORMANCE INDEXES
CREATE INDEX IF NOT EXISTS idx_user_hobbies_user_id ON public.user_hobbies(user_id);
CREATE INDEX IF NOT EXISTS idx_user_hobbies_hobby_id ON public.user_hobbies(hobby_id);
CREATE INDEX IF NOT EXISTS idx_user_hobby_playstyles_user_id ON public.user_hobby_playstyles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_availability_user_id ON public.user_availability(user_id);
CREATE INDEX IF NOT EXISTS idx_user_motivations_user_id ON public.user_motivations(user_id);
CREATE INDEX IF NOT EXISTS idx_user_locations_user_id ON public.user_locations(user_id);
CREATE INDEX IF NOT EXISTS idx_hobbies_is_active_sort ON public.hobbies(is_active, sort_order);

-- 10. ROW LEVEL SECURITY (RLS) POLICIES

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hobbies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_hobbies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_hobby_playstyles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_motivations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_locations ENABLE ROW LEVEL SECURITY;

-- 10.1 PROFILES POLICIES
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 10.2 HOBBIES CATALOG POLICIES
DROP POLICY IF EXISTS "Hobbies are viewable by authenticated users" ON public.hobbies;
DROP POLICY IF EXISTS "Hobbies are viewable by public" ON public.hobbies;
CREATE POLICY "Hobbies are viewable by public"
  ON public.hobbies FOR SELECT
  TO public
  USING (is_active = true);

-- 10.3 USER HOBBIES POLICIES
DROP POLICY IF EXISTS "Users can manage own hobbies" ON public.user_hobbies;
CREATE POLICY "Users can manage own hobbies"
  ON public.user_hobbies FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 10.4 USER PLAYSTYLES POLICIES
DROP POLICY IF EXISTS "Users can manage own playstyles" ON public.user_hobby_playstyles;
CREATE POLICY "Users can manage own playstyles"
  ON public.user_hobby_playstyles FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 10.5 USER AVAILABILITY POLICIES
DROP POLICY IF EXISTS "Users can manage own availability" ON public.user_availability;
CREATE POLICY "Users can manage own availability"
  ON public.user_availability FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 10.6 USER MOTIVATIONS POLICIES
DROP POLICY IF EXISTS "Users can manage own motivations" ON public.user_motivations;
CREATE POLICY "Users can manage own motivations"
  ON public.user_motivations FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 10.7 USER LOCATIONS POLICIES (STRICT PRIVACY: ONLY OWNER CAN ACCESS EXACT LOCATION)
DROP POLICY IF EXISTS "Users can manage own location" ON public.user_locations;
CREATE POLICY "Users can manage own location"
  ON public.user_locations FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 11. SEED INITIAL HOBBY CATALOG
INSERT INTO public.hobbies (name, category, sort_order) VALUES
  ('Tennis', 'Sports & Athletics', 1),
  ('Badminton', 'Sports & Athletics', 2),
  ('Football', 'Sports & Athletics', 3),
  ('Basketball', 'Sports & Athletics', 4),
  ('Cricket', 'Sports & Athletics', 5),
  ('Volleyball', 'Sports & Athletics', 6),
  ('Table Tennis', 'Sports & Athletics', 7),
  ('Swimming', 'Sports & Athletics', 8),
  ('Running', 'Fitness & Outdoors', 9),
  ('Cycling', 'Fitness & Outdoors', 10),
  ('Hiking', 'Fitness & Outdoors', 11),
  ('Gym / Fitness', 'Fitness & Outdoors', 12),
  ('Chess', 'Mind & Strategy', 13),
  ('Board Games', 'Mind & Strategy', 14),
  ('Music', 'Creative & Arts', 15),
  ('Photography', 'Creative & Arts', 16),
  ('Painting', 'Creative & Arts', 17),
  ('Dance', 'Creative & Arts', 18),
  ('Cooking', 'Creative & Arts', 19),
  ('Gaming', 'Entertainment & Tech', 20)
ON CONFLICT (name) DO NOTHING;

-- 12. STORAGE BUCKET & POLICIES FOR AVATARS
-- Create avatars bucket if not already present
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: allow authenticated users to upload their own avatar
DROP POLICY IF EXISTS "Users can upload their own avatar" ON storage.objects;
CREATE POLICY "Users can upload their own avatar"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can update their own avatar" ON storage.objects;
CREATE POLICY "Users can update their own avatar"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars' AND
    (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'avatars' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can delete their own avatar" ON storage.objects;
CREATE POLICY "Users can delete their own avatar"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Avatar images are publicly accessible" ON storage.objects;
CREATE POLICY "Avatar images are publicly accessible"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'avatars');
