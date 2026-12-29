-- ==============================================================================
-- HobbyCircle — Rewards System V1 Database Migration
-- 10 Badges, 5 Levels, Weekly Hobby Streak, Turf-Partner Discounts, Anti-Abuse RPCs
-- ==============================================================================

-- 1. REWARD BADGES CATALOG TABLE
CREATE TABLE IF NOT EXISTS public.reward_badges (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  icon_name TEXT NOT NULL,
  min_threshold INTEGER NOT NULL,
  max_threshold INTEGER NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed the 10 badges
INSERT INTO public.reward_badges (id, name, description, icon_name, min_threshold, max_threshold, sort_order)
VALUES
  ('explorer', 'Explorer', 'Trying different hobbies and exploring new activities', 'compass-outline', 3, 5, 1),
  ('hobby_dedicated', 'Hobby Dedicated', 'Consistent participation in your favorite hobby', 'medal-outline', 5, 8, 2),
  ('consistent', 'Consistent', 'Maintaining activity over consecutive weeks', 'flame-outline', 3, 6, 3),
  ('connector', 'Connector', 'Building genuine hobby connections with fellow members', 'people-outline', 4, 8, 4),
  ('local_explorer', 'Local Explorer', 'Discovering different activity venues across town', 'location-outline', 3, 6, 5),
  ('activity_regular', 'Activity Regular', 'Repeated participation across completed hobby sessions', 'fitness-outline', 6, 10, 6),
  ('multi_hobby', 'Multi-Hobby', 'Meaningful participation across multiple distinct hobbies', 'grid-outline', 3, 5, 7),
  ('community_builder', 'Community Builder', 'Active participation in group activities', 'ribbon-outline', 5, 10, 8),
  ('growing_together', 'Growing Together', 'Collaborative participation alongside other members', 'heart-outline', 3, 6, 9),
  ('veteran', 'HobbyCircle Veteran', 'Dedicated long-term participation and community contribution', 'trophy-outline', 1, 1, 10)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  icon_name = EXCLUDED.icon_name,
  min_threshold = EXCLUDED.min_threshold,
  max_threshold = EXCLUDED.max_threshold,
  sort_order = EXCLUDED.sort_order;

-- 2. REWARD USER BADGES (UNLOCKED ACHIEVEMENTS)
CREATE TABLE IF NOT EXISTS public.reward_user_badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  badge_id TEXT NOT NULL REFERENCES public.reward_badges(id) ON DELETE CASCADE,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT unique_user_badge UNIQUE (user_id, badge_id)
);

CREATE INDEX IF NOT EXISTS idx_reward_user_badges_user ON public.reward_user_badges(user_id);
CREATE INDEX IF NOT EXISTS idx_reward_user_badges_badge ON public.reward_user_badges(badge_id);

