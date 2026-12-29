-- ==============================================================================
-- HobbyCircle — Migration: 20260927000000_communities_v1.sql
-- Communities V1 Foundation: Schema, RLS, Helper Functions, Triggers & RPCs
-- Topologically ordered, dependency-safe, and wrapped in an atomic transaction.
-- ==============================================================================

BEGIN;

-- ==============================================================================
-- 1. CREATE ALL 11 COMMUNITY TABLES IN STRICT DEPENDENCY ORDER
-- ==============================================================================

-- 1.1 communities (Base table: depends only on existing profiles and hobbies)
CREATE TABLE IF NOT EXISTS public.communities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 3 AND char_length(name) <= 60),
  description TEXT CHECK (char_length(description) <= 1000),
  avatar_url TEXT,
  cover_url TEXT,
  community_type TEXT NOT NULL CHECK (community_type IN ('hobby', 'location', 'hobby_location', 'custom')),
  hobby_id UUID REFERENCES public.hobbies(id) ON DELETE SET NULL,
  location_name TEXT,
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  city TEXT,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private', 'invite_only')),
  join_rule TEXT NOT NULL DEFAULT 'anyone_can_join' CHECK (join_rule IN ('anyone_can_join', 'request_to_join')),
  member_limit INTEGER CHECK (member_limit IS NULL OR member_limit >= 2),
  invite_permission TEXT NOT NULL DEFAULT 'all_members' CHECK (invite_permission IN ('owner_only', 'owner_and_admins', 'all_members')),
  activity_creation_permission TEXT NOT NULL DEFAULT 'all_members' CHECK (activity_creation_permission IN ('owner_only', 'owner_and_admins', 'all_members')),
  admin_activities_require_approval BOOLEAN NOT NULL DEFAULT false,
  is_verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_communities_owner_id ON public.communities(owner_id);
CREATE INDEX IF NOT EXISTS idx_communities_hobby_id ON public.communities(hobby_id);
CREATE INDEX IF NOT EXISTS idx_communities_visibility ON public.communities(visibility);
CREATE INDEX IF NOT EXISTS idx_communities_city ON public.communities(city);


-- 1.2 community_members (Depends on communities, profiles)
CREATE TABLE IF NOT EXISTS public.community_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (community_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_community_members_community_id ON public.community_members(community_id);
CREATE INDEX IF NOT EXISTS idx_community_members_user_id ON public.community_members(user_id);
CREATE INDEX IF NOT EXISTS idx_community_members_role ON public.community_members(community_id, role);


-- 1.3 community_join_requests (Depends on communities, profiles)
CREATE TABLE IF NOT EXISTS public.community_join_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
  note TEXT CHECK (char_length(note) <= 250),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pending_join_request 
  ON public.community_join_requests(community_id, user_id) 
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_community_join_requests_comm_status 
  ON public.community_join_requests(community_id, status);


-- 1.4 community_invites (Depends on communities, profiles)
CREATE TABLE IF NOT EXISTS public.community_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  inviter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invitee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pending_invite 
  ON public.community_invites(community_id, invitee_id) 
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_community_invites_invitee_status 
  ON public.community_invites(invitee_id, status);


-- 1.5 community_messages (Depends on communities, profiles)
CREATE TABLE IF NOT EXISTS public.community_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(trim(content)) > 0 AND char_length(content) <= 2000),
  message_type TEXT NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image')),
  media_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_community_messages_timeline 
  ON public.community_messages(community_id, created_at DESC);


