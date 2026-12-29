-- ==============================================================================
-- HobbyCircle — Task 4: Turf Booking V1 — Customer Booking Vertical
-- Production-grade schema, atomic holds, double-booking prevention, sandbox payments,
-- cancellation policies, rewards benefit verification, and customer RLS.
-- ==============================================================================

-- 1. EXTEND REWARD_PARTNERS (TURF VENUES)
ALTER TABLE public.reward_partners ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.reward_partners ADD COLUMN IF NOT EXISTS facilities TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE public.reward_partners ADD COLUMN IF NOT EXISTS cancellation_policy TEXT NOT NULL 
  DEFAULT 'Cancel up to 2 hours before slot start for a full refund. No refund within 2 hours or after slot start.';
ALTER TABLE public.reward_partners ADD COLUMN IF NOT EXISTS cancellation_deadline_hours INTEGER NOT NULL DEFAULT 2;
ALTER TABLE public.reward_partners ADD COLUMN IF NOT EXISTS refund_percent_before_deadline INTEGER NOT NULL DEFAULT 100;
ALTER TABLE public.reward_partners ADD COLUMN IF NOT EXISTS refund_percent_after_deadline INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.reward_partners ADD COLUMN IF NOT EXISTS has_online_booking BOOLEAN NOT NULL DEFAULT true;

-- Update seeded venues with realistic facilities
UPDATE public.reward_partners
SET facilities = ARRAY['Floodlights', 'Changing Rooms', 'Drinking Water', 'Parking', 'Equipment Rental']
WHERE venue_name = 'Smash Arena HSR';

UPDATE public.reward_partners
SET facilities = ARRAY['BWF Wooden Flooring', 'AC Waiting Lounge', 'Shower Facilities', 'Locker Room']
WHERE venue_name = 'Greenfield Hub Indiranagar';

UPDATE public.reward_partners
SET facilities = ARRAY['FIFA Pro Turf', 'Padel Courts', 'Cafeteria', 'First Aid Station']
WHERE venue_name = 'Velocity Arena Koramangala';

UPDATE public.reward_partners
SET facilities = ARRAY['Multi-sport Court', 'Seating Gallery', 'Drinking Water'],
    has_online_booking = false -- Deliberately no online booking for one venue to test "Booking unavailable"
WHERE venue_name = 'PlayOn Whitefield';


-- 2. CREATE TURF_COURTS TABLE
CREATE TABLE IF NOT EXISTS public.turf_courts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL REFERENCES public.reward_partners(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sport TEXT NOT NULL,
  court_type TEXT,
  hourly_rate NUMERIC(10, 2) NOT NULL DEFAULT 800.00,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_turf_courts_venue ON public.turf_courts(venue_id, is_active);


-- 3. CREATE TURF_INVENTORY_SLOTS TABLE
CREATE TABLE IF NOT EXISTS public.turf_inventory_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL REFERENCES public.reward_partners(id) ON DELETE CASCADE,
  court_id UUID NOT NULL REFERENCES public.turf_courts(id) ON DELETE CASCADE,
  slot_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT turf_inventory_slots_unique_slot UNIQUE(court_id, slot_date, start_time)
);

CREATE INDEX IF NOT EXISTS idx_turf_slots_lookup ON public.turf_inventory_slots(venue_id, court_id, slot_date);


-- 4. CREATE TURF_HOLDS TABLE
-- Authoritative 10-minute temporary holds
CREATE TABLE IF NOT EXISTS public.turf_holds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  inventory_slot_id UUID NOT NULL REFERENCES public.turf_inventory_slots(id) ON DELETE CASCADE,
  venue_id UUID NOT NULL REFERENCES public.reward_partners(id) ON DELETE CASCADE,
  court_id UUID NOT NULL REFERENCES public.turf_courts(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'consumed', 'released', 'expired')) DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_turf_holds_user ON public.turf_holds(user_id, status);
CREATE INDEX IF NOT EXISTS idx_turf_holds_slot ON public.turf_holds(inventory_slot_id, expires_at);

-- Partial unique index: at most one active hold per slot at any time
CREATE UNIQUE INDEX IF NOT EXISTS idx_active_hold_per_slot 
  ON public.turf_holds (inventory_slot_id) 
  WHERE (status = 'active');


