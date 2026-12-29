-- ==============================================================================
-- HobbyCircle — Task 3: Activity Request-to-Join + Host Approval + Flexible Limits
-- ==============================================================================

-- 1. EXTEND ACTIVITIES SCHEMA
-- Allow NULL for max_participants (No limit)
ALTER TABLE public.activities ALTER COLUMN max_participants DROP NOT NULL;

-- Drop old check constraint on max_participants if present and replace with nullable >= 2 check
ALTER TABLE public.activities DROP CONSTRAINT IF EXISTS activities_max_participants_check;
ALTER TABLE public.activities ADD CONSTRAINT activities_max_participants_check 
  CHECK (max_participants IS NULL OR max_participants >= 2);

-- Add requests_closed flag and who_can_join policy
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS requests_closed BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS who_can_join TEXT NOT NULL DEFAULT 'everyone';

ALTER TABLE public.activities DROP CONSTRAINT IF EXISTS activities_who_can_join_check;
ALTER TABLE public.activities ADD CONSTRAINT activities_who_can_join_check
  CHECK (who_can_join IN ('everyone', 'invite_only'));


-- 2. EXTEND ACTIVITY_PARTICIPANTS SCHEMA
-- Drop old status check and allow ('requested', 'accepted', 'declined', 'joined', 'waitlisted', 'left')
ALTER TABLE public.activity_participants DROP CONSTRAINT IF EXISTS activity_participants_status_check;
ALTER TABLE public.activity_participants ADD CONSTRAINT activity_participants_status_check
  CHECK (status IN ('requested', 'accepted', 'declined', 'joined', 'waitlisted', 'left'));

-- Update default status for new inserts to 'requested'
ALTER TABLE public.activity_participants ALTER COLUMN status SET DEFAULT 'requested';

CREATE INDEX IF NOT EXISTS idx_participants_activity_status ON public.activity_participants(activity_id, status);

-- 2b. EXTEND NOTIFICATIONS TYPE CHECK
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
    'task_nudge'
  ));


-- 3. UPDATE CAPACITY TRIGGER FUNCTION
-- Accommodate NULL max_participants and 'accepted' status
CREATE OR REPLACE FUNCTION public.prevent_over_capacity_join()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_is_host BOOLEAN;
  v_max_participants INTEGER;
  v_joined_count INTEGER;
BEGIN
  -- Only enforce capacity checks when transitioning to an accepted/joined state
  IF NEW.status NOT IN ('accepted', 'joined') THEN
    RETURN NEW;
  END IF;

  SELECT (creator_id = NEW.user_id), max_participants
  INTO v_is_host, v_max_participants
  FROM public.activities
  WHERE id = NEW.activity_id
    AND status IN ('open', 'full');

  -- Hosts are always permitted
  IF v_is_host THEN
    RETURN NEW;
  END IF;

  -- NULL max_participants signifies No Limit
  IF v_max_participants IS NULL THEN
    RETURN NEW;
  END IF;

  -- Count existing accepted/joined participants excluding current record
  SELECT COUNT(*) INTO v_joined_count
  FROM public.activity_participants
  WHERE activity_id = NEW.activity_id
    AND status IN ('accepted', 'joined')
    AND id IS DISTINCT FROM NEW.id;

  IF v_joined_count >= v_max_participants THEN
    RAISE EXCEPTION 'Activity is full';
  END IF;

  RETURN NEW;
END;
$$;


-- 4. UPDATE EXPIRATION TRIGGER FUNCTION
-- Reject participation writes if activity has already ended
CREATE OR REPLACE FUNCTION public.prevent_expired_activity_participation()
RETURNS TRIGGER 
LANGUAGE plpgsql 
AS $$
BEGIN
  IF NEW.status IN ('requested', 'accepted', 'joined', 'waitlisted') AND EXISTS (
    SELECT 1 FROM public.activities a
    WHERE a.id = NEW.activity_id AND a.end_at <= now()
  ) THEN
    RAISE EXCEPTION 'Activity has ended and cannot accept participants';
  END IF;
  RETURN NEW;
END;
$$;


-- 5. UPDATE ACTIVITY GROUP CHAT RLS POLICIES
-- Only creators and ACCEPTED (or legacy joined) participants can read/send group chat messages
DROP POLICY IF EXISTS "Participants can view activity messages" ON public.activity_messages;
CREATE POLICY "Participants can view activity messages"
  ON public.activity_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = activity_messages.activity_id AND a.creator_id = auth.uid()
    )
    OR
    EXISTS (
      SELECT 1 FROM public.activity_participants ap
      WHERE ap.activity_id = activity_messages.activity_id
        AND ap.user_id = auth.uid()
        AND ap.status IN ('accepted', 'joined')
    )
  );