-- 1.6 community_discussions (Depends on communities, profiles)
CREATE TABLE IF NOT EXISTS public.community_discussions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('post', 'question', 'poll', 'recommendation', 'announcement')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 3 AND char_length(title) <= 120),
  content TEXT NOT NULL CHECK (char_length(trim(content)) > 0 AND char_length(content) <= 3000),
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_community_discussions_lookup 
  ON public.community_discussions(community_id, is_pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_discussions_type 
  ON public.community_discussions(community_id, type);


-- 1.7 community_discussion_replies (Depends on community_discussions, profiles)
CREATE TABLE IF NOT EXISTS public.community_discussion_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  discussion_id UUID NOT NULL REFERENCES public.community_discussions(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(trim(content)) > 0 AND char_length(content) <= 1500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_discussion_replies_timeline 
  ON public.community_discussion_replies(discussion_id, created_at ASC);


-- 1.8 community_discussion_poll_options (Depends on community_discussions)
CREATE TABLE IF NOT EXISTS public.community_discussion_poll_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  discussion_id UUID NOT NULL REFERENCES public.community_discussions(id) ON DELETE CASCADE,
  option_text TEXT NOT NULL CHECK (char_length(trim(option_text)) > 0 AND char_length(option_text) <= 100),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_poll_options_discussion_id 
  ON public.community_discussion_poll_options(discussion_id, sort_order ASC);


-- 1.9 community_discussion_poll_votes (Depends on community_discussions, poll_options, profiles)
CREATE TABLE IF NOT EXISTS public.community_discussion_poll_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  discussion_id UUID NOT NULL REFERENCES public.community_discussions(id) ON DELETE CASCADE,
  poll_option_id UUID NOT NULL REFERENCES public.community_discussion_poll_options(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (discussion_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_poll_votes_option_id 
  ON public.community_discussion_poll_votes(poll_option_id);


-- 1.10 community_places (Depends on communities, reward_partners, profiles)
CREATE TABLE IF NOT EXISTS public.community_places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  venue_id UUID NOT NULL REFERENCES public.reward_partners(id) ON DELETE CASCADE,
  notes TEXT CHECK (char_length(notes) <= 300),
  added_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (community_id, venue_id)
);

CREATE INDEX IF NOT EXISTS idx_community_places_community_id 
  ON public.community_places(community_id);


-- 1.11 community_reports (Depends on communities, profiles)
CREATE TABLE IF NOT EXISTS public.community_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  community_id UUID NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('community', 'discussion', 'reply', 'member')),
  target_id UUID NOT NULL,
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) >= 3),
  details TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'actioned', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_community_reports_queue 
  ON public.community_reports(community_id, status);


-- ==============================================================================
-- 2. EXTEND EXISTING TABLES (Now that public.communities exists)
-- ==============================================================================

