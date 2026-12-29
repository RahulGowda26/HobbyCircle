-- ==============================================================================
-- FORAY — Migration Recovery: 20261109010000_community_creation_and_management_v2_rollback.sql
-- NON-DESTRUCTIVE EMERGENCY RECOVERY SCRIPT:
-- Restores V1 runtime, RLS policies, and RPC signatures without dropping any V2
-- tables, columns, user handles, screening answers, rules, or invite records.
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. REVOKE & DROP V2 RPC FUNCTIONS
-- ------------------------------------------------------------------------------

-- Drop application questions validation trigger and trigger function
DROP TRIGGER IF EXISTS trg_communities_validate_application_questions ON public.communities;
DROP FUNCTION IF EXISTS public.trg_validate_community_application_questions();

REVOKE ALL ON FUNCTION public.create_community_v2 FROM PUBLIC, authenticated, anon;
DROP FUNCTION IF EXISTS public.create_community_v2;

REVOKE ALL ON FUNCTION public.get_community_by_invite_code(TEXT) FROM PUBLIC, authenticated, anon;
DROP FUNCTION IF EXISTS public.get_community_by_invite_code(TEXT);

REVOKE ALL ON FUNCTION public.join_community_via_invite_link(TEXT) FROM PUBLIC, authenticated, anon;
DROP FUNCTION IF EXISTS public.join_community_via_invite_link(TEXT);

REVOKE ALL ON FUNCTION public.check_community_handle_available(TEXT) FROM PUBLIC, authenticated, anon;
DROP FUNCTION IF EXISTS public.check_community_handle_available(TEXT);

-- ------------------------------------------------------------------------------
-- 2. RESTORE request_to_join_community TO V1 SIGNATURE (2 ARGS)
-- ------------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.request_to_join_community(UUID, TEXT, JSONB);
DROP FUNCTION IF EXISTS public.request_to_join_community(UUID, TEXT);