-- 3. REWARD USER STREAKS TABLE (WEEKLY CALENDAR STREAK)
CREATE TABLE IF NOT EXISTS public.reward_user_streaks (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  current_streak_weeks INTEGER NOT NULL DEFAULT 0,
  longest_streak_weeks INTEGER NOT NULL DEFAULT 0,
  last_activity_week DATE,
  last_activity_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. REWARD USER LEVELS TABLE (5 LEVELS: NEWCOMER -> COMMUNITY)
CREATE TABLE IF NOT EXISTS public.reward_user_levels (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  current_level INTEGER NOT NULL DEFAULT 1 CHECK (current_level BETWEEN 1 AND 5),
  level_title TEXT NOT NULL DEFAULT 'Newcomer',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. REWARD PARTNERS TABLE (TURF / SPORTS-VENUE PARTNERS ONLY FOR V1)
CREATE TABLE IF NOT EXISTS public.reward_partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name TEXT NOT NULL,
  venue_name TEXT NOT NULL,
  address TEXT NOT NULL,
  location_city TEXT NOT NULL DEFAULT 'Bengaluru',
  sports TEXT[] NOT NULL DEFAULT '{}',
  photos TEXT[] NOT NULL DEFAULT '{}',
  operating_info TEXT,
  discount_percent INTEGER NOT NULL CHECK (discount_percent IN (5, 10)),
  promo_code TEXT NOT NULL,
  validity_days INTEGER NOT NULL DEFAULT 30,
  terms TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed curated turf partners
INSERT INTO public.reward_partners (
  business_name, venue_name, address, location_city, sports, photos, operating_info, discount_percent, promo_code, validity_days, terms, is_active
) VALUES
  (
    'Smash Sports Arena',
    'Smash Arena HSR',
    '27th Main Rd, Sector 1, HSR Layout, Bengaluru',
    'Bengaluru',
    ARRAY['Badminton', 'Box Cricket', 'Football'],
    ARRAY['https://images.unsplash.com/photo-1526232761682-d26e03ac148e?w=800&auto=format&fit=crop&q=80'],
    'Open 6:00 AM - 11:00 PM daily. Equipment rental & parking available.',
    10,
    'SMASH10',
    30,
    'Valid on court & turf slot bookings. Present promo code at check-in or booking verification.',
    true
  ),
  (
    'Greenfield Turf & Badminton Hub',
    'Greenfield Hub Indiranagar',
    '100ft Road, Defence Colony, Indiranagar, Bengaluru',
    'Bengaluru',
    ARRAY['Badminton', 'Football', 'Pickleball'],
    ARRAY['https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&auto=format&fit=crop&q=80'],
    'Open 24/7. Floodlit artificial turf and BWF-grade wooden badminton courts.',
    5,
    'GREEN5',
    30,
    'Valid for minimum 1-hour session. Single use per player.',
    true
  ),
  (
    'Velocity Padel & Football Arena',
    'Velocity Arena Koramangala',
    '80 Feet Rd, 4th Block, Koramangala, Bengaluru',
    'Bengaluru',
    ARRAY['Football', 'Padel', 'Tennis'],
    ARRAY['https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=800&auto=format&fit=crop&q=80'],
    'Open 6:00 AM - 12:00 AM. Premium turf and padel court rentals.',
    10,
    'VELOCITY10',
    30,
    'Applicable on any evening turf or padel booking slot.',
    true
  ),
  (
    'PlayOn Sports Hub',
    'PlayOn Whitefield',
    'ITPL Main Rd, Near Hope Farm, Whitefield, Bengaluru',
    'Bengaluru',
    ARRAY['Box Cricket', 'Badminton', 'Table Tennis'],
    ARRAY['https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?w=800&auto=format&fit=crop&q=80'],
    'Open 6:00 AM - 10:30 PM. Indoor multisport arena.',
    5,
    'PLAYON5',
    30,
    'Valid on weekdays and weekend morning slots.',
    true
  )
ON CONFLICT DO NOTHING;

-- 6. REWARD USER BENEFITS TABLE (ISSUED TURF DISCOUNT VOUCHERS)
CREATE TABLE IF NOT EXISTS public.reward_user_benefits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  partner_id UUID NOT NULL REFERENCES public.reward_partners(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  discount_percent INTEGER NOT NULL CHECK (discount_percent IN (5, 10)),
  promo_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'redeemed', 'expired')),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  redeemed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reward_user_benefits_user ON public.reward_user_benefits(user_id);
CREATE INDEX IF NOT EXISTS idx_reward_user_benefits_status ON public.reward_user_benefits(status);

-- 7. ROW LEVEL SECURITY (RLS)
ALTER TABLE public.reward_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_user_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_user_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_user_benefits ENABLE ROW LEVEL SECURITY;

-- 7.1 reward_badges: Everyone authenticated can view
DROP POLICY IF EXISTS "Badges catalog viewable by authenticated" ON public.reward_badges;
CREATE POLICY "Badges catalog viewable by authenticated"
  ON public.reward_badges FOR SELECT
  TO authenticated
  USING (true);

-- 7.2 reward_user_badges: User can view own badges
DROP POLICY IF EXISTS "Users can view own earned badges" ON public.reward_user_badges;
CREATE POLICY "Users can view own earned badges"
  ON public.reward_user_badges FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 7.3 reward_user_streaks: User can view own streak
DROP POLICY IF EXISTS "Users can view own streaks" ON public.reward_user_streaks;
CREATE POLICY "Users can view own streaks"
  ON public.reward_user_streaks FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 7.4 reward_user_levels: User can view own level
DROP POLICY IF EXISTS "Users can view own level" ON public.reward_user_levels;
CREATE POLICY "Users can view own level"
  ON public.reward_user_levels FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 7.5 reward_partners: Active partners viewable by authenticated users
DROP POLICY IF EXISTS "Active partners viewable by authenticated" ON public.reward_partners;
CREATE POLICY "Active partners viewable by authenticated"
  ON public.reward_partners FOR SELECT
  TO authenticated
  USING (is_active = true);

-- 7.6 reward_user_benefits: User can only access own benefits
DROP POLICY IF EXISTS "Users can view own benefits" ON public.reward_user_benefits;
CREATE POLICY "Users can view own benefits"
  ON public.reward_user_benefits FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own benefits" ON public.reward_user_benefits;
CREATE POLICY "Users can update own benefits"
  ON public.reward_user_benefits FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 8. REDEEM BENEFIT RPC (ATOMIC ONE-TIME REDEMPTION)
CREATE OR REPLACE FUNCTION public.redeem_user_benefit(p_benefit_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_benefit RECORD;
BEGIN
  -- 1. Find benefit ensuring ownership
  SELECT * INTO v_benefit
  FROM public.reward_user_benefits
  WHERE id = p_benefit_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Benefit voucher not found.';
  END IF;

  IF auth.uid() IS NOT NULL AND v_benefit.user_id != auth.uid() THEN
    RAISE EXCEPTION 'Unauthorized to redeem this benefit.';
  END IF;

  IF v_benefit.status = 'redeemed' THEN
    RAISE EXCEPTION 'This benefit voucher has already been redeemed.';
  END IF;

  IF v_benefit.status = 'expired' OR v_benefit.expires_at < now() THEN
    UPDATE public.reward_user_benefits SET status = 'expired' WHERE id = p_benefit_id;
    RAISE EXCEPTION 'This benefit voucher has expired.';
  END IF;

  -- 2. Mark redeemed
  UPDATE public.reward_user_benefits
  SET status = 'redeemed', redeemed_at = now()
  WHERE id = p_benefit_id;

  RETURN jsonb_build_object(
    'success', true,
    'benefit_id', p_benefit_id,
    'status', 'redeemed',
    'redeemed_at', now()
  );
END;
$$;

-- 9. SERVER-SIDE EVALUATION RPC: evaluate_user_rewards
CREATE OR REPLACE FUNCTION public.evaluate_user_rewards(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  -- Verification metrics
  v_completed_activities_count INTEGER := 0;
  v_distinct_hobbies_count INTEGER := 0;
  v_max_single_hobby_activities INTEGER := 0;
  v_distinct_venues_count INTEGER := 0;
  v_group_activities_count INTEGER := 0;
  v_collaborative_activities_count INTEGER := 0;
  v_meaningful_connections_count INTEGER := 0;
  v_account_age_days INTEGER := 0;

  -- Streak tracking
  v_current_streak INTEGER := 0;
  v_longest_streak INTEGER := 0;
  v_last_act_week DATE := NULL;
  v_last_act_at TIMESTAMPTZ := NULL;
  v_cur_week_start DATE;
  v_prev_week_start DATE;
  v_week_row RECORD;
  v_expected_week DATE;

  -- Levels
  v_existing_level INTEGER := 1;
  v_new_level INTEGER := 1;
  v_level_title TEXT := 'Newcomer';

  -- Badges evaluation
  v_badge RECORD;
  v_target_threshold INTEGER;
  v_is_eligible BOOLEAN;
  v_newly_unlocked_badges JSONB := '[]'::jsonb;
  v_already_earned BOOLEAN;

  -- Benefits & Cooldown
  v_last_benefit_issued TIMESTAMPTZ := NULL;
  v_newly_unlocked_benefit JSONB := NULL;
  v_partner RECORD;
  v_issued_benefit_id UUID;
  v_benefit_percent INTEGER := 5;
  v_voucher_code TEXT;

  -- Return payload components
  v_badges_list JSONB := '[]'::jsonb;
  v_benefits_list JSONB := '[]'::jsonb;
BEGIN
  -- Security: ensure caller is owner or service role
  IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Access denied. You can only evaluate your own rewards.';
  END IF;

  -- 1. Derive verified metrics from server-side records
  -- A completed qualifying activity is: joined, activity not cancelled, and (status = completed OR end_at <= now())
  SELECT
    COUNT(DISTINCT a.id),
    COUNT(DISTINCT a.hobby_id),
    COUNT(DISTINCT lower(trim(a.location_name))),
    MAX(a.scheduled_at)
  INTO
    v_completed_activities_count,
    v_distinct_hobbies_count,
    v_distinct_venues_count,
    v_last_act_at
  FROM public.activities a
  JOIN public.activity_participants ap ON ap.activity_id = a.id
  WHERE ap.user_id = p_user_id
    AND ap.status = 'joined'
    AND a.status != 'cancelled'
    AND (a.status = 'completed' OR a.end_at <= now());

  -- Max activities in any single hobby
  SELECT COALESCE(MAX(hobby_count), 0)
  INTO v_max_single_hobby_activities
  FROM (
    SELECT COUNT(a.id) AS hobby_count
    FROM public.activities a
    JOIN public.activity_participants ap ON ap.activity_id = a.id
    WHERE ap.user_id = p_user_id
      AND ap.status = 'joined'
      AND a.status != 'cancelled'
      AND (a.status = 'completed' OR a.end_at <= now())
    GROUP BY a.hobby_id
  ) sub;

  -- Group activities (user joined, >= 3 joined participants total)
  SELECT COUNT(DISTINCT a.id)
  INTO v_group_activities_count
  FROM public.activities a
  JOIN public.activity_participants ap ON ap.activity_id = a.id
  WHERE ap.user_id = p_user_id
    AND ap.status = 'joined'
    AND a.status != 'cancelled'
    AND (a.status = 'completed' OR a.end_at <= now())
    AND (
      SELECT COUNT(*) FROM public.activity_participants ap2
      WHERE ap2.activity_id = a.id AND ap2.status = 'joined'
    ) >= 3;

  -- Collaborative activities (user joined, >= 2 joined participants total)
  SELECT COUNT(DISTINCT a.id)
  INTO v_collaborative_activities_count
  FROM public.activities a
  JOIN public.activity_participants ap ON ap.activity_id = a.id
  WHERE ap.user_id = p_user_id
    AND ap.status = 'joined'
    AND a.status != 'cancelled'
    AND (a.status = 'completed' OR a.end_at <= now())
    AND (
      SELECT COUNT(*) FROM public.activity_participants ap2
      WHERE ap2.activity_id = a.id AND ap2.status = 'joined'
    ) >= 2;

  -- Meaningful connections: accepted connections with >= 2 messages OR mutual activity co-attendance
  SELECT COUNT(DISTINCT other_user_id)
  INTO v_meaningful_connections_count
  FROM (
    SELECT
      CASE WHEN c.requester_id = p_user_id THEN c.receiver_id ELSE c.requester_id END AS other_user_id,
      c.id AS conn_id
    FROM public.connections c
    WHERE c.status = 'accepted'
      AND (c.requester_id = p_user_id OR c.receiver_id = p_user_id)
  ) conns
  WHERE (
    SELECT COUNT(*) FROM public.messages m
    WHERE m.connection_id = conns.conn_id
  ) >= 2
  OR EXISTS (
    SELECT 1
    FROM public.activity_participants ap1
    JOIN public.activity_participants ap2 ON ap1.activity_id = ap2.activity_id
    JOIN public.activities act ON act.id = ap1.activity_id
    WHERE ap1.user_id = p_user_id AND ap1.status = 'joined'
      AND ap2.user_id = conns.other_user_id AND ap2.status = 'joined'
      AND act.status != 'cancelled'
      AND (act.status = 'completed' OR act.end_at <= now())
  );

  -- Account age in days
  SELECT COALESCE(EXTRACT(DAY FROM (now() - p.created_at))::INTEGER, 0)
  INTO v_account_age_days
  FROM public.profiles p
  WHERE p.id = p_user_id;

  -- 2. Weekly streak calculation
  v_cur_week_start := date_trunc('week', now() AT TIME ZONE 'UTC')::DATE;
  v_prev_week_start := v_cur_week_start - 7;

  -- Evaluate contiguous weeks
  v_expected_week := NULL;
  FOR v_week_row IN (
    SELECT DISTINCT date_trunc('week', a.scheduled_at AT TIME ZONE 'UTC')::DATE AS week_start
    FROM public.activities a
    JOIN public.activity_participants ap ON ap.activity_id = a.id
    WHERE ap.user_id = p_user_id
      AND ap.status = 'joined'
      AND a.status != 'cancelled'
      AND (a.status = 'completed' OR a.end_at <= now())
    ORDER BY week_start DESC
  ) LOOP
    IF v_last_act_week IS NULL THEN
      v_last_act_week := v_week_row.week_start;
      -- Only starts an active current streak if most recent week is current week or immediately previous week
      IF v_week_row.week_start = v_cur_week_start OR v_week_row.week_start = v_prev_week_start THEN
        v_current_streak := 1;
        v_expected_week := v_week_row.week_start - 7;
      ELSE
        -- Streak broken
        v_current_streak := 0;
        v_expected_week := NULL;
      END IF;
    ELSIF v_expected_week IS NOT NULL AND v_week_row.week_start = v_expected_week THEN
      v_current_streak := v_current_streak + 1;
      v_expected_week := v_expected_week - 7;
    END IF;
  END LOOP;

  -- Update streak table preserving longest streak
  SELECT longest_streak_weeks INTO v_longest_streak
  FROM public.reward_user_streaks
  WHERE user_id = p_user_id;

  v_longest_streak := GREATEST(COALESCE(v_longest_streak, 0), v_current_streak);

  INSERT INTO public.reward_user_streaks (
    user_id, current_streak_weeks, longest_streak_weeks, last_activity_week, last_activity_at, updated_at
  ) VALUES (
    p_user_id, v_current_streak, v_longest_streak, v_last_act_week, v_last_act_at, now()
  ) ON CONFLICT (user_id) DO UPDATE SET
    current_streak_weeks = EXCLUDED.current_streak_weeks,
    longest_streak_weeks = GREATEST(public.reward_user_streaks.longest_streak_weeks, EXCLUDED.longest_streak_weeks),
    last_activity_week = EXCLUDED.last_activity_week,
    last_activity_at = EXCLUDED.last_activity_at,
    updated_at = now();

  -- 3. Evaluate 10 Badges with Controlled Variability (Deterministic User Hash)
  FOR v_badge IN (
    SELECT * FROM public.reward_badges ORDER BY sort_order ASC
  ) LOOP
    -- Check if already earned
    SELECT EXISTS (
      SELECT 1 FROM public.reward_user_badges
      WHERE user_id = p_user_id AND badge_id = v_badge.id
    ) INTO v_already_earned;

    -- Per-user deterministic threshold between min_threshold and max_threshold
    v_target_threshold := v_badge.min_threshold + (
      abs(hashtext(p_user_id::text || ':' || v_badge.id)) % (v_badge.max_threshold - v_badge.min_threshold + 1)
    );

    v_is_eligible := false;
    IF v_badge.id = 'explorer' THEN
      v_is_eligible := (v_distinct_hobbies_count >= v_target_threshold);
    ELSIF v_badge.id = 'hobby_dedicated' THEN
      v_is_eligible := (v_max_single_hobby_activities >= v_target_threshold);
    ELSIF v_badge.id = 'consistent' THEN
      v_is_eligible := (GREATEST(v_current_streak, v_longest_streak) >= v_target_threshold);
    ELSIF v_badge.id = 'connector' THEN
      v_is_eligible := (v_meaningful_connections_count >= v_target_threshold);
    ELSIF v_badge.id = 'local_explorer' THEN
      v_is_eligible := (v_distinct_venues_count >= v_target_threshold);
    ELSIF v_badge.id = 'activity_regular' THEN
      v_is_eligible := (v_completed_activities_count >= v_target_threshold);
    ELSIF v_badge.id = 'multi_hobby' THEN
      v_is_eligible := (v_distinct_hobbies_count >= v_target_threshold);
    ELSIF v_badge.id = 'community_builder' THEN
      v_is_eligible := (v_group_activities_count >= v_target_threshold);
    ELSIF v_badge.id = 'growing_together' THEN
      v_is_eligible := (v_collaborative_activities_count >= v_target_threshold);
    ELSIF v_badge.id = 'veteran' THEN
      v_is_eligible := (
        v_account_age_days >= 30
        AND v_completed_activities_count >= 10
        AND GREATEST(v_current_streak, v_longest_streak) >= 4
        AND v_group_activities_count >= 4
      );
    END IF;

    -- If eligible and not previously awarded, unlock now
    IF v_is_eligible AND NOT v_already_earned THEN
      INSERT INTO public.reward_user_badges (user_id, badge_id, earned_at, metadata)
      VALUES (p_user_id, v_badge.id, now(), jsonb_build_object('target_threshold', v_target_threshold))
      ON CONFLICT (user_id, badge_id) DO NOTHING;

      v_newly_unlocked_badges := v_newly_unlocked_badges || jsonb_build_object(
        'id', v_badge.id,
        'name', v_badge.name,
        'description', v_badge.description,
        'icon_name', v_badge.icon_name
      );
    END IF;
  END LOOP;

  -- 4. Calculate Level (Non-regressive progression)
  SELECT current_level INTO v_existing_level
  FROM public.reward_user_levels
  WHERE user_id = p_user_id;

  v_existing_level := COALESCE(v_existing_level, 1);

  -- Candidate level thresholds
  IF (v_completed_activities_count >= 20
      AND GREATEST(v_current_streak, v_longest_streak) >= 10
      AND v_group_activities_count >= 6
      AND v_meaningful_connections_count >= 4
      AND v_account_age_days >= 30) THEN
    v_new_level := 5;
  ELSIF (v_completed_activities_count >= 12
         AND GREATEST(v_current_streak, v_longest_streak) >= 6
         AND v_group_activities_count >= 3
         AND v_meaningful_connections_count >= 2) THEN
    v_new_level := 4;
  ELSIF (v_completed_activities_count >= 6
         AND GREATEST(v_current_streak, v_longest_streak) >= 3
         AND v_distinct_venues_count >= 2) THEN
    v_new_level := 3;
  ELSIF (v_completed_activities_count >= 2
         AND v_distinct_hobbies_count >= 2) THEN
    v_new_level := 2;
  ELSE
    v_new_level := 1;
  END IF;

  -- Ensure level cannot regress
  v_new_level := GREATEST(v_existing_level, v_new_level);

  -- Level titles
  IF v_new_level = 5 THEN
    v_level_title := 'Community';
  ELSIF v_new_level = 4 THEN
    v_level_title := 'Enthusiast';
  ELSIF v_new_level = 3 THEN
    v_level_title := 'Regular';
  ELSIF v_new_level = 2 THEN
    v_level_title := 'Explorer';
  ELSE
    v_level_title := 'Newcomer';
  END IF;

  INSERT INTO public.reward_user_levels (user_id, current_level, level_title, updated_at)
  VALUES (p_user_id, v_new_level, v_level_title, now())
  ON CONFLICT (user_id) DO UPDATE SET
    current_level = GREATEST(public.reward_user_levels.current_level, EXCLUDED.current_level),
    level_title = EXCLUDED.level_title,
    updated_at = now();

  -- 5. Turf-Partner Benefit Issuance & Cooldown (14 days)
  SELECT MAX(issued_at) INTO v_last_benefit_issued
  FROM public.reward_user_benefits
  WHERE user_id = p_user_id;

  -- If cooldown passed (14 days) AND (user leveled up OR unlocked significant milestone)
  IF (v_last_benefit_issued IS NULL OR (now() - v_last_benefit_issued >= INTERVAL '14 days')) THEN
    IF (v_new_level > v_existing_level AND v_new_level >= 2) OR (jsonb_array_length(v_newly_unlocked_badges) > 0) THEN
      -- Pick discount tier: Level >= 4 or Veteran badge gets 10% OFF; otherwise 5% OFF
      IF v_new_level >= 4 OR EXISTS (SELECT 1 FROM public.reward_user_badges WHERE user_id = p_user_id AND badge_id = 'veteran') THEN
        v_benefit_percent := 10;
      ELSE
        v_benefit_percent := 5;
      END IF;

      -- Select an active partner matching or closest to discount tier
      SELECT * INTO v_partner
      FROM public.reward_partners
      WHERE is_active = true
        AND discount_percent = v_benefit_percent
      ORDER BY random()
      LIMIT 1;

      IF NOT FOUND THEN
        SELECT * INTO v_partner
        FROM public.reward_partners
        WHERE is_active = true
        ORDER BY random()
        LIMIT 1;
      END IF;

      IF FOUND THEN
        v_voucher_code := v_partner.promo_code || '-' || upper(substr(md5(p_user_id::text || now()::text), 1, 4));
        INSERT INTO public.reward_user_benefits (
          user_id, partner_id, title, discount_percent, promo_code, status, issued_at, expires_at
        ) VALUES (
          p_user_id,
          v_partner.id,
          v_benefit_percent || '% OFF at ' || v_partner.venue_name,
          v_benefit_percent,
          v_voucher_code,
          'available',
          now(),
          now() + (v_partner.validity_days || ' days')::INTERVAL
        ) RETURNING id INTO v_issued_benefit_id;

        v_newly_unlocked_benefit := jsonb_build_object(
          'id', v_issued_benefit_id,
          'title', v_benefit_percent || '% OFF at ' || v_partner.venue_name,
          'discount_percent', v_benefit_percent,
          'promo_code', v_voucher_code,
          'venue_name', v_partner.venue_name,
          'expires_at', (now() + (v_partner.validity_days || ' days')::INTERVAL)
        );
      END IF;
    END IF;
  END IF;

  -- 6. Collect final list of all 10 badges with user state
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', b.id,
      'name', b.name,
      'description', b.description,
      'icon_name', b.icon_name,
      'sort_order', b.sort_order,
      'is_unlocked', (ub.id IS NOT NULL),
      'earned_at', ub.earned_at
    ) ORDER BY b.sort_order ASC
  ) INTO v_badges_list
  FROM public.reward_badges b
  LEFT JOIN public.reward_user_badges ub
    ON ub.badge_id = b.id AND ub.user_id = p_user_id;

  -- 7. Collect user benefits
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', ben.id,
      'title', ben.title,
      'discount_percent', ben.discount_percent,
      'promo_code', ben.promo_code,
      'status', ben.status,
      'issued_at', ben.issued_at,
      'expires_at', ben.expires_at,
      'redeemed_at', ben.redeemed_at,
      'partner', jsonb_build_object(
        'business_name', ptn.business_name,
        'venue_name', ptn.venue_name,
        'address', ptn.address,
        'location_city', ptn.location_city,
        'sports', ptn.sports,
        'photos', ptn.photos,
        'terms', ptn.terms,
        'operating_info', ptn.operating_info
      )
    ) ORDER BY ben.created_at DESC
  ), '[]'::jsonb) INTO v_benefits_list
  FROM public.reward_user_benefits ben
  JOIN public.reward_partners ptn ON ptn.id = ben.partner_id
  WHERE ben.user_id = p_user_id;

  -- Return complete rewards summary
  RETURN jsonb_build_object(
    'level', jsonb_build_object(
      'current_level', v_new_level,
      'level_title', v_level_title
    ),
    'streak', jsonb_build_object(
      'current_streak_weeks', v_current_streak,
      'longest_streak_weeks', v_longest_streak,
      'last_activity_week', v_last_act_week,
      'last_activity_at', v_last_act_at
    ),
    'badges', v_badges_list,
    'benefits', v_benefits_list,
    'newly_unlocked_badges', v_newly_unlocked_badges,
    'newly_unlocked_benefit', v_newly_unlocked_benefit
  );
END;
$$;