-- 2.1 Extend activities table with community_id and approval_status
ALTER TABLE public.activities 
  ADD COLUMN IF NOT EXISTS community_id UUID REFERENCES public.communities(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'published';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'activities_approval_status_check'
  ) THEN
    ALTER TABLE public.activities ADD CONSTRAINT activities_approval_status_check
      CHECK (approval_status IN ('published', 'pending_approval', 'rejected'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_activities_community_id ON public.activities(community_id);
CREATE INDEX IF NOT EXISTS idx_activities_community_approval ON public.activities(community_id, approval_status);


-- 2.2 Extend notifications table with community_id and update type constraint
ALTER TABLE public.notifications 
  ADD COLUMN IF NOT EXISTS community_id UUID REFERENCES public.communities(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_community_id ON public.notifications(community_id);

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check CHECK (type IN (
  'system',
  'activity_joined',
  'activity_left',
  'activity_starting',
  'activity_cancelled',
  'activity_join_requested',
  'activity_join_accepted',
  'activity_join_approved',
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
  'booking_refund_completed',
  -- New Community Notification Types
  'community_invite',
  'community_join_requested',
  'community_join_accepted',
  'community_join_rejected',
  'community_announcement',
  'community_discussion_reply',
  'community_activity_created',
  'community_activity_approval_needed',
  'community_activity_approved',
  'community_activity_rejected',
  'community_ownership_transferred',
  'community_member_promoted',
  'community_member_demoted',
  'community_member_removed',
  'hangout_request',
  'hangout_accepted'
));


-- ==============================================================================
-- 3. HELPER FUNCTIONS & TRIGGERS (Referenced by RLS and RPCs)
-- ==============================================================================

-- 3.1 is_community_member helper
CREATE OR REPLACE FUNCTION public.is_community_member(p_cid UUID, p_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.community_members
    WHERE community_id = p_cid AND user_id = p_uid
  );
$$;

-- 3.2 get_community_role helper
CREATE OR REPLACE FUNCTION public.get_community_role(p_cid UUID, p_uid UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.community_members
  WHERE community_id = p_cid AND user_id = p_uid
  LIMIT 1;
$$;

-- 3.3 Trigger function: enforce max 5 owned communities
CREATE OR REPLACE FUNCTION public.check_community_owner_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (SELECT COUNT(*) FROM public.communities WHERE owner_id = NEW.owner_id) >= 5 THEN
    RAISE EXCEPTION 'A user can only create or own a maximum of 5 communities';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_community_owner_limit ON public.communities;
CREATE TRIGGER trg_enforce_community_owner_limit
  BEFORE INSERT ON public.communities
  FOR EACH ROW
  EXECUTE FUNCTION public.check_community_owner_limit();


-- ==============================================================================
-- 4. ENABLE RLS & CREATE POLICIES (All tables and helper functions now exist)
-- ==============================================================================

ALTER TABLE public.communities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_discussions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_discussion_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_discussion_poll_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_discussion_poll_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_places ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;

-- 4.1 communities policies
DROP POLICY IF EXISTS "Communities are viewable based on visibility and membership" ON public.communities;
CREATE POLICY "Communities are viewable based on visibility and membership"
  ON public.communities FOR SELECT
  TO authenticated
  USING (
    visibility = 'public' 
    OR is_community_member(id, auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.community_invites 
      WHERE community_id = id AND invitee_id = auth.uid() AND status = 'pending'
    )
  );

DROP POLICY IF EXISTS "Communities are insertable by authenticated users" ON public.communities;
CREATE POLICY "Communities are insertable by authenticated users"
  ON public.communities FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Communities are updatable by owner only" ON public.communities;
CREATE POLICY "Communities are updatable by owner only"
  ON public.communities FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Communities are deletable by owner only" ON public.communities;
CREATE POLICY "Communities are deletable by owner only"
  ON public.communities FOR DELETE
  TO authenticated
  USING (auth.uid() = owner_id);


-- 4.2 community_members policies
DROP POLICY IF EXISTS "Community members viewable by members or public community visitors" ON public.community_members;
CREATE POLICY "Community members viewable by members or public community visitors"
  ON public.community_members FOR SELECT
  TO authenticated
  USING (
    is_community_member(community_id, auth.uid())
    OR (SELECT visibility FROM public.communities WHERE id = community_id) = 'public'
  );

DROP POLICY IF EXISTS "Members cannot self-insert directly" ON public.community_members;
CREATE POLICY "Members cannot self-insert directly"
  ON public.community_members FOR INSERT
  TO authenticated
  WITH CHECK (false);

DROP POLICY IF EXISTS "Member roles updatable by owner only" ON public.community_members;
CREATE POLICY "Member roles updatable by owner only"
  ON public.community_members FOR UPDATE
  TO authenticated
  USING (get_community_role(community_id, auth.uid()) = 'owner');

DROP POLICY IF EXISTS "Members can leave or be removed by owner/admin" ON public.community_members;
CREATE POLICY "Members can leave or be removed by owner/admin"
  ON public.community_members FOR DELETE
  TO authenticated
  USING (
    auth.uid() = user_id 
    OR get_community_role(community_id, auth.uid()) IN ('owner', 'admin')
  );


-- 4.3 community_messages policies (Permanent Community Chat)
DROP POLICY IF EXISTS "Community messages viewable by members only" ON public.community_messages;
CREATE POLICY "Community messages viewable by members only"
  ON public.community_messages FOR SELECT
  TO authenticated
  USING (is_community_member(community_id, auth.uid()));

DROP POLICY IF EXISTS "Community messages insertable by members only" ON public.community_messages;
CREATE POLICY "Community messages insertable by members only"
  ON public.community_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id 
    AND is_community_member(community_id, auth.uid())
  );


-- 4.4 community_discussions policies
DROP POLICY IF EXISTS "Discussions viewable by members or public community visitors" ON public.community_discussions;
CREATE POLICY "Discussions viewable by members or public community visitors"
  ON public.community_discussions FOR SELECT
  TO authenticated
  USING (
    is_community_member(community_id, auth.uid())
    OR (SELECT visibility FROM public.communities WHERE id = community_id) = 'public'
  );

DROP POLICY IF EXISTS "Discussions insertable by active members" ON public.community_discussions;
CREATE POLICY "Discussions insertable by active members"
  ON public.community_discussions FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = author_id 
    AND is_community_member(community_id, auth.uid())
    AND (
      type != 'announcement' 
      OR get_community_role(community_id, auth.uid()) IN ('owner', 'admin')
    )
  );

DROP POLICY IF EXISTS "Discussions updatable by author or owner/admin" ON public.community_discussions;
CREATE POLICY "Discussions updatable by author or owner/admin"
  ON public.community_discussions FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = author_id 
    OR get_community_role(community_id, auth.uid()) IN ('owner', 'admin')
  );

DROP POLICY IF EXISTS "Discussions deletable by author or owner/admin" ON public.community_discussions;
CREATE POLICY "Discussions deletable by author or owner/admin"
  ON public.community_discussions FOR DELETE
  TO authenticated
  USING (
    auth.uid() = author_id 
    OR get_community_role(community_id, auth.uid()) IN ('owner', 'admin')
  );


-- 4.5 community_discussion_replies policies
DROP POLICY IF EXISTS "Replies viewable by members or public visitors" ON public.community_discussion_replies;
CREATE POLICY "Replies viewable by members or public visitors"
  ON public.community_discussion_replies FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.community_discussions d
      WHERE d.id = discussion_id
        AND (is_community_member(d.community_id, auth.uid()) 
             OR (SELECT visibility FROM public.communities WHERE id = d.community_id) = 'public')
    )
  );