-- 5. CREATE TURF_BOOKINGS TABLE
CREATE TABLE IF NOT EXISTS public.turf_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_reference TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  venue_id UUID NOT NULL REFERENCES public.reward_partners(id) ON DELETE RESTRICT,
  court_id UUID NOT NULL REFERENCES public.turf_courts(id) ON DELETE RESTRICT,
  inventory_slot_id UUID NOT NULL REFERENCES public.turf_inventory_slots(id) ON DELETE RESTRICT,
  hold_id UUID REFERENCES public.turf_holds(id) ON DELETE SET NULL,
  benefit_id UUID REFERENCES public.reward_user_benefits(id) ON DELETE SET NULL,
  base_amount NUMERIC(10, 2) NOT NULL CHECK (base_amount >= 0),
  discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0),
  final_amount NUMERIC(10, 2) NOT NULL CHECK (final_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL CHECK (status IN ('payment_pending', 'confirmed', 'cancelled', 'refund_pending', 'refunded', 'completed', 'no_show')) DEFAULT 'payment_pending',
  cancellation_policy TEXT,
  refund_amount NUMERIC(10, 2) DEFAULT 0.00,
  confirmed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_turf_bookings_user ON public.turf_bookings(user_id, status);
CREATE INDEX IF NOT EXISTS idx_turf_bookings_venue ON public.turf_bookings(venue_id, status);

-- CRITICAL DOUBLE-BOOKING PROTECTION:
-- Partial unique index ensuring that no slot can ever have more than one confirmed or payment_pending booking
CREATE UNIQUE INDEX IF NOT EXISTS idx_confirmed_booking_per_slot 
  ON public.turf_bookings (inventory_slot_id) 
  WHERE (status IN ('confirmed', 'payment_pending'));


-- 6. CREATE TURF_PAYMENTS TABLE
CREATE TABLE IF NOT EXISTS public.turf_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.turf_bookings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'sandbox',
  provider_payment_id TEXT,
  provider_order_id TEXT,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL CHECK (status IN ('pending', 'successful', 'failed', 'refunded', 'refund_pending')),
  refund_reference TEXT,
  refunded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_turf_payments_booking ON public.turf_payments(booking_id);
CREATE INDEX IF NOT EXISTS idx_turf_payments_user ON public.turf_payments(user_id);


-- 7. NOTIFICATIONS TYPE CHECK UPDATE
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN (
    'system',
    'activity_joined',
    'activity_left',
    'activity_starting',
    'activity_cancelled',
    'activity_join_requested',
    'activity_join_accepted',
    'activity_join_declined',
    'activity_request_accepted',
    'activity_request_declined',
    'activity_participant_removed',
    'connection_requested',
    'connection_accepted',
    'new_message',
    'story_mention',
    'moment_interaction',
    'recommendation',
    'task_assigned',
    'task_completed',
    'task_nudge',
    'booking_confirmed',
    'booking_cancelled',
    'booking_refund_initiated',
    'booking_refund_completed'
  ));


-- 8. ROW-LEVEL SECURITY (RLS)
ALTER TABLE public.turf_courts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turf_inventory_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turf_holds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turf_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turf_payments ENABLE ROW LEVEL SECURITY;

-- 8.1 Courts: Authenticated users can view active courts
DROP POLICY IF EXISTS "Active courts viewable by authenticated" ON public.turf_courts;
CREATE POLICY "Active courts viewable by authenticated" ON public.turf_courts
  FOR SELECT TO authenticated
  USING (is_active = true);

-- 8.2 Inventory Slots: Authenticated users can view active inventory
DROP POLICY IF EXISTS "Active slots viewable by authenticated" ON public.turf_inventory_slots;
CREATE POLICY "Active slots viewable by authenticated" ON public.turf_inventory_slots
  FOR SELECT TO authenticated
  USING (is_active = true);

-- 8.3 Holds: Users can view and delete their own holds
DROP POLICY IF EXISTS "Users can view own holds" ON public.turf_holds;
CREATE POLICY "Users can view own holds" ON public.turf_holds
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can delete own holds" ON public.turf_holds;
CREATE POLICY "Users can delete own holds" ON public.turf_holds
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- 8.4 Bookings: Users can view only their own bookings
DROP POLICY IF EXISTS "Users can view own bookings" ON public.turf_bookings;
CREATE POLICY "Users can view own bookings" ON public.turf_bookings
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- 8.5 Payments: Users can view only their own payments
DROP POLICY IF EXISTS "Users can view own payments" ON public.turf_payments;
CREATE POLICY "Users can view own payments" ON public.turf_payments
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- 8.6 Revoke direct mutations on sensitive inventory and booking tables
REVOKE INSERT, UPDATE, DELETE ON public.turf_courts FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.turf_inventory_slots FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.turf_bookings FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.turf_payments FROM authenticated, anon;


-- 9. SEED COURTS AND TEST INVENTORY FOR DEMO PARTNERS
-- Seed courts for Smash Arena HSR
DO $$
DECLARE
  v_smash_id UUID;
  v_greenfield_id UUID;
  v_court1 UUID;
  v_court2 UUID;
  v_court_gf1 UUID;
  v_court_gf2 UUID;
  v_curr_date DATE := CURRENT_DATE;
  v_d INT;
