-- Migration: 20260907010000_fix_connection_update_rls.sql
-- Description: Fix public.connections UPDATE vulnerability to prevent connection requesters
-- from self-accepting or declining their own requests, while ensuring legitimate connection
-- transitions and removal operations remain fully functional.

-- 1. DROP EXISTING OVERLY PERMISSIVE UPDATE POLICY
DROP POLICY IF EXISTS "Users can update connection status" ON public.connections;

-- 2. CREATE SECURE STATE-TRANSITION-AWARE UPDATE POLICY
-- - For pending requests: only the receiver can update the record (to accept or decline).
-- - For accepted connections: either participant can update (e.g., updating timestamps or disconnecting via update).
-- - Under no circumstances can a connection be reverted back to 'pending'.
CREATE POLICY "Users can update connection status"
  ON public.connections FOR UPDATE
  TO authenticated
  USING (
    -- Permitted rows:
    -- 1. Receiver can update pending requests sent to them
    (auth.uid() = receiver_id AND status = 'pending')
    -- 2. Participants can update already accepted connections
    OR ((auth.uid() = requester_id OR auth.uid() = receiver_id) AND status = 'accepted')
  )
  WITH CHECK (
    -- Permitted new values:
    -- 1. If receiver was responding to pending: new status must be 'accepted' or 'declined'
    (auth.uid() = receiver_id AND status IN ('accepted', 'declined'))
    -- 2. If already accepted: new status must remain 'accepted' or transition to 'declined' (cannot revert to 'pending')
    OR ((auth.uid() = requester_id OR auth.uid() = receiver_id) AND status IN ('accepted', 'declined'))
  );

-- 3. TRIGGER TO PREVENT IMMUTABLE FIELD TAMPERING & ENFORCE STATE TRANSITIONS
-- Guarantees requester_id and receiver_id can never be changed, and guarantees
-- pending requests can only transition to accepted/declined by the actual receiver.
CREATE OR REPLACE FUNCTION public.check_connection_update_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Prevent modifying immutable participant identifiers
  IF NEW.requester_id != OLD.requester_id OR NEW.receiver_id != OLD.receiver_id THEN
    RAISE EXCEPTION 'Cannot modify connection requester or receiver';
  END IF;

  -- Enforce that pending requests can ONLY be transitioned by the receiver
  IF OLD.status = 'pending' AND NEW.status != 'pending' THEN
    IF auth.uid() IS NOT NULL AND auth.uid() != OLD.receiver_id THEN
      RAISE EXCEPTION 'Only the recipient of a connection request can accept or decline it';
    END IF;
  END IF;

  -- Prevent reverting accepted connections back to pending
  IF OLD.status = 'accepted' AND NEW.status = 'pending' THEN
    RAISE EXCEPTION 'Cannot revert an accepted connection to pending';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_connection_update ON public.connections;
CREATE TRIGGER trg_check_connection_update
  BEFORE UPDATE ON public.connections
  FOR EACH ROW
  EXECUTE FUNCTION public.check_connection_update_transition();
