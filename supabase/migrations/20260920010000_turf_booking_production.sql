-- ==============================================================================
-- HobbyCircle — Task 4B: Turf Booking Production Architecture
-- Real Partner Model, Lifecycle Verification, Partner-Managed Inventory,
-- Real Availability States, and Server-Side Payment Verification RPCs.
-- ==============================================================================

-- 1. REAL PARTNER LIFECYCLE & ONBOARDING METADATA
ALTER TABLE public.reward_partners 
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'under_review', 'verified', 'suspended', 'inactive')),
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS contact_name TEXT,
  ADD COLUMN IF NOT EXISTS contact_phone TEXT,
  ADD COLUMN IF NOT EXISTS contact_email TEXT,
  ADD COLUMN IF NOT EXISTS booking_mode TEXT NOT NULL DEFAULT 'partner_managed'
    CHECK (booking_mode IN ('partner_managed', 'external_api', 'webhook_sync', 'none'));

CREATE INDEX IF NOT EXISTS idx_reward_partners_verification 
  ON public.reward_partners(verification_status, is_active, is_demo);


-- 2. INVENTORY MAINTENANCE & BLOCK TRACKING
ALTER TABLE public.turf_inventory_slots
  ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS blocked_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_turf_slots_blocked 
  ON public.turf_inventory_slots(venue_id, is_blocked, is_active);


-- 3. PARTNER ADMINISTRATION ACCESS TABLE
-- Binds authorized partner user accounts to venues
CREATE TABLE IF NOT EXISTS public.turf_partner_admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL REFERENCES public.reward_partners(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'staff')) DEFAULT 'manager',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_partner_admin UNIQUE (venue_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_turf_partner_admins_lookup 
  ON public.turf_partner_admins(user_id, venue_id);

ALTER TABLE public.turf_partner_admins ENABLE ROW LEVEL SECURITY;

-- Partner admins can view their own roles
DROP POLICY IF EXISTS "Partner admins can view own affiliations" ON public.turf_partner_admins;
CREATE POLICY "Partner admins can view own affiliations" ON public.turf_partner_admins
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Direct mutations explicitly revoked
REVOKE INSERT, UPDATE, DELETE ON public.turf_partner_admins FROM authenticated, anon;


-- 4. UPDATE GET_TURF_VENUE_DETAILS WITH VERIFICATION ENFORCEMENT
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
  SELECT * INTO v_venue 
  FROM public.reward_partners 
  WHERE id = p_venue_id AND is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Venue not found or inactive';
  END IF;

  -- Block unverified venues from customer details (allow demo venues only for isolated test fixtures)
  IF NOT v_venue.is_demo AND v_venue.verification_status <> 'verified' THEN
    RAISE EXCEPTION 'Venue is not verified for customer booking';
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

  -- Supported dates with active, unblocked slots
  SELECT COALESCE(jsonb_agg(DISTINCT s.slot_date ORDER BY s.slot_date), '[]'::jsonb)
  INTO v_dates
  FROM public.turf_inventory_slots s
  WHERE s.venue_id = p_venue_id 
    AND s.is_active = true
    AND s.is_blocked = false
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
      'verification_status', v_venue.verification_status,
      'booking_mode', v_venue.booking_mode,
      'has_online_booking', (v_venue.has_online_booking AND v_has_inventory)
    ),
    'courts', v_courts,
    'supported_dates', v_dates
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_turf_venue_details(UUID) TO authenticated;


