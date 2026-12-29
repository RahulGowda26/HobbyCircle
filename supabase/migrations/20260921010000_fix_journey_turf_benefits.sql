-- ==============================================================================
-- Fix Stale Demo Turf Benefits in Rewards / Journey
-- Migration: 20260921010000_fix_journey_turf_benefits.sql
-- ==============================================================================

-- 1. Purge any stale user benefit records that point to demo or unverified partners
DELETE FROM public.reward_user_benefits
WHERE partner_id IN (
  SELECT id FROM public.reward_partners
  WHERE is_demo = true OR verification_status != 'verified' OR is_active = false
);

-- 2. Update evaluate_user_rewards to never issue or return demo / unverified benefits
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

      -- Select an active, verified, non-demo partner matching discount tier and having promo_code configured
      -- Strictly NO demo venues (is_demo = false) and strictly verified venues (verification_status = 'verified')
      SELECT * INTO v_partner
      FROM public.reward_partners
      WHERE is_active = true
        AND is_demo = false
        AND verification_status = 'verified'
        AND promo_code IS NOT NULL
        AND discount_percent = v_benefit_percent
      ORDER BY random()
      LIMIT 1;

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
          now() + (COALESCE(v_partner.validity_days, 30) || ' days')::INTERVAL
        ) RETURNING id INTO v_issued_benefit_id;

        v_newly_unlocked_benefit := jsonb_build_object(
          'id', v_issued_benefit_id,
          'title', v_benefit_percent || '% OFF at ' || v_partner.venue_name,
          'discount_percent', v_benefit_percent,
          'promo_code', v_voucher_code,
          'venue_name', v_partner.venue_name,
          'expires_at', (now() + (COALESCE(v_partner.validity_days, 30) || ' days')::INTERVAL)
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

  -- 7. Collect user benefits (Strictly production verified non-demo active partners only)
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
        'operating_info', ptn.operating_info,
        'is_demo', ptn.is_demo,
        'verification_status', ptn.verification_status,
        'is_active', ptn.is_active
      )
    ) ORDER BY ben.created_at DESC
  ), '[]'::jsonb) INTO v_benefits_list
  FROM public.reward_user_benefits ben
  JOIN public.reward_partners ptn ON ptn.id = ben.partner_id
  WHERE ben.user_id = p_user_id
    AND ptn.is_demo = false
    AND ptn.is_active = true
    AND ptn.verification_status = 'verified';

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

-- 3. Update redeem_user_benefit to strictly block redeeming vouchers for demo/unverified venues
CREATE OR REPLACE FUNCTION public.redeem_user_benefit(p_benefit_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_benefit RECORD;
  v_partner RECORD;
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

  -- Ensure partner is active, verified, non-demo
  SELECT * INTO v_partner
  FROM public.reward_partners
  WHERE id = v_benefit.partner_id;

  IF NOT FOUND OR v_partner.is_demo = true OR v_partner.verification_status != 'verified' OR v_partner.is_active = false THEN
    RAISE EXCEPTION 'Benefit voucher is invalid or belongs to an unverified partner.';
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
