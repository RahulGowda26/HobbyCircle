-- ==============================================================================
-- HobbyCircle — Production Seed: 3 Real Test Accounts, Announcements, Free Now
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. SEED 3 REAL TEST ACCOUNTS IN AUTH.USERS
-- Password for all 3 accounts: Campus123!
INSERT INTO auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  is_sso_user
) VALUES 
(
  'a1111111-aaaa-4aaa-aaaa-111111111111',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'arjun@hobbicircle.com',
  crypt('Campus123!', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{"first_name":"Arjun"}',
  now(),
  now(),
  false
),
(
  'b2222222-bbbb-4bbb-bbbb-222222222222',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'meera@hobbicircle.com',
  crypt('Campus123!', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{"first_name":"Meera"}',
  now(),
  now(),
  false
),
(
  'c3333333-cccc-4ccc-cccc-333333333333',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'karthik@hobbicircle.com',
  crypt('Campus123!', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{"first_name":"Karthik"}',
  now(),
  now(),
  false
)
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  encrypted_password = EXCLUDED.encrypted_password,
  email_confirmed_at = now();

-- 2. SEED PROFILES
INSERT INTO public.profiles (
  id,
  first_name,
  date_of_birth,
  avatar_url,
  bio,
  onboarding_completed,
  onboarding_step,
  discovery_radius_km
) VALUES
(
  'a1111111-aaaa-4aaa-aaaa-111111111111',
  'Arjun',
  '2004-05-15',
  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=600&q=80',
  'CSE ''26 @ BMSIT. BGMI scrims & football midfielder. Always up for cold brew at Café 17 between lectures.',
  true,
  'completed',
  10
),
(
  'b2222222-bbbb-4bbb-bbbb-222222222222',
  'Meera',
  '2005-08-20',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
  'ISE ''27 @ BMSIT. Specialty cold brews, street photography with Fujifilm, and indie acoustic jams.',
  true,
  'completed',
  10
),
(
  'c3333333-cccc-4ccc-cccc-333333333333',
  'Karthik',
  '2004-11-10',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80',
  'ECE ''26 @ BMSIT. Guitarist and competitive FPS player. Let''s play or jam at the Amphitheatre.',
  true,
  'completed',
  10
)
ON CONFLICT (id) DO UPDATE SET
  first_name = EXCLUDED.first_name,
  date_of_birth = EXCLUDED.date_of_birth,
  avatar_url = EXCLUDED.avatar_url,
  bio = EXCLUDED.bio,
  onboarding_completed = true;

-- 3. USER LOCATIONS
DELETE FROM public.user_locations WHERE user_id IN (
  'a1111111-aaaa-4aaa-aaaa-111111111111',
  'b2222222-bbbb-4bbb-bbbb-222222222222',
  'c3333333-cccc-4ccc-cccc-333333333333'
);

INSERT INTO public.user_locations (
  user_id,
  city,
  country,
  latitude,
  longitude,
  location_updated_at
) VALUES
('a1111111-aaaa-4aaa-aaaa-111111111111', 'Bengaluru', 'India', 13.1332, 77.5681, now()),
('b2222222-bbbb-4bbb-bbbb-222222222222', 'Bengaluru', 'India', 13.1350, 77.5690, now()),
('c3333333-cccc-4ccc-cccc-333333333333', 'Bengaluru', 'India', 13.1310, 77.5665, now());

-- 4. USER HOBBIES
DO $$
DECLARE
  h_gaming UUID;
  h_sports UUID;
  h_food UUID;
  h_music UUID;
  h_photo UUID;
BEGIN
  SELECT id INTO h_gaming FROM public.hobbies WHERE lower(name) = 'gaming' LIMIT 1;
  SELECT id INTO h_sports FROM public.hobbies WHERE lower(name) = 'sports' LIMIT 1;
  SELECT id INTO h_food FROM public.hobbies WHERE lower(name) = 'food' LIMIT 1;
  SELECT id INTO h_music FROM public.hobbies WHERE lower(name) = 'music' LIMIT 1;
  SELECT id INTO h_photo FROM public.hobbies WHERE lower(name) = 'photography' LIMIT 1;

  -- Fallbacks if hobbies don't exist
  IF h_gaming IS NULL THEN
    INSERT INTO public.hobbies (name, category, is_active) VALUES ('Gaming', 'Gaming', true) RETURNING id INTO h_gaming;
  END IF;
  IF h_sports IS NULL THEN
    INSERT INTO public.hobbies (name, category, is_active) VALUES ('Sports', 'Sports', true) RETURNING id INTO h_sports;
  END IF;
  IF h_food IS NULL THEN
    INSERT INTO public.hobbies (name, category, is_active) VALUES ('Food', 'Food', true) RETURNING id INTO h_food;
  END IF;
  IF h_music IS NULL THEN
    INSERT INTO public.hobbies (name, category, is_active) VALUES ('Music', 'Music', true) RETURNING id INTO h_music;
  END IF;
  IF h_photo IS NULL THEN
    INSERT INTO public.hobbies (name, category, is_active) VALUES ('Photography', 'Art', true) RETURNING id INTO h_photo;
  END IF;

  DELETE FROM public.user_hobbies WHERE user_id IN (
    'a1111111-aaaa-4aaa-aaaa-111111111111',
    'b2222222-bbbb-4bbb-bbbb-222222222222',
    'c3333333-cccc-4ccc-cccc-333333333333'
  );

  -- Arjun: Gaming & Sports
  INSERT INTO public.user_hobbies (user_id, hobby_id, skill_level) VALUES
  ('a1111111-aaaa-4aaa-aaaa-111111111111', h_gaming, 'advanced'),
  ('a1111111-aaaa-4aaa-aaaa-111111111111', h_sports, 'intermediate');

  -- Meera: Food & Photography
  INSERT INTO public.user_hobbies (user_id, hobby_id, skill_level) VALUES
  ('b2222222-bbbb-4bbb-bbbb-222222222222', h_food, 'advanced'),
  ('b2222222-bbbb-4bbb-bbbb-222222222222', h_photo, 'intermediate');

  -- Karthik: Gaming & Music
  INSERT INTO public.user_hobbies (user_id, hobby_id, skill_level) VALUES
  ('c3333333-cccc-4ccc-cccc-333333333333', h_gaming, 'advanced'),
  ('c3333333-cccc-4ccc-cccc-333333333333', h_music, 'intermediate');
END $$;

-- 5. SEED CAMPUS ANNOUNCEMENTS
DELETE FROM public.announcements;
INSERT INTO public.announcements (
  id,
  title,
  subtitle,
  description,
  category,
  badge_text,
  date_text,
  image_url,
  action_text,
  sort_order,
  is_active
) VALUES
(
  'd1111111-1111-4111-a111-111111111111',
  'BMSIT CULTURAL FEST 2025',
  'Music • Art • Sports • Food • More',
  'Annual flagship college cultural fest with inter-branch battles, live bands, and food trucks across BMSIT Campus.',
  'Fest',
  'CAMPUS EVENT',
  'Oct 10 – 12, 2025 • BMSIT Campus',
  'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80',
  'Register Now →',
  1,
  true
),
(
  'd2222222-2222-4222-a222-222222222222',
  'BMSIT BGMI CAMPUS DERBY',
  'Competitive Squads • Live Streamed',
  '50 college teams compete in the gaming hall for the BMSIT esports trophy and cash pool.',
  'Gaming',
  'CAMPUS ESPORTS',
  'Oct 15, 2025 • 6 PM • Lab 4',
  'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80',
  'Enter Squad →',
  2,
  true
),
(
  'd3333333-3333-4333-a333-333333333333',
  'SUNSET ACOUSTIC JAM SESSION',
  'Unplugged Guitar • Vocals • Chill',
  'Bring your instruments or just vibe along at the BMSIT Open Amphitheatre as the sun sets.',
  'Music',
  'OPEN MIC & JAM',
  'This Friday • 5:30 PM • Open Amphitheatre',
  'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1200&q=80',
  'Join Jam →',
  3,
  true
),
(
  'd4444444-4444-4444-a444-444444444444',
  'HACKBMSIT 24H HACKATHON',
  'AI • Mobile • Web • Hardware',
  '24 hours of non-stop coding, mentorship from tech leads, and campus-wide hardware hacks.',
  'Tech',
  'HACKATHON',
  'Oct 24 • 9:00 AM • Seminar Hall 1',
  'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1200&q=80',
  'Form Team →',
  4,
  true
),
(
  'd5555555-5555-4555-a555-555555555555',
  'YELAHANKA BOX CRICKET CUP',
  '6v6 Turf Matches • Floodlit Arena',
  'Inter-departmental cricket tournament hosted at Yelahanka Sports Arena turf.',
  'Sports',
  'TOURNAMENT',
  'This Sunday • 4:00 PM • Arena Turf',
  'https://images.unsplash.com/photo-1531415074868-83633dd56056?auto=format&fit=crop&w=1200&q=80',
  'Book Slot →',
  5,
  true
);

-- 6. SEED ACTIVE FREE NOW SESSIONS
DELETE FROM public.free_now_sessions;

-- Meera is Free Now (Food, 30 min)
INSERT INTO public.free_now_sessions (
  id,
  user_id,
  activity,
  duration_text,
  duration_minutes,
  started_at,
  expires_at,
  is_active,
  location_name
) VALUES (
  'e1111111-1111-4111-b111-111111111111',
  'b2222222-bbbb-4bbb-bbbb-222222222222',
  'Food',
  '30 min',
  30,
  now(),
  now() + INTERVAL '8 hours',
  true,
  'BMSIT Quad • 300m away'
);

-- Karthik is Free Now (Gaming, 2+ hours)
INSERT INTO public.free_now_sessions (
  id,
  user_id,
  activity,
  duration_text,
  duration_minutes,
  started_at,
  expires_at,
  is_active,
  location_name
) VALUES (
  'e2222222-2222-4222-b222-222222222222',
  'c3333333-cccc-4ccc-cccc-333333333333',
  'Gaming',
  '2+ hours',
  120,
  now(),
  now() + INTERVAL '8 hours',
  true,
  'Lab 4 Gaming Lounge • 700m away'
);

-- 7. SEED CONNECTION BETWEEN ARJUN AND MEERA
DELETE FROM public.connections WHERE 
  (requester_id = 'a1111111-aaaa-4aaa-aaaa-111111111111' AND receiver_id = 'b2222222-bbbb-4bbb-bbbb-222222222222') OR
  (requester_id = 'b2222222-bbbb-4bbb-bbbb-222222222222' AND receiver_id = 'a1111111-aaaa-4aaa-aaaa-111111111111');

INSERT INTO public.connections (
  id,
  requester_id,
  receiver_id,
  status,
  updated_at
) VALUES (
  'f1111111-1111-4111-c111-111111111111',
  'a1111111-aaaa-4aaa-aaaa-111111111111',
  'b2222222-bbbb-4bbb-bbbb-222222222222',
  'accepted',
  now()
);

-- 8. SEED INITIAL MESSAGES BETWEEN ARJUN AND MEERA
DELETE FROM public.messages WHERE connection_id = 'f1111111-1111-4111-c111-111111111111';

INSERT INTO public.messages (
  connection_id,
  sender_id,
  receiver_id,
  content,
  created_at
) VALUES
('f1111111-1111-4111-c111-111111111111', 'b2222222-bbbb-4bbb-bbbb-222222222222', 'a1111111-aaaa-4aaa-aaaa-111111111111', 'Hey Arjun! Saw your Free Now beacon. Are you near the campus canteen?', now() - INTERVAL '10 minutes'),
('f1111111-1111-4111-c111-111111111111', 'a1111111-aaaa-4aaa-aaaa-111111111111', 'b2222222-bbbb-4bbb-bbbb-222222222222', 'Yeah, just finished classes near Admin block. Down for coffee or a quick snack?', now() - INTERVAL '8 minutes'),
('f1111111-1111-4111-c111-111111111111', 'b2222222-bbbb-4bbb-bbbb-222222222222', 'a1111111-aaaa-4aaa-aaaa-111111111111', 'Café 17 has good cold brews! 300m away.', now() - INTERVAL '5 minutes');