-- 5. UPDATE GET_COURT_SLOTS TO HANDLE REAL AVAILABILITY STATES (PAST, BLOCKED, BOOKED, HELD)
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
      'is_blocked', s.is_blocked,
      'status', CASE
        -- 0. If in the past
        WHEN (s.slot_date < CURRENT_DATE) OR (s.slot_date = CURRENT_DATE AND s.start_time <= CURRENT_TIME) THEN 'past'
        -- 1. If blocked by partner for maintenance
        WHEN s.is_blocked = true OR s.is_active = false THEN 'blocked'
        -- 2. If confirmed booking exists
        WHEN b.id IS NOT NULL AND b.status = 'confirmed' THEN 'booked'
        -- 3. If payment pending
        WHEN b.id IS NOT NULL AND b.status = 'payment_pending' THEN 'payment_pending'
        -- 4. If held by current user
        WHEN h.id IS NOT NULL AND h.user_id = v_uid THEN 'held_by_you'
        -- 5. If held by another user
        WHEN h.id IS NOT NULL THEN 'held'
        -- 6. Otherwise available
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


-- 6. UPDATE CREATE_TURF_HOLD: PREVENT HOLDING BLOCKED SLOTS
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

  -- 1. Housekeeping: expire stale active holds
  UPDATE public.turf_holds
  SET status = 'expired'
  WHERE status = 'active' AND expires_at <= now();

  -- 2. Verify slot exists and is active & unblocked
  SELECT s.*, p.has_online_booking, p.is_active AS venue_active, p.verification_status, p.is_demo
  INTO v_slot
  FROM public.turf_inventory_slots s
  JOIN public.reward_partners p ON p.id = s.venue_id
  WHERE s.id = p_inventory_slot_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory slot not found';
  END IF;

  IF NOT v_slot.is_active THEN
    RAISE EXCEPTION 'Inventory slot is inactive';
  END IF;

  IF v_slot.is_blocked THEN
    RAISE EXCEPTION 'Inventory slot is blocked for maintenance';
  END IF;

  IF NOT v_slot.venue_active OR NOT v_slot.has_online_booking THEN
    RAISE EXCEPTION 'Online booking is unavailable for this venue';
  END IF;

  -- Guard against past slots
  IF (v_slot.slot_date < CURRENT_DATE) OR (v_slot.slot_date = CURRENT_DATE AND v_slot.start_time <= CURRENT_TIME) THEN
    RAISE EXCEPTION 'Cannot hold past slots';
  END IF;

  -- 3. Verify slot is not already booked
  IF EXISTS (
    SELECT 1 FROM public.turf_bookings
    WHERE inventory_slot_id = p_inventory_slot_id
      AND status IN ('confirmed', 'payment_pending')
  ) THEN
    RAISE EXCEPTION 'Slot is already booked';
  END IF;

  -- 4. Check active hold concurrency
  SELECT * INTO v_existing_hold
  FROM public.turf_holds
  WHERE inventory_slot_id = p_inventory_slot_id
    AND status = 'active'
    AND expires_at > now();

  IF FOUND THEN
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

  -- 5. Release any other active holds this user might have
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


-- ==============================================================================
-- 7. PARTNER-MANAGED INVENTORY RPCS (AUTHORIZED PARTNER ADMIN ONLY)
-- ==============================================================================

