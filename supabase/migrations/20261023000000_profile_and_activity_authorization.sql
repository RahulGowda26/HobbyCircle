-- Protect private profile columns and participant status transitions while
-- retaining a safe profile projection for authenticated discovery and joins.

-- Profiles remain readable by their owner. Cross-user profile reads must use
-- the explicit projections below; RLS policies are permissive/OR-combined.
DROP POLICY IF EXISTS "Profiles are viewable by authenticated users" ON public.profiles;
DROP POLICY IF EXISTS "Profiles viewable by authenticated users" ON public.profiles;
DROP POLICY IF EXISTS "Profiles viewable by all" ON public.profiles;
DROP POLICY IF EXISTS "Profiles are viewable by all authenticated users" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;

CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Prevent anonymous/table-wide profile access. Authenticated access is still
-- row-limited by the owner-only policy above; the safe views below are granted
-- separately for cross-user public profile use cases.
REVOKE SELECT ON public.profiles FROM PUBLIC, anon;
GRANT SELECT ON public.profiles TO authenticated;

CREATE OR REPLACE VIEW public.public_profiles
WITH (security_barrier = true)
AS
SELECT
  p.id,
  p.first_name,
  p.username,
  p.avatar_url,
  p.bio,
  p.college,
  p.occupation,
  p.languages,
  p.is_verified,
  p.preferred_group_size,
  p.open_to_new_people,
  p.preferred_environment,
  p.created_at,
  p.updated_at,
  date_part('year', age(current_date, p.date_of_birth))::integer AS age
FROM public.profiles AS p;

-- Matching needs to exclude incomplete profiles, but callers do not need to
-- receive the private onboarding flag itself. This view exposes the same safe
-- projection and only returns eligible discovery candidates.
CREATE OR REPLACE VIEW public.discoverable_profiles
WITH (security_barrier = true)
AS
SELECT
  p.id,
  p.first_name,
  p.username,
  p.avatar_url,
  p.bio,
  p.college,
  p.occupation,
  p.languages,
  p.is_verified,
  p.preferred_group_size,
  p.open_to_new_people,
  p.preferred_environment,
  p.created_at,
  p.updated_at,
  date_part('year', age(current_date, p.date_of_birth))::integer AS age
FROM public.profiles AS p
WHERE p.onboarding_completed IS TRUE;

REVOKE ALL ON public.public_profiles FROM PUBLIC, anon;
REVOKE ALL ON public.discoverable_profiles FROM PUBLIC, anon;
GRANT SELECT ON public.public_profiles TO authenticated;
GRANT SELECT ON public.discoverable_profiles TO authenticated;

-- Participants may join through request_to_join_activity(), which creates a
-- requested row after validating activity state, membership, and block rules.
-- The only direct insert retained is the creator's accepted row immediately
-- after creating their own activity. Host approvals and participant leaves
-- already use SECURITY DEFINER RPCs.
DROP POLICY IF EXISTS "Users can join activities" ON public.activity_participants;
CREATE POLICY "Activity creators can add their own accepted participant row"
  ON public.activity_participants FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'accepted'
    AND EXISTS (
      SELECT 1
      FROM public.activities AS activity
      WHERE activity.id = activity_participants.activity_id
        AND activity.creator_id = auth.uid()
    )
  );

-- State-changing RPCs are SECURITY DEFINER and enforce actor/transition rules.
-- Remove direct client transitions/deletes so participants cannot self-approve
-- or bypass the host/leave-request workflows through PostgREST.
DROP POLICY IF EXISTS "Users can update their participation" ON public.activity_participants;
DROP POLICY IF EXISTS "Users can leave activities" ON public.activity_participants;
REVOKE UPDATE, DELETE ON public.activity_participants FROM PUBLIC, anon, authenticated;
GRANT INSERT ON public.activity_participants TO authenticated;

-- Persist invitation authority separately from activity_participants: that
-- table has no invited state, and requested must remain host-approval-gated.
CREATE TABLE IF NOT EXISTS public.activity_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  invitee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  inviter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ,
  UNIQUE (activity_id, invitee_id)
);

