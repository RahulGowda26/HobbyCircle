-- ==============================================================================
-- HOBBYCIRCLE — FIRST-PARTY TURF VENUES & WEBHOOK RECONCILIATION MIGRATION
-- Migration: 20260920020000_first_party_turfs.sql
-- ==============================================================================

-- 1. ADD is_first_party COLUMN & EXPAND booking_mode CHECK
ALTER TABLE public.reward_partners 
ADD COLUMN IF NOT EXISTS is_first_party BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.reward_partners 
DROP CONSTRAINT IF EXISTS reward_partners_booking_mode_check;

ALTER TABLE public.reward_partners 
ADD CONSTRAINT reward_partners_booking_mode_check 
CHECK (booking_mode IN ('instant', 'first_party', 'partner_managed', 'external_api', 'webhook_sync', 'none'));

-- 2. CREATE WEBHOOK IDEMPOTENCY TABLE
CREATE TABLE IF NOT EXISTS public.turf_payment_webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT UNIQUE NOT NULL,
  event_type TEXT NOT NULL,
  payment_id TEXT,
  order_id TEXT,
  payload JSONB NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'processed' CHECK (status IN ('processed', 'ignored', 'failed', 'refund_triggered')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.turf_payment_webhooks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.turf_payment_webhooks FROM anon, authenticated;

-- 3. INSERT FIRST-PARTY VENUES
DO $$
DECLARE
  v_venue_1_id UUID;
  v_venue_2_id UUID;
  v_court_1_id UUID;
  v_court_2_id UUID;
  v_court_3_id UUID;
  v_date DATE;
  v_hour INT;
  v_start_time TIME;
  v_end_time TIME;
BEGIN
  -- ---------------------------------------------------------------------------
  -- VENUE 1: HobbyCircle Badminton Arena (HSR Layout)
  -- ---------------------------------------------------------------------------
  SELECT id INTO v_venue_1_id 
  FROM public.reward_partners 
  WHERE venue_name = 'HobbyCircle Badminton Arena' AND location_city = 'Bengaluru';

  IF v_venue_1_id IS NULL THEN
    INSERT INTO public.reward_partners (
      business_name,
      venue_name,
      address,
      location_city,
      sports,
      operating_info,
      discount_percent,
      promo_code,
      validity_days,
      terms,
      is_active,
      is_demo,
      is_first_party,
      verification_status,
      verified_at,
      booking_mode,
      facilities,
      cancellation_policy,
      cancellation_deadline_hours,
      refund_percent_before_deadline,
      refund_percent_after_deadline,
      has_online_booking,
      contact_name,
      contact_phone,
      contact_email,
      photos
    ) VALUES (
      'HobbyCircle Sports Pvt Ltd',
      'HobbyCircle Badminton Arena',
      '27th Main Rd, Sector 1, HSR Layout, Bengaluru',
      'Bengaluru',
      ARRAY['Badminton'],
      'Official first-party HobbyCircle badminton facility featuring 2 tournament-grade wooden courts, high-bay LED floodlighting, air-conditioned waiting lounge, and locker facilities.',
      10,
      'HCBADM10',
      365,
      'Please wear non-marking badminton shoes. Arrive 10 minutes prior to slot start.',
      true,
      false,
      true,
      'verified',
      NOW(),
      'instant',
      ARRAY['BWF Wooden Courts', 'LED Floodlights', 'AC Waiting Lounge', 'Locker Room', 'Shower', 'Drinking Water', 'Parking'],
      'Full refund up to 2 hours before slot start time.',
      2,
      100,
      0,
      true,
      'HobbyCircle Operations',
      '+91 80 4567 8901',
      'arenas@hobbycircle.in',
      ARRAY[
        'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=1200&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1521537634581-0dced2fee2ef?w=1200&auto=format&fit=crop&q=80'
      ]
    ) RETURNING id INTO v_venue_1_id;
  ELSE
    UPDATE public.reward_partners SET
      is_first_party = true,
      is_demo = false,
      is_active = true,
      verification_status = 'verified',
      booking_mode = 'instant',
      has_online_booking = true
    WHERE id = v_venue_1_id;
  END IF;

  -- ---------------------------------------------------------------------------
  -- VENUE 2: HobbyCircle Turf Park (Indiranagar)
  -- ---------------------------------------------------------------------------
  SELECT id INTO v_venue_2_id 
  FROM public.reward_partners 
  WHERE venue_name = 'HobbyCircle Turf Park' AND location_city = 'Bengaluru';

  IF v_venue_2_id IS NULL THEN
    INSERT INTO public.reward_partners (
      business_name,
      venue_name,
      address,
      location_city,
      sports,
      operating_info,
      discount_percent,
      promo_code,
      validity_days,
      terms,
      is_active,
      is_demo,
      is_first_party,
      verification_status,
      verified_at,
      booking_mode,
      facilities,
      cancellation_policy,
      cancellation_deadline_hours,
      refund_percent_before_deadline,
      refund_percent_after_deadline,
      has_online_booking,
      contact_name,
      contact_phone,
      contact_email,
      photos
    ) VALUES (
      'HobbyCircle Sports Pvt Ltd',
      'HobbyCircle Turf Park',
      '100ft Road, Defence Colony, Indiranagar, Bengaluru',
      'Bengaluru',
      ARRAY['Football'],
      'Official first-party HobbyCircle multi-sport football arena featuring a premier 5-a-side FIFA standard artificial turf pitch with pro floodlighting, match balls & bibs, and player shower amenities.',
      10,
      'HCTURF10',
      365,
      'Turf shoes or flat sports shoes only. Studs/spikes strictly prohibited.',
      true,
      false,
      true,
      'verified',
      NOW(),
      'instant',
      ARRAY['FIFA Standard Artificial Turf', 'Match Floodlights', 'Bibs & Footballs Provided', 'Player Showers', 'Cafeteria', 'Parking'],
      'Full refund up to 4 hours before slot start time.',
      4,
      100,
      0,
      true,
      'HobbyCircle Operations',
      '+91 80 4567 8902',
      'turfs@hobbycircle.in',
      ARRAY[
        'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?w=1200&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=1200&auto=format&fit=crop&q=80'
      ]
    ) RETURNING id INTO v_venue_2_id;
  ELSE
    UPDATE public.reward_partners SET
      is_first_party = true,
      is_demo = false,
      is_active = true,
      verification_status = 'verified',
      booking_mode = 'instant',
      has_online_booking = true
    WHERE id = v_venue_2_id;
  END IF;

  -- ---------------------------------------------------------------------------
  -- INSERT COURTS
  -- ---------------------------------------------------------------------------
  -- Venue 1: 2 Wooden Badminton Courts (₹500/hr)
  SELECT id INTO v_court_1_id FROM public.turf_courts WHERE venue_id = v_venue_1_id AND name = 'Badminton Court 1 (Wooden)';
  IF v_court_1_id IS NULL THEN
    INSERT INTO public.turf_courts (venue_id, name, sport, court_type, hourly_rate, is_active)
    VALUES (v_venue_1_id, 'Badminton Court 1 (Wooden)', 'Badminton', 'Indoor Wooden', 500.00, true)
    RETURNING id INTO v_court_1_id;
  END IF;

  SELECT id INTO v_court_2_id FROM public.turf_courts WHERE venue_id = v_venue_1_id AND name = 'Badminton Court 2 (Wooden)';
  IF v_court_2_id IS NULL THEN
    INSERT INTO public.turf_courts (venue_id, name, sport, court_type, hourly_rate, is_active)
    VALUES (v_venue_1_id, 'Badminton Court 2 (Wooden)', 'Badminton', 'Indoor Wooden', 500.00, true)
    RETURNING id INTO v_court_2_id;
  END IF;

  -- Venue 2: 1 5-a-side Football Turf (₹900/hr)
  SELECT id INTO v_court_3_id FROM public.turf_courts WHERE venue_id = v_venue_2_id AND name = '5-a-side Football Turf A';
  IF v_court_3_id IS NULL THEN
    INSERT INTO public.turf_courts (venue_id, name, sport, court_type, hourly_rate, is_active)
    VALUES (v_venue_2_id, '5-a-side Football Turf A', 'Football', 'Outdoor Artificial Turf', 900.00, true)
    RETURNING id INTO v_court_3_id;
  END IF;

  -- ---------------------------------------------------------------------------
  -- GENERATE INVENTORY SLOTS: CURRENT DATE THROUGH +7 DAYS
  -- ---------------------------------------------------------------------------
  FOR d IN 0..7 LOOP
    v_date := CURRENT_DATE + d;

    -- Venue 1: Courts 1 & 2 (06:00 to 23:00)
    FOR v_hour IN 6..22 LOOP
      v_start_time := make_time(v_hour, 0, 0);
      v_end_time := make_time(v_hour + 1, 0, 0);

      -- Court 1
      INSERT INTO public.turf_inventory_slots (
        venue_id, court_id, slot_date, start_time, end_time, price, currency, is_active
      ) VALUES (
        v_venue_1_id, v_court_1_id, v_date, v_start_time, v_end_time, 500.00, 'INR', true
      ) ON CONFLICT (court_id, slot_date, start_time) DO NOTHING;

      -- Court 2
      INSERT INTO public.turf_inventory_slots (
        venue_id, court_id, slot_date, start_time, end_time, price, currency, is_active
      ) VALUES (
        v_venue_1_id, v_court_2_id, v_date, v_start_time, v_end_time, 500.00, 'INR', true
      ) ON CONFLICT (court_id, slot_date, start_time) DO NOTHING;
    END LOOP;

    -- Venue 2: Turf A (06:00 to 24:00)
    FOR v_hour IN 6..23 LOOP
      v_start_time := make_time(v_hour, 0, 0);
      IF v_hour = 23 THEN
        v_end_time := make_time(23, 59, 59);
      ELSE
        v_end_time := make_time(v_hour + 1, 0, 0);
      END IF;

      INSERT INTO public.turf_inventory_slots (
        venue_id, court_id, slot_date, start_time, end_time, price, currency, is_active
      ) VALUES (
        v_venue_2_id, v_court_3_id, v_date, v_start_time, v_end_time, 900.00, 'INR', true
      ) ON CONFLICT (court_id, slot_date, start_time) DO NOTHING;
    END LOOP;
  END LOOP;
END;
$$;

-- ==============================================================================
-- 4. WEBHOOK RECONCILIATION RPC
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_razorpay_webhook(
  p_event_id TEXT,
  p_event_type TEXT,
  p_payment_id TEXT,
  p_order_id TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing RECORD;
  v_payment RECORD;
  v_booking RECORD;
BEGIN
  -- 1. Idempotency check on event_id
  SELECT * INTO v_existing FROM public.turf_payment_webhooks WHERE event_id = p_event_id;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'success', true,
      'status', 'already_processed',
      'duplicate', true,
      'event_id', p_event_id
    );
  END IF;

  -- 2. Log webhook event
  INSERT INTO public.turf_payment_webhooks (
    event_id, event_type, payment_id, order_id, payload, status
  ) VALUES (
    p_event_id, p_event_type, p_payment_id, p_order_id, p_payload, 'processed'
  );

  -- 3. Handle 'payment.captured'
  IF p_event_type = 'payment.captured' THEN
    SELECT * INTO v_payment 
    FROM public.turf_payments 
    WHERE provider_order_id = p_order_id 
       OR provider_payment_id = p_payment_id
    ORDER BY created_at DESC
    LIMIT 1;

    IF FOUND THEN
      IF v_payment.booking_id IS NOT NULL THEN
        SELECT * INTO v_booking FROM public.turf_bookings WHERE id = v_payment.booking_id;
        IF FOUND AND v_booking.status = 'confirmed' THEN
          RETURN jsonb_build_object(
            'success', true,
            'status', 'already_confirmed',
            'booking_id', v_booking.id,
            'booking_reference', v_booking.booking_reference
          );
        END IF;
      END IF;

      UPDATE public.turf_payments
      SET status = 'successful',
          provider_payment_id = COALESCE(p_payment_id, provider_payment_id)
      WHERE id = v_payment.id;
    END IF;

    RETURN jsonb_build_object(
      'success', true,
      'status', 'payment_captured_reconciled',
      'payment_id', p_payment_id,
      'order_id', p_order_id
    );

  -- 4. Handle 'payment.failed'
  ELSIF p_event_type = 'payment.failed' THEN
    UPDATE public.turf_payments
    SET status = 'failed'
    WHERE provider_order_id = p_order_id OR provider_payment_id = p_payment_id;

    RETURN jsonb_build_object(
      'success', true,
      'status', 'payment_failed_logged',
      'payment_id', p_payment_id
    );

  -- 5. Handle 'refund.processed'
  ELSIF p_event_type = 'refund.processed' THEN
    UPDATE public.turf_payments
    SET status = 'refunded',
        refunded_at = NOW()
    WHERE provider_payment_id = p_payment_id;

    RETURN jsonb_build_object(
      'success', true,
      'status', 'refund_processed_logged',
      'payment_id', p_payment_id
    );

  ELSE
    RETURN jsonb_build_object(
      'success', true,
      'status', 'event_ignored',
      'event_type', p_event_type
    );
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_razorpay_webhook(TEXT, TEXT, TEXT, TEXT, JSONB) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_razorpay_webhook(TEXT, TEXT, TEXT, TEXT, JSONB) TO service_role;
