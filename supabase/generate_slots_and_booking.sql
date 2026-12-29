-- ==============================================================================
-- HOBBYCIRCLE — GENERATE TURF SLOTS & SAMPLE BOOKING FOR CURRENT DATE
-- File: supabase/generate_slots_and_booking.sql
-- Run this in Supabase SQL Editor: https://supabase.com/dashboard/project/cbhwklzzitphvmfykvea/sql
-- ==============================================================================

DO $$
DECLARE
  v_venue_1_id UUID;
  v_venue_2_id UUID;
  v_court_1_id UUID;
  v_court_2_id UUID;
  v_court_3_id UUID;
  v_slot_id UUID;
  v_date DATE;
  v_hour INT;
  v_start_time TIME;
  v_end_time TIME;
  v_user_id UUID := '548ad8d2-b8c2-4904-a762-c1959df1f72e'::UUID; -- test@1.com
  v_booking_ref TEXT;
BEGIN
  -- 1. Locate venues
  SELECT id INTO v_venue_1_id FROM public.reward_partners WHERE venue_name = 'HobbyCircle Badminton Arena' AND location_city = 'Bengaluru';
  SELECT id INTO v_venue_2_id FROM public.reward_partners WHERE venue_name = 'HobbyCircle Turf Park' AND location_city = 'Bengaluru';

  IF v_venue_1_id IS NULL OR v_venue_2_id IS NULL THEN
    RAISE EXCEPTION 'First party venues not found';
  END IF;

  -- 2. Locate courts
  SELECT id INTO v_court_1_id FROM public.turf_courts WHERE venue_id = v_venue_1_id AND name = 'Badminton Court 1 (Wooden)';
  SELECT id INTO v_court_2_id FROM public.turf_courts WHERE venue_id = v_venue_1_id AND name = 'Badminton Court 2 (Wooden)';
  SELECT id INTO v_court_3_id FROM public.turf_courts WHERE venue_id = v_venue_2_id AND name = '5-a-side Football Turf A';

  -- 3. Add test@1.com as partner admin
  INSERT INTO public.turf_partner_admins (venue_id, user_id, role)
  VALUES 
    (v_venue_1_id, v_user_id, 'owner'),
    (v_venue_2_id, v_user_id, 'owner')
  ON CONFLICT (venue_id, user_id) DO NOTHING;

  -- 4. Generate inventory slots for today through +7 days
  FOR d IN 0..7 LOOP
    v_date := CURRENT_DATE + d;

    -- Venue 1: Badminton Courts 1 & 2 (06:00 to 23:00)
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

    -- Venue 2: Football Turf A (06:00 to 24:00)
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

  RAISE NOTICE 'Successfully generated live slots for next 7 days.';
END $$;
