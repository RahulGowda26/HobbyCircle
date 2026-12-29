-- ==============================================================================
-- FORAY — Migration: 20261109010000_community_creation_and_management_v2.sql
-- Community Creation & Management V2 (Hardened Production Version):
-- 1. Full Community Identity (handles, taglines, welcome messages, links, tags)
-- 2. Category taxonomy & geographical/campus reach
-- 3. Configurable visibility & discovery controls (including 'hidden' circles)
-- 4. 3-tier membership modes (Direct Join, Request to Join, Invite Only)
-- 5. Custom Membership Application Form schema (questions, answers, review)
-- 6. Configurable feature modules (Feed, Discussions, Polls, Announcements, Events, Activities, Members)
-- 7. Three-tier leadership roles (Owner, Admin, Moderator) & fine-grained permissions
-- 8. Community rules & appearance accent colors
-- 9. Verification status tracking for official/institutional communities
-- 10. Shareable invite links table, RLS & join_community_via_invite_link RPC
-- 11. Airtight RLS policies for join requests, content moderation & visibility
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. EXTEND public.communities TABLE
-- ------------------------------------------------------------------------------

ALTER TABLE public.communities
  ADD COLUMN IF NOT EXISTS handle TEXT,
  ADD COLUMN IF NOT EXISTS tagline TEXT,
  ADD COLUMN IF NOT EXISTS welcome_message TEXT,
  ADD COLUMN IF NOT EXISTS external_links JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'hobbies_interests',
  ADD COLUMN IF NOT EXISTS reach TEXT DEFAULT 'city',
  ADD COLUMN IF NOT EXISTS campus_name TEXT,
  ADD COLUMN IF NOT EXISTS visibility_settings JSONB DEFAULT '{
    "show_member_count": true,
    "show_upcoming_events": true,
    "show_announcements": true,
    "allow_recommendations": true,
    "enable_invite_links": true
  }'::jsonb,
  ADD COLUMN IF NOT EXISTS membership_mode TEXT DEFAULT 'direct_join',
  ADD COLUMN IF NOT EXISTS min_members_target INTEGER,
  ADD COLUMN IF NOT EXISTS features_enabled JSONB DEFAULT '{
    "feed": true,
    "discussions": true,
    "polls": true,
    "announcements": true,
    "events": true,
    "activities": true,
    "members": true
  }'::jsonb,
  ADD COLUMN IF NOT EXISTS role_permissions JSONB DEFAULT '{
    "admin": {
      "manage_members": true,
      "review_applications": true,
      "publish_announcements": true,
      "manage_discussions": true,
      "organize_activities": true,
      "organize_events": true,
      "moderate_content": true
    },
    "moderator": {
      "moderate_content": true,
      "manage_discussions": true,
      "review_reports": true
    }
  }'::jsonb,
  ADD COLUMN IF NOT EXISTS rules JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS accent_color TEXT DEFAULT '#38BDF8',
  ADD COLUMN IF NOT EXISTS verification_status TEXT DEFAULT 'not_submitted',
  ADD COLUMN IF NOT EXISTS verification_details JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS application_questions JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS is_application_form_enabled BOOLEAN DEFAULT false;

-- Update visibility check constraint to support 'hidden' alongside legacy values
ALTER TABLE public.communities DROP CONSTRAINT IF EXISTS communities_visibility_check;
ALTER TABLE public.communities ADD CONSTRAINT communities_visibility_check 
  CHECK (visibility IN ('public', 'private', 'hidden', 'invite_only'));

-- Add unique constraint on handle (case-insensitive) if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'communities_handle_key'
  ) THEN
    -- Backfill existing communities with handles if null
    UPDATE public.communities
    SET handle = lower(regexp_replace(name, '[^a-zA-Z0-9_]', '_', 'g')) || '_' || substr(replace(id::text, '-', ''), 1, 8)
    WHERE handle IS NULL;

    ALTER TABLE public.communities ADD CONSTRAINT communities_handle_key UNIQUE (handle);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_communities_handle ON public.communities(lower(handle));
CREATE INDEX IF NOT EXISTS idx_communities_category ON public.communities(category);
CREATE INDEX IF NOT EXISTS idx_communities_reach ON public.communities(reach);
CREATE INDEX IF NOT EXISTS idx_communities_membership_mode ON public.communities(membership_mode);
CREATE INDEX IF NOT EXISTS idx_communities_verification_status ON public.communities(verification_status);

-- ------------------------------------------------------------------------------
-- 1.1 DATABASE-LEVEL VALIDATION FOR application_questions
-- ------------------------------------------------------------------------------
-- Reusable validation function for communities.application_questions JSON structure
CREATE OR REPLACE FUNCTION public.validate_community_application_questions(p_questions JSONB)
RETURNS VOID
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_check_q JSONB;
  v_q_id TEXT;
  v_q_text TEXT;
  v_q_type TEXT;
  v_seen_ids TEXT[] := '{}'::text[];
  v_opt_val JSONB;
  v_opt_str TEXT;
  v_seen_opts TEXT[];