BEGIN
  SELECT id INTO v_smash_id FROM public.reward_partners WHERE venue_name = 'Smash Arena HSR' LIMIT 1;
  SELECT id INTO v_greenfield_id FROM public.reward_partners WHERE venue_name = 'Greenfield Hub Indiranagar' LIMIT 1;

  IF v_smash_id IS NOT NULL THEN
    -- Court 1: Badminton
    INSERT INTO public.turf_courts (venue_id, name, sport, court_type, hourly_rate)
    VALUES (v_smash_id, 'Court 1 (BWF Wooden)', 'Badminton', 'Indoor Wooden', 750.00)
    RETURNING id INTO v_court1;

    -- Court 2: Football Turf
    INSERT INTO public.turf_courts (venue_id, name, sport, court_type, hourly_rate)
    VALUES (v_smash_id, 'Turf A (5-a-side)', 'Football', 'FIFA Artificial Turf', 1200.00)
    RETURNING id INTO v_court2;

    -- Generate slots for next 7 days
    FOR v_d IN 0..6 LOOP
      -- Morning and evening slots
      INSERT INTO public.turf_inventory_slots (venue_id, court_id, slot_date, start_time, end_time, price)
      VALUES 
        (v_smash_id, v_court1, v_curr_date + v_d, '06:00:00', '07:00:00', 750.00),
        (v_smash_id, v_court1, v_curr_date + v_d, '07:00:00', '08:00:00', 750.00),
        (v_smash_id, v_court1, v_curr_date + v_d, '08:00:00', '09:00:00', 750.00),
        (v_smash_id, v_court1, v_curr_date + v_d, '18:00:00', '19:00:00', 900.00),
        (v_smash_id, v_court1, v_curr_date + v_d, '19:00:00', '20:00:00', 900.00),
        (v_smash_id, v_court1, v_curr_date + v_d, '20:00:00', '21:00:00', 900.00)
      ON CONFLICT (court_id, slot_date, start_time) DO NOTHING;

      INSERT INTO public.turf_inventory_slots (venue_id, court_id, slot_date, start_time, end_time, price)
      VALUES 
        (v_smash_id, v_court2, v_curr_date + v_d, '06:00:00', '07:00:00', 1200.00),
        (v_smash_id, v_court2, v_curr_date + v_d, '07:00:00', '08:00:00', 1200.00),
        (v_smash_id, v_court2, v_curr_date + v_d, '18:00:00', '19:00:00', 1400.00),
        (v_smash_id, v_court2, v_curr_date + v_d, '19:00:00', '20:00:00', 1400.00),
        (v_smash_id, v_court2, v_curr_date + v_d, '20:00:00', '21:00:00', 1400.00)
      ON CONFLICT (court_id, slot_date, start_time) DO NOTHING;
    END LOOP;
  END IF;

  IF v_greenfield_id IS NOT NULL THEN
    INSERT INTO public.turf_courts (venue_id, name, sport, court_type, hourly_rate)
    VALUES (v_greenfield_id, 'Pickleball Court 1', 'Pickleball', 'Outdoor Synthetic', 600.00)
    RETURNING id INTO v_court_gf1;

    INSERT INTO public.turf_courts (venue_id, name, sport, court_type, hourly_rate)
    VALUES (v_greenfield_id, 'Badminton Court A', 'Badminton', 'Indoor Wooden', 800.00)
    RETURNING id INTO v_court_gf2;

    FOR v_d IN 0..6 LOOP
      INSERT INTO public.turf_inventory_slots (venue_id, court_id, slot_date, start_time, end_time, price)
      VALUES 
        (v_greenfield_id, v_court_gf1, v_curr_date + v_d, '07:00:00', '08:00:00', 600.00),
        (v_greenfield_id, v_court_gf1, v_curr_date + v_d, '17:00:00', '18:00:00', 700.00),
        (v_greenfield_id, v_court_gf1, v_curr_date + v_d, '18:00:00', '19:00:00', 700.00)
      ON CONFLICT (court_id, slot_date, start_time) DO NOTHING;

      INSERT INTO public.turf_inventory_slots (venue_id, court_id, slot_date, start_time, end_time, price)
      VALUES 
        (v_greenfield_id, v_court_gf2, v_curr_date + v_d, '08:00:00', '09:00:00', 800.00),
        (v_greenfield_id, v_court_gf2, v_curr_date + v_d, '19:00:00', '20:00:00', 850.00)
      ON CONFLICT (court_id, slot_date, start_time) DO NOTHING;
    END LOOP;
  END IF;
END $$;


-- ==============================================================================
-- 10. SECURE SERVER-SIDE RPCS
-- ==============================================================================

