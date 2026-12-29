-- ==============================================================================
-- HOBBYCIRCLE — ARJUN'S COMPREHENSIVE MOCK DATA SEED
-- Seeds activities, participants, group chat messages, communities, stories, 
-- and connections created by / associated with Arjun (@arjun).
-- ==============================================================================

DO $$
DECLARE
  v_arjun_id UUID := 'a1111111-aaaa-4aaa-aaaa-111111111111';
  v_meera_id UUID := 'b2222222-bbbb-4bbb-bbbb-222222222222';
  v_karthik_id UUID := 'c3333333-cccc-4ccc-cccc-333333333333';
  v_tester1_id UUID := 'd3177976-9bf0-46f1-995c-b571f8a0e206';
  v_testuser2_id UUID := '548ad8d2-b8c2-4904-a762-c1959df1f72e';
  v_rishanth_id UUID := 'ec3c238f-8b62-4a39-bba2-492b68d76750';
  v_rahul_id UUID := '57c857af-2d39-4038-902e-7ebaabecac94';

  v_h_football UUID;
  v_h_gaming UUID;
  v_h_badminton UUID;
  v_h_music UUID;
  v_h_food UUID;
  v_h_cricket UUID;
  v_h_tennis UUID;

  v_act1_id UUID := 'e1111111-1111-4111-a111-000000000001';
  v_act2_id UUID := 'e1111111-1111-4111-a111-000000000002';
  v_act3_id UUID := 'e1111111-1111-4111-a111-000000000003';
  v_act4_id UUID := 'e1111111-1111-4111-a111-000000000004';
  v_act5_id UUID := 'e1111111-1111-4111-a111-000000000005';
  v_act6_id UUID := 'e1111111-1111-4111-a111-000000000006';

  v_comm1_id UUID := 'c1111111-2222-4222-a111-000000000001';
  v_comm2_id UUID := 'c1111111-2222-4222-a111-000000000002';

  v_conn_rahul UUID;
