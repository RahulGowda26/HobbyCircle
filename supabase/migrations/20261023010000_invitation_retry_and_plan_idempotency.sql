-- Make uncertain invitation retries read-only/idempotent, keep deliberate
-- re-invitation on create_activity_invitation, and persist plan-create keys.

ALTER TABLE public.activities
  ADD COLUMN IF NOT EXISTS creation_request_id TEXT;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conname = 'activities_creation_request_id_length_check'
      AND conrelid = 'public.activities'::regclass
  ) THEN
    ALTER TABLE public.activities
      ADD CONSTRAINT activities_creation_request_id_length_check
      CHECK (
        creation_request_id IS NULL
        OR pg_catalog.char_length(creation_request_id) BETWEEN 1 AND 128
      );
  END IF;
END;
$migration$;

CREATE UNIQUE INDEX IF NOT EXISTS activities_creator_creation_request_uidx
  ON public.activities (creator_id, creation_request_id)
  WHERE creation_request_id IS NOT NULL;

NOTIFY pgrst, 'reload schema';

-- Normal invitation creation remains the deliberate invite/re-invite path.
-- Existing pending invitations are returned before capacity checks, while
-- notification insertion and any state transition remain one transaction.
CREATE OR REPLACE FUNCTION public.create_activity_invitation(
  p_activity_id UUID,
  p_invitee_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_uid UUID := auth.uid();
  v_activity public.activities%ROWTYPE;
  v_existing_invitation_status TEXT;
  v_existing_participant_status TEXT;
  v_has_participant BOOLEAN := false;
  v_accepted_count INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_invitee_user_id IS NULL OR p_invitee_user_id = v_uid THEN
    RAISE EXCEPTION 'A different invitee is required';
  END IF;

  SELECT * INTO v_activity
  FROM public.activities
  WHERE id = p_activity_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;
  IF v_activity.status IN ('cancelled', 'completed')
     OR v_activity.end_at <= pg_catalog.now() THEN
    RAISE EXCEPTION 'This activity is no longer accepting invitations';
  END IF;
  IF v_activity.creator_id <> v_uid AND NOT EXISTS (
    SELECT 1 FROM public.activity_participants ap
    WHERE ap.activity_id = p_activity_id
      AND ap.user_id = v_uid
      AND ap.status IN ('accepted', 'joined')
  ) THEN
    RAISE EXCEPTION 'Only the activity host or an accepted participant can invite others';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = p_invitee_user_id
  ) THEN
    RAISE EXCEPTION 'Invitee not found';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.connections c
    WHERE c.status = 'accepted'
      AND ((c.requester_id = v_uid AND c.receiver_id = p_invitee_user_id)
        OR (c.receiver_id = v_uid AND c.requester_id = p_invitee_user_id))
  ) THEN
    RAISE EXCEPTION 'Invitations are limited to accepted connections';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.user_blocks b
    WHERE (b.blocker_id = v_uid AND b.blocked_id = p_invitee_user_id)
       OR (b.blocker_id = p_invitee_user_id AND b.blocked_id = v_uid)
       OR (b.blocker_id = v_activity.creator_id AND b.blocked_id = p_invitee_user_id)
       OR (b.blocker_id = p_invitee_user_id AND b.blocked_id = v_activity.creator_id)
  ) THEN
    RAISE EXCEPTION 'Cannot invite this user due to privacy settings';
  END IF;
  IF v_activity.community_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.community_members cm
    WHERE cm.community_id = v_activity.community_id
      AND cm.user_id = p_invitee_user_id
  ) THEN
    RAISE EXCEPTION 'Invitee must be an active member of this activity community';
  END IF;

  SELECT ai.status INTO v_existing_invitation_status
  FROM public.activity_invitations ai
  WHERE ai.activity_id = p_activity_id AND ai.invitee_id = p_invitee_user_id
  FOR UPDATE;
  IF FOUND AND v_existing_invitation_status = 'pending' THEN
    SELECT ap.status INTO v_existing_participant_status
    FROM public.activity_participants ap
    WHERE ap.activity_id = p_activity_id AND ap.user_id = p_invitee_user_id
    FOR UPDATE;
    v_has_participant := FOUND;
    IF v_has_participant AND v_existing_participant_status IN ('accepted', 'joined', 'requested', 'waitlisted') THEN
      RAISE EXCEPTION 'This user already participates or has a join request pending';
    END IF;
    RETURN pg_catalog.jsonb_build_object('success', true, 'status', 'pending', 'created', false);
  END IF;

  SELECT ap.status INTO v_existing_participant_status
  FROM public.activity_participants ap
  WHERE ap.activity_id = p_activity_id AND ap.user_id = p_invitee_user_id
  FOR UPDATE;
  v_has_participant := FOUND;
  IF v_has_participant AND v_existing_participant_status IN ('accepted', 'joined', 'requested', 'waitlisted') THEN
    RAISE EXCEPTION 'This user already participates or has a join request pending';
  END IF;

  IF v_activity.max_participants IS NOT NULL THEN
    SELECT pg_catalog.count(*) INTO v_accepted_count
    FROM public.activity_participants ap
    WHERE ap.activity_id = p_activity_id AND ap.status IN ('accepted', 'joined');
    IF v_accepted_count >= v_activity.max_participants THEN
      RAISE EXCEPTION 'Activity is full';
    END IF;
  END IF;

  IF v_existing_invitation_status = 'accepted' THEN
    RAISE EXCEPTION 'This invitation has already been accepted';
  ELSIF v_existing_invitation_status = 'declined' THEN
    -- This is an explicit new invite operation, never the retry RPC below.
    UPDATE public.activity_invitations
    SET inviter_id = v_uid, status = 'pending', created_at = pg_catalog.now(), responded_at = NULL
    WHERE activity_id = p_activity_id AND invitee_id = p_invitee_user_id;
  ELSE
    INSERT INTO public.activity_invitations (activity_id, invitee_id, inviter_id)
    VALUES (p_activity_id, p_invitee_user_id, v_uid);
  END IF;

  INSERT INTO public.notifications (user_id, actor_id, activity_id, type, title, body, read)
  VALUES (
    p_invitee_user_id,
    v_uid,
    p_activity_id,
    'recommendation',
    'Activity invitation',
    'You were invited to "' || v_activity.title || '".',
    false
  );

  RETURN pg_catalog.jsonb_build_object('success', true, 'status', 'pending', 'created', true);