CREATE OR REPLACE FUNCTION public.request_to_join_community(
  p_community_id UUID,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_comm RECORD;
  v_user_name TEXT;
  v_admin RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_comm FROM public.communities WHERE id = p_community_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Community not found';
  END IF;

  IF v_comm.visibility = 'invite_only' THEN
    RAISE EXCEPTION 'This community is invite-only and does not accept direct requests';
  END IF;

  IF EXISTS (SELECT 1 FROM public.community_members WHERE community_id = p_community_id AND user_id = v_uid) THEN
    RAISE EXCEPTION 'You are already a member of this community';
  END IF;

  -- 1. Input sanitization & size limits (preserving 1000-character constraint)
  IF p_note IS NOT NULL AND char_length(trim(p_note)) > 1000 THEN
    RAISE EXCEPTION 'Application note cannot exceed 1000 characters';
  END IF;

  -- 2. Insert or reset pending join request (preserves existing answers column intact)
  INSERT INTO public.community_join_requests (community_id, user_id, status, note, created_at)
  VALUES (p_community_id, v_uid, 'pending', trim(p_note), now())
  ON CONFLICT (community_id, user_id) WHERE status = 'pending'
  DO UPDATE SET note = trim(p_note), created_at = now();

  -- Notify Owner and Admins
  SELECT first_name INTO v_user_name FROM public.profiles WHERE id = v_uid;
  FOR v_admin IN 
    SELECT user_id FROM public.community_members 
    WHERE community_id = p_community_id AND role IN ('owner', 'admin')
  LOOP
    INSERT INTO public.notifications (
      user_id, actor_id, community_id, type, title, body, read
    ) VALUES (
      v_admin.user_id,
      v_uid,
      p_community_id,
      'community_join_requested',
      'Community Join Request',
      COALESCE(v_user_name, 'A member') || ' requested to join "' || v_comm.name || '"',
      false
    );
  END LOOP;

  RETURN jsonb_build_object('success', true, 'status', 'requested');
END;
$$;

GRANT EXECUTE ON FUNCTION public.request_to_join_community(UUID, TEXT) TO authenticated;

-- Drop application questions validation helper function (reordered after all calling functions are removed or restored)
REVOKE ALL ON FUNCTION public.validate_community_application_questions(JSONB) FROM PUBLIC, authenticated, anon;
DROP FUNCTION IF EXISTS public.validate_community_application_questions(JSONB);

-- ------------------------------------------------------------------------------
-- 3. RESTORE review_community_join_request TO V1 SIGNATURE (2 ARGS)
-- ------------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.review_community_join_request(UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.review_community_join_request(UUID, TEXT);

CREATE OR REPLACE FUNCTION public.review_community_join_request(
  p_request_id UUID,
  p_action TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_req RECORD;
  v_comm RECORD;
  v_caller_role TEXT;
  v_member_count INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_req FROM public.community_join_requests WHERE id = p_request_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Join request not found';
  END IF;

  IF v_req.status != 'pending' THEN
    RAISE EXCEPTION 'Join request has already been reviewed';
  END IF;

  SELECT role INTO v_caller_role 
  FROM public.community_members 
  WHERE community_id = v_req.community_id AND user_id = v_uid;

  IF v_caller_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'Only the community owner or admins can review join requests';
  END IF;

  IF p_action = 'reject' THEN
    UPDATE public.community_join_requests 
    SET status = 'rejected', reviewed_by = v_uid, reviewed_at = now() 
    WHERE id = p_request_id;

    INSERT INTO public.notifications (
      user_id, actor_id, community_id, type, title, body, read
    ) VALUES (
      v_req.user_id,
      v_uid,
      v_req.community_id,
      'community_join_rejected',
      'Join Request Declined',
      'Your request to join the community was declined',
      false
    );

    RETURN jsonb_build_object('success', true, 'status', 'rejected');
  ELSIF p_action = 'accept' THEN
    SELECT * INTO v_comm FROM public.communities WHERE id = v_req.community_id FOR UPDATE;

    IF v_comm.member_limit IS NOT NULL THEN
      SELECT COUNT(*) INTO v_member_count FROM public.community_members WHERE community_id = v_req.community_id;
      IF v_member_count >= v_comm.member_limit THEN
        RAISE EXCEPTION 'Community has reached its member limit';
      END IF;
    END IF;

    INSERT INTO public.community_members (community_id, user_id, role, joined_at)
    VALUES (v_req.community_id, v_req.user_id, 'member', now())
    ON CONFLICT (community_id, user_id) DO NOTHING;

    UPDATE public.community_join_requests 
    SET status = 'accepted', reviewed_by = v_uid, reviewed_at = now() 
    WHERE id = p_request_id;

    INSERT INTO public.notifications (
      user_id, actor_id, community_id, type, title, body, read
    ) VALUES (
      v_req.user_id,
      v_uid,
      v_req.community_id,
      'community_join_accepted',
      'Join Request Approved',
      'You are now a member of "' || v_comm.name || '"',
      false
    );

    RETURN jsonb_build_object('success', true, 'status', 'accepted');
  ELSE
    RAISE EXCEPTION 'Invalid review action: %', p_action;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.review_community_join_request(UUID, TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. RESTORE set_community_member_role TO V1 (OWNER/ADMIN/MEMBER ONLY)
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_community_member_role(
  p_community_id UUID,
  p_target_user_id UUID,
  p_new_role TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_comm RECORD;
  v_target_role TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_comm FROM public.communities WHERE id = p_community_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Community not found';
  END IF;

  IF v_comm.owner_id != v_uid THEN
    RAISE EXCEPTION 'Only the community owner can manage member roles';
  END IF;

  IF p_target_user_id = v_uid THEN
    RAISE EXCEPTION 'Owner role cannot be modified via role assignment. Use ownership transfer.';
  END IF;

  IF p_new_role NOT IN ('admin', 'member') THEN
    RAISE EXCEPTION 'Role must be either admin or member';
  END IF;

  SELECT role INTO v_target_role FROM public.community_members 
  WHERE community_id = p_community_id AND user_id = p_target_user_id;

  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'Target user is not a member of this community';
  END IF;

  UPDATE public.community_members 
  SET role = p_new_role 
  WHERE community_id = p_community_id AND user_id = p_target_user_id;

  INSERT INTO public.notifications (
    user_id, actor_id, community_id, type, title, body, read
  ) VALUES (
    p_target_user_id,
    v_uid,
    p_community_id,
    CASE WHEN p_new_role = 'admin' THEN 'community_member_promoted' ELSE 'community_member_demoted' END,
    CASE WHEN p_new_role = 'admin' THEN 'Promoted to Admin' ELSE 'Role Updated' END,
    'Your role in "' || v_comm.name || '" is now ' || p_new_role,
    false
  );

  RETURN jsonb_build_object('success', true, 'role', p_new_role);
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_community_member_role(UUID, UUID, TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. PRESERVE 'moderator' MEMBERS & RETAIN FOUR-ROLE CONSTRAINT
-- ------------------------------------------------------------------------------
-- CRITICAL DATA SAFETY:
-- We DO NOT demote moderators to members. Their role records are kept intact.
-- The check constraint continues to support 'moderator' so existing rows remain valid.
-- V1 permission queries check `role IN ('owner', 'admin')`, safely treating
-- existing moderators as standard members during emergency recovery without data loss.
-- New moderator assignments are blocked via set_community_member_role in Step 4.

ALTER TABLE public.community_members DROP CONSTRAINT IF EXISTS community_members_role_check;
ALTER TABLE public.community_members ADD CONSTRAINT community_members_role_check 
  CHECK (role IN ('owner', 'admin', 'moderator', 'member'));

-- ------------------------------------------------------------------------------
-- 6. REVERT DISCUSSION & REPLY DELETION POLICIES (OWNER/ADMIN ONLY)
-- ------------------------------------------------------------------------------

DROP POLICY IF EXISTS "Discussions deletable by author or leadership" ON public.community_discussions;
DROP POLICY IF EXISTS "Discussions deletable by author or owner/admin" ON public.community_discussions;
CREATE POLICY "Discussions deletable by author or owner/admin"
  ON public.community_discussions FOR DELETE
  TO authenticated
  USING (
    auth.uid() = author_id 
    OR get_community_role(community_id, auth.uid()) IN ('owner', 'admin')
  );

DROP POLICY IF EXISTS "Replies deletable by author or leadership" ON public.community_discussion_replies;
DROP POLICY IF EXISTS "Replies deletable by author or owner/admin" ON public.community_discussion_replies;
CREATE POLICY "Replies deletable by author or owner/admin"
  ON public.community_discussion_replies FOR DELETE
  TO authenticated
  USING (
    auth.uid() = author_id 
    OR EXISTS (
      SELECT 1 FROM public.community_discussions d
      WHERE d.id = discussion_id 
        AND get_community_role(d.community_id, auth.uid()) IN ('owner', 'admin')
    )
  );

-- ------------------------------------------------------------------------------
-- 7. SAFELY FREEZE public.community_invite_links (PRESERVES DATA, BLOCKS ACCESS)
-- ------------------------------------------------------------------------------
-- CRITICAL DATA SAFETY:
-- We do NOT drop public.community_invite_links table so vanity codes, stats,
-- and associations created during V2 are preserved.
-- We freeze RLS so that no queries or updates can occur until re-enabled.

DROP POLICY IF EXISTS "Invite links viewable by community leadership" ON public.community_invite_links;
DROP POLICY IF EXISTS "Invite links viewable by community members or active invitees" ON public.community_invite_links;
DROP POLICY IF EXISTS "Invite links viewable by community members" ON public.community_invite_links;
DROP POLICY IF EXISTS "Invite links creatable by authorized community leaders" ON public.community_invite_links;
DROP POLICY IF EXISTS "Invite links updatable by authorized community leaders" ON public.community_invite_links;

CREATE POLICY "Invite links frozen during emergency recovery"
  ON public.community_invite_links FOR ALL
  TO authenticated
  USING (false)
  WITH CHECK (false);

-- ------------------------------------------------------------------------------
-- 8. PRESERVE 'hidden' VISIBILITY & RETAIN FOUR-VISIBILITY CONSTRAINT
-- ------------------------------------------------------------------------------
-- CRITICAL DATA SAFETY:
-- We DO NOT mutate hidden communities to private. Their visibility setting is preserved.
-- The check constraint continues to support 'hidden' so existing rows remain valid.
-- V1 public discovery queries filter on `visibility = 'public'`. Hidden communities
-- remain safely invisible in V1 public feeds without altering database records.

ALTER TABLE public.communities DROP CONSTRAINT IF EXISTS communities_visibility_check;
ALTER TABLE public.communities ADD CONSTRAINT communities_visibility_check 
  CHECK (visibility IN ('public', 'private', 'hidden', 'invite_only'));

-- ------------------------------------------------------------------------------
-- 9. REVERT COMMUNITIES RLS POLICY TO V1 (SAFE & COMPATIBLE)
-- ------------------------------------------------------------------------------

DROP POLICY IF EXISTS "Communities are viewable based on visibility and membership" ON public.communities;
CREATE POLICY "Communities are viewable based on visibility and membership"
  ON public.communities FOR SELECT
  TO authenticated
  USING (
    visibility = 'public'
    OR owner_id = auth.uid()
    OR is_community_member(id, auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.community_invites
      WHERE community_id = id AND invitee_id = auth.uid() AND status = 'pending'
    )
  );

-- ------------------------------------------------------------------------------
-- 10. PRESERVE APPLICATION NOTE LENGTH CONSTRAINT (UP TO 1000 CHARACTERS)
-- ------------------------------------------------------------------------------
-- CRITICAL DATA SAFETY:
-- We DO NOT reintroduce the legacy 250-character constraint on community_join_requests.note.
-- Any join request notes submitted under V2 that are longer than 250 characters
-- remain fully valid and are preserved without violation or truncation.

ALTER TABLE public.community_join_requests DROP CONSTRAINT IF EXISTS community_join_requests_note_check;
ALTER TABLE public.community_join_requests ADD CONSTRAINT community_join_requests_note_check 
  CHECK (note IS NULL OR char_length(note) <= 1000);

-- ------------------------------------------------------------------------------
-- 11. NON-DESTRUCTIVE VERIFICATION: PRESERVE ALL USER DATA
-- ------------------------------------------------------------------------------
-- All added columns in public.communities (handle, tagline, rules, tags, category,
-- external_links, reach, campus_name, verification_status, application_questions, etc.)
-- and public.community_join_requests (answers, rejection_reason) are KEPT INTACT.
-- No DROP COLUMN or DROP TABLE statements are executed.
-- Legacy V1 code safely ignores these columns.

-- Notify PostgREST to immediately refresh its schema cache
NOTIFY pgrst, 'reload schema';

COMMIT;