BEGIN
  IF p_questions IS NULL OR p_questions = 'null'::jsonb THEN
    RAISE EXCEPTION 'Application questions cannot be null';
  END IF;

  IF jsonb_typeof(p_questions) != 'array' THEN
    RAISE EXCEPTION 'Application questions must be a JSON array';
  END IF;

  IF pg_column_size(p_questions) > 32768 THEN
    RAISE EXCEPTION 'Application questions payload exceeds maximum size limit (32KB)';
  END IF;

  IF jsonb_array_length(p_questions) > 20 THEN
    RAISE EXCEPTION 'A community cannot configure more than 20 application questions';
  END IF;

  FOR v_check_q IN SELECT * FROM jsonb_array_elements(p_questions) LOOP
    IF v_check_q IS NULL OR v_check_q = 'null'::jsonb OR jsonb_typeof(v_check_q) != 'object' THEN
      RAISE EXCEPTION 'Each application question must be a JSON object';
    END IF;

    -- Validate id: must exist, cannot be JSON null, and must be a JSON string
    IF NOT (v_check_q ? 'id') OR v_check_q->'id' IS NULL OR v_check_q->'id' = 'null'::jsonb THEN
      RAISE EXCEPTION 'Application question id is required and cannot be null';
    END IF;
    IF jsonb_typeof(v_check_q->'id') != 'string' THEN
      RAISE EXCEPTION 'Application question id must be a JSON string';
    END IF;

    v_q_id := trim(v_check_q->>'id');
    IF char_length(v_q_id) = 0 OR char_length(v_q_id) > 50 THEN
      RAISE EXCEPTION 'Application question must have a valid non-empty id (max 50 characters)';
    END IF;

    IF v_q_id = ANY(v_seen_ids) THEN
      RAISE EXCEPTION 'Duplicate question ID "%" detected in application questions', v_q_id;
    END IF;
    v_seen_ids := array_append(v_seen_ids, v_q_id);

    -- Validate question text: must exist, cannot be JSON null, and must be a JSON string
    IF NOT (v_check_q ? 'question') OR v_check_q->'question' IS NULL OR v_check_q->'question' = 'null'::jsonb THEN
      RAISE EXCEPTION 'Application question "%" question text is required and cannot be null', v_q_id;
    END IF;
    IF jsonb_typeof(v_check_q->'question') != 'string' THEN
      RAISE EXCEPTION 'Application question "%" question field must be a JSON string', v_q_id;
    END IF;

    v_q_text := trim(v_check_q->>'question');
    IF char_length(v_q_text) = 0 OR char_length(v_q_text) > 300 THEN
      RAISE EXCEPTION 'Application question "%" must have question text between 1 and 300 characters', v_q_id;
    END IF;

    -- Validate type: must exist, cannot be JSON null, and must be a JSON string
    IF NOT (v_check_q ? 'type') OR v_check_q->'type' IS NULL OR v_check_q->'type' = 'null'::jsonb THEN
      RAISE EXCEPTION 'Application question "%" type is required and cannot be null', v_q_id;
    END IF;
    IF jsonb_typeof(v_check_q->'type') != 'string' THEN
      RAISE EXCEPTION 'Question "%" type must be a JSON string', v_q_id;
    END IF;

    v_q_type := v_check_q->>'type';
    IF v_q_type NOT IN ('short_text', 'long_text', 'single_choice', 'multiple_choice', 'yes_no') THEN
      RAISE EXCEPTION 'Question "%" has invalid type "%". Supported types: short_text, long_text, single_choice, multiple_choice, yes_no', v_q_id, v_q_type;
    END IF;

    -- Validate required: when supplied, must be a JSON boolean. Reject JSON null if explicitly supplied.
    IF v_check_q ? 'required' THEN
      IF v_check_q->'required' IS NULL 
         OR v_check_q->'required' = 'null'::jsonb 
         OR jsonb_typeof(v_check_q->'required') != 'boolean' THEN
        RAISE EXCEPTION 'Question "%" required flag must be a boolean', v_q_id;
      END IF;
    END IF;

    -- Validate choice questions options with sequential statements
    IF v_q_type IN ('single_choice', 'multiple_choice') THEN
      -- Step 1: Check whether options is missing, SQL NULL, or JSON null
      IF NOT (v_check_q ? 'options') OR v_check_q->'options' IS NULL OR v_check_q->'options' = 'null'::jsonb THEN
        RAISE EXCEPTION 'Choice question "%" must include an options array with at least 2 choices', v_q_id;
      END IF;
      -- Step 2: Check whether options is a JSON array
      IF jsonb_typeof(v_check_q->'options') != 'array' THEN
        RAISE EXCEPTION 'Choice question "%" options must be a JSON array', v_q_id;
      END IF;
      -- Step 3: Check min and max length
      IF jsonb_array_length(v_check_q->'options') < 2 THEN
        RAISE EXCEPTION 'Choice question "%" must include an options array with at least 2 choices', v_q_id;
      END IF;
      IF jsonb_array_length(v_check_q->'options') > 25 THEN
        RAISE EXCEPTION 'Choice question "%" cannot exceed 25 options', v_q_id;
      END IF;

      v_seen_opts := '{}'::text[];
      FOR v_opt_val IN SELECT * FROM jsonb_array_elements(v_check_q->'options') LOOP
        IF v_opt_val IS NULL OR v_opt_val = 'null'::jsonb OR jsonb_typeof(v_opt_val) != 'string' THEN
          RAISE EXCEPTION 'Choice options for question "%" must be non-empty strings', v_q_id;
        END IF;
        v_opt_str := trim(v_opt_val#>>'{}');
        IF char_length(v_opt_str) = 0 OR char_length(v_opt_str) > 100 THEN
          RAISE EXCEPTION 'Option text for question "%" must be between 1 and 100 characters', v_q_id;
        END IF;
        IF lower(v_opt_str) = ANY(v_seen_opts) THEN
          RAISE EXCEPTION 'Duplicate option "%" detected in question "%"', v_opt_str, v_q_id;
        END IF;
        v_seen_opts := array_append(v_seen_opts, lower(v_opt_str));
      END LOOP;
    END IF;
  END LOOP;
END;
$$;

-- Trigger function to validate application_questions and enforce application form consistency
CREATE OR REPLACE FUNCTION public.trg_validate_community_application_questions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  -- If updating and neither application_questions nor is_application_form_enabled changed, skip validation
  IF TG_OP = 'UPDATE' 
     AND NEW.application_questions IS NOT DISTINCT FROM OLD.application_questions
     AND NEW.is_application_form_enabled IS NOT DISTINCT FROM OLD.is_application_form_enabled THEN
    RETURN NEW;
  END IF;

  -- Normalize SQL NULL to default empty array if not supplied
  IF NEW.application_questions IS NULL THEN
    NEW.application_questions := '[]'::jsonb;
  END IF;

  -- Validate application_questions using shared validation logic
  PERFORM public.validate_community_application_questions(NEW.application_questions);

  -- Enforce application form consistency: cannot enable form without configuring at least one question
  IF COALESCE(NEW.is_application_form_enabled, false) = true THEN
    IF jsonb_array_length(NEW.application_questions) = 0 THEN
      RAISE EXCEPTION 'An application form cannot be enabled without configuring at least one application question';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_communities_validate_application_questions ON public.communities;
CREATE TRIGGER trg_communities_validate_application_questions
  BEFORE INSERT OR UPDATE OF application_questions, is_application_form_enabled ON public.communities
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_validate_community_application_questions();

-- ------------------------------------------------------------------------------
-- 2. UPDATE public.community_members ROLES TO INCLUDE 'moderator'
-- ------------------------------------------------------------------------------

ALTER TABLE public.community_members DROP CONSTRAINT IF EXISTS community_members_role_check;
ALTER TABLE public.community_members ADD CONSTRAINT community_members_role_check 
  CHECK (role IN ('owner', 'admin', 'moderator', 'member'));

-- ------------------------------------------------------------------------------
-- 3. EXTEND public.community_join_requests WITH ANSWERS & REJECTION REASON + RLS
-- ------------------------------------------------------------------------------

ALTER TABLE public.community_join_requests
  ADD COLUMN IF NOT EXISTS answers JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Update note constraint to permit up to 1000 characters (preserving existing data)
ALTER TABLE public.community_join_requests DROP CONSTRAINT IF EXISTS community_join_requests_note_check;
ALTER TABLE public.community_join_requests ADD CONSTRAINT community_join_requests_note_check 
  CHECK (note IS NULL OR char_length(note) <= 1000);

-- RLS Policies for community_join_requests
DROP POLICY IF EXISTS "Join requests viewable by applicant or community leadership" ON public.community_join_requests;
CREATE POLICY "Join requests viewable by applicant or community leadership"
  ON public.community_join_requests FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR get_community_role(community_id, auth.uid()) IN ('owner', 'admin')
  );