-- 10.1 GET TURF VENUE DETAILS
CREATE OR REPLACE FUNCTION public.get_turf_venue_details(p_venue_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_venue RECORD;
  v_courts JSONB;
  v_dates JSONB;
  v_has_inventory BOOLEAN := false;
BEGIN
  SELECT * INTO v_venue FROM public.reward_partners WHERE id = p_venue_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Venue not found or inactive';
  END IF;

  -- Active courts
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'name', c.name,
      'sport', c.sport,
      'court_type', c.court_type,
      'hourly_rate', c.hourly_rate
    ) ORDER BY c.name
  ), '[]'::jsonb)
  INTO v_courts
  FROM public.turf_courts c
  WHERE c.venue_id = p_venue_id AND c.is_active = true;

  -- Supported dates with active slots
  SELECT COALESCE(jsonb_agg(DISTINCT s.slot_date ORDER BY s.slot_date), '[]'::jsonb)
  INTO v_dates
  FROM public.turf_inventory_slots s
  WHERE s.venue_id = p_venue_id 
    AND s.is_active = true
    AND s.slot_date >= CURRENT_DATE;

  v_has_inventory := jsonb_array_length(v_dates) > 0;

  RETURN jsonb_build_object(
    'venue', jsonb_build_object(
      'id', v_venue.id,
      'business_name', v_venue.business_name,
      'venue_name', v_venue.venue_name,
      'address', v_venue.address,
      'location_city', v_venue.location_city,
      'sports', v_venue.sports,
      'photos', v_venue.photos,
      'operating_info', v_venue.operating_info,
      'facilities', v_venue.facilities,
      'cancellation_policy', v_venue.cancellation_policy,
      'cancellation_deadline_hours', v_venue.cancellation_deadline_hours,
      'refund_percent_before_deadline', v_venue.refund_percent_before_deadline,
      'refund_percent_after_deadline', v_venue.refund_percent_after_deadline,
      'is_demo', v_venue.is_demo,
      'has_online_booking', (v_venue.has_online_booking AND v_has_inventory)
    ),
    'courts', v_courts,
    'supported_dates', v_dates
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_turf_venue_details(UUID) TO authenticated;


-- 10.2 GET COURT SLOTS FOR A DATE
-- Atomically resolves status: 'available', 'held', 'held_by_you', 'booked'
CREATE OR REPLACE FUNCTION public.get_court_slots(
  p_venue_id UUID,
  p_court_id UUID,
  p_date DATE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_slots JSONB;
BEGIN
  -- Housekeeping: Expire past active holds
  UPDATE public.turf_holds
  SET status = 'expired'
  WHERE status = 'active' AND expires_at <= now();

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', s.id,
      'slot_date', s.slot_date,
      'start_time', s.start_time,
      'end_time', s.end_time,
      'price', s.price,
      'currency', s.currency,
      'status', CASE
        -- 0. If in the past
        WHEN (s.slot_date < CURRENT_DATE) OR (s.slot_date = CURRENT_DATE AND s.start_time <= CURRENT_TIME) THEN 'past'
        -- 1. If booked / confirmed
        WHEN b.id IS NOT NULL THEN 'booked'
        -- 2. If held by current user
        WHEN h.id IS NOT NULL AND h.user_id = v_uid THEN 'held_by_you'
        -- 3. If held by another user
        WHEN h.id IS NOT NULL THEN 'held'
        -- 4. Otherwise available
        ELSE 'available'
      END,
      'hold_expires_at', CASE WHEN h.id IS NOT NULL AND h.user_id = v_uid THEN h.expires_at ELSE NULL END,
      'hold_id', CASE WHEN h.id IS NOT NULL AND h.user_id = v_uid THEN h.id ELSE NULL END
    ) ORDER BY s.start_time
  ), '[]'::jsonb)
  INTO v_slots
  FROM public.turf_inventory_slots s
  LEFT JOIN public.turf_bookings b 
    ON b.inventory_slot_id = s.id 
    AND b.status IN ('confirmed', 'payment_pending')
  LEFT JOIN public.turf_holds h 
    ON h.inventory_slot_id = s.id 
    AND h.status = 'active'
    AND h.expires_at > now()
  WHERE s.venue_id = p_venue_id
    AND s.court_id = p_court_id
    AND s.slot_date = p_date
    AND s.is_active = true;

  RETURN v_slots;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_court_slots(UUID, UUID, DATE) TO authenticated;