DROP POLICY IF EXISTS "Replies insertable by active members" ON public.community_discussion_replies;
CREATE POLICY "Replies insertable by active members"
  ON public.community_discussion_replies FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = author_id 
    AND EXISTS (
      SELECT 1 FROM public.community_discussions d
      WHERE d.id = discussion_id AND is_community_member(d.community_id, auth.uid())
    )
  );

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


-- 4.6 community_discussion_poll_options & votes policies
DROP POLICY IF EXISTS "Poll options viewable with discussion" ON public.community_discussion_poll_options;
CREATE POLICY "Poll options viewable with discussion"
  ON public.community_discussion_poll_options FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Poll votes viewable by active members" ON public.community_discussion_poll_votes;
CREATE POLICY "Poll votes viewable by active members"
  ON public.community_discussion_poll_votes FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.community_discussions d
      WHERE d.id = discussion_id AND is_community_member(d.community_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS "Poll votes insertable by active members" ON public.community_discussion_poll_votes;
CREATE POLICY "Poll votes insertable by active members"
  ON public.community_discussion_poll_votes FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.community_discussions d
      WHERE d.id = discussion_id AND is_community_member(d.community_id, auth.uid())
    )
  );


-- 4.7 community_places policies
DROP POLICY IF EXISTS "Community places viewable by members or public visitors" ON public.community_places;
CREATE POLICY "Community places viewable by members or public visitors"
  ON public.community_places FOR SELECT
  TO authenticated
  USING (
    is_community_member(community_id, auth.uid())
    OR (SELECT visibility FROM public.communities WHERE id = community_id) = 'public'
  );

DROP POLICY IF EXISTS "Community places insertable by owner or admin" ON public.community_places;
CREATE POLICY "Community places insertable by owner or admin"
  ON public.community_places FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = added_by 
    AND get_community_role(community_id, auth.uid()) IN ('owner', 'admin')
  );

DROP POLICY IF EXISTS "Community places deletable by owner or admin" ON public.community_places;
CREATE POLICY "Community places deletable by owner or admin"
  ON public.community_places FOR DELETE
  TO authenticated
  USING (get_community_role(community_id, auth.uid()) IN ('owner', 'admin'));


-- 4.8 community_reports policies
DROP POLICY IF EXISTS "Reports insertable by any authenticated user" ON public.community_reports;
CREATE POLICY "Reports insertable by any authenticated user"
  ON public.community_reports FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Reports viewable by reporter or community owner" ON public.community_reports;
CREATE POLICY "Reports viewable by reporter or community owner"
  ON public.community_reports FOR SELECT
  TO authenticated
  USING (
    auth.uid() = reporter_id 
    OR get_community_role(community_id, auth.uid()) = 'owner'
  );


-- ==============================================================================
-- 5. ATOMIC RPCs / STORED PROCEDURES
-- ==============================================================================