DROP POLICY IF EXISTS "Join requests insertable by applicant" ON public.community_join_requests;
CREATE POLICY "Join requests insertable by applicant"
  ON public.community_join_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
  );

DROP POLICY IF EXISTS "Join requests cancellable by applicant" ON public.community_join_requests;
CREATE POLICY "Join requests cancellable by applicant"
  ON public.community_join_requests FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid()
  );

-- ------------------------------------------------------------------------------
-- 4. CREATE public.community_invite_links TABLE & RLS
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.community_invite_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  max_uses INTEGER,
  uses_count INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_community_invite_links_community ON public.community_invite_links(community_id);
CREATE INDEX IF NOT EXISTS idx_community_invite_links_code ON public.community_invite_links(code);

ALTER TABLE public.community_invite_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Invite links viewable by community members or active invitees" ON public.community_invite_links;
DROP POLICY IF EXISTS "Invite links viewable by community members" ON public.community_invite_links;
DROP POLICY IF EXISTS "Invite links viewable by community leadership" ON public.community_invite_links;
CREATE POLICY "Invite links viewable by community leadership"
  ON public.community_invite_links FOR SELECT
  TO authenticated
  USING (
    get_community_role(community_id, auth.uid()) IN ('owner', 'admin')
  );

DROP POLICY IF EXISTS "Invite links creatable by authorized community leaders" ON public.community_invite_links;
CREATE POLICY "Invite links creatable by authorized community leaders"
  ON public.community_invite_links FOR INSERT
  TO authenticated
  WITH CHECK (
    get_community_role(community_id, auth.uid()) IN ('owner', 'admin')
  );

DROP POLICY IF EXISTS "Invite links updatable by authorized community leaders" ON public.community_invite_links;
CREATE POLICY "Invite links updatable by authorized community leaders"
  ON public.community_invite_links FOR UPDATE
  TO authenticated
  USING (
    get_community_role(community_id, auth.uid()) IN ('owner', 'admin')
  );

-- ------------------------------------------------------------------------------
-- 5. UPDATE public.communities RLS POLICY FOR 'hidden' (AIRTIGHT PRIVACY)
-- ------------------------------------------------------------------------------
-- Note: Hidden communities are ONLY discoverable by owner, members, or direct invitees.
-- Invite-link existence never makes a hidden community globally visible.
-- Non-member redemption and preview occur strictly through secure RPCs.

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
-- 6. CONTENT MODERATION: ALLOW MODERATORS TO DELETE INAPPROPRIATE POSTS & REPLIES
-- ------------------------------------------------------------------------------

DROP POLICY IF EXISTS "Discussions deletable by author or owner/admin" ON public.community_discussions;
DROP POLICY IF EXISTS "Discussions deletable by author or leadership" ON public.community_discussions;
CREATE POLICY "Discussions deletable by author or leadership"
  ON public.community_discussions FOR DELETE
  TO authenticated
  USING (
    auth.uid() = author_id 
    OR get_community_role(community_id, auth.uid()) IN ('owner', 'admin', 'moderator')
  );

DROP POLICY IF EXISTS "Replies deletable by author or owner/admin" ON public.community_discussion_replies;
DROP POLICY IF EXISTS "Replies deletable by author or leadership" ON public.community_discussion_replies;
CREATE POLICY "Replies deletable by author or leadership"
  ON public.community_discussion_replies FOR DELETE
  TO authenticated
  USING (
    auth.uid() = author_id 
    OR EXISTS (
      SELECT 1 FROM public.community_discussions d
      WHERE d.id = discussion_id 
        AND get_community_role(d.community_id, auth.uid()) IN ('owner', 'admin', 'moderator')
    )
  );