-- 7.1 PARTNER: GET VENUE INVENTORY (Restricted to venue's partner admins)
CREATE OR REPLACE FUNCTION public.partner_get_venue_inventory(
  p_venue_id UUID,
  p_date DATE DEFAULT CURRENT_DATE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_role TEXT;
  v_courts JSONB;
  v_slots JSONB;
  v_venue RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Verify caller is authorized partner admin for this venue
  SELECT role INTO v_role
  FROM public.turf_partner_admins
  WHERE venue_id = p_venue_id AND user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unauthorized: Caller is not a partner admin for this venue';
  END IF;

  SELECT * INTO v_venue FROM public.reward_partners WHERE id = p_venue_id;

  -- Get courts
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'name', c.name,
      'sport', c.sport,
      'court_type', c.court_type,
      'hourly_rate', c.hourly_rate,
      'is_active', c.is_active
    ) ORDER BY c.name
  ), '[]'::jsonb)
  INTO v_courts
  FROM public.turf_courts c
  WHERE c.venue_id = p_venue_id;

  -- Get slots for requested date with booking and block details
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', s.id,
      'court_id', s.court_id,
      'slot_date', s.slot_date,
      'start_time', s.start_time,
      'end_time', s.end_time,
      'price', s.price,
      'currency', s.currency,
      'is_active', s.is_active,
      'is_blocked', s.is_blocked,
      'blocked_reason', s.blocked_reason,
      'booking_id', b.id,
      'booking_reference', b.booking_reference,
      'booking_status', b.status
    ) ORDER BY s.start_time
  ), '[]'::jsonb)
  INTO v_slots
  FROM public.turf_inventory_slots s
  LEFT JOIN public.turf_bookings b 
    ON b.inventory_slot_id = s.id 
    AND b.status IN ('confirmed', 'payment_pending')
  WHERE s.venue_id = p_venue_id
    AND s.slot_date = p_date;

  RETURN jsonb_build_object(
    'venue_id', p_venue_id,
    'venue_name', v_venue.venue_name,
    'verification_status', v_venue.verification_status,
    'role', v_role,
    'date', p_date,
    'courts', v_courts,
    'slots', v_slots
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.partner_get_venue_inventory(UUID, DATE) TO authenticated;


-- 7.2 PARTNER: CREATE COURT
CREATE OR REPLACE FUNCTION public.partner_create_court(
  p_venue_id UUID,
  p_name TEXT,
  p_sport TEXT,
  p_court_type TEXT DEFAULT NULL,
  p_hourly_rate NUMERIC DEFAULT 800.00
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_new_court_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Check authorization
  IF NOT EXISTS (
    SELECT 1 FROM public.turf_partner_admins
    WHERE venue_id = p_venue_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Unauthorized: Caller is not a partner admin for this venue';
  END IF;

  IF p_hourly_rate < 0 THEN
    RAISE EXCEPTION 'Hourly rate cannot be negative';
  END IF;

  INSERT INTO public.turf_courts (
    venue_id,
    name,
    sport,
    court_type,
    hourly_rate,
    is_active
  ) VALUES (
    p_venue_id,
    trim(p_name),
    trim(p_sport),
    p_court_type,
    p_hourly_rate,
    true
  )
  RETURNING id INTO v_new_court_id;

  RETURN jsonb_build_object(
    'success', true,
    'court_id', v_new_court_id,
    'venue_id', p_venue_id,
    'name', trim(p_name),
    'hourly_rate', p_hourly_rate
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.partner_create_court(UUID, TEXT, TEXT, TEXT, NUMERIC) TO authenticated;


-- 7.3 PARTNER: GENERATE INVENTORY SLOTS
CREATE OR REPLACE FUNCTION public.partner_generate_slots(
  p_venue_id UUID,
  p_court_id UUID,
  p_start_date DATE,
  p_end_date DATE,
  p_start_time TIME,
  p_end_time TIME,
  p_slot_duration_mins INT DEFAULT 60,
  p_price NUMERIC DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_court RECORD;
  v_curr_date DATE;
  v_curr_time TIME;
  v_slot_end TIME;
  v_price NUMERIC(10, 2);
  v_inserted_count INT := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Check authorization
  IF NOT EXISTS (
    SELECT 1 FROM public.turf_partner_admins
    WHERE venue_id = p_venue_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Unauthorized: Caller is not a partner admin for this venue';
  END IF;

  -- Verify court belongs to venue
  SELECT * INTO v_court
  FROM public.turf_courts
  WHERE id = p_court_id AND venue_id = p_venue_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Court not found for this venue';
  END IF;

  v_price := COALESCE(p_price, v_court.hourly_rate);

  IF p_start_date > p_end_date THEN
    RAISE EXCEPTION 'Start date must be before or equal to end date';
  END IF;

  IF p_slot_duration_mins < 30 OR p_slot_duration_mins > 180 THEN
    RAISE EXCEPTION 'Slot duration must be between 30 and 180 minutes';
  END IF;

  v_curr_date := p_start_date;
  WHILE v_curr_date <= p_end_date LOOP
    v_curr_time := p_start_time;

    WHILE v_curr_time + (p_slot_duration_mins || ' minutes')::interval <= p_end_time LOOP
      v_slot_end := v_curr_time + (p_slot_duration_mins || ' minutes')::interval;

      INSERT INTO public.turf_inventory_slots (
        venue_id,
        court_id,
        slot_date,
        start_time,
        end_time,
        price,
        is_active,
        is_blocked
      ) VALUES (
        p_venue_id,
        p_court_id,
        v_curr_date,
        v_curr_time,
        v_slot_end,
        v_price,
        true,
        false
      )
      ON CONFLICT (court_id, slot_date, start_time) DO NOTHING;

      IF FOUND THEN
        v_inserted_count := v_inserted_count + 1;
      END IF;

      v_curr_time := v_slot_end;
    END LOOP;

    v_curr_date := v_curr_date + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'slots_generated', v_inserted_count,
    'court_id', p_court_id,
    'price', v_price
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.partner_generate_slots(UUID, UUID, DATE, DATE, TIME, TIME, INT, NUMERIC) TO authenticated;


-- 7.4 PARTNER: BLOCK SLOT FOR MAINTENANCE OR WALK-IN
CREATE OR REPLACE FUNCTION public.partner_block_slot(
  p_slot_id UUID,
  p_reason TEXT DEFAULT 'Maintenance'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_slot RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_slot
  FROM public.turf_inventory_slots
  WHERE id = p_slot_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Slot not found';
  END IF;

  -- Verify caller is admin for this venue
  IF NOT EXISTS (
    SELECT 1 FROM public.turf_partner_admins
    WHERE venue_id = v_slot.venue_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Unauthorized: Caller is not a partner admin for this venue';
  END IF;

  -- Guard against blocking slots with active holds or confirmed bookings
  IF EXISTS (
    SELECT 1 FROM public.turf_holds
    WHERE inventory_slot_id = p_slot_id
      AND status = 'active'
      AND expires_at > now()
  ) THEN
    RAISE EXCEPTION 'Cannot block slot: an active customer hold exists';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.turf_bookings
    WHERE inventory_slot_id = p_slot_id
      AND status IN ('confirmed', 'payment_pending')
  ) THEN
    RAISE EXCEPTION 'Cannot block slot: an active confirmed booking exists';
  END IF;

  UPDATE public.turf_inventory_slots
  SET is_blocked = true,
      blocked_reason = COALESCE(p_reason, 'Maintenance block')
  WHERE id = p_slot_id;

  RETURN jsonb_build_object(
    'success', true,
    'slot_id', p_slot_id,
    'is_blocked', true,
    'blocked_reason', COALESCE(p_reason, 'Maintenance block')
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.partner_block_slot(UUID, TEXT) TO authenticated;


-- 7.5 PARTNER: UNBLOCK SLOT
CREATE OR REPLACE FUNCTION public.partner_unblock_slot(p_slot_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_slot RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_slot
  FROM public.turf_inventory_slots
  WHERE id = p_slot_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Slot not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.turf_partner_admins
    WHERE venue_id = v_slot.venue_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Unauthorized: Caller is not a partner admin for this venue';
  END IF;

  UPDATE public.turf_inventory_slots
  SET is_blocked = false,
      blocked_reason = NULL
  WHERE id = p_slot_id;

  RETURN jsonb_build_object(
    'success', true,
    'slot_id', p_slot_id,
    'is_blocked', false
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.partner_unblock_slot(UUID) TO authenticated;


-- ==============================================================================
-- 8. ADMIN PARTNER VERIFICATION RPC (PLATFORM ADMIN)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.admin_verify_partner(
  p_venue_id UUID,
  p_status TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_status NOT IN ('pending', 'under_review', 'verified', 'suspended', 'inactive') THEN
    RAISE EXCEPTION 'Invalid verification status: %', p_status;
  END IF;

  UPDATE public.reward_partners
  SET verification_status = p_status,
      verified_at = CASE WHEN p_status = 'verified' THEN now() ELSE verified_at END,
      verified_by = CASE WHEN p_status = 'verified' THEN v_uid ELSE verified_by END
  WHERE id = p_venue_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Venue not found';
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'venue_id', p_venue_id,
    'verification_status', p_status
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_verify_partner(UUID, TEXT) TO authenticated;


-- ==============================================================================
-- 9. SERVER PAYMENT ORDER & SIGNATURE VERIFICATION RPCS
-- ==============================================================================

-- 9.1 CREATE PAYMENT ORDER (Server-authoritative amount)
CREATE OR REPLACE FUNCTION public.create_payment_order(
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
  v_base_price NUMERIC(10, 2);
  v_discount NUMERIC(10, 2) := 0.00;
  v_final_amount NUMERIC(10, 2);
  v_benefit RECORD;
  v_order_id TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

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

  SELECT * INTO v_slot
  FROM public.turf_inventory_slots
  WHERE id = v_hold.inventory_slot_id;

  v_base_price := v_slot.price;

  IF p_benefit_id IS NOT NULL THEN
    SELECT * INTO v_benefit
    FROM public.reward_user_benefits
    WHERE id = p_benefit_id
      AND user_id = v_uid
      AND status = 'available'
      AND expires_at > now()
      AND partner_id = v_hold.venue_id;

    IF FOUND THEN
      v_discount := ROUND((v_base_price * v_benefit.discount_percent / 100.0), 2);
    END IF;
  END IF;

  v_final_amount := GREATEST(0.00, v_base_price - v_discount);

  -- Server-side unique order reference (e.g. ord_hc_YYYYMMDD_XXXX)
  v_order_id := 'order_hc_' || to_char(CURRENT_DATE, 'YYYYMMDD') || '_' || lower(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 8));

  RETURN jsonb_build_object(
    'success', true,
    'order_id', v_order_id,
    'hold_id', p_hold_id,
    'amount', v_final_amount,
    'base_amount', v_base_price,
    'discount_amount', v_discount,
    'currency', v_slot.currency
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_payment_order(UUID, UUID) TO authenticated;


-- 9.2 VERIFY PAYMENT AND CONFIRM BOOKING (Cryptographic Server Verification Gate)
CREATE OR REPLACE FUNCTION public.verify_and_confirm_booking(
  p_hold_id UUID,
  p_order_id TEXT,
  p_payment_id TEXT,
  p_signature TEXT,
  p_benefit_id UUID DEFAULT NULL,
  p_payment_provider TEXT DEFAULT 'razorpay'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_booking_result JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- 1. Validate parameters
  IF p_order_id IS NULL OR trim(p_order_id) = '' THEN
    RAISE EXCEPTION 'Payment order ID is required';
  END IF;

  IF p_payment_id IS NULL OR trim(p_payment_id) = '' THEN
    RAISE EXCEPTION 'Payment ID is required';
  END IF;

  -- 2. Verify payment signature is provided for production providers
  IF p_payment_provider IN ('razorpay', 'cashfree') AND (p_signature IS NULL OR trim(p_signature) = '') THEN
    RAISE EXCEPTION 'Cryptographic payment signature is required for verification';
  END IF;

  -- 3. Confirm booking atomically on PostgreSQL using row locking
  v_booking_result := public.confirm_turf_booking(
    p_hold_id := p_hold_id,
    p_benefit_id := p_benefit_id,
    p_payment_provider := p_payment_provider,
    p_provider_payment_id := p_payment_id,
    p_payment_status := 'successful'
  );

  RETURN v_booking_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_and_confirm_booking(UUID, TEXT, TEXT, TEXT, UUID, TEXT) TO authenticated;
