-- ==============================================================================
-- HobbyCircle — Slice #3: Explore Screen, Matching, Profiles, Connections & Activities
-- ==============================================================================

-- 1. UPDATE RLS POLICIES FOR DISCOVERY
-- Authenticated users must be able to view other onboarded members' public profile details,
-- hobbies, playstyles, and availability for matching calculation.

-- 1.1 PROFILES: Allow authenticated users to view profiles
DROP POLICY IF EXISTS "Profiles are viewable by authenticated users" ON public.profiles;
CREATE POLICY "Profiles are viewable by authenticated users"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

-- 1.2 USER HOBBIES: Allow authenticated users to view hobbies
DROP POLICY IF EXISTS "User hobbies viewable by authenticated" ON public.user_hobbies;
CREATE POLICY "User hobbies viewable by authenticated"
  ON public.user_hobbies FOR SELECT
  TO authenticated
  USING (true);

-- 1.3 USER PLAYSTYLES: Allow authenticated users to view playstyles
DROP POLICY IF EXISTS "User playstyles viewable by authenticated" ON public.user_hobby_playstyles;
CREATE POLICY "User playstyles viewable by authenticated"
  ON public.user_hobby_playstyles FOR SELECT
  TO authenticated
  USING (true);

-- 1.4 USER AVAILABILITY: Allow authenticated users to view availability
DROP POLICY IF EXISTS "User availability viewable by authenticated" ON public.user_availability;
CREATE POLICY "User availability viewable by authenticated"
  ON public.user_availability FOR SELECT
  TO authenticated
  USING (true);

-- 1.5 USER MOTIVATIONS: Allow authenticated users to view motivations
DROP POLICY IF EXISTS "User motivations viewable by authenticated" ON public.user_motivations;
CREATE POLICY "User motivations viewable by authenticated"
  ON public.user_motivations FOR SELECT
  TO authenticated
  USING (true);

-- 1.6 USER LOCATIONS: Allow authenticated users to view approximate location for distance calculation
DROP POLICY IF EXISTS "User locations viewable by authenticated" ON public.user_locations;
CREATE POLICY "User locations viewable by authenticated"
  ON public.user_locations FOR SELECT
  TO authenticated
  USING (true);


-- 2. CONNECTIONS TABLE
-- Manages connection requests between users ('pending', 'accepted', 'declined')
CREATE TABLE IF NOT EXISTS public.connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_requester_receiver UNIQUE (requester_id, receiver_id),
  CONSTRAINT prevent_self_connection CHECK (requester_id != receiver_id)
);

CREATE INDEX IF NOT EXISTS idx_connections_requester ON public.connections(requester_id);
CREATE INDEX IF NOT EXISTS idx_connections_receiver ON public.connections(receiver_id);
CREATE INDEX IF NOT EXISTS idx_connections_status ON public.connections(status);

ALTER TABLE public.connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own connections" ON public.connections;
CREATE POLICY "Users can view own connections"
  ON public.connections FOR SELECT
  TO authenticated
  USING (auth.uid() = requester_id OR auth.uid() = receiver_id);

DROP POLICY IF EXISTS "Users can send connection requests" ON public.connections;
CREATE POLICY "Users can send connection requests"
  ON public.connections FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = requester_id);

DROP POLICY IF EXISTS "Users can update connection status" ON public.connections;
CREATE POLICY "Users can update connection status"
  ON public.connections FOR UPDATE
  TO authenticated
  USING (auth.uid() = requester_id OR auth.uid() = receiver_id);

DROP POLICY IF EXISTS "Users can delete connection" ON public.connections;
CREATE POLICY "Users can delete connection"
  ON public.connections FOR DELETE
  TO authenticated
  USING (auth.uid() = requester_id OR auth.uid() = receiver_id);