-- ------------------------------------------------------------------------------
-- 7. RPC FUNCTION: check_community_handle_available
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.check_community_handle_available(p_handle TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean TEXT := lower(trim(p_handle));
BEGIN
  IF char_length(v_clean) < 3 OR char_length(v_clean) > 30 THEN
    RETURN false;
  END IF;

  IF v_clean !~ '^[a-z0-9_]+$' THEN
    RETURN false;
  END IF;

  RETURN NOT EXISTS (
    SELECT 1 FROM public.communities
    WHERE lower(handle) = v_clean
  );
END;
$$;

-- ------------------------------------------------------------------------------
-- 8. RPC FUNCTION: create_community_v2
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.create_community_v2(
  p_name TEXT,
  p_handle TEXT,
  p_description TEXT,
  p_tagline TEXT DEFAULT NULL,
  p_welcome_message TEXT DEFAULT NULL,
  p_category TEXT DEFAULT 'hobbies_interests',
  p_community_type TEXT DEFAULT 'custom',
  p_hobby_id UUID DEFAULT NULL,
  p_tags TEXT[] DEFAULT '{}'::text[],
  p_external_links JSONB DEFAULT '[]'::jsonb,
  p_reach TEXT DEFAULT 'city',
  p_location_name TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_latitude NUMERIC DEFAULT NULL,
  p_longitude NUMERIC DEFAULT NULL,
  p_campus_name TEXT DEFAULT NULL,
  p_visibility TEXT DEFAULT 'public',
  p_visibility_settings JSONB DEFAULT NULL,
  p_membership_mode TEXT DEFAULT 'direct_join',
  p_member_limit INTEGER DEFAULT NULL,
  p_min_members_target INTEGER DEFAULT NULL,
  p_is_application_form_enabled BOOLEAN DEFAULT false,
  p_application_questions JSONB DEFAULT '[]'::jsonb,
  p_features_enabled JSONB DEFAULT NULL,
  p_role_permissions JSONB DEFAULT NULL,
  p_rules JSONB DEFAULT '[]'::jsonb,
  p_accent_color TEXT DEFAULT '#38BDF8',
  p_verification_status TEXT DEFAULT 'not_submitted',
  p_verification_details JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_comm_id UUID;
  v_clean_handle TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- 1. Check max 5 owned communities quota
  IF (SELECT COUNT(*) FROM public.communities WHERE owner_id = v_uid) >= 5 THEN
    RAISE EXCEPTION 'You cannot create or own more than 5 communities';
  END IF;

  -- 2. Validate & normalize handle
  v_clean_handle := lower(trim(p_handle));
  IF char_length(v_clean_handle) < 3 OR char_length(v_clean_handle) > 30 THEN
    RAISE EXCEPTION 'Community handle must be between 3 and 30 characters';
  END IF;

  IF v_clean_handle !~ '^[a-z0-9_]+$' THEN
    RAISE EXCEPTION 'Community handle can only contain letters, numbers, and underscores';
  END IF;

  IF EXISTS (SELECT 1 FROM public.communities WHERE lower(handle) = v_clean_handle) THEN
    RAISE EXCEPTION 'Community handle @% is already taken', v_clean_handle;
  END IF;

  -- 3. Validate name & description
  IF char_length(trim(p_name)) < 3 OR char_length(trim(p_name)) > 60 THEN
    RAISE EXCEPTION 'Community name must be between 3 and 60 characters';
  END IF;

  -- 4. Validate structured inputs and JSONB parameters
  IF p_rules IS NOT NULL THEN
    IF jsonb_typeof(p_rules) != 'array' THEN
      RAISE EXCEPTION 'Community rules must be a JSON array';
    END IF;
    IF pg_column_size(p_rules) > 32768 THEN
      RAISE EXCEPTION 'Community rules payload exceeds maximum size limit (32KB)';
    END IF;
  END IF;

  -- Application form consistency: cannot enable form without configuring at least one question
  IF COALESCE(p_is_application_form_enabled, false) = true THEN
    -- Step 1: Check SQL NULL and JSON null
    IF p_application_questions IS NULL OR p_application_questions = 'null'::jsonb THEN
      RAISE EXCEPTION 'An application form cannot be enabled without configuring at least one application question';
    END IF;

    -- Step 2: Check jsonb_typeof is array
    IF jsonb_typeof(p_application_questions) != 'array' THEN
      RAISE EXCEPTION 'Application questions must be a JSON array';
    END IF;

    -- Step 3 & 4: Only after confirming it is an array, call jsonb_array_length() and reject empty array
    IF jsonb_array_length(p_application_questions) = 0 THEN
      RAISE EXCEPTION 'An application form cannot be enabled without configuring at least one application question';
    END IF;
  END IF;

  -- Step 5: Preserve existing shared validation-helper call and behavior for disabled forms
  IF p_application_questions IS NOT NULL AND p_application_questions != 'null'::jsonb THEN
    PERFORM public.validate_community_application_questions(p_application_questions);
  END IF;

  IF p_external_links IS NOT NULL THEN
    IF jsonb_typeof(p_external_links) != 'array' THEN
      RAISE EXCEPTION 'External links must be a JSON array';
    END IF;
    IF pg_column_size(p_external_links) > 16384 THEN
      RAISE EXCEPTION 'External links payload exceeds maximum size limit (16KB)';
    END IF;
  END IF;

  IF p_visibility_settings IS NOT NULL AND jsonb_typeof(p_visibility_settings) != 'object' THEN
    RAISE EXCEPTION 'Visibility settings must be a JSON object';
  END IF;

  IF p_features_enabled IS NOT NULL AND jsonb_typeof(p_features_enabled) != 'object' THEN
    RAISE EXCEPTION 'Features enabled must be a JSON object';
  END IF;

  IF p_role_permissions IS NOT NULL AND jsonb_typeof(p_role_permissions) != 'object' THEN
    RAISE EXCEPTION 'Role permissions must be a JSON object';
  END IF;

  IF p_verification_details IS NOT NULL AND jsonb_typeof(p_verification_details) != 'object' THEN
    RAISE EXCEPTION 'Verification details must be a JSON object';
  END IF;

  IF p_visibility NOT IN ('public', 'private', 'hidden', 'invite_only') THEN
    RAISE EXCEPTION 'Invalid visibility value: %', p_visibility;
  END IF;

  IF p_membership_mode NOT IN ('direct_join', 'request_to_join', 'invite_only') THEN
    RAISE EXCEPTION 'Invalid membership mode value: %', p_membership_mode;
  END IF;

  IF p_member_limit IS NOT NULL AND p_member_limit < 2 THEN
    RAISE EXCEPTION 'Member limit must be at least 2';
  END IF;

  IF p_min_members_target IS NOT NULL AND p_min_members_target < 1 THEN
    RAISE EXCEPTION 'Minimum members target must be at least 1';
  END IF;

  -- 5. Insert community record
  INSERT INTO public.communities (
    name,
    handle,
    description,
    tagline,
    welcome_message,
    category,
    community_type,
    hobby_id,
    tags,
    external_links,
    reach,
    location_name,
    city,
    latitude,
    longitude,
    campus_name,
    visibility,
    visibility_settings,
    membership_mode,
    join_rule,
    member_limit,
    min_members_target,
    is_application_form_enabled,
    application_questions,
    features_enabled,
    role_permissions,
    rules,
    accent_color,
    verification_status,
    verification_details,
    owner_id
  ) VALUES (
    trim(p_name),
    v_clean_handle,
    trim(p_description),
    trim(p_tagline),
    trim(p_welcome_message),
    COALESCE(p_category, 'hobbies_interests'),
    COALESCE(p_community_type, 'custom'),
    p_hobby_id,
    COALESCE(p_tags, '{}'::text[]),
    COALESCE(p_external_links, '[]'::jsonb),
    COALESCE(p_reach, 'city'),
    trim(p_location_name),
    trim(p_city),
    p_latitude,
    p_longitude,
    trim(p_campus_name),
    COALESCE(p_visibility, 'public'),
    COALESCE(p_visibility_settings, '{"show_member_count": true, "show_upcoming_events": true, "show_announcements": true, "allow_recommendations": true, "enable_invite_links": true}'::jsonb),
    COALESCE(p_membership_mode, 'direct_join'),
    CASE WHEN p_membership_mode = 'direct_join' THEN 'anyone_can_join' ELSE 'request_to_join' END,
    p_member_limit,
    p_min_members_target,
    COALESCE(p_is_application_form_enabled, false),
    COALESCE(p_application_questions, '[]'::jsonb),
    COALESCE(p_features_enabled, '{"feed": true, "discussions": true, "polls": true, "announcements": true, "events": true, "activities": true, "members": true}'::jsonb),
    COALESCE(p_role_permissions, '{}'::jsonb),
    COALESCE(p_rules, '[]'::jsonb),
    COALESCE(p_accent_color, '#38BDF8'),
    COALESCE(p_verification_status, 'not_submitted'),
    COALESCE(p_verification_details, '{}'::jsonb),
    v_uid
  )
  RETURNING id INTO v_comm_id;

  -- 5. Atomically assign creator as 'owner' in community_members
  INSERT INTO public.community_members (community_id, user_id, role, joined_at)
  VALUES (v_comm_id, v_uid, 'owner', now());

  RETURN jsonb_build_object('success', true, 'community_id', v_comm_id);
END;
$$;

-- ------------------------------------------------------------------------------
-- 9. RPC FUNCTION: request_to_join_community (PERSIST SCREENING ANSWERS)
-- ------------------------------------------------------------------------------

-- Safely drop legacy 2-arg signature to eliminate overload collision
DROP FUNCTION IF EXISTS public.request_to_join_community(UUID, TEXT);

CREATE OR REPLACE FUNCTION public.request_to_join_community(
  p_community_id UUID,
  p_note TEXT DEFAULT NULL,
  p_answers JSONB DEFAULT '{}'::jsonb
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
  v_clean_answers JSONB := COALESCE(p_answers, '{}'::jsonb);
  v_key TEXT;
  v_raw_q JSONB;
  v_q_id TEXT;
  v_q_text TEXT;
  v_q_type TEXT;
  v_q_required BOOLEAN;
  v_q_options JSONB;
  v_seen_q_ids TEXT[];
  v_opt_val JSONB;
  v_opt_str TEXT;
  v_seen_opts TEXT[];
  v_ans_val JSONB;
  v_ans_text TEXT;
  v_elem JSONB;
  v_elem_str TEXT;
  v_seen_selections TEXT[];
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

  -- 1. Input sanitization & size limits
  IF p_note IS NOT NULL AND char_length(trim(p_note)) > 1000 THEN
    RAISE EXCEPTION 'Application note cannot exceed 1000 characters';
  END IF;

  IF jsonb_typeof(v_clean_answers) != 'object' THEN
    RAISE EXCEPTION 'Application answers must be a JSON object';
  END IF;

  IF pg_column_size(v_clean_answers) > 32768 THEN
    RAISE EXCEPTION 'Application answers payload exceeds maximum size limit (32KB)';
  END IF;

  -- 2. Validate answers against community application questions
  IF v_comm.is_application_form_enabled = true THEN
    -- A. Explicit outer JSON validation before calling jsonb_array_elements
    IF v_comm.application_questions IS NULL OR v_comm.application_questions = 'null'::jsonb THEN
      RAISE EXCEPTION 'Community application questions configuration is malformed: questions cannot be null';
    END IF;

    IF jsonb_typeof(v_comm.application_questions) != 'array' THEN
      RAISE EXCEPTION 'Community application questions configuration is malformed: expected a JSON array';
    END IF;

    IF jsonb_array_length(v_comm.application_questions) > 20 THEN
      RAISE EXCEPTION 'Community application questions configuration is malformed: exceeds maximum 20 questions limit';
    END IF;

    -- Empty array behavior: if no questions are configured, clean answers
    IF jsonb_array_length(v_comm.application_questions) = 0 THEN
      IF v_clean_answers != '{}'::jsonb THEN
        v_clean_answers := '{}'::jsonb;
      END IF;
    ELSE
      -- Verify stored questions integrity
      PERFORM public.validate_community_application_questions(v_comm.application_questions);

      -- B. Reject unexpected question IDs in answers payload
      FOR v_key IN SELECT jsonb_object_keys(v_clean_answers) LOOP
        IF NOT EXISTS (
          SELECT 1 
          FROM jsonb_array_elements(v_comm.application_questions) elem 
          WHERE elem->>'id' = v_key
        ) THEN
          RAISE EXCEPTION 'Unexpected question ID in application answers: %', v_key;
        END IF;
      END LOOP;

      -- C. Validate submitted answers for each configured question
      FOR v_raw_q IN SELECT * FROM jsonb_array_elements(v_comm.application_questions) LOOP
        v_q_id := trim(v_raw_q->>'id');
        v_q_text := trim(v_raw_q->>'question');
        v_q_type := v_raw_q->>'type';
        v_q_required := COALESCE((v_raw_q->>'required')::boolean, false);
        v_q_options := v_raw_q->'options';

        v_ans_val := v_clean_answers -> v_q_id;
        v_ans_text := trim(v_clean_answers ->> v_q_id);

        IF v_q_type = 'short_text' THEN
          IF v_ans_val IS NULL OR v_ans_val = 'null'::jsonb THEN
            IF v_q_required = true THEN
              RAISE EXCEPTION 'Missing required answer for question: %', COALESCE(v_q_text, v_q_id);
            END IF;
          ELSE
            IF jsonb_typeof(v_ans_val) != 'string' THEN
              RAISE EXCEPTION 'Answer for "%" must be a text string', v_q_text;
            END IF;
            IF char_length(v_ans_text) = 0 THEN
              IF v_q_required = true THEN
                RAISE EXCEPTION 'Answer for "%" cannot be empty or whitespace-only', v_q_text;
              END IF;
            ELSIF char_length(v_ans_text) > 300 THEN
              RAISE EXCEPTION 'Answer for "%" exceeds 300 characters limit', v_q_text;
            END IF;
          END IF;

        ELSIF v_q_type = 'long_text' THEN
          IF v_ans_val IS NULL OR v_ans_val = 'null'::jsonb THEN
            IF v_q_required = true THEN
              RAISE EXCEPTION 'Missing required answer for question: %', COALESCE(v_q_text, v_q_id);
            END IF;
          ELSE
            IF jsonb_typeof(v_ans_val) != 'string' THEN
              RAISE EXCEPTION 'Answer for "%" must be a text string', v_q_text;
            END IF;
            IF char_length(v_ans_text) = 0 THEN
              IF v_q_required = true THEN
                RAISE EXCEPTION 'Answer for "%" cannot be empty or whitespace-only', v_q_text;
              END IF;
            ELSIF char_length(v_ans_text) > 2000 THEN
              RAISE EXCEPTION 'Answer for "%" exceeds 2000 characters limit', v_q_text;
            END IF;
          END IF;

        ELSIF v_q_type = 'yes_no' THEN
          IF v_ans_val IS NULL OR v_ans_val = 'null'::jsonb THEN
            IF v_q_required = true THEN
              RAISE EXCEPTION 'Missing required answer for question: %', COALESCE(v_q_text, v_q_id);
            END IF;
          ELSE
            -- Strictly require native JSON boolean. Never accept an empty string or non-boolean.
            IF jsonb_typeof(v_ans_val) != 'boolean' THEN
              RAISE EXCEPTION 'Answer for "%" must be a boolean (true or false)', v_q_text;
            END IF;
          END IF;

        ELSIF v_q_type = 'single_choice' THEN
          IF v_ans_val IS NULL OR v_ans_val = 'null'::jsonb THEN
            IF v_q_required = true THEN
              RAISE EXCEPTION 'Missing required answer for question: %', COALESCE(v_q_text, v_q_id);
            END IF;
          ELSE
            IF jsonb_typeof(v_ans_val) != 'string' THEN
              RAISE EXCEPTION 'Answer for "%" must be a string matching an option', v_q_text;
            END IF;
            IF char_length(v_ans_text) = 0 THEN
              RAISE EXCEPTION 'Answer for "%" must be a valid configured option string', v_q_text;
            END IF;
            IF NOT (v_q_options @> to_jsonb(v_ans_text)) THEN
              RAISE EXCEPTION 'Invalid selection "%" for question "%"', v_ans_text, v_q_text;
            END IF;
          END IF;

        ELSIF v_q_type = 'multiple_choice' THEN
          IF v_ans_val IS NULL OR v_ans_val = 'null'::jsonb THEN
            IF v_q_required = true THEN
              RAISE EXCEPTION 'Missing required answer for question: %', COALESCE(v_q_text, v_q_id);
            END IF;
          ELSE
            -- Answer must strictly be a JSON array of strings
            IF jsonb_typeof(v_ans_val) != 'array' THEN
              RAISE EXCEPTION 'Answer for "%" must be an array of option selections', v_q_text;
            END IF;

            IF jsonb_array_length(v_ans_val) = 0 THEN
              IF v_q_required = true THEN
                RAISE EXCEPTION 'Missing required answer for question: %', COALESCE(v_q_text, v_q_id);
              END IF;
            ELSE
              v_seen_selections := '{}'::text[];
              FOR v_elem IN SELECT * FROM jsonb_array_elements(v_ans_val) LOOP
                IF v_elem IS NULL OR v_elem = 'null'::jsonb OR jsonb_typeof(v_elem) != 'string' THEN
                  RAISE EXCEPTION 'Selections for "%" must be strings', v_q_text;
                END IF;
                v_elem_str := trim(v_elem#>>'{}');
                IF char_length(v_elem_str) = 0 THEN
                  RAISE EXCEPTION 'Empty selection in answer for question "%"', v_q_text;
                END IF;
                IF NOT (v_q_options @> to_jsonb(v_elem_str)) THEN
                  RAISE EXCEPTION 'Invalid option "%" selected for question "%"', v_elem_str, v_q_text;
                END IF;
                IF lower(v_elem_str) = ANY(v_seen_selections) THEN
                  RAISE EXCEPTION 'Duplicate selection "%" in answer for question "%"', v_elem_str, v_q_text;
                END IF;
                v_seen_selections := array_append(v_seen_selections, lower(v_elem_str));
              END LOOP;
            END IF;
          END IF;

        ELSE
          RAISE EXCEPTION 'Unsupported question type "%" for question "%"', v_q_type, v_q_id;
        END IF;
      END LOOP;
    END IF;
  ELSE
    -- If application form is not enabled, clean answers to empty object if none expected
    IF v_clean_answers != '{}'::jsonb THEN
      -- Strip arbitrary answers if community does not have an active application form
      v_clean_answers := '{}'::jsonb;
    END IF;
  END IF;

  -- 3. Insert or reset pending join request with validated screening answers
  INSERT INTO public.community_join_requests (community_id, user_id, status, note, answers, created_at)
  VALUES (p_community_id, v_uid, 'pending', trim(p_note), v_clean_answers, now())
  ON CONFLICT (community_id, user_id) WHERE status = 'pending'
  DO UPDATE SET 
    note = trim(p_note), 
    answers = v_clean_answers,
    created_at = now();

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

-- ------------------------------------------------------------------------------
-- 10. UPDATE review_community_join_request WITH OPTIONAL REJECTION REASON
-- ------------------------------------------------------------------------------

-- Safely drop legacy 2-arg signature to eliminate overload collision
DROP FUNCTION IF EXISTS public.review_community_join_request(UUID, TEXT);

CREATE OR REPLACE FUNCTION public.review_community_join_request(
  p_request_id UUID,
  p_action TEXT,
  p_rejection_reason TEXT DEFAULT NULL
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

  -- Verify caller role is owner, admin, or authorized moderator
  SELECT role INTO v_caller_role 
  FROM public.community_members 
  WHERE community_id = v_req.community_id AND user_id = v_uid;

  IF v_caller_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'Only the community owner or admins can review join requests';
  END IF;

  IF p_action = 'reject' THEN
    UPDATE public.community_join_requests 
    SET status = 'rejected', 
        reviewed_by = v_uid, 
        reviewed_at = now(),
        rejection_reason = p_rejection_reason
    WHERE id = p_request_id;

    -- Notify applicant
    INSERT INTO public.notifications (
      user_id, actor_id, community_id, type, title, body, read
    ) VALUES (
      v_req.user_id,
      v_uid,
      v_req.community_id,
      'community_join_rejected',
      'Join Request Declined',
      CASE 
        WHEN p_rejection_reason IS NOT NULL AND length(trim(p_rejection_reason)) > 0 
        THEN 'Your request to join was declined: ' || p_rejection_reason
        ELSE 'Your request to join the community was declined'
      END,
      false
    );

    RETURN jsonb_build_object('success', true, 'status', 'rejected');
  ELSIF p_action = 'accept' THEN
    -- Lock community row for atomic capacity check
    SELECT * INTO v_comm FROM public.communities WHERE id = v_req.community_id FOR UPDATE;

    IF v_comm.member_limit IS NOT NULL THEN
      SELECT COUNT(*) INTO v_member_count FROM public.community_members WHERE community_id = v_req.community_id;
      IF v_member_count >= v_comm.member_limit THEN
        RAISE EXCEPTION 'Community has reached its member limit';
      END IF;
    END IF;

    -- Add member
    INSERT INTO public.community_members (community_id, user_id, role, joined_at)
    VALUES (v_req.community_id, v_req.user_id, 'member', now())
    ON CONFLICT (community_id, user_id) DO NOTHING;

    -- Update request status
    UPDATE public.community_join_requests 
    SET status = 'accepted', reviewed_by = v_uid, reviewed_at = now() 
    WHERE id = p_request_id;

    -- Notify applicant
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

-- ------------------------------------------------------------------------------
-- 11. UPDATE set_community_member_role TO SUPPORT 'moderator'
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

  IF p_new_role NOT IN ('admin', 'moderator', 'member') THEN
    RAISE EXCEPTION 'Role must be admin, moderator, or member';
  END IF;

  SELECT role INTO v_target_role FROM public.community_members 
  WHERE community_id = p_community_id AND user_id = p_target_user_id;

  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'Target user is not a member of this community';
  END IF;

  UPDATE public.community_members 
  SET role = p_new_role 
  WHERE community_id = p_community_id AND user_id = p_target_user_id;

  -- Notify user
  INSERT INTO public.notifications (
    user_id, actor_id, community_id, type, title, body, read
  ) VALUES (
    p_target_user_id,
    v_uid,
    p_community_id,
    CASE 
      WHEN p_new_role IN ('admin', 'moderator') THEN 'community_member_promoted' 
      ELSE 'community_member_demoted' 
    END,
    CASE 
      WHEN p_new_role = 'admin' THEN 'Promoted to Admin' 
      WHEN p_new_role = 'moderator' THEN 'Promoted to Moderator'
      ELSE 'Role Updated' 
    END,
    'Your role in "' || v_comm.name || '" is now ' || p_new_role,
    false
  );

  RETURN jsonb_build_object('success', true, 'new_role', p_new_role);
END;
$$;

-- ------------------------------------------------------------------------------
-- 12. RPC FUNCTION: join_community_via_invite_link (CONCURRENCY-HARDENED)
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.join_community_via_invite_link(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_link RECORD;
  v_comm RECORD;
  v_member_count INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- 1. Find and atomically lock active link to prevent capacity race conditions
  SELECT * INTO v_link 
  FROM public.community_invite_links 
  WHERE lower(code) = lower(trim(p_code)) AND is_active = true
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or inactive invite link';
  END IF;

  -- 2. Check expiry
  IF v_link.expires_at IS NOT NULL AND v_link.expires_at < now() THEN
    RAISE EXCEPTION 'This invite link has expired';
  END IF;

  -- 3. Check usage limit
  IF v_link.max_uses IS NOT NULL AND v_link.uses_count >= v_link.max_uses THEN
    RAISE EXCEPTION 'This invite link has reached its maximum usage limit';
  END IF;

  -- 4. Check if already a member
  IF EXISTS (SELECT 1 FROM public.community_members WHERE community_id = v_link.community_id AND user_id = v_uid) THEN
    RETURN jsonb_build_object('success', true, 'status', 'already_member', 'community_id', v_link.community_id);
  END IF;

  -- 5. Lock community row for capacity check
  SELECT * INTO v_comm FROM public.communities WHERE id = v_link.community_id FOR UPDATE;

  IF v_comm.member_limit IS NOT NULL THEN
    SELECT COUNT(*) INTO v_member_count FROM public.community_members WHERE community_id = v_link.community_id;
    IF v_member_count >= v_comm.member_limit THEN
      RAISE EXCEPTION 'Community has reached its member limit';
    END IF;
  END IF;

  -- 6. Insert membership
  INSERT INTO public.community_members (community_id, user_id, role, joined_at)
  VALUES (v_link.community_id, v_uid, 'member', now())
  ON CONFLICT (community_id, user_id) DO NOTHING;

  -- 7. Increment link usage counter (and deactivate if max uses reached)
  UPDATE public.community_invite_links 
  SET uses_count = uses_count + 1,
      is_active = CASE 
        WHEN max_uses IS NOT NULL AND uses_count + 1 >= max_uses THEN false 
        ELSE is_active 
      END
  WHERE id = v_link.id;

  RETURN jsonb_build_object('success', true, 'status', 'joined', 'community_id', v_link.community_id);
END;
$$;

-- ------------------------------------------------------------------------------
-- 13. RPC FUNCTION: get_community_by_invite_code (SECURE PREVIEW RPC)
-- ------------------------------------------------------------------------------
-- Resolves community preview details safely for invite recipients without
-- leaking hidden communities to global unauthenticated/uninvited SELECTs.

CREATE OR REPLACE FUNCTION public.get_community_by_invite_code(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_link RECORD;
  v_comm RECORD;
  v_member_count INTEGER;
BEGIN
  SELECT * INTO v_link 
  FROM public.community_invite_links 
  WHERE lower(code) = lower(trim(p_code)) AND is_active = true;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid or inactive invite link');
  END IF;

  IF v_link.expires_at IS NOT NULL AND v_link.expires_at < now() THEN
    RETURN jsonb_build_object('success', false, 'error', 'This invite link has expired');
  END IF;

  IF v_link.max_uses IS NOT NULL AND v_link.uses_count >= v_link.max_uses THEN
    RETURN jsonb_build_object('success', false, 'error', 'This invite link has reached its maximum usage limit');
  END IF;

  SELECT c.id, c.name, c.handle, c.description, c.tagline, c.avatar_url, c.cover_url, 
         c.accent_color, c.rules, c.category, c.reach, c.campus_name, c.visibility,
         c.member_limit
  INTO v_comm
  FROM public.communities c
  WHERE c.id = v_link.community_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Community not found');
  END IF;

  SELECT COUNT(*) INTO v_member_count 
  FROM public.community_members 
  WHERE community_id = v_link.community_id;

  RETURN jsonb_build_object(
    'success', true,
    'community', jsonb_build_object(
      'id', v_comm.id,
      'name', v_comm.name,
      'handle', v_comm.handle,
      'description', v_comm.description,
      'tagline', v_comm.tagline,
      'avatar_url', v_comm.avatar_url,
      'cover_url', v_comm.cover_url,
      'accent_color', v_comm.accent_color,
      'rules', v_comm.rules,
      'category', v_comm.category,
      'reach', v_comm.reach,
      'campus_name', v_comm.campus_name,
      'visibility', v_comm.visibility,
      'member_count', v_member_count,
      'member_limit', v_comm.member_limit
    )
  );
END;
$$;

-- ------------------------------------------------------------------------------
-- 14. EXPLICIT GRANTS & SECURITY DEFINER PRIVILEGES
-- ------------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.validate_community_application_questions(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_community_application_questions(JSONB) TO authenticated;

REVOKE ALL ON FUNCTION public.check_community_handle_available(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_community_handle_available(TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.create_community_v2 FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_community_v2 TO authenticated;

REVOKE ALL ON FUNCTION public.request_to_join_community(UUID, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_to_join_community(UUID, TEXT, JSONB) TO authenticated;

REVOKE ALL ON FUNCTION public.review_community_join_request(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_community_join_request(UUID, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.set_community_member_role(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_community_member_role(UUID, UUID, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.join_community_via_invite_link(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_community_via_invite_link(TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.get_community_by_invite_code(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_community_by_invite_code(TEXT) TO authenticated;

-- Notify PostgREST to immediately refresh its schema cache
NOTIFY pgrst, 'reload schema';

COMMIT;