BEGIN
  -- 1. Resolve Hobby IDs
  SELECT id INTO v_h_football FROM public.hobbies WHERE LOWER(name) = 'football' LIMIT 1;
  IF v_h_football IS NULL THEN
    SELECT id INTO v_h_football FROM public.hobbies WHERE LOWER(name) = 'sports' LIMIT 1;
  END IF;

  SELECT id INTO v_h_gaming FROM public.hobbies WHERE LOWER(name) = 'gaming' LIMIT 1;
  SELECT id INTO v_h_badminton FROM public.hobbies WHERE LOWER(name) = 'badminton' LIMIT 1;
  SELECT id INTO v_h_music FROM public.hobbies WHERE LOWER(name) = 'music' LIMIT 1;
  SELECT id INTO v_h_food FROM public.hobbies WHERE LOWER(name) = 'food' LIMIT 1;
  SELECT id INTO v_h_cricket FROM public.hobbies WHERE LOWER(name) = 'cricket' LIMIT 1;
  SELECT id INTO v_h_tennis FROM public.hobbies WHERE LOWER(name) = 'tennis' LIMIT 1;

  -- Fallback if any is missing
  IF v_h_football IS NULL THEN
    INSERT INTO public.hobbies (name, category, is_active) VALUES ('Football', 'Sports', true) RETURNING id INTO v_h_football;
  END IF;
  IF v_h_gaming IS NULL THEN
    INSERT INTO public.hobbies (name, category, is_active) VALUES ('Gaming', 'Gaming', true) RETURNING id INTO v_h_gaming;
  END IF;
  IF v_h_badminton IS NULL THEN
    INSERT INTO public.hobbies (name, category, is_active) VALUES ('Badminton', 'Sports', true) RETURNING id INTO v_h_badminton;
  END IF;
  IF v_h_music IS NULL THEN
    INSERT INTO public.hobbies (name, category, is_active) VALUES ('Music', 'Music', true) RETURNING id INTO v_h_music;
  END IF;

  -- 2. Clean previous mock activities for idempotency
  DELETE FROM public.activity_messages WHERE activity_id IN (v_act1_id, v_act2_id, v_act3_id, v_act4_id, v_act5_id, v_act6_id);
  DELETE FROM public.activity_participants WHERE activity_id IN (v_act1_id, v_act2_id, v_act3_id, v_act4_id, v_act5_id, v_act6_id);
  DELETE FROM public.activities WHERE id IN (v_act1_id, v_act2_id, v_act3_id, v_act4_id, v_act5_id, v_act6_id);

  -- 3. Insert Arjun's Activities
  -- Activity 1: Football 7v7
  INSERT INTO public.activities (
    id, creator_id, hobby_id, title, description,
    scheduled_at, end_at, location_name, latitude, longitude,
    max_participants, skill_level, status, requests_closed, who_can_join, approval_status,
    created_at, updated_at
  ) VALUES (
    v_act1_id,
    v_arjun_id,
    v_h_football,
    '7v7 Weekend Football Clash under Floodlights',
    'Competitive but friendly 7v7 match on artificial turf. Need a couple of midfielders and a dedicated keeper. Shinguards recommended!',
    NOW() + INTERVAL '1 day' + INTERVAL '3 hours',
    NOW() + INTERVAL '1 day' + INTERVAL '5 hours',
    'PlayAll Sports Arena, Yelahanka, Bengaluru',
    13.1007,
    77.5963,
    14,
    'intermediate',
    'open',
    false,
    'everyone',
    'published',
    NOW() - INTERVAL '2 days',
    NOW()
  );

  -- Activity 2: BGMI Scrims
  INSERT INTO public.activities (
    id, creator_id, hobby_id, title, description,
    scheduled_at, end_at, location_name, latitude, longitude,
    max_participants, skill_level, status, requests_closed, who_can_join, approval_status,
    created_at, updated_at
  ) VALUES (
    v_act2_id,
    v_arjun_id,
    v_h_gaming,
    'BGMI 4v4 TDM & Campus Custom Scrims',
    'Esports squad practice for upcoming BMSIT campus tournament. Playing Erangel & Miramar custom rooms. Voice comms on Discord.',
    NOW() + INTERVAL '2 days' + INTERVAL '4 hours',
    NOW() + INTERVAL '2 days' + INTERVAL '7 hours',
    'BMSIT Campus Gaming Hub & Online, Bengaluru',
    13.1332,
    77.5681,
    16,
    'advanced',
    'open',
    false,
    'everyone',
    'published',
    NOW() - INTERVAL '1 day',
    NOW()
  );

  -- Activity 3: Sunday Badminton
  INSERT INTO public.activities (
    id, creator_id, hobby_id, title, description,
    scheduled_at, end_at, location_name, latitude, longitude,
    max_participants, skill_level, status, requests_closed, who_can_join, approval_status,
    created_at, updated_at
  ) VALUES (
    v_act3_id,
    v_arjun_id,
    v_h_badminton,
    'Sunday Morning Badminton Smash & Rally',
    '2 synthetic wooden courts booked for 2 hours. Yonex Mavis 350 shuttles provided. Looking for intermediate players for doubles!',
    NOW() + INTERVAL '4 days' + INTERVAL '1 hour',
    NOW() + INTERVAL '4 days' + INTERVAL '3 hours',
    'Smash Arena Badminton Club, Sahakar Nagar, Bengaluru',
    13.0624,
    77.5912,
    8,
    'all_levels',
    'open',
    false,
    'everyone',
    'published',
    NOW() - INTERVAL '3 days',
    NOW()
  );

  -- Activity 4: Sunset Acoustic Jam
  INSERT INTO public.activities (
    id, creator_id, hobby_id, title, description,
    scheduled_at, end_at, location_name, latitude, longitude,
    max_participants, skill_level, status, requests_closed, who_can_join, approval_status,
    created_at, updated_at
  ) VALUES (
    v_act4_id,
    v_arjun_id,
    v_h_music,
    'Sunset Acoustic Jam Session & Vocals',
    'Unplugged casual jam at the amphitheatre. Bring acoustic guitars, cajon, ukulele, flute, or just sing along as the sun sets!',
    NOW() + INTERVAL '5 days' + INTERVAL '2 hours',
    NOW() + INTERVAL '5 days' + INTERVAL '4 hours',
    'Open Amphitheatre, BMSIT Campus, Bengaluru',
    13.1332,
    77.5681,
    12,
    'all_levels',
    'open',
    false,
    'everyone',
    'published',
    NOW() - INTERVAL '1 day',
    NOW()
  );

  -- Activity 5: Specialty Coffee & Cafe Walk
  INSERT INTO public.activities (
    id, creator_id, hobby_id, title, description,
    scheduled_at, end_at, location_name, latitude, longitude,
    max_participants, skill_level, status, requests_closed, who_can_join, approval_status,
    created_at, updated_at
  ) VALUES (
    v_act5_id,
    v_arjun_id,
    COALESCE(v_h_food, v_h_music),
    'Specialty Pour-Overs & Cold Brew Cafe Hop',
    'Exploring specialty coffee roasters in North Bangalore. Great talks about indie games, music, tech, and college life.',
    NOW() + INTERVAL '7 days',
    NOW() + INTERVAL '7 days' + INTERVAL '3 hours',
    'Araku Coffee & Roastery, Indiranagar, Bengaluru',
    12.9784,
    77.6408,
    6,
    'all_levels',
    'open',
    false,
    'everyone',
    'published',
    NOW() - INTERVAL '4 days',
    NOW()
  );

  -- Activity 6: Late Night Turf Cricket
  INSERT INTO public.activities (
    id, creator_id, hobby_id, title, description,
    scheduled_at, end_at, location_name, latitude, longitude,
    max_participants, skill_level, status, requests_closed, who_can_join, approval_status,
    created_at, updated_at
  ) VALUES (
    v_act6_id,
    v_arjun_id,
    COALESCE(v_h_cricket, v_h_football),
    'Late Night Box Cricket 6v6 under Lights',
    'Tennis ball box cricket match. 10 overs per side. Pitch booked for 2 hours with floodlights. Energetic bowlers and hitters welcome!',
    NOW() + INTERVAL '8 days' + INTERVAL '4 hours',
    NOW() + INTERVAL '8 days' + INTERVAL '6 hours',
    'GamePoint Turf, Hebbal, Bengaluru',
    13.0358,
    77.5970,
    12,
    'intermediate',
    'open',
    false,
    'everyone',
    'published',
    NOW() - INTERVAL '2 days',
    NOW()
  );

  -- 4. Seed Activity Participants (Arjun + Friends)
  -- Activity 1: Football participants
  INSERT INTO public.activity_participants (activity_id, user_id, status, created_at) VALUES
  (v_act1_id, v_arjun_id, 'accepted', NOW() - INTERVAL '2 days'),
  (v_act1_id, v_karthik_id, 'accepted', NOW() - INTERVAL '1 day'),
  (v_act1_id, v_rishanth_id, 'accepted', NOW() - INTERVAL '18 hours'),
  (v_act1_id, v_tester1_id, 'accepted', NOW() - INTERVAL '12 hours'),
  (v_act1_id, v_testuser2_id, 'requested', NOW() - INTERVAL '2 hours');

  -- Activity 2: BGMI participants
  INSERT INTO public.activity_participants (activity_id, user_id, status, created_at) VALUES
  (v_act2_id, v_arjun_id, 'accepted', NOW() - INTERVAL '1 day'),
  (v_act2_id, v_karthik_id, 'accepted', NOW() - INTERVAL '20 hours'),
  (v_act2_id, v_tester1_id, 'accepted', NOW() - INTERVAL '10 hours');

  -- Activity 3: Badminton participants
  INSERT INTO public.activity_participants (activity_id, user_id, status, created_at) VALUES
  (v_act3_id, v_arjun_id, 'accepted', NOW() - INTERVAL '3 days'),
  (v_act3_id, v_meera_id, 'accepted', NOW() - INTERVAL '2 days'),
  (v_act3_id, v_rishanth_id, 'accepted', NOW() - INTERVAL '1 day');

  -- Activity 4: Music Jam participants
  INSERT INTO public.activity_participants (activity_id, user_id, status, created_at) VALUES
  (v_act4_id, v_arjun_id, 'accepted', NOW() - INTERVAL '1 day'),
  (v_act4_id, v_meera_id, 'accepted', NOW() - INTERVAL '16 hours'),
  (v_act4_id, v_karthik_id, 'accepted', NOW() - INTERVAL '12 hours');

  -- Activity 5: Coffee participants
  INSERT INTO public.activity_participants (activity_id, user_id, status, created_at) VALUES
  (v_act5_id, v_arjun_id, 'accepted', NOW() - INTERVAL '4 days'),
  (v_act5_id, v_meera_id, 'accepted', NOW() - INTERVAL '3 days');

  -- Activity 6: Box Cricket participants
  INSERT INTO public.activity_participants (activity_id, user_id, status, created_at) VALUES
  (v_act6_id, v_arjun_id, 'accepted', NOW() - INTERVAL '2 days'),
  (v_act6_id, v_karthik_id, 'accepted', NOW() - INTERVAL '1 day'),
  (v_act6_id, v_tester1_id, 'accepted', NOW() - INTERVAL '15 hours');

  -- 5. Seed Activity Chat Messages from Arjun & Participants
  INSERT INTO public.activity_messages (activity_id, sender_id, content, message_type, created_at) VALUES
  (v_act1_id, v_arjun_id, 'Hey everyone! Turf is booked at PlayAll Yelahanka. We have balls and bibs ready.', 'text', NOW() - INTERVAL '18 hours'),
  (v_act1_id, v_karthik_id, 'Awesome Arjun! I will bring extra hydration drinks.', 'text', NOW() - INTERVAL '16 hours'),
  (v_act1_id, v_arjun_id, 'Perfect. Let us meet 15 mins before kick-off to warm up!', 'text', NOW() - INTERVAL '14 hours'),
  
  (v_act2_id, v_arjun_id, 'Custom room ID and password will be shared in Discord 10 mins before 8 PM.', 'text', NOW() - INTERVAL '12 hours'),
  (v_act2_id, v_karthik_id, 'Ready with my 4-finger claw setup! Let''s take chicken dinner 🍗', 'text', NOW() - INTERVAL '10 hours'),

  (v_act4_id, v_arjun_id, 'I am bringing my acoustic guitar with a fresh set of Elixir strings 🎸', 'text', NOW() - INTERVAL '8 hours'),
  (v_act4_id, v_meera_id, 'I will bring my cajon and setlist! Sunset vibes are going to be unreal ✨', 'text', NOW() - INTERVAL '6 hours');

  -- 6. Seed Communities Owned by Arjun
  DELETE FROM public.community_members WHERE community_id IN (v_comm1_id, v_comm2_id);
  DELETE FROM public.communities WHERE id IN (v_comm1_id, v_comm2_id);

  INSERT INTO public.communities (
    id, name, description, avatar_url, cover_url,
    community_type, hobby_id, location_name, city, latitude, longitude,
    owner_id, visibility, join_rule, member_limit, invite_permission,
    activity_creation_permission, admin_activities_require_approval, is_verified,
    created_at, updated_at
  ) VALUES (
    v_comm1_id,
    'BMSIT Esports & Gaming Hub',
    'Official college esports & mobile gaming circle. Daily scrims, ranked pushes, campus LAN battles, and FIFA tournaments.',
    'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=400&q=80',
    'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80',
    'hobby',
    v_h_gaming,
    'BMSIT Campus, Yelahanka',
    'Bengaluru',
    13.1332,
    77.5681,
    v_arjun_id,
    'public',
    'anyone_can_join',
    100,
    'all_members',
    'all_members',
    false,
    true,
    NOW() - INTERVAL '10 days',
    NOW()
  ), (
    v_comm2_id,
    'North Bangalore Turf Footballers',
    'Passionate football community organizing weekly 5v5 & 7v7 turf games around Yelahanka, Hebbal, and Sahakar Nagar.',
    'https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=400&q=80',
    'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=1200&q=80',
    'hobby',
    v_h_football,
    'PlayAll Arena & GamePoint, Bengaluru',
    'Bengaluru',
    13.1007,
    77.5963,
    v_arjun_id,
    'public',
    'anyone_can_join',
    80,
    'all_members',
    'all_members',
    false,
    true,
    NOW() - INTERVAL '15 days',
    NOW()
  );

  -- Seed Community Members
  INSERT INTO public.community_members (community_id, user_id, role, joined_at) VALUES
  (v_comm1_id, v_arjun_id, 'owner', NOW() - INTERVAL '10 days'),
  (v_comm1_id, v_karthik_id, 'admin', NOW() - INTERVAL '9 days'),
  (v_comm1_id, v_tester1_id, 'member', NOW() - INTERVAL '8 days'),
  (v_comm1_id, v_rahul_id, 'member', NOW() - INTERVAL '2 days'),

  (v_comm2_id, v_arjun_id, 'owner', NOW() - INTERVAL '15 days'),
  (v_comm2_id, v_rishanth_id, 'admin', NOW() - INTERVAL '14 days'),
  (v_comm2_id, v_testuser2_id, 'member', NOW() - INTERVAL '10 days'),
  (v_comm2_id, v_karthik_id, 'member', NOW() - INTERVAL '9 days'),
  (v_comm2_id, v_rahul_id, 'member', NOW() - INTERVAL '1 day');

  -- 7. Seed Active Stories from Arjun
  DELETE FROM public.stories WHERE user_id = v_arjun_id;
  INSERT INTO public.stories (
    user_id, media_url, media_type, caption, hobby_id, created_at, expires_at
  ) VALUES (
    v_arjun_id,
    'https://images.unsplash.com/photo-1517649763962-0c623266ddc0?auto=format&fit=crop&w=800&q=80',
    'photo',
    'Turf booked for tomorrow evening! Who is coming for 7v7 football? ⚽⚡',
    v_h_football,
    NOW() - INTERVAL '2 hours',
    NOW() + INTERVAL '22 hours'
  ), (
    v_arjun_id,
    'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80',
    'photo',
    'New gaming rig set up! Streaming custom rooms tonight 🎮🔥',
    v_h_gaming,
    NOW() - INTERVAL '5 hours',
    NOW() + INTERVAL '19 hours'
  );

  -- 8. Connection & Direct Chat between Arjun & Rahul
  SELECT id INTO v_conn_rahul 
  FROM public.connections 
  WHERE (requester_id = v_arjun_id AND receiver_id = v_rahul_id)
     OR (requester_id = v_rahul_id AND receiver_id = v_arjun_id)
  LIMIT 1;

  IF v_conn_rahul IS NULL THEN
    INSERT INTO public.connections (requester_id, receiver_id, status, created_at, updated_at)
    VALUES (v_arjun_id, v_rahul_id, 'accepted', NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days')
    RETURNING id INTO v_conn_rahul;
  ELSE
    UPDATE public.connections 
    SET status = 'accepted', updated_at = NOW()
    WHERE id = v_conn_rahul;
  END IF;

  -- Add conversational direct messages from Arjun to Rahul
  INSERT INTO public.messages (connection_id, sender_id, receiver_id, content, read_at, created_at)
  VALUES 
  (v_conn_rahul, v_arjun_id, v_rahul_id, 'Hey Rahul! Saw you''re into football & sports too. We are playing a 7v7 turf match tomorrow at Yelahanka!', NOW() - INTERVAL '23 hours', NOW() - INTERVAL '1 day'),
  (v_conn_rahul, v_arjun_id, v_rahul_id, 'Let me know if you want to join our squad or drop by the campus amphitheatre for the music jam session!', NULL, NOW() - INTERVAL '5 hours');

END $$;