DROP POLICY IF EXISTS "Participants can send activity messages" ON public.activity_messages;
CREATE POLICY "Participants can send activity messages"
  ON public.activity_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND (
      EXISTS (
        SELECT 1 FROM public.activities a
        WHERE a.id = activity_messages.activity_id AND a.creator_id = auth.uid()
      )
      OR
      EXISTS (
        SELECT 1 FROM public.activity_participants ap
        WHERE ap.activity_id = activity_messages.activity_id
          AND ap.user_id = auth.uid()
          AND ap.status IN ('accepted', 'joined')
      )
    )
  );


-- ==============================================================================
-- 6. SERVER-AUTHORITATIVE RPC FUNCTIONS (SECURITY DEFINER + EXPLICIT SEARCH PATH)
-- ==============================================================================

-- 6.1 RPC: request_to_join_activity
CREATE OR REPLACE FUNCTION public.request_to_join_activity(p_activity_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_act RECORD;
  v_cur_status TEXT;
  v_accepted_count INTEGER;
  v_user_name TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_act
  FROM public.activities
  WHERE id = p_activity_id;

  IF v_act.id IS NULL THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  IF v_act.status = 'cancelled' THEN
    RAISE EXCEPTION 'This activity has been cancelled';
  END IF;

  IF v_act.end_at <= now() THEN
    RAISE EXCEPTION 'This activity has ended';
  END IF;

  IF v_act.creator_id = v_uid THEN
    RAISE EXCEPTION 'Hosts cannot request to join their own activity';
  END IF;

  IF v_act.requests_closed THEN
    RAISE EXCEPTION 'Requests to join are currently closed';
  END IF;

  -- Block check
  IF EXISTS (
    SELECT 1 FROM public.user_blocks
    WHERE (blocker_id = v_uid AND blocked_id = v_act.creator_id)
       OR (blocker_id = v_act.creator_id AND blocked_id = v_uid)
  ) THEN
    RAISE EXCEPTION 'Cannot interact with this activity due to privacy settings';
  END IF;

  -- Check existing participant record
  SELECT status INTO v_cur_status
  FROM public.activity_participants
  WHERE activity_id = p_activity_id AND user_id = v_uid;

  IF v_cur_status IN ('accepted', 'joined') THEN
    RAISE EXCEPTION 'You are already an accepted participant';
  ELSIF v_cur_status = 'requested' THEN
    RAISE EXCEPTION 'Join request already submitted and pending';
  ELSIF v_cur_status = 'declined' THEN
    RAISE EXCEPTION 'Your request to join this activity was declined';
  END IF;

  -- Capacity pre-check
  IF v_act.max_participants IS NOT NULL THEN
    SELECT COUNT(*) INTO v_accepted_count
    FROM public.activity_participants
    WHERE activity_id = p_activity_id AND status IN ('accepted', 'joined');

    IF v_accepted_count >= v_act.max_participants THEN
      RAISE EXCEPTION 'Activity is full';
    END IF;
  END IF;

  -- Insert or reset status to 'requested'
  INSERT INTO public.activity_participants (activity_id, user_id, status, created_at)
  VALUES (p_activity_id, v_uid, 'requested', now())
  ON CONFLICT (activity_id, user_id)
  DO UPDATE SET status = 'requested', created_at = now();

  -- Notify host
  SELECT first_name INTO v_user_name FROM public.profiles WHERE id = v_uid;
  INSERT INTO public.notifications (
    user_id, actor_id, activity_id, type, title, body, read
  ) VALUES (
    v_act.creator_id,
    v_uid,
    p_activity_id,
    'activity_join_requested',
    'New Join Request',
    COALESCE(v_user_name, 'A member') || ' requested to join "' || v_act.title || '"',
    false
  );

  RETURN jsonb_build_object('success', true, 'status', 'requested');
END;
$$;


-- 6.2 RPC: cancel_activity_join_request
CREATE OR REPLACE FUNCTION public.cancel_activity_join_request(p_activity_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_deleted_count INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  DELETE FROM public.activity_participants
  WHERE activity_id = p_activity_id
    AND user_id = v_uid
    AND status = 'requested';

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  IF v_deleted_count = 0 THEN
    RAISE EXCEPTION 'No pending join request found to cancel';
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$$;


-- 6.3 RPC: review_activity_join_request (atomic capacity lock)
CREATE OR REPLACE FUNCTION public.review_activity_join_request(
  p_activity_id UUID,
  p_participant_user_id UUID,
  p_action TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_act RECORD;
  v_part RECORD;
  v_accepted_count INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_action NOT IN ('accept', 'decline') THEN
    RAISE EXCEPTION 'Invalid review action. Must be accept or decline';
  END IF;

  -- Atomically lock the activity row to serialize concurrent host approvals
  SELECT * INTO v_act
  FROM public.activities
  WHERE id = p_activity_id
  FOR UPDATE;

  IF v_act.id IS NULL THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  IF v_act.creator_id != v_uid THEN
    RAISE EXCEPTION 'Only the activity host can review join requests';
  END IF;

  IF v_act.status = 'cancelled' THEN
    RAISE EXCEPTION 'Activity has been cancelled';
  END IF;

  IF v_act.end_at <= now() THEN
    RAISE EXCEPTION 'Activity has already ended';
  END IF;

  -- Lock participant row
  SELECT * INTO v_part
  FROM public.activity_participants
  WHERE activity_id = p_activity_id AND user_id = p_participant_user_id
  FOR UPDATE;

  IF v_part.id IS NULL OR v_part.status != 'requested' THEN
    RAISE EXCEPTION 'Participant does not have a pending request';
  END IF;

  IF p_action = 'accept' THEN
    -- Re-check capacity atomically under row lock
    IF v_act.max_participants IS NOT NULL THEN
      SELECT COUNT(*) INTO v_accepted_count
      FROM public.activity_participants
      WHERE activity_id = p_activity_id AND status IN ('accepted', 'joined');

      IF v_accepted_count >= v_act.max_participants THEN
        RAISE EXCEPTION 'Activity is full and cannot accept more participants';
      END IF;
    END IF;

    UPDATE public.activity_participants
    SET status = 'accepted'
    WHERE id = v_part.id;

    -- Update activity status to 'full' if capacity reached
    IF v_act.max_participants IS NOT NULL AND (v_accepted_count + 1) >= v_act.max_participants THEN
      UPDATE public.activities
      SET status = 'full', updated_at = now()
      WHERE id = p_activity_id;
    END IF;

    -- Send notification
    INSERT INTO public.notifications (
      user_id, actor_id, activity_id, type, title, body, read
    ) VALUES (
      p_participant_user_id,
      v_uid,
      p_activity_id,
      'activity_request_accepted',
      'You''re Going!',
      'Your request to join "' || v_act.title || '" was accepted by the host.',
      false
    );

    RETURN jsonb_build_object('success', true, 'status', 'accepted');
  ELSE
    -- Action is decline
    UPDATE public.activity_participants
    SET status = 'declined'
    WHERE id = v_part.id;

    -- Send notification
    INSERT INTO public.notifications (
      user_id, actor_id, activity_id, type, title, body, read
    ) VALUES (
      p_participant_user_id,
      v_uid,
      p_activity_id,
      'activity_request_declined',
      'Request Update',
      'Your request to join "' || v_act.title || '" was not accepted.',
      false
    );

    RETURN jsonb_build_object('success', true, 'status', 'declined');
  END IF;
END;
$$;


-- 6.4 RPC: remove_activity_participant
CREATE OR REPLACE FUNCTION public.remove_activity_participant(
  p_activity_id UUID,
  p_participant_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_act RECORD;
  v_accepted_count INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_act
  FROM public.activities
  WHERE id = p_activity_id
  FOR UPDATE;

  IF v_act.id IS NULL THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  IF v_act.creator_id != v_uid THEN
    RAISE EXCEPTION 'Only the activity host can remove participants';
  END IF;

  IF p_participant_user_id = v_uid THEN
    RAISE EXCEPTION 'Host cannot remove themselves from their activity';
  END IF;

  -- Set status to 'left' to revoke chat access immediately
  UPDATE public.activity_participants
  SET status = 'left'
  WHERE activity_id = p_activity_id AND user_id = p_participant_user_id;

  -- If activity was full, reopen if below limit
  IF v_act.status = 'full' THEN
    IF v_act.max_participants IS NULL THEN
      UPDATE public.activities SET status = 'open', updated_at = now() WHERE id = p_activity_id;
    ELSE
      SELECT COUNT(*) INTO v_accepted_count
      FROM public.activity_participants
      WHERE activity_id = p_activity_id AND status IN ('accepted', 'joined');

      IF v_accepted_count < v_act.max_participants THEN
        UPDATE public.activities SET status = 'open', updated_at = now() WHERE id = p_activity_id;
      END IF;
    END IF;
  END IF;

  -- Notify removed participant
  INSERT INTO public.notifications (
    user_id, actor_id, activity_id, type, title, body, read
  ) VALUES (
    p_participant_user_id,
    v_uid,
    p_activity_id,
    'activity_participant_removed',
    'Activity Update',
    'You have been removed from "' || v_act.title || '" by the host.',
    false
  );

  RETURN jsonb_build_object('success', true);
END;
$$;


-- 6.5 RPC: leave_activity
CREATE OR REPLACE FUNCTION public.leave_activity(p_activity_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_act RECORD;
  v_accepted_count INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_act
  FROM public.activities
  WHERE id = p_activity_id
  FOR UPDATE;

  IF v_act.id IS NULL THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  IF v_act.creator_id = v_uid THEN
    RAISE EXCEPTION 'Hosts cannot leave their own hosted activity. You may cancel it instead.';
  END IF;

  UPDATE public.activity_participants
  SET status = 'left'
  WHERE activity_id = p_activity_id AND user_id = v_uid;

  -- Reopen if previously full
  IF v_act.status = 'full' THEN
    IF v_act.max_participants IS NULL THEN
      UPDATE public.activities SET status = 'open', updated_at = now() WHERE id = p_activity_id;
    ELSE
      SELECT COUNT(*) INTO v_accepted_count
      FROM public.activity_participants
      WHERE activity_id = p_activity_id AND status IN ('accepted', 'joined');

      IF v_accepted_count < v_act.max_participants THEN
        UPDATE public.activities SET status = 'open', updated_at = now() WHERE id = p_activity_id;
      END IF;
    END IF;
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$$;


-- 6.6 RPC: set_activity_participant_limit
CREATE OR REPLACE FUNCTION public.set_activity_participant_limit(
  p_activity_id UUID,
  p_max_participants INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_act RECORD;
  v_accepted_count INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_max_participants IS NOT NULL AND p_max_participants < 2 THEN
    RAISE EXCEPTION 'Participant limit must be at least 2 or no limit (null)';
  END IF;

  SELECT * INTO v_act
  FROM public.activities
  WHERE id = p_activity_id
  FOR UPDATE;

  IF v_act.id IS NULL THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  IF v_act.creator_id != v_uid THEN
    RAISE EXCEPTION 'Only the activity host can modify participant limits';
  END IF;

  -- Update limit: does NOT remove or decline existing participants!
  UPDATE public.activities
  SET max_participants = p_max_participants,
      updated_at = now()
  WHERE id = p_activity_id;

  -- Re-evaluate status
  IF p_max_participants IS NULL THEN
    IF v_act.status = 'full' THEN
      UPDATE public.activities SET status = 'open', updated_at = now() WHERE id = p_activity_id;
    END IF;
  ELSE
    SELECT COUNT(*) INTO v_accepted_count
    FROM public.activity_participants
    WHERE activity_id = p_activity_id AND status IN ('accepted', 'joined');

    IF v_accepted_count >= p_max_participants THEN
      UPDATE public.activities SET status = 'full', updated_at = now() WHERE id = p_activity_id;
    ELSIF v_act.status = 'full' AND v_accepted_count < p_max_participants THEN
      UPDATE public.activities SET status = 'open', updated_at = now() WHERE id = p_activity_id;
    END IF;
  END IF;

  RETURN jsonb_build_object('success', true, 'max_participants', p_max_participants);
END;
$$;


-- 6.7 RPC: set_activity_requests_closed
CREATE OR REPLACE FUNCTION public.set_activity_requests_closed(
  p_activity_id UUID,
  p_requests_closed BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_act RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_act
  FROM public.activities
  WHERE id = p_activity_id;

  IF v_act.id IS NULL THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  IF v_act.creator_id != v_uid THEN
    RAISE EXCEPTION 'Only the activity host can close or open requests';
  END IF;

  UPDATE public.activities
  SET requests_closed = p_requests_closed,
      updated_at = now()
  WHERE id = p_activity_id;

  RETURN jsonb_build_object('success', true, 'requests_closed', p_requests_closed);
END;
$$;


-- 6.8 RPC: cancel_activity_session
CREATE OR REPLACE FUNCTION public.cancel_activity_session(p_activity_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_act RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_act
  FROM public.activities
  WHERE id = p_activity_id;

  IF v_act.id IS NULL THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  IF v_act.creator_id != v_uid THEN
    RAISE EXCEPTION 'Only the activity host can cancel this activity';
  END IF;

  UPDATE public.activities
  SET status = 'cancelled',
      updated_at = now()
  WHERE id = p_activity_id;

  -- Existing trigger trg_activity_cancelled_notification will notify participants!

  RETURN jsonb_build_object('success', true, 'status', 'cancelled');
END;
$$;