ALTER TABLE public.activity_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.activity_invitations FROM PUBLIC, anon, authenticated;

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

  SELECT ap.status INTO v_existing_participant_status
  FROM public.activity_participants ap
  WHERE ap.activity_id = p_activity_id AND ap.user_id = p_invitee_user_id
  FOR UPDATE;
  IF FOUND AND v_existing_participant_status IN ('accepted', 'joined', 'requested', 'waitlisted') THEN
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

  SELECT ai.status INTO v_existing_invitation_status
  FROM public.activity_invitations ai
  WHERE ai.activity_id = p_activity_id AND ai.invitee_id = p_invitee_user_id
  FOR UPDATE;
  IF FOUND AND v_existing_invitation_status = 'pending' THEN
    RETURN pg_catalog.jsonb_build_object('success', true, 'status', 'pending');
  ELSIF FOUND AND v_existing_invitation_status = 'accepted' THEN
    RAISE EXCEPTION 'This invitation has already been accepted';
  ELSIF FOUND THEN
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

  RETURN pg_catalog.jsonb_build_object('success', true, 'status', 'pending');
END;
$function$;

CREATE OR REPLACE FUNCTION public.accept_activity_invitation(p_activity_id UUID)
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
  v_accepted_count INTEGER;
  v_user_name TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Serialize invitation acceptance with host approvals and other invitees.
  SELECT * INTO v_activity
  FROM public.activities
  WHERE id = p_activity_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;
  SELECT * INTO v_invitation
  FROM public.activity_invitations ai
  WHERE ai.activity_id = p_activity_id AND ai.invitee_id = v_uid
  FOR UPDATE;
  IF NOT FOUND OR v_invitation.status <> 'pending' THEN
    RAISE EXCEPTION 'No pending invitation exists for this account';
  END IF;
  IF v_activity.status IN ('cancelled', 'completed')
     OR v_activity.end_at <= pg_catalog.now() THEN
    RAISE EXCEPTION 'This activity is no longer accepting participants';
  END IF;
  IF v_activity.creator_id <> v_invitation.inviter_id AND NOT EXISTS (
    SELECT 1 FROM public.activity_participants ap
    WHERE ap.activity_id = p_activity_id
      AND ap.user_id = v_invitation.inviter_id
      AND ap.status IN ('accepted', 'joined')
  ) THEN
    RAISE EXCEPTION 'The inviter is no longer authorized for this activity';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.connections c
    WHERE c.status = 'accepted'
      AND ((c.requester_id = v_invitation.inviter_id AND c.receiver_id = v_uid)
        OR (c.receiver_id = v_invitation.inviter_id AND c.requester_id = v_uid))
  ) THEN
    RAISE EXCEPTION 'The connection required for this invitation is no longer active';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.user_blocks b
    WHERE (b.blocker_id = v_uid AND b.blocked_id = v_invitation.inviter_id)
       OR (b.blocker_id = v_invitation.inviter_id AND b.blocked_id = v_uid)
       OR (b.blocker_id = v_activity.creator_id AND b.blocked_id = v_uid)
       OR (b.blocker_id = v_uid AND b.blocked_id = v_activity.creator_id)
  ) THEN
    RAISE EXCEPTION 'Cannot join this activity due to privacy settings';
  END IF;
  IF v_activity.community_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.community_members cm
    WHERE cm.community_id = v_activity.community_id AND cm.user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Join the activity community before accepting this invitation';
  END IF;

  SELECT ap.status INTO v_participant_status
  FROM public.activity_participants ap
  WHERE ap.activity_id = p_activity_id AND ap.user_id = v_uid
  FOR UPDATE;
  v_has_participant := FOUND;
  IF v_has_participant AND v_participant_status NOT IN ('declined', 'left') THEN
    RAISE EXCEPTION 'A participant record already exists; a join request cannot be approved by invitation acceptance';
  END IF;

  IF v_activity.max_participants IS NOT NULL THEN
    SELECT pg_catalog.count(*) INTO v_accepted_count
    FROM public.activity_participants ap
    WHERE ap.activity_id = p_activity_id AND ap.status IN ('accepted', 'joined');
    IF v_accepted_count >= v_activity.max_participants THEN
      RAISE EXCEPTION 'Activity is full';
    END IF;
  END IF;

  IF v_has_participant THEN
    UPDATE public.activity_participants
    SET status = 'accepted', created_at = pg_catalog.now()
    WHERE activity_id = p_activity_id AND user_id = v_uid;
  ELSE
    INSERT INTO public.activity_participants (activity_id, user_id, status)
    VALUES (p_activity_id, v_uid, 'accepted');
  END IF;
  UPDATE public.activity_invitations
  SET status = 'accepted', responded_at = pg_catalog.now()
  WHERE id = v_invitation.id;

  IF v_activity.max_participants IS NOT NULL
     AND v_accepted_count + 1 >= v_activity.max_participants THEN
    UPDATE public.activities
    SET status = 'full', updated_at = pg_catalog.now()
    WHERE id = p_activity_id;
  END IF;

  SELECT p.first_name INTO v_user_name FROM public.profiles p WHERE p.id = v_uid;
  INSERT INTO public.notifications (user_id, actor_id, activity_id, type, title, body, read)
  VALUES (
    v_activity.creator_id,
    v_uid,
    p_activity_id,
    'activity_join_approved',
    'Plan Accepted!',
    COALESCE(v_user_name, 'A participant') || ' accepted your invitation to "' || v_activity.title || '".',
    false
  );

  RETURN pg_catalog.jsonb_build_object('success', true, 'status', 'accepted');