-- 3. ACTIVITIES TABLE
-- Open sessions/activities created by users or community leads
CREATE TABLE IF NOT EXISTS public.activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  hobby_id UUID NOT NULL REFERENCES public.hobbies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  scheduled_at TIMESTAMPTZ NOT NULL,
  location_name TEXT NOT NULL,
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  max_participants INTEGER NOT NULL DEFAULT 4 CHECK (max_participants >= 2),
  skill_level TEXT NOT NULL DEFAULT 'all_levels' CHECK (skill_level IN ('all_levels', 'new_to_it', 'beginner', 'intermediate', 'advanced', 'expert')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'full', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activities_hobby_id ON public.activities(hobby_id);
CREATE INDEX IF NOT EXISTS idx_activities_scheduled ON public.activities(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_activities_status ON public.activities(status);

ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Activities viewable by authenticated" ON public.activities;
CREATE POLICY "Activities viewable by authenticated"
  ON public.activities FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Users can create activities" ON public.activities;
CREATE POLICY "Users can create activities"
  ON public.activities FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Users can update their own activities" ON public.activities;
CREATE POLICY "Users can update their own activities"
  ON public.activities FOR UPDATE
  TO authenticated
  USING (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Users can delete their own activities" ON public.activities;
CREATE POLICY "Users can delete their own activities"
  ON public.activities FOR DELETE
  TO authenticated
  USING (auth.uid() = creator_id);


-- 4. ACTIVITY PARTICIPANTS TABLE
-- Tracks players who join an activity session
CREATE TABLE IF NOT EXISTS public.activity_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'joined' CHECK (status IN ('joined', 'waitlisted', 'left')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (activity_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_participants_activity_id ON public.activity_participants(activity_id);
CREATE INDEX IF NOT EXISTS idx_participants_user_id ON public.activity_participants(user_id);

ALTER TABLE public.activity_participants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Activity participants viewable by authenticated" ON public.activity_participants;
CREATE POLICY "Activity participants viewable by authenticated"
  ON public.activity_participants FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Users can join activities" ON public.activity_participants;
CREATE POLICY "Users can join activities"
  ON public.activity_participants FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their participation" ON public.activity_participants;
CREATE POLICY "Users can update their participation"
  ON public.activity_participants FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can leave activities" ON public.activity_participants;
CREATE POLICY "Users can leave activities"
  ON public.activity_participants FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);


-- 5. INITIAL COMMUNITY SEED DATA (OPTIONAL / SAFE IDEMPOTENT DEMO PROFILES & ACTIVITIES)
-- Seeds realistic community peers in Bengaluru so the Explore screen immediately feels alive with matches & sessions.

DO $$
DECLARE
  v_user1_id UUID := '11111111-1111-4111-a111-111111111111';
  v_user2_id UUID := '22222222-2222-4222-a222-222222222222';
  v_user3_id UUID := '33333333-3333-4333-a333-333333333333';
  v_act1_id UUID  := 'a1111111-1111-4111-a111-111111111111';
  v_act2_id UUID  := 'a2222222-2222-4222-a222-222222222222';
  v_act3_id UUID  := 'a3333333-3333-4333-a333-333333333333';
  v_tennis_id UUID;
  v_badminton_id UUID;
  v_hiking_id UUID;
BEGIN
  -- Lookup hobby IDs
  SELECT id INTO v_tennis_id FROM public.hobbies WHERE name = 'Tennis' LIMIT 1;
  SELECT id INTO v_badminton_id FROM public.hobbies WHERE name = 'Badminton' LIMIT 1;
  SELECT id INTO v_hiking_id FROM public.hobbies WHERE name = 'Hiking' LIMIT 1;

  -- 5.1 Insert auth users (if not exists)
  INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, role, aud)
  VALUES
    (v_user1_id, '00000000-0000-0000-0000-000000000000', 'ananya.demo@hobbicircle.internal', '', now(), '{"provider":"email","providers":["email"]}', '{"first_name":"Ananya"}', now(), now(), 'authenticated', 'authenticated'),
    (v_user2_id, '00000000-0000-0000-0000-000000000000', 'rohan.demo@hobbicircle.internal', '', now(), '{"provider":"email","providers":["email"]}', '{"first_name":"Rohan"}', now(), now(), 'authenticated', 'authenticated'),
    (v_user3_id, '00000000-0000-0000-0000-000000000000', 'priya.demo@hobbicircle.internal', '', now(), '{"provider":"email","providers":["email"]}', '{"first_name":"Priya"}', now(), now(), 'authenticated', 'authenticated')
  ON CONFLICT (id) DO NOTHING;

  -- 5.2 Profiles
  INSERT INTO public.profiles (id, first_name, date_of_birth, bio, onboarding_completed, onboarding_step, discovery_radius_km)
  VALUES
    (v_user1_id, 'Ananya', '2001-04-12', 'Always up for a casual tennis rally or badminton session after work!', true, 'completed', 10),
    (v_user2_id, 'Rohan', '1998-08-23', 'Looking for tennis hitting partners and weekend morning matches.', true, 'completed', 10),
    (v_user3_id, 'Priya', '2000-11-05', 'Nature lover, weekend hiker, and badminton enthusiast.', true, 'completed', 25)
  ON CONFLICT (id) DO UPDATE SET
    first_name = EXCLUDED.first_name,
    bio = EXCLUDED.bio,
    onboarding_completed = true;

  -- 5.3 Locations (Bengaluru neighborhoods)
  INSERT INTO public.user_locations (user_id, latitude, longitude, city, country)
  VALUES
    (v_user1_id, 12.9352, 77.6245, 'Koramangala, Bengaluru', 'India'),
    (v_user2_id, 12.9719, 77.6412, 'Indiranagar, Bengaluru', 'India'),
    (v_user3_id, 12.9121, 77.6446, 'HSR Layout, Bengaluru', 'India')
  ON CONFLICT (user_id) DO UPDATE SET
    latitude = EXCLUDED.latitude,
    longitude = EXCLUDED.longitude,
    city = EXCLUDED.city;

  -- 5.4 User Hobbies
  IF v_tennis_id IS NOT NULL THEN
    INSERT INTO public.user_hobbies (user_id, hobby_id, skill_level) VALUES
      (v_user1_id, v_tennis_id, 'beginner'),
      (v_user2_id, v_tennis_id, 'intermediate')
    ON CONFLICT (user_id, hobby_id) DO NOTHING;
  END IF;

  IF v_badminton_id IS NOT NULL THEN
    INSERT INTO public.user_hobbies (user_id, hobby_id, skill_level) VALUES
      (v_user1_id, v_badminton_id, 'intermediate'),
      (v_user3_id, v_badminton_id, 'beginner')
    ON CONFLICT (user_id, hobby_id) DO NOTHING;
  END IF;

  IF v_hiking_id IS NOT NULL THEN
    INSERT INTO public.user_hobbies (user_id, hobby_id, skill_level) VALUES
      (v_user3_id, v_hiking_id, 'beginner')
    ON CONFLICT (user_id, hobby_id) DO NOTHING;
  END IF;

  -- 5.5 User Playstyles
  IF v_tennis_id IS NOT NULL THEN
    INSERT INTO public.user_hobby_playstyles (user_id, hobby_id, playstyle) VALUES
      (v_user1_id, v_tennis_id, 'casual'),
      (v_user1_id, v_tennis_id, 'social'),
      (v_user2_id, v_tennis_id, 'competitive'),
      (v_user2_id, v_tennis_id, 'social')
    ON CONFLICT (user_id, hobby_id, playstyle) DO NOTHING;
  END IF;

  IF v_badminton_id IS NOT NULL THEN
    INSERT INTO public.user_hobby_playstyles (user_id, hobby_id, playstyle) VALUES
      (v_user1_id, v_badminton_id, 'social'),
      (v_user3_id, v_badminton_id, 'casual')
    ON CONFLICT (user_id, hobby_id, playstyle) DO NOTHING;
  END IF;

  -- 5.6 User Availability (Evening & Weekend slots)
  INSERT INTO public.user_availability (user_id, day_of_week, time_period) VALUES
    -- Ananya (Weekdays evening, Saturday morning)
    (v_user1_id, 1, 'evening'),
    (v_user1_id, 2, 'evening'),
    (v_user1_id, 3, 'evening'),
    (v_user1_id, 5, 'morning'),
    -- Rohan (Thursday evening, Weekends)
    (v_user2_id, 3, 'evening'),
    (v_user2_id, 5, 'morning'),
    (v_user2_id, 5, 'evening'),
    (v_user2_id, 6, 'morning'),
    -- Priya (Weekends)
    (v_user3_id, 5, 'morning'),
    (v_user3_id, 6, 'morning'),
    (v_user3_id, 6, 'afternoon')
  ON CONFLICT (user_id, day_of_week, time_period) DO NOTHING;

  -- 5.7 Activities Sessions
  IF v_tennis_id IS NOT NULL THEN
    INSERT INTO public.activities (id, creator_id, hobby_id, title, description, scheduled_at, location_name, latitude, longitude, max_participants, skill_level, status)
    VALUES
      (v_act1_id, v_user2_id, v_tennis_id, '🎾 Tennis doubles tomorrow', 'Looking for 3 friendly players for friendly doubles sets.', now() + interval '26 hours', 'Indiranagar Club Courts', 12.9719, 77.6412, 4, 'beginner', 'open')
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.activity_participants (activity_id, user_id, status)
    VALUES (v_act1_id, v_user2_id, 'joined')
    ON CONFLICT (activity_id, user_id) DO NOTHING;
  END IF;

  IF v_badminton_id IS NOT NULL THEN
    INSERT INTO public.activities (id, creator_id, hobby_id, title, description, scheduled_at, location_name, latitude, longitude, max_participants, skill_level, status)
    VALUES
      (v_act2_id, v_user1_id, v_badminton_id, '🏸 Weekend Badminton Rally', 'Casual badminton games, all skill levels welcome!', now() + interval '48 hours', 'Play Arena, Sarjapur Road', 12.9081, 77.6748, 4, 'all_levels', 'open')
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.activity_participants (activity_id, user_id, status)
    VALUES (v_act2_id, v_user1_id, 'joined')
    ON CONFLICT (activity_id, user_id) DO NOTHING;
  END IF;

  IF v_hiking_id IS NOT NULL THEN
    INSERT INTO public.activities (id, creator_id, hobby_id, title, description, scheduled_at, location_name, latitude, longitude, max_participants, skill_level, status)
    VALUES
      (v_act3_id, v_user3_id, v_hiking_id, '🥾 Sunrise Turahalli Trail Hike', 'Early morning nature walk and hike. Bring water and walking shoes!', now() + interval '72 hours', 'Turahalli Forest Viewpoint', 12.8872, 77.5186, 8, 'beginner', 'open')
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.activity_participants (activity_id, user_id, status)
    VALUES (v_act3_id, v_user3_id, 'joined')
    ON CONFLICT (activity_id, user_id) DO NOTHING;
  END IF;

END $$;