END;
$function$;

-- Retry only confirms that the original caller's invitation is still pending.
-- It cannot create, reopen, or notify for an invitation in any other state.
CREATE OR REPLACE FUNCTION public.retry_activity_invitation(
  p_activity_id UUID,
  p_invitee_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_uid UUID := auth.uid();
  v_activity public.activities%ROWTYPE;
  v_invitation public.activity_invitations%ROWTYPE;
  v_participant_status TEXT;
  v_has_participant BOOLEAN := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_invitee_user_id IS NULL OR p_invitee_user_id = v_uid THEN
    RAISE EXCEPTION 'A different invitee is required';
  END IF;

  SELECT * INTO v_activity
  FROM public.activities
  WHERE id = p_activity_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;
  IF v_activity.status IN ('cancelled', 'completed')
     OR v_activity.end_at <= pg_catalog.now() THEN
    RAISE EXCEPTION 'This activity is no longer accepting invitations';
  END IF;
  IF v_activity.creator_id <> v_uid AND NOT EXISTS (
    SELECT 1 FROM public.activity_participants ap
    WHERE ap.activity_id = p_activity_id
      AND ap.user_id = v_uid
      AND ap.status IN ('accepted', 'joined')
  ) THEN
    RAISE EXCEPTION 'Only the activity host or an accepted participant can retry invitations';
  END IF;

  SELECT * INTO v_invitation
  FROM public.activity_invitations ai
  WHERE ai.activity_id = p_activity_id AND ai.invitee_id = p_invitee_user_id
  FOR UPDATE;
  IF NOT FOUND OR v_invitation.status <> 'pending' OR v_invitation.inviter_id <> v_uid THEN
    RAISE EXCEPTION 'No retryable pending invitation exists for this account';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = p_invitee_user_id
  ) OR NOT EXISTS (
    SELECT 1 FROM public.connections c
    WHERE c.status = 'accepted'
      AND ((c.requester_id = v_uid AND c.receiver_id = p_invitee_user_id)
        OR (c.receiver_id = v_uid AND c.requester_id = p_invitee_user_id))
  ) THEN
    RAISE EXCEPTION 'The invitee is no longer eligible for this invitation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.user_blocks b
    WHERE (b.blocker_id = v_uid AND b.blocked_id = p_invitee_user_id)
       OR (b.blocker_id = p_invitee_user_id AND b.blocked_id = v_uid)
       OR (b.blocker_id = v_activity.creator_id AND b.blocked_id = p_invitee_user_id)
       OR (b.blocker_id = p_invitee_user_id AND b.blocked_id = v_activity.creator_id)
  ) THEN
    RAISE EXCEPTION 'Cannot retry this invitation due to privacy settings';
  END IF;
  IF v_activity.community_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.community_members cm
    WHERE cm.community_id = v_activity.community_id
      AND cm.user_id = p_invitee_user_id
  ) THEN
    RAISE EXCEPTION 'Invitee must be an active member of this activity community';
  END IF;

  SELECT ap.status INTO v_participant_status
  FROM public.activity_participants ap
  WHERE ap.activity_id = p_activity_id AND ap.user_id = p_invitee_user_id
  FOR UPDATE;
  v_has_participant := FOUND;
  IF v_has_participant AND v_participant_status IN ('accepted', 'joined', 'requested', 'waitlisted') THEN
    RAISE EXCEPTION 'This user already participates or has a join request pending';
  END IF;

  RETURN pg_catalog.jsonb_build_object('success', true, 'status', 'pending');
END;
$function$;

REVOKE ALL ON FUNCTION public.retry_activity_invitation(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.retry_activity_invitation(UUID, UUID) TO authenticated;