END;
$function$;

CREATE OR REPLACE FUNCTION public.decline_activity_invitation(p_activity_id UUID)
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
  SELECT * INTO v_activity
  FROM public.activities
  WHERE id = p_activity_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;
  SELECT * INTO v_invitation
  FROM public.activity_invitations ai
  WHERE ai.activity_id = p_activity_id AND ai.invitee_id = v_uid
  FOR UPDATE;
  IF NOT FOUND OR v_invitation.status <> 'pending' THEN
    RAISE EXCEPTION 'No pending invitation exists for this account';
  END IF;

  SELECT ap.status INTO v_participant_status
  FROM public.activity_participants ap
  WHERE ap.activity_id = p_activity_id AND ap.user_id = v_uid
  FOR UPDATE;
  v_has_participant := FOUND;
  IF v_has_participant AND v_participant_status NOT IN ('declined', 'left') THEN
    RAISE EXCEPTION 'A participant record already exists; this invitation cannot be declined';
  END IF;
  IF v_has_participant THEN
    UPDATE public.activity_participants
    SET status = 'declined', created_at = pg_catalog.now()
    WHERE activity_id = p_activity_id AND user_id = v_uid;
  ELSE
    INSERT INTO public.activity_participants (activity_id, user_id, status)
    VALUES (p_activity_id, v_uid, 'declined');
  END IF;
  UPDATE public.activity_invitations
  SET status = 'declined', responded_at = pg_catalog.now()
  WHERE id = v_invitation.id;

  RETURN pg_catalog.jsonb_build_object('success', true, 'status', 'declined');
END;
$function$;

-- Expose only the current caller's invitation state so clients can avoid
-- showing accept/decline actions for activities with no verified invitation.
CREATE OR REPLACE FUNCTION public.get_my_activity_invitation_status(p_activity_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_uid UUID := auth.uid();
  v_status TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT ai.status INTO v_status
  FROM public.activity_invitations ai
  WHERE ai.activity_id = p_activity_id
    AND ai.invitee_id = v_uid;

  IF NOT FOUND THEN
    RETURN 'missing';
  END IF;
  RETURN v_status;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_activity_invitation(UUID, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.accept_activity_invitation(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.decline_activity_invitation(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_my_activity_invitation_status(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_activity_invitation(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_activity_invitation(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decline_activity_invitation(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_activity_invitation_status(UUID) TO authenticated;