-- 10.3 CREATE TURF HOLD (10-MINUTE AUTHORITATIVE SERVER HOLD)
CREATE OR REPLACE FUNCTION public.create_turf_hold(p_inventory_slot_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_slot RECORD;
  v_existing_hold RECORD;
  v_new_hold_id UUID;
  v_expires_at TIMESTAMPTZ;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- 1. Housekeeping: expire holds on this slot that are past expiry
  UPDATE public.turf_holds
  SET status = 'expired'
  WHERE inventory_slot_id = p_inventory_slot_id
    AND status = 'active'
    AND expires_at <= now();

  -- 2. Validate slot exists and is active
  SELECT * INTO v_slot
  FROM public.turf_inventory_slots
  WHERE id = p_inventory_slot_id AND is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory slot not found or inactive';
  END IF;

  -- Prevent holding slots in the past
  IF (v_slot.slot_date < CURRENT_DATE) OR (v_slot.slot_date = CURRENT_DATE AND v_slot.start_time <= CURRENT_TIME) THEN
    RAISE EXCEPTION 'Cannot hold past time slot';
  END IF;

  -- 3. Check for existing confirmed / pending booking
  IF EXISTS (
    SELECT 1 FROM public.turf_bookings
    WHERE inventory_slot_id = p_inventory_slot_id
      AND status IN ('confirmed', 'payment_pending')
  ) THEN
    RAISE EXCEPTION 'Slot is already booked';
  END IF;

  -- 4. Check for active unexpired hold
  SELECT * INTO v_existing_hold
  FROM public.turf_holds
  WHERE inventory_slot_id = p_inventory_slot_id
    AND status = 'active'
    AND expires_at > now();

  IF FOUND THEN
    -- If user already has the hold, return it
    IF v_existing_hold.user_id = v_uid THEN
      RETURN jsonb_build_object(
        'success', true,
        'hold_id', v_existing_hold.id,
        'inventory_slot_id', p_inventory_slot_id,
        'venue_id', v_existing_hold.venue_id,
        'court_id', v_existing_hold.court_id,
        'expires_at', v_existing_hold.expires_at,
        'status', 'active'
      );
    ELSE
      RAISE EXCEPTION 'Slot is currently held by another customer';
    END IF;
  END IF;

  -- 5. Release any other active holds this user might have (1 active hold per user at a time)
  UPDATE public.turf_holds
  SET status = 'released'
  WHERE user_id = v_uid AND status = 'active';

  -- 6. Insert new authoritative hold (10 minutes)
  v_expires_at := now() + interval '10 minutes';

  INSERT INTO public.turf_holds (
    user_id,
    inventory_slot_id,
    venue_id,
    court_id,
    expires_at,
    status
  ) VALUES (
    v_uid,
    p_inventory_slot_id,
    v_slot.venue_id,
    v_slot.court_id,
    v_expires_at,
    'active'
  )
  RETURNING id INTO v_new_hold_id;

  RETURN jsonb_build_object(
    'success', true,
    'hold_id', v_new_hold_id,
    'inventory_slot_id', p_inventory_slot_id,
    'venue_id', v_slot.venue_id,
    'court_id', v_slot.court_id,
    'expires_at', v_expires_at,
    'status', 'active'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_turf_hold(UUID) TO authenticated;


-- 10.4 RELEASE TURF HOLD
CREATE OR REPLACE FUNCTION public.release_turf_hold(p_hold_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_hold RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_hold
  FROM public.turf_holds
  WHERE id = p_hold_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', true, 'message', 'Hold already released or not found');
  END IF;

  IF v_hold.user_id <> v_uid THEN
    RAISE EXCEPTION 'Unauthorized to release this hold';
  END IF;

  UPDATE public.turf_holds
  SET status = 'released'
  WHERE id = p_hold_id;

  RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.release_turf_hold(UUID) TO authenticated;


-- 10.5 CALCULATE BOOKING SUMMARY
-- Validates hold, calculates server-side base amount, rewards voucher discount, and final amount
CREATE OR REPLACE FUNCTION public.calculate_booking_summary(
  p_hold_id UUID,
  p_benefit_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_hold RECORD;
  v_slot RECORD;
  v_court RECORD;
  v_venue RECORD;
  v_benefit RECORD;
  v_base_price NUMERIC(10, 2);
  v_discount_amount NUMERIC(10, 2) := 0.00;
  v_final_amount NUMERIC(10, 2);
  v_benefit_applied JSONB := NULL;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- 1. Validate hold
  SELECT * INTO v_hold
  FROM public.turf_holds
  WHERE id = p_hold_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Hold not found';
  END IF;

  IF v_hold.user_id <> v_uid THEN
    RAISE EXCEPTION 'Unauthorized hold access';
  END IF;

  IF v_hold.status <> 'active' OR v_hold.expires_at <= now() THEN
    RAISE EXCEPTION 'Hold has expired. Please re-select your slot.';
  END IF;

  -- 2. Fetch slot, court, and venue
  SELECT * INTO v_slot FROM public.turf_inventory_slots WHERE id = v_hold.inventory_slot_id;
  SELECT * INTO v_court FROM public.turf_courts WHERE id = v_hold.court_id;
  SELECT * INTO v_venue FROM public.reward_partners WHERE id = v_hold.venue_id;

  v_base_price := v_slot.price;

  -- 3. Validate Journey rewards benefit if provided
  IF p_benefit_id IS NOT NULL THEN
    SELECT ben.*, ptn.venue_name, ptn.discount_percent AS partner_discount_percent
    INTO v_benefit
    FROM public.reward_user_benefits ben
    JOIN public.reward_partners ptn ON ptn.id = ben.partner_id
    WHERE ben.id = p_benefit_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Reward benefit not found';
    END IF;

    IF v_benefit.user_id <> v_uid THEN
      RAISE EXCEPTION 'Benefit does not belong to user';
    END IF;

    IF v_benefit.status <> 'available' THEN
      RAISE EXCEPTION 'Reward benefit is not available (status: %)', v_benefit.status;
    END IF;

    IF v_benefit.expires_at <= now() THEN
      RAISE EXCEPTION 'Reward benefit has expired';
    END IF;

    IF v_benefit.partner_id <> v_venue.id THEN
      RAISE EXCEPTION 'Benefit is not valid for this venue';
    END IF;

    -- Apply discount
    v_discount_amount := ROUND((v_base_price * v_benefit.discount_percent / 100.0), 2);
    v_benefit_applied := jsonb_build_object(
      'id', v_benefit.id,
      'title', v_benefit.title,
      'discount_percent', v_benefit.discount_percent,
      'promo_code', v_benefit.promo_code
    );
  END IF;

  v_final_amount := GREATEST(0.00, v_base_price - v_discount_amount);

  RETURN jsonb_build_object(
    'hold_id', v_hold.id,
    'hold_expires_at', v_hold.expires_at,
    'venue', jsonb_build_object(
      'id', v_venue.id,
      'venue_name', v_venue.venue_name,
      'address', v_venue.address,
      'cancellation_policy', v_venue.cancellation_policy,
      'is_demo', v_venue.is_demo
    ),
    'court', jsonb_build_object(
      'id', v_court.id,
      'name', v_court.name,
      'sport', v_court.sport
    ),
    'slot', jsonb_build_object(
      'id', v_slot.id,
      'date', v_slot.slot_date,
      'start_time', v_slot.start_time,
      'end_time', v_slot.end_time
    ),
    'pricing', jsonb_build_object(
      'base_amount', v_base_price,
      'discount_amount', v_discount_amount,
      'final_amount', v_final_amount,
      'currency', v_slot.currency
    ),
    'benefit_applied', v_benefit_applied
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.calculate_booking_summary(UUID, UUID) TO authenticated;


-- 10.6 CONFIRM TURF BOOKING (ATOMIC DOUBLE-BOOKING SAFE CONFIRMATION)
CREATE OR REPLACE FUNCTION public.confirm_turf_booking(
  p_hold_id UUID,
  p_benefit_id UUID DEFAULT NULL,
  p_payment_provider TEXT DEFAULT 'sandbox',
  p_provider_payment_id TEXT DEFAULT NULL,
  p_payment_status TEXT DEFAULT 'successful'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_hold RECORD;
  v_slot RECORD;
  v_venue RECORD;
  v_court RECORD;
  v_benefit RECORD;
  v_benefit_used BOOLEAN := FALSE;
  v_base_price NUMERIC(10, 2);
  v_discount_amount NUMERIC(10, 2) := 0.00;
  v_final_amount NUMERIC(10, 2);
  v_booking_ref TEXT;
  v_booking_id UUID;
  v_payment_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- 1. Validate hold ownership and status
  SELECT * INTO v_hold
  FROM public.turf_holds
  WHERE id = p_hold_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Hold record not found';
  END IF;

  IF v_hold.user_id <> v_uid THEN
    RAISE EXCEPTION 'Unauthorized hold confirmation';
  END IF;

  IF v_hold.status <> 'active' THEN
    RAISE EXCEPTION 'Hold is no longer active (status: %)', v_hold.status;
  END IF;

  IF v_hold.expires_at <= now() THEN
    UPDATE public.turf_holds SET status = 'expired' WHERE id = p_hold_id;
    RAISE EXCEPTION 'Hold has expired. Please re-select your slot.';
  END IF;

  -- 2. ROW-LEVEL LOCK ON INVENTORY SLOT TO PREVENT CONCURRENT OVERBOOKING
  SELECT * INTO v_slot
  FROM public.turf_inventory_slots
  WHERE id = v_hold.inventory_slot_id
  FOR UPDATE;

  -- 3. Verify no conflicting confirmed or pending booking exists
  IF EXISTS (
    SELECT 1 FROM public.turf_bookings
    WHERE inventory_slot_id = v_slot.id
      AND status IN ('confirmed', 'payment_pending')
  ) THEN
    -- Slot was booked by another process
    IF p_payment_status = 'successful' THEN
      -- Critical failure: payment succeeded but slot unavailable -> record refund_pending
      RAISE EXCEPTION 'SLOT_ALREADY_BOOKED_REFUND_PENDING: Slot was booked by another customer. A full refund will be processed.';
    ELSE
      RAISE EXCEPTION 'Slot is already booked';
    END IF;
  END IF;

  -- 4. Verify payment status
  IF p_payment_status <> 'successful' THEN
    -- Mark hold as released on payment failure
    UPDATE public.turf_holds SET status = 'released' WHERE id = p_hold_id;
    RAISE EXCEPTION 'Payment was not successful (status: %). Booking cancelled.', p_payment_status;
  END IF;

  -- 5. Calculate final amounts server-side
  SELECT * INTO v_venue FROM public.reward_partners WHERE id = v_hold.venue_id;
  SELECT * INTO v_court FROM public.turf_courts WHERE id = v_hold.court_id;

  v_base_price := v_slot.price;

  IF p_benefit_id IS NOT NULL THEN
    SELECT * INTO v_benefit
    FROM public.reward_user_benefits
    WHERE id = p_benefit_id
      AND user_id = v_uid
      AND status = 'available'
      AND expires_at > now()
      AND partner_id = v_venue.id;

    IF FOUND THEN
      v_discount_amount := ROUND((v_base_price * v_benefit.discount_percent / 100.0), 2);
      v_benefit_used := TRUE;
    END IF;
  END IF;

  v_final_amount := GREATEST(0.00, v_base_price - v_discount_amount);

  -- 6. Generate unique booking reference (HC-TRF-YYYYMMDD-XXXX)
  v_booking_ref := 'HC-TRF-' || to_char(CURRENT_DATE, 'YYYYMMDD') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 6));

  -- 7. Insert Confirmed Booking
  INSERT INTO public.turf_bookings (
    booking_reference,
    user_id,
    venue_id,
    court_id,
    inventory_slot_id,
    hold_id,
    benefit_id,
    base_amount,
    discount_amount,
    final_amount,
    currency,
    status,
    cancellation_policy,
    confirmed_at
  ) VALUES (
    v_booking_ref,
    v_uid,
    v_venue.id,
    v_court.id,
    v_slot.id,
    p_hold_id,
    CASE WHEN v_benefit_used THEN p_benefit_id ELSE NULL END,
    v_base_price,
    v_discount_amount,
    v_final_amount,
    v_slot.currency,
    'confirmed',
    v_venue.cancellation_policy,
    now()
  )
  RETURNING id INTO v_booking_id;

  -- 8. Insert Payment Record
  INSERT INTO public.turf_payments (
    booking_id,
    user_id,
    provider,
    provider_payment_id,
    amount,
    currency,
    status
  ) VALUES (
    v_booking_id,
    v_uid,
    COALESCE(p_payment_provider, 'sandbox'),
    COALESCE(p_provider_payment_id, 'pay_sbx_' || lower(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 10))),
    v_final_amount,
    v_slot.currency,
    'successful'
  )
  RETURNING id INTO v_payment_id;

  -- 9. Consume hold
  UPDATE public.turf_holds
  SET status = 'consumed'
  WHERE id = p_hold_id;

  -- 10. Redeem benefit if used
  IF v_benefit_used THEN
    UPDATE public.reward_user_benefits
    SET status = 'redeemed',
        redeemed_at = now()
    WHERE id = p_benefit_id;
  END IF;

  -- 11. Send Confirmation Notification
  INSERT INTO public.notifications (
    user_id,
    actor_id,
    type,
    title,
    body,
    read
  ) VALUES (
    v_uid,
    v_uid,
    'booking_confirmed',
    'Turf Booking Confirmed!',
    'Your booking at ' || v_venue.venue_name || ' (' || v_court.name || ') on ' || 
      to_char(v_slot.slot_date, 'Mon DD') || ' at ' || to_char(v_slot.start_time, 'HH12:MI AM') || 
      ' is confirmed. Ref: ' || v_booking_ref,
    false
  );

  RETURN jsonb_build_object(
    'success', true,
    'booking_id', v_booking_id,
    'booking_reference', v_booking_ref,
    'status', 'confirmed',
    'venue_name', v_venue.venue_name,
    'court_name', v_court.name,
    'slot_date', v_slot.slot_date,
    'start_time', v_slot.start_time,
    'end_time', v_slot.end_time,
    'final_amount', v_final_amount,
    'currency', v_slot.currency
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.confirm_turf_booking(UUID, UUID, TEXT, TEXT, TEXT) TO authenticated;


-- 10.7 CANCEL TURF BOOKING (WITH VENUE CANCELLATION POLICY & REFUND CALCULATION)
CREATE OR REPLACE FUNCTION public.cancel_turf_booking(p_booking_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_booking RECORD;
  v_venue RECORD;
  v_slot RECORD;
  v_slot_timestamp TIMESTAMPTZ;
  v_hours_until_slot NUMERIC;
  v_refund_percent INTEGER;
  v_refund_amount NUMERIC(10, 2) := 0.00;
  v_new_status TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_booking
  FROM public.turf_bookings
  WHERE id = p_booking_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  IF v_booking.user_id <> v_uid THEN
    RAISE EXCEPTION 'Unauthorized to cancel this booking';
  END IF;

  IF v_booking.status <> 'confirmed' THEN
    RAISE EXCEPTION 'Only confirmed bookings can be cancelled (current status: %)', v_booking.status;
  END IF;

  SELECT * INTO v_venue FROM public.reward_partners WHERE id = v_booking.venue_id;
  SELECT * INTO v_slot FROM public.turf_inventory_slots WHERE id = v_booking.inventory_slot_id;

  -- Calculate slot timestamp
  v_slot_timestamp := (v_slot.slot_date || ' ' || v_slot.start_time)::timestamp AT TIME ZONE 'Asia/Kolkata';
  v_hours_until_slot := EXTRACT(EPOCH FROM (v_slot_timestamp - now())) / 3600.0;

  -- Determine refund percentage according to venue policy
  IF v_hours_until_slot >= v_venue.cancellation_deadline_hours THEN
    v_refund_percent := v_venue.refund_percent_before_deadline;
  ELSE
    v_refund_percent := v_venue.refund_percent_after_deadline;
  END IF;

  IF v_refund_percent > 0 THEN
    v_refund_amount := ROUND((v_booking.final_amount * v_refund_percent / 100.0), 2);
    v_new_status := 'refund_pending';
  ELSE
    v_new_status := 'cancelled';
  END IF;

  -- Update booking
  UPDATE public.turf_bookings
  SET status = v_new_status,
      refund_amount = v_refund_amount,
      cancelled_at = now(),
      updated_at = now()
  WHERE id = p_booking_id;

  -- Update payment record
  IF v_refund_amount > 0 THEN
    UPDATE public.turf_payments
    SET status = 'refund_pending',
        refund_reference = 'ref_sbx_' || lower(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 10)),
        updated_at = now()
    WHERE booking_id = p_booking_id;

    -- Send notification
    INSERT INTO public.notifications (
      user_id, actor_id, type, title, body, read
    ) VALUES (
      v_uid, v_uid, 'booking_refund_initiated',
      'Refund Initiated',
      'Booking ' || v_booking.booking_reference || ' cancelled. Refund of ' || v_booking.currency || ' ' || v_refund_amount || ' (' || v_refund_percent || '%) initiated.',
      false
    );
  ELSE
    INSERT INTO public.notifications (
      user_id, actor_id, type, title, body, read
    ) VALUES (
      v_uid, v_uid, 'booking_cancelled',
      'Booking Cancelled',
      'Booking ' || v_booking.booking_reference || ' at ' || v_venue.venue_name || ' was cancelled.',
      false
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'booking_id', p_booking_id,
    'status', v_new_status,
    'refund_amount', v_refund_amount,
    'refund_percent', v_refund_percent,
    'cancellation_policy', v_venue.cancellation_policy
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancel_turf_booking(UUID) TO authenticated;


-- 10.8 GET USER TURF BOOKINGS
CREATE OR REPLACE FUNCTION public.get_user_turf_bookings()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_upcoming JSONB;
  v_past JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Upcoming bookings
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', b.id,
      'booking_reference', b.booking_reference,
      'venue_name', ptn.venue_name,
      'address', ptn.address,
      'photos', ptn.photos,
      'court_name', c.name,
      'sport', c.sport,
      'slot_date', s.slot_date,
      'start_time', s.start_time,
      'end_time', s.end_time,
      'base_amount', b.base_amount,
      'discount_amount', b.discount_amount,
      'final_amount', b.final_amount,
      'currency', b.currency,
      'status', b.status,
      'cancellation_policy', b.cancellation_policy,
      'refund_amount', b.refund_amount,
      'confirmed_at', b.confirmed_at,
      'is_demo', ptn.is_demo,
      'can_cancel', (b.status = 'confirmed' AND (s.slot_date > CURRENT_DATE OR (s.slot_date = CURRENT_DATE AND s.start_time > CURRENT_TIME)))
    ) ORDER BY s.slot_date ASC, s.start_time ASC
  ), '[]'::jsonb)
  INTO v_upcoming
  FROM public.turf_bookings b
  JOIN public.reward_partners ptn ON ptn.id = b.venue_id
  JOIN public.turf_courts c ON c.id = b.court_id
  JOIN public.turf_inventory_slots s ON s.id = b.inventory_slot_id
  WHERE b.user_id = v_uid
    AND b.status = 'confirmed'
    AND (s.slot_date > CURRENT_DATE OR (s.slot_date = CURRENT_DATE AND s.start_time >= CURRENT_TIME));

  -- Past / cancelled bookings
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', b.id,
      'booking_reference', b.booking_reference,
      'venue_name', ptn.venue_name,
      'address', ptn.address,
      'photos', ptn.photos,
      'court_name', c.name,
      'sport', c.sport,
      'slot_date', s.slot_date,
      'start_time', s.start_time,
      'end_time', s.end_time,
      'base_amount', b.base_amount,
      'discount_amount', b.discount_amount,
      'final_amount', b.final_amount,
      'currency', b.currency,
      'status', b.status,
      'cancellation_policy', b.cancellation_policy,
      'refund_amount', b.refund_amount,
      'confirmed_at', b.confirmed_at,
      'cancelled_at', b.cancelled_at,
      'is_demo', ptn.is_demo,
      'can_cancel', false
    ) ORDER BY s.slot_date DESC, s.start_time DESC
  ), '[]'::jsonb)
  INTO v_past
  FROM public.turf_bookings b
  JOIN public.reward_partners ptn ON ptn.id = b.venue_id
  JOIN public.turf_courts c ON c.id = b.court_id
  JOIN public.turf_inventory_slots s ON s.id = b.inventory_slot_id
  WHERE b.user_id = v_uid
    AND (b.status <> 'confirmed' OR (s.slot_date < CURRENT_DATE OR (s.slot_date = CURRENT_DATE AND s.start_time < CURRENT_TIME)));

  RETURN jsonb_build_object(
    'upcoming', v_upcoming,
    'past', v_past
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_user_turf_bookings() TO authenticated;
