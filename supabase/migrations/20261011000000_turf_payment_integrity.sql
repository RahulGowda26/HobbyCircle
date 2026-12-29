-- ==============================================================================
-- HOBBYCIRCLE — PAYMENT INTEGRITY & SECURE SERVER-SIDE VERIFICATION MIGRATION
-- Migration: 20261011000000_turf_payment_integrity.sql
-- Enforces strict server-side payment verification and prevents unauthorized
-- client-side booking confirmation state transitions.
-- ==============================================================================

-- 1. REVOKE DIRECT CLIENT EXECUTION PERMISSIONS
-- Neither confirm_turf_booking nor verify_and_confirm_booking may be invoked
-- directly by authenticated users or anon clients. They must ONLY be callable
-- by trusted server-side processes (Edge Functions & Webhooks) via service_role.

REVOKE ALL ON FUNCTION public.confirm_turf_booking(UUID, UUID, TEXT, TEXT, TEXT) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_turf_booking(UUID, UUID, TEXT, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.verify_and_confirm_booking(UUID, TEXT, TEXT, TEXT, UUID, TEXT) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_and_confirm_booking(UUID, TEXT, TEXT, TEXT, UUID, TEXT) TO service_role;

-- 2. HARDEN verify_and_confirm_booking RPC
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
  v_hold RECORD;
  v_existing_booking RECORD;
  v_booking_result JSONB;
BEGIN
  -- 1. Validate mandatory payment parameters
  IF p_order_id IS NULL OR trim(p_order_id) = '' THEN
    RAISE EXCEPTION 'Payment order ID is required';
  END IF;

  IF p_payment_id IS NULL OR trim(p_payment_id) = '' THEN
    RAISE EXCEPTION 'Payment ID is required';
  END IF;

  IF p_signature IS NULL OR trim(p_signature) = '' THEN
    RAISE EXCEPTION 'Cryptographic payment signature is required for verification';
  END IF;

  -- 2. Validate hold exists
  SELECT * INTO v_hold
  FROM public.turf_holds
  WHERE id = p_hold_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Hold record not found';
  END IF;

  -- 3. Idempotency Check:
  -- If a booking is already confirmed for this hold or this payment ID, return it idempotently
  SELECT * INTO v_existing_booking
  FROM public.turf_bookings
  WHERE hold_id = p_hold_id
     OR id IN (
       SELECT booking_id FROM public.turf_payments
       WHERE provider_payment_id = p_payment_id
          OR (provider_order_id = p_order_id AND status = 'successful')
     );

  IF FOUND AND v_existing_booking.status = 'confirmed' THEN
    RETURN jsonb_build_object(
      'success', true,
      'booking_id', v_existing_booking.id,
      'booking_reference', v_existing_booking.booking_reference,
      'status', 'confirmed',
      'idempotent', true
    );
  END IF;

  -- 4. Hold status and expiry check
  IF v_hold.status <> 'active' THEN
    RAISE EXCEPTION 'Hold is no longer active (status: %). Booking cannot be confirmed.', v_hold.status;
  END IF;

  IF v_hold.expires_at <= now() THEN
    UPDATE public.turf_holds SET status = 'expired' WHERE id = p_hold_id;
    RAISE EXCEPTION 'Hold has expired. Slot hold timed out before payment verification completed.';
  END IF;

  -- 5. Atomically confirm booking using row locking on slot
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

-- Ensure execute permissions stay restricted to service_role
REVOKE ALL ON FUNCTION public.verify_and_confirm_booking(UUID, TEXT, TEXT, TEXT, UUID, TEXT) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_and_confirm_booking(UUID, TEXT, TEXT, TEXT, UUID, TEXT) TO service_role;

-- 3. CLEAN UP SYNTHETIC TEST BOOKING FROM TEST SCRIPT
DELETE FROM public.turf_payments
WHERE booking_id IN (
  SELECT id FROM public.turf_bookings WHERE booking_reference = 'HC-261011-B1'
);

DELETE FROM public.turf_bookings
WHERE booking_reference = 'HC-261011-B1';