-- 5.1 RPC: create_community
CREATE OR REPLACE FUNCTION public.create_community(
  p_name TEXT,
  p_description TEXT,
  p_community_type TEXT,
  p_hobby_id UUID,
  p_location_name TEXT,
  p_city TEXT,
  p_visibility TEXT,
  p_join_rule TEXT,
  p_member_limit INTEGER,
  p_invite_permission TEXT,
  p_activity_creation_permission TEXT,
  p_admin_activities_require_approval BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_comm_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- 1. Check max 5 owned communities limit
  IF (SELECT COUNT(*) FROM public.communities WHERE owner_id = v_uid) >= 5 THEN
    RAISE EXCEPTION 'You cannot create or own more than 5 communities';
  END IF;

  -- 2. Insert community record
  INSERT INTO public.communities (
    name,
    description,
    community_type,
    hobby_id,
    location_name,
    city,
    owner_id,
    visibility,
    join_rule,
    member_limit,
    invite_permission,
    activity_creation_permission,
    admin_activities_require_approval
  ) VALUES (
    trim(p_name),
    trim(p_description),
    p_community_type,
    p_hobby_id,
    p_location_name,
    p_city,
    v_uid,
    COALESCE(p_visibility, 'public'),
    COALESCE(p_join_rule, 'anyone_can_join'),
    p_member_limit,
    COALESCE(p_invite_permission, 'all_members'),
    COALESCE(p_activity_creation_permission, 'all_members'),
    COALESCE(p_admin_activities_require_approval, false)
  )
  RETURNING id INTO v_comm_id;

  -- 3. Atomically assign caller as 'owner' in community_members
  INSERT INTO public.community_members (community_id, user_id, role, joined_at)
  VALUES (v_comm_id, v_uid, 'owner', now());

  RETURN jsonb_build_object('success', true, 'community_id', v_comm_id);
END;
$$;


-- 5.2 RPC: join_community
CREATE OR REPLACE FUNCTION public.join_community(p_community_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_comm RECORD;
  v_member_count INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- 1. Lock community row for update to ensure atomic capacity check
  SELECT * INTO v_comm
  FROM public.communities
  WHERE id = p_community_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Community not found';
  END IF;

  -- 2. Validate visibility and join rule
  IF v_comm.visibility != 'public' THEN
    RAISE EXCEPTION 'This community is private or invite-only. Please submit a join request or wait for an invitation.';
  END IF;

  IF v_comm.join_rule != 'anyone_can_join' THEN
    RAISE EXCEPTION 'This community requires approval to join. Please submit a request to join.';
  END IF;

  -- 3. Check if already a member
  IF EXISTS (SELECT 1 FROM public.community_members WHERE community_id = p_community_id AND user_id = v_uid) THEN
    RETURN jsonb_build_object('success', true, 'status', 'already_joined');
  END IF;

  -- 4. Check capacity limit
  IF v_comm.member_limit IS NOT NULL THEN
    SELECT COUNT(*) INTO v_member_count
    FROM public.community_members
    WHERE community_id = p_community_id;

    IF v_member_count >= v_comm.member_limit THEN
      RAISE EXCEPTION 'Community has reached its member limit';
    END IF;
  END IF;

  -- 5. Insert member record
  INSERT INTO public.community_members (community_id, user_id, role, joined_at)
  VALUES (p_community_id, v_uid, 'member', now());

  -- 6. Clean up any lingering pending join requests
  DELETE FROM public.community_join_requests 
  WHERE community_id = p_community_id AND user_id = v_uid;

  RETURN jsonb_build_object('success', true, 'status', 'joined');
END;
$$;


-- 5.3 RPC: request_to_join_community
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

  -- Insert or reset pending join request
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


-- 5.4 RPC: review_community_join_request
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

  -- Verify caller role is owner or admin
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

    -- Notify applicant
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


-- 5.5 RPC: set_community_member_role (Owner Only)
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

  -- Notify user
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


-- 5.6 RPC: remove_community_member
CREATE OR REPLACE FUNCTION public.remove_community_member(
  p_community_id UUID,
  p_target_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_caller_role TEXT;
  v_target_role TEXT;
  v_comm RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_comm FROM public.communities WHERE id = p_community_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Community not found';
  END IF;

  SELECT role INTO v_caller_role FROM public.community_members 
  WHERE community_id = p_community_id AND user_id = v_uid;

  SELECT role INTO v_target_role FROM public.community_members 
  WHERE community_id = p_community_id AND user_id = p_target_user_id;

  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'Target user is not a member of this community';
  END IF;

  IF v_target_role = 'owner' THEN
    RAISE EXCEPTION 'The community owner cannot be removed';
  END IF;

  -- Authorization check:
  -- Owner can remove anyone (except self, checked above)
  -- Admin can remove normal members only; Admin CANNOT remove another Admin or Owner
  IF v_caller_role = 'owner' THEN
    -- Allowed
  ELSIF v_caller_role = 'admin' THEN
    IF v_target_role != 'member' THEN
      RAISE EXCEPTION 'Admins can only remove normal members. You cannot remove another admin or the owner.';
    END IF;
  ELSE
    RAISE EXCEPTION 'You do not have permission to remove members';
  END IF;

  -- Delete membership
  DELETE FROM public.community_members 
  WHERE community_id = p_community_id AND user_id = p_target_user_id;

  -- Notify removed user
  INSERT INTO public.notifications (
    user_id, actor_id, community_id, type, title, body, read
  ) VALUES (
    p_target_user_id,
    v_uid,
    p_community_id,
    'community_member_removed',
    'Community Membership Removed',
    'You were removed from "' || v_comm.name || '"',
    false
  );

  RETURN jsonb_build_object('success', true);
END;
$$;


-- 5.7 RPC: leave_community
CREATE OR REPLACE FUNCTION public.leave_community(p_community_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_role TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT role INTO v_role FROM public.community_members 
  WHERE community_id = p_community_id AND user_id = v_uid;

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'You are not a member of this community';
  END IF;

  -- Owner is strictly blocked from leaving without transferring ownership first
  IF v_role = 'owner' THEN
    RAISE EXCEPTION 'Owners cannot leave the community. Transfer ownership to another member before leaving.';
  END IF;

  DELETE FROM public.community_members 
  WHERE community_id = p_community_id AND user_id = v_uid;

  RETURN jsonb_build_object('success', true);
END;
$$;


-- 5.8 RPC: transfer_community_ownership
CREATE OR REPLACE FUNCTION public.transfer_community_ownership(
  p_community_id UUID,
  p_new_owner_id UUID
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

  -- 1. Lock community row
  SELECT * INTO v_comm FROM public.communities WHERE id = p_community_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Community not found';
  END IF;

  -- 2. Verify caller is owner
  IF v_comm.owner_id != v_uid THEN
    RAISE EXCEPTION 'Only the community owner can transfer ownership';
  END IF;

  IF p_new_owner_id = v_uid THEN
    RAISE EXCEPTION 'You already own this community';
  END IF;

  -- 3. Verify recipient is active member
  SELECT role INTO v_target_role FROM public.community_members 
  WHERE community_id = p_community_id AND user_id = p_new_owner_id;

  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'The nominated user must be an active member of this community';
  END IF;

  -- 4. Check recipient 5-community limit
  IF (SELECT COUNT(*) FROM public.communities WHERE owner_id = p_new_owner_id) >= 5 THEN
    RAISE EXCEPTION 'The nominated member already owns the maximum limit of 5 communities';
  END IF;

  -- 5. Atomic state transition
  UPDATE public.communities 
  SET owner_id = p_new_owner_id, updated_at = now() 
  WHERE id = p_community_id;

  UPDATE public.community_members 
  SET role = 'owner' 
  WHERE community_id = p_community_id AND user_id = p_new_owner_id;

  UPDATE public.community_members 
  SET role = 'member' 
  WHERE community_id = p_community_id AND user_id = v_uid;

  -- 6. Notify new owner
  INSERT INTO public.notifications (
    user_id, actor_id, community_id, type, title, body, read
  ) VALUES (
    p_new_owner_id,
    v_uid,
    p_community_id,
    'community_ownership_transferred',
    'Community Ownership Transferred',
    'You are now the Owner of "' || v_comm.name || '"',
    false
  );

  RETURN jsonb_build_object('success', true, 'new_owner_id', p_new_owner_id);
END;
$$;


-- 5.9 RPC: delete_community
CREATE OR REPLACE FUNCTION public.delete_community(p_community_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_comm RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_comm FROM public.communities WHERE id = p_community_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Community not found';
  END IF;

  IF v_comm.owner_id != v_uid THEN
    RAISE EXCEPTION 'Only the community owner can delete the community';
  END IF;

  -- 1. Cancel active upcoming community activities so participants receive cancellation notice
  UPDATE public.activities 
  SET status = 'cancelled'
  WHERE community_id = p_community_id 
    AND status IN ('open', 'full') 
    AND end_at > now();

  -- 2. Detach past/completed activities so historical records are preserved
  UPDATE public.activities 
  SET community_id = NULL 
  WHERE community_id = p_community_id;

  -- 3. Detach notifications
  UPDATE public.notifications 
  SET community_id = NULL 
  WHERE community_id = p_community_id;

  -- 4. Delete community record (cascades to members, messages, discussions, places, etc.)
  DELETE FROM public.communities WHERE id = p_community_id;

  RETURN jsonb_build_object('success', true);
END;
$$;


-- 5.10 UPDATE request_to_join_activity TO ENFORCE COMMUNITY MEMBERSHIP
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

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  -- COMMUNITY MEMBERSHIP GUARD:
  -- If activity is scoped to a community, only active members can join
  IF v_act.community_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.community_members 
      WHERE community_id = v_act.community_id AND user_id = v_uid
    ) THEN
      RAISE EXCEPTION 'This activity is exclusive to community members. Please join the community first.';
    END IF;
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


-- 5.11 UPDATE delete_user_account WITH DETERMINISTIC COMMUNITY SUCCESSION
CREATE OR REPLACE FUNCTION public.delete_user_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
  v_comm RECORD;
  v_successor_id UUID;
BEGIN
  -- 1. Get authenticated user ID
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- 2. RESOLVE OWNED COMMUNITIES (Deterministic Succession Exception)
  FOR v_comm IN 
    SELECT id, name FROM public.communities WHERE owner_id = v_user_id
  LOOP
    -- Find earliest joined Admin
    SELECT user_id INTO v_successor_id
    FROM public.community_members
    WHERE community_id = v_comm.id 
      AND user_id != v_user_id 
      AND role = 'admin'
    ORDER BY joined_at ASC
    LIMIT 1;

    -- If no admin, find earliest joined Member
    IF v_successor_id IS NULL THEN
      SELECT user_id INTO v_successor_id
      FROM public.community_members
      WHERE community_id = v_comm.id 
        AND user_id != v_user_id
      ORDER BY joined_at ASC
      LIMIT 1;
    END IF;

    -- If a successor exists, transfer ownership
    IF v_successor_id IS NOT NULL THEN
      UPDATE public.communities 
      SET owner_id = v_successor_id, updated_at = pg_catalog.now() 
      WHERE id = v_comm.id;

      UPDATE public.community_members 
      SET role = 'owner' 
      WHERE community_id = v_comm.id AND user_id = v_successor_id;

      -- Notify successor
      INSERT INTO public.notifications (
        user_id, community_id, type, title, body, read
      ) VALUES (
        v_successor_id,
        v_comm.id,
        'community_ownership_transferred',
        'Community Ownership Assumed',
        'You have succeeded as the Owner of "' || v_comm.name || '"',
        false
      );
    ELSE
      -- Deleting user was the sole member; delete the community cleanly
      DELETE FROM public.communities WHERE id = v_comm.id;
    END IF;
  END LOOP;

  -- 3. Notify participants and cancel active hosted activities
  UPDATE public.activities
  SET status = 'cancelled'
  WHERE creator_id = v_user_id
    AND status IN ('open', 'full')
    AND end_at > pg_catalog.now();

  -- 4. Detach activity references on notifications
  UPDATE public.notifications
  SET activity_id = NULL
  WHERE activity_id IN (
    SELECT id FROM public.activities WHERE creator_id = v_user_id
  );

  -- 5. Delete user-owned storage metadata
  DELETE FROM storage.objects
  WHERE bucket_id IN ('avatars', 'stories', 'posts')
    AND (storage.foldername(name))[1] = v_user_id::text;

  -- 6. Delete auth.users record (Cascades to profiles and child relational tables)
  DELETE FROM auth.users WHERE id = v_user_id;

END;
$$;


-- ==============================================================================
-- 6. GRANT EXECUTE WITH EXACT PARAMETER SIGNATURES
-- ==============================================================================

GRANT EXECUTE ON FUNCTION public.is_community_member(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_community_role(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_community(TEXT, TEXT, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_community(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_to_join_community(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_community_join_request(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_community_member_role(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_community_member(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_community(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_community_ownership(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_community(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_to_join_activity(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_user_account() TO authenticated;

COMMIT;
