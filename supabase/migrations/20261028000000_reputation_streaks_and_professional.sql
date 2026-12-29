-- ==============================================================================
-- HobbyCircle — Reputation, Streaks & Professional Workspace V1
-- File: supabase/migrations/20261028000000_reputation_streaks_and_professional.sql
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. EXTEND NOTIFICATIONS TYPE CHECK
-- ------------------------------------------------------------------------------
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
    'activity_join_approved',
    'activity_join_declined',
    'activity_request_accepted',
    'activity_request_declined',
    'activity_participant_removed',
    'connection_requested',
    'connection_accepted',
    'hangout_accepted',
    'hangout_request',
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
    -- New notification types:
    'reputation_changed',
    'absence_recorded',
    'absence_disputed',
    'dispute_resolved',
    'organizer_reported',
    'organizer_report_resolved',
    'streak_milestone',
    'streak_recovery_available',
    'streak_recovered',
    'application_submitted',
    'application_status_changed',
    'org_invitation'
  ));

-- ------------------------------------------------------------------------------
-- 2. ORGANIZATIONS & PROFESSIONAL PROFILES
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE,
  description TEXT,
  logo_url TEXT,
  cover_url TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  website_url TEXT,
  location TEXT,
  verification_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified', 'verification_pending', 'verified')),
  verified_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_organizations_created_by ON public.organizations(created_by);
CREATE INDEX IF NOT EXISTS idx_organizations_verification ON public.organizations(verification_status);

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Organizations are viewable by authenticated users" ON public.organizations;
CREATE POLICY "Organizations are viewable by authenticated users"
  ON public.organizations FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated users can create organizations" ON public.organizations;
CREATE POLICY "Authenticated users can create organizations"
  ON public.organizations FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

-- Organization Members
CREATE TABLE IF NOT EXISTS public.organization_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'reviewer'
    CHECK (role IN ('owner', 'admin', 'event_manager', 'reviewer')),
  permissions JSONB NOT NULL DEFAULT '{
    "edit_org_details": false,
    "invite_remove_members": false,
    "create_edit_events": true,
    "manage_applications": true,
    "view_applicant_pii": false,
    "export_applicant_data": false,
    "manage_attendance": true,
    "handle_reputation_disputes": false
  }'::jsonb,
  invited_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_org_members_user ON public.organization_members(user_id);
CREATE INDEX IF NOT EXISTS idx_org_members_org ON public.organization_members(organization_id);

ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;

-- Organization update policy (depends on organization_members)
DROP POLICY IF EXISTS "Organization owners/admins can update organizations" ON public.organizations;
CREATE POLICY "Organization owners/admins can update organizations"
  ON public.organizations FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = created_by
    OR EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.organization_id = organizations.id
        AND om.user_id = auth.uid()
        AND om.role IN ('owner', 'admin')
    )
  );

-- Ensure activities has organization_id and professional columns early so subsequent policies can reference them safely
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'is_professional'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN is_professional BOOLEAN NOT NULL DEFAULT false;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'organization_id'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'event_type'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN event_type TEXT DEFAULT 'standard';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'registration_mode'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN registration_mode TEXT DEFAULT 'instant';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'registration_opens_at'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN registration_opens_at TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'registration_closes_at'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN registration_closes_at TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'eligibility_criteria'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN eligibility_criteria TEXT;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'waitlist_enabled'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN waitlist_enabled BOOLEAN NOT NULL DEFAULT true;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'instructions'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN instructions TEXT;
  END IF;
END $$;

-- Helper functions to prevent infinite recursion in organization_members RLS
CREATE OR REPLACE FUNCTION public.is_org_admin_or_owner(p_org_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organizations o
    WHERE o.id = p_org_id AND o.created_by = p_user_id
  ) OR EXISTS (
    SELECT 1 FROM public.organization_members om
    WHERE om.organization_id = p_org_id
      AND om.user_id = p_user_id
      AND om.role IN ('owner', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_member(p_org_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members om
    WHERE om.organization_id = p_org_id AND om.user_id = p_user_id
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_org_admin_or_owner(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_org_member(UUID, UUID) TO authenticated;

DROP POLICY IF EXISTS "Org members viewable by org members" ON public.organization_members;
CREATE POLICY "Org members viewable by org members"
  ON public.organization_members FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.is_org_member(organization_id, auth.uid())
  );

DROP POLICY IF EXISTS "Org owners and admins can insert members" ON public.organization_members;
CREATE POLICY "Org owners and admins can insert members"
  ON public.organization_members FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_org_admin_or_owner(organization_id, auth.uid())
  );

DROP POLICY IF EXISTS "Org owners and admins can update members" ON public.organization_members;
CREATE POLICY "Org owners and admins can update members"
  ON public.organization_members FOR UPDATE
  TO authenticated
  USING (
    public.is_org_admin_or_owner(organization_id, auth.uid())
  );

DROP POLICY IF EXISTS "Org owners and admins can delete members" ON public.organization_members;
CREATE POLICY "Org owners and admins can delete members"
  ON public.organization_members FOR DELETE
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.is_org_admin_or_owner(organization_id, auth.uid())
  );

-- Professional Profiles (Personal account in Professional Mode)
CREATE TABLE IF NOT EXISTS public.professional_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  headline TEXT,
  business_name TEXT,
  bio TEXT,
  website_url TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  experience_years INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.professional_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Professional profiles are viewable by authenticated users" ON public.professional_profiles;
CREATE POLICY "Professional profiles are viewable by authenticated users"
  ON public.professional_profiles FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Users can upsert own professional profile" ON public.professional_profiles;
CREATE POLICY "Users can upsert own professional profile"
  ON public.professional_profiles FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 3. REPUTATION MODEL & LEDGER
-- ------------------------------------------------------------------------------
-- Scores table: cached 0-100 current score for participants, organizers, organizations
CREATE TABLE IF NOT EXISTS public.reputation_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('participant', 'organizer', 'organization')),
  entity_id UUID NOT NULL,
  score INTEGER NOT NULL DEFAULT 100 CHECK (score >= 0 AND score <= 100),
  total_events INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (entity_type, entity_id)
);

CREATE INDEX IF NOT EXISTS idx_reputation_scores_lookup ON public.reputation_scores(entity_type, entity_id);

ALTER TABLE public.reputation_scores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Reputation scores viewable by authenticated users" ON public.reputation_scores;
CREATE POLICY "Reputation scores viewable by authenticated users"
  ON public.reputation_scores FOR SELECT
  TO authenticated
  USING (true);

-- No direct client insert/update/delete on scores
REVOKE INSERT, UPDATE, DELETE ON public.reputation_scores FROM PUBLIC, anon, authenticated;

-- Append-only reputation event ledger
CREATE TABLE IF NOT EXISTS public.reputation_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('participant', 'organizer', 'organization')),
  entity_id UUID NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'attendance_verified',
    'no_show',
    'late_cancellation',
    'organizer_cancel_no_notice',
    'material_inaccuracy',
    'promised_facility_missing',
    'activity_cancel_unnotified',
    'repeated_failure_penalty',
    'dispute_reversal',
    'admin_adjustment'
  )),
  points_change INTEGER NOT NULL,
  score_before INTEGER NOT NULL,
  score_after INTEGER NOT NULL,
  reason TEXT NOT NULL,
  activity_id UUID REFERENCES public.activities(id) ON DELETE SET NULL,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  dispute_id UUID,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reputation_events_entity ON public.reputation_events(entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reputation_events_activity ON public.reputation_events(activity_id);

ALTER TABLE public.reputation_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Reputation events viewable by owners and org members" ON public.reputation_events;
CREATE POLICY "Reputation events viewable by owners and org members"
  ON public.reputation_events FOR SELECT
  TO authenticated
  USING (
    (entity_type IN ('participant', 'organizer') AND entity_id = auth.uid())
    OR (entity_type = 'organization' AND EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.organization_id = reputation_events.entity_id
        AND om.user_id = auth.uid()
    ))
  );

REVOKE INSERT, UPDATE, DELETE ON public.reputation_events FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 4. ATTENDANCE ABSENCES & RESTRICTIONS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activity_absences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  marked_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reason TEXT NOT NULL DEFAULT 'Did not attend scheduled activity',
  points_deducted INTEGER NOT NULL DEFAULT 15,
  status TEXT NOT NULL DEFAULT 'recorded'
    CHECK (status IN ('recorded', 'disputed', 'overturned', 'upheld')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (activity_id, participant_id)
);

CREATE INDEX IF NOT EXISTS idx_activity_absences_part ON public.activity_absences(participant_id);
CREATE INDEX IF NOT EXISTS idx_activity_absences_act ON public.activity_absences(activity_id);

ALTER TABLE public.activity_absences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Absences viewable by participant and organizers" ON public.activity_absences;
CREATE POLICY "Absences viewable by participant and organizers"
  ON public.activity_absences FOR SELECT
  TO authenticated
  USING (
    participant_id = auth.uid()
    OR marked_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = activity_absences.activity_id
        AND (a.creator_id = auth.uid() OR (
          a.organization_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.organization_members om
            WHERE om.organization_id = a.organization_id
              AND om.user_id = auth.uid()
          )
        ))
    )
  );

REVOKE INSERT, UPDATE, DELETE ON public.activity_absences FROM PUBLIC, anon, authenticated;

-- User Restrictions (e.g. 12-hour join ban after no-show)
CREATE TABLE IF NOT EXISTS public.user_restrictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  restriction_type TEXT NOT NULL DEFAULT 'activity_join_ban'
    CHECK (restriction_type IN ('activity_join_ban', 'full_ban')),
  reason TEXT NOT NULL,
  source_absence_id UUID REFERENCES public.activity_absences(id) ON DELETE SET NULL,
  activity_id UUID REFERENCES public.activities(id) ON DELETE SET NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  revoked_at TIMESTAMPTZ,
  revocation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_restrictions_active ON public.user_restrictions(user_id, is_active, expires_at);

ALTER TABLE public.user_restrictions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own restrictions" ON public.user_restrictions;
CREATE POLICY "Users can view own restrictions"
  ON public.user_restrictions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

REVOKE INSERT, UPDATE, DELETE ON public.user_restrictions FROM PUBLIC, anon, authenticated;

-- Absence Disputes
CREATE TABLE IF NOT EXISTS public.absence_disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  absence_id UUID NOT NULL REFERENCES public.activity_absences(id) ON DELETE CASCADE UNIQUE,
  participant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  evidence_text TEXT,
  evidence_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'upheld', 'overturned')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewer_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_absence_disputes_part ON public.absence_disputes(participant_id);
CREATE INDEX IF NOT EXISTS idx_absence_disputes_status ON public.absence_disputes(status);

ALTER TABLE public.absence_disputes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Disputes viewable by participant and organizers" ON public.absence_disputes;
CREATE POLICY "Disputes viewable by participant and organizers"
  ON public.absence_disputes FOR SELECT
  TO authenticated
  USING (
    participant_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = absence_disputes.activity_id
        AND (a.creator_id = auth.uid() OR (
          a.organization_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.organization_members om
            WHERE om.organization_id = a.organization_id
              AND om.user_id = auth.uid()
          )
        ))
    )
  );

REVOKE INSERT, UPDATE, DELETE ON public.absence_disputes FROM PUBLIC, anon, authenticated;

-- Organizer Reliability Reports
CREATE TABLE IF NOT EXISTS public.organizer_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  organizer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  reason TEXT NOT NULL CHECK (reason IN (
    'incorrect_time_location',
    'uncommunicated_changes',
    'venue_unavailable',
    'facilities_not_provided',
    'organizer_no_show',
    'repeated_failure',
    'other'
  )),
  details TEXT NOT NULL,
  evidence_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'upheld', 'dismissed')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  penalty_applied INTEGER DEFAULT 0,
  reviewer_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_organizer_reports_org ON public.organizer_reports(organizer_id, status);

ALTER TABLE public.organizer_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Organizer reports viewable by reporter and organizer" ON public.organizer_reports;
CREATE POLICY "Organizer reports viewable by reporter and organizer"
  ON public.organizer_reports FOR SELECT
  TO authenticated
  USING (
    reporter_id = auth.uid()
    OR organizer_id = auth.uid()
    OR (organization_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.organization_id = organizer_reports.organization_id
        AND om.user_id = auth.uid()
    ))
  );

REVOKE INSERT, UPDATE, DELETE ON public.organizer_reports FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 5. WEEKLY STREAK RECOVERY
-- ------------------------------------------------------------------------------
-- Streak Recovery Redemptions (1 free per rolling 3-month period)
CREATE TABLE IF NOT EXISTS public.streak_recovery_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  missed_week_start DATE NOT NULL,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  next_eligible_at TIMESTAMPTZ NOT NULL,
  streak_before INTEGER NOT NULL,
  streak_after INTEGER NOT NULL,
  notes TEXT,
  -- DB-level guard: one recovery per user per calendar week (prevents race conditions)
  UNIQUE (user_id, missed_week_start)
);

-- Ensure unique constraint is safely applied on existing tables
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'streak_recovery_redemptions_user_id_missed_week_start_key'
       OR conname = 'unique_user_missed_week_recovery'
  ) THEN
    ALTER TABLE public.streak_recovery_redemptions
      ADD CONSTRAINT unique_user_missed_week_recovery UNIQUE (user_id, missed_week_start);
  END IF;
EXCEPTION
  WHEN duplicate_table OR duplicate_object THEN
    NULL;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_streak_recovery_user ON public.streak_recovery_redemptions(user_id, redeemed_at DESC);

ALTER TABLE public.streak_recovery_redemptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own streak recovery redemptions" ON public.streak_recovery_redemptions;
CREATE POLICY "Users can view own streak recovery redemptions"
  ON public.streak_recovery_redemptions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

REVOKE INSERT, UPDATE, DELETE ON public.streak_recovery_redemptions FROM PUBLIC, anon, authenticated;

-- Ensure reward_user_streaks has extra columns if needed
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reward_user_streaks' AND column_name = 'last_recovery_at'
  ) THEN
    ALTER TABLE public.reward_user_streaks ADD COLUMN last_recovery_at TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reward_user_streaks' AND column_name = 'streak_history'
  ) THEN
    ALTER TABLE public.reward_user_streaks ADD COLUMN streak_history JSONB DEFAULT '[]'::jsonb;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 6. EXTEND ACTIVITIES FOR PROFESSIONAL EVENTS
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'is_professional'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN is_professional BOOLEAN NOT NULL DEFAULT false;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'organization_id'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'event_type'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN event_type TEXT DEFAULT 'standard';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'registration_mode'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN registration_mode TEXT DEFAULT 'instant';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'registration_opens_at'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN registration_opens_at TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'registration_closes_at'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN registration_closes_at TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'eligibility_criteria'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN eligibility_criteria TEXT;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'waitlist_enabled'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN waitlist_enabled BOOLEAN NOT NULL DEFAULT true;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activities' AND column_name = 'instructions'
  ) THEN
    ALTER TABLE public.activities ADD COLUMN instructions TEXT;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 7. CUSTOM APPLICATION FORMS & APPLICATIONS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_application_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_event_application_forms_activity ON public.event_application_forms(activity_id);

ALTER TABLE public.event_application_forms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Application forms viewable by authenticated users" ON public.event_application_forms;
CREATE POLICY "Application forms viewable by authenticated users"
  ON public.event_application_forms FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Organizers can manage application forms" ON public.event_application_forms;
CREATE POLICY "Organizers can manage application forms"
  ON public.event_application_forms FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = event_application_forms.activity_id
        AND (a.creator_id = auth.uid() OR (
          a.organization_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.organization_members om
            WHERE om.organization_id = a.organization_id
              AND om.user_id = auth.uid()
              AND om.role IN ('owner', 'admin', 'event_manager')
          )
        ))
    )
  );

-- Form Questions
CREATE TABLE IF NOT EXISTS public.event_form_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id UUID NOT NULL REFERENCES public.event_application_forms(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  helper_text TEXT,
  field_type TEXT NOT NULL CHECK (field_type IN (
    'short_text', 'long_text', 'email', 'phone', 'single_choice',
    'multiple_choice', 'yes_no', 'number', 'url'
  )),
  is_required BOOLEAN NOT NULL DEFAULT false,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  validation_rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_form_questions_form ON public.event_form_questions(form_id, sort_order);

ALTER TABLE public.event_form_questions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Form questions viewable by authenticated users" ON public.event_form_questions;
CREATE POLICY "Form questions viewable by authenticated users"
  ON public.event_form_questions FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Organizers can manage form questions" ON public.event_form_questions;
CREATE POLICY "Organizers can manage form questions"
  ON public.event_form_questions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.event_application_forms f
      JOIN public.activities a ON a.id = f.activity_id
      WHERE f.id = event_form_questions.form_id
        AND (a.creator_id = auth.uid() OR (
          a.organization_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.organization_members om
            WHERE om.organization_id = a.organization_id
              AND om.user_id = auth.uid()
              AND om.role IN ('owner', 'admin', 'event_manager')
          )
        ))
    )
  );

-- Event Applications
CREATE TABLE IF NOT EXISTS public.event_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  applicant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  form_id UUID REFERENCES public.event_application_forms(id) ON DELETE SET NULL,
  form_version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN (
    'submitted', 'under_review', 'accepted', 'rejected', 'waitlisted', 'withdrawn'
  )),
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewer_notes TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (activity_id, applicant_id)
);

CREATE INDEX IF NOT EXISTS idx_event_applications_activity_status ON public.event_applications(activity_id, status);
CREATE INDEX IF NOT EXISTS idx_event_applications_applicant ON public.event_applications(applicant_id);

ALTER TABLE public.event_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Applicants can view own applications" ON public.event_applications;
CREATE POLICY "Applicants can view own applications"
  ON public.event_applications FOR SELECT
  TO authenticated
  USING (applicant_id = auth.uid());

DROP POLICY IF EXISTS "Organizers can view applications for their activities" ON public.event_applications;
CREATE POLICY "Organizers can view applications for their activities"
  ON public.event_applications FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = event_applications.activity_id
        AND (
          a.creator_id = auth.uid()
          OR (
            a.organization_id IS NOT NULL AND EXISTS (
              SELECT 1 FROM public.organization_members om
              WHERE om.organization_id = a.organization_id
                AND om.user_id = auth.uid()
                AND (
                  om.role IN ('owner', 'admin')
                  OR (om.permissions->>'view_applicant_pii')::boolean IS TRUE
                )
            )
          )
        )
    )
  );

-- No direct client insert or update on applications (handled through SECURITY DEFINER RPCs)
REVOKE INSERT, UPDATE, DELETE ON public.event_applications FROM PUBLIC, anon, authenticated;

-- Application Status History (Audit Trail)
CREATE TABLE IF NOT EXISTS public.application_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.event_applications(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_app_status_history ON public.application_status_history(application_id, created_at DESC);

ALTER TABLE public.application_status_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Application history viewable by applicant and organizer" ON public.application_status_history;
CREATE POLICY "Application history viewable by applicant and organizer"
  ON public.application_status_history FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.event_applications ea
      WHERE ea.id = application_status_history.application_id
        AND (
          ea.applicant_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.activities a
            WHERE a.id = ea.activity_id
              AND (
                a.creator_id = auth.uid()
                OR (
                  a.organization_id IS NOT NULL AND EXISTS (
                    SELECT 1 FROM public.organization_members om
                    WHERE om.organization_id = a.organization_id
                      AND om.user_id = auth.uid()
                      AND (
                        om.role IN ('owner', 'admin')
                        OR (om.permissions->>'manage_applications')::boolean IS TRUE
                      )
                  )
                )
              )
          )
        )
    )
  );

REVOKE INSERT, UPDATE, DELETE ON public.application_status_history FROM PUBLIC, anon, authenticated;

-- Applicant Export Logs
CREATE TABLE IF NOT EXISTS public.applicant_export_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  exported_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  export_format TEXT NOT NULL CHECK (export_format IN ('csv', 'txt')),
  filter_status TEXT,
  record_count INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_export_logs_activity ON public.applicant_export_logs(activity_id);

ALTER TABLE public.applicant_export_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Export logs viewable by activity organizers" ON public.applicant_export_logs;
CREATE POLICY "Export logs viewable by activity organizers"
  ON public.applicant_export_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = applicant_export_logs.activity_id
        AND (a.creator_id = auth.uid() OR (
          a.organization_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.organization_members om
            WHERE om.organization_id = a.organization_id
              AND om.user_id = auth.uid()
              AND om.role IN ('owner', 'admin', 'event_manager')
          )
        ))
    )
  );

REVOKE INSERT, UPDATE, DELETE ON public.applicant_export_logs FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 8. TRUSTED BACKEND FUNCTIONS & RPCS
-- ------------------------------------------------------------------------------

-- 8.1 Helper: Get or Init Reputation Score
CREATE OR REPLACE FUNCTION public.get_or_init_reputation_score(
  p_entity_type TEXT,
  p_entity_id UUID
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_score INTEGER;
BEGIN
  INSERT INTO public.reputation_scores (entity_type, entity_id, score, total_events, updated_at)
  VALUES (p_entity_type, p_entity_id, 100, 0, now())
  ON CONFLICT (entity_type, entity_id) DO NOTHING;

  SELECT score INTO v_score
  FROM public.reputation_scores
  WHERE entity_type = p_entity_type AND entity_id = p_entity_id;

  RETURN COALESCE(v_score, 100);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_or_init_reputation_score(TEXT, UUID) TO authenticated;

-- 8.2 Helper: Mutate Reputation with Event Log
CREATE OR REPLACE FUNCTION public.apply_reputation_change(
  p_entity_type TEXT,
  p_entity_id UUID,
  p_event_type TEXT,
  p_points_change INTEGER,
  p_reason TEXT,
  p_activity_id UUID DEFAULT NULL,
  p_actor_id UUID DEFAULT NULL,
  p_dispute_id UUID DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_score INTEGER;
  v_new_score INTEGER;
  v_event_id UUID;
BEGIN
  -- Ensure the score row physically exists before locking; locking a nonexistent row alone is insufficient
  INSERT INTO public.reputation_scores (entity_type, entity_id, score, total_events, updated_at)
  VALUES (p_entity_type, p_entity_id, 100, 0, now())
  ON CONFLICT (entity_type, entity_id) DO NOTHING;

  -- Acquire a row-level lock on the guaranteed row to prevent lost-update races under concurrency
  SELECT score INTO v_current_score
  FROM public.reputation_scores
  WHERE entity_type = p_entity_type AND entity_id = p_entity_id
  FOR UPDATE;

  -- Enforce floor 0 and ceiling 100
  v_new_score := GREATEST(0, LEAST(100, v_current_score + p_points_change));

  -- Update score table atomically (while holding the row lock)
  UPDATE public.reputation_scores
  SET score = v_new_score,
      total_events = total_events + 1,
      updated_at = now()
  WHERE entity_type = p_entity_type AND entity_id = p_entity_id;

  -- Append to immutable ledger
  INSERT INTO public.reputation_events (
    entity_type, entity_id, event_type, points_change,
    score_before, score_after, reason,
    activity_id, actor_id, dispute_id, metadata, created_at
  ) VALUES (
    p_entity_type, p_entity_id, p_event_type, p_points_change,
    v_current_score, v_new_score, p_reason,
    p_activity_id, p_actor_id, p_dispute_id, p_metadata, now()
  ) RETURNING id INTO v_event_id;

  RETURN jsonb_build_object(
    'success', true,
    'event_id', v_event_id,
    'score_before', v_current_score,
    'score_after', v_new_score,
    'points_change', p_points_change
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.apply_reputation_change TO authenticated;

-- 8.3 Check if user has an active restriction
CREATE OR REPLACE FUNCTION public.check_user_restriction(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_restriction RECORD;
BEGIN
  SELECT * INTO v_restriction
  FROM public.user_restrictions
  WHERE user_id = p_user_id
    AND is_active = true
    AND expires_at > now()
  ORDER BY expires_at DESC
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'is_restricted', true,
      'restriction_id', v_restriction.id,
      'reason', v_restriction.reason,
      'started_at', v_restriction.started_at,
      'expires_at', v_restriction.expires_at,
      'seconds_remaining', EXTRACT(EPOCH FROM (v_restriction.expires_at - now()))::INTEGER
    );
  END IF;

  RETURN jsonb_build_object('is_restricted', false);
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_user_restriction(UUID) TO authenticated;

-- 8.4 Record Absence and Restrict (No-Show Handling)
CREATE OR REPLACE FUNCTION public.record_absence_and_restrict(
  p_activity_id UUID,
  p_participant_id UUID,
  p_reason TEXT DEFAULT 'Did not attend scheduled activity'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_act RECORD;
  v_is_authorized BOOLEAN := false;
  v_part_status TEXT;
  v_existing_absence UUID;
  v_restriction_id UUID;
  v_expires_at TIMESTAMPTZ;
  v_rep_result JSONB;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- 1. Validate activity
  SELECT * INTO v_act
  FROM public.activities
  WHERE id = p_activity_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  -- 2. Validate caller authority: Must be activity host OR org member with attendance permission
  IF v_act.creator_id = v_caller THEN
    v_is_authorized := true;
  ELSIF v_act.organization_id IS NOT NULL THEN
    SELECT true INTO v_is_authorized
    FROM public.organization_members om
    WHERE om.organization_id = v_act.organization_id
      AND om.user_id = v_caller
      AND (om.role IN ('owner', 'admin') OR (om.permissions->>'manage_attendance')::boolean IS TRUE);
  END IF;

  IF NOT v_is_authorized THEN
    RAISE EXCEPTION 'You are not authorized to mark attendance for this activity';
  END IF;

  -- Cannot mark oneself absent
  IF p_participant_id = v_caller THEN
    RAISE EXCEPTION 'Organizers cannot mark themselves absent';
  END IF;

  -- 3. Activity timing check: Activity must have started or completed
  IF v_act.scheduled_at > now() THEN
    RAISE EXCEPTION 'Cannot mark attendance before the activity start time';
  END IF;

  -- 4. Check participant registration: Must be accepted or joined
  SELECT status INTO v_part_status
  FROM public.activity_participants
  WHERE activity_id = p_activity_id AND user_id = p_participant_id;

  IF v_part_status IS NULL OR v_part_status NOT IN ('accepted', 'joined') THEN
    RAISE EXCEPTION 'User is not a confirmed participant in this activity';
  END IF;

  -- 5. Idempotency: Check if absence already recorded
  SELECT id INTO v_existing_absence
  FROM public.activity_absences
  WHERE activity_id = p_activity_id AND participant_id = p_participant_id;

  IF v_existing_absence IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'already_recorded', true,
      'absence_id', v_existing_absence
    );
  END IF;

  -- 6. Insert absence
  INSERT INTO public.activity_absences (
    activity_id, participant_id, marked_by, reason, points_deducted, status, created_at
  ) VALUES (
    p_activity_id, p_participant_id, v_caller, p_reason, 15, 'recorded', now()
  ) RETURNING id INTO v_existing_absence;

  -- 7. Deduct 15 reputation points from participant
  v_rep_result := public.apply_reputation_change(
    'participant',
    p_participant_id,
    'no_show',
    -15,
    'Absence / no-show recorded for: ' || v_act.title,
    p_activity_id,
    v_caller,
    NULL,
    jsonb_build_object('absence_id', v_existing_absence)
  );

  -- 8. Create immediate 12-hour restriction (starts at submission time, not activity end)
  v_expires_at := now() + INTERVAL '12 hours';

  INSERT INTO public.user_restrictions (
    user_id, restriction_type, reason,
    source_absence_id, activity_id,
    started_at, expires_at, is_active, created_at
  ) VALUES (
    p_participant_id, 'activity_join_ban',
    '12-hour activity joining restriction due to no-show at: ' || v_act.title,
    v_existing_absence, p_activity_id,
    now(), v_expires_at, true, now()
  ) RETURNING id INTO v_restriction_id;

  -- 9. Notify participant
  INSERT INTO public.notifications (
    user_id, actor_id, activity_id, type, title, body, read, created_at
  ) VALUES (
    p_participant_id, v_caller, p_activity_id, 'absence_recorded',
    'Absence recorded for ' || v_act.title,
    'You were marked absent. 15 reputation points deducted. A 12-hour activity joining restriction is active until ' || to_char(v_expires_at, 'YYYY-MM-DD HH24:MI:SS UTC') || '. You may submit a dispute if this was an error.',
    false, now()
  );

  RETURN jsonb_build_object(
    'success', true,
    'absence_id', v_existing_absence,
    'restriction_id', v_restriction_id,
    'expires_at', v_expires_at,
    'reputation', v_rep_result
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_absence_and_restrict(UUID, UUID, TEXT) TO authenticated;

-- 8.5 Submit Absence Dispute
CREATE OR REPLACE FUNCTION public.submit_absence_dispute(
  p_absence_id UUID,
  p_reason TEXT,
  p_evidence_text TEXT DEFAULT NULL,
  p_evidence_url TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_absence RECORD;
  v_dispute_id UUID;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_absence
  FROM public.activity_absences
  WHERE id = p_absence_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Absence record not found';
  END IF;

  IF v_absence.participant_id != v_caller THEN
    RAISE EXCEPTION 'Only the affected participant can dispute this absence';
  END IF;

  IF v_absence.status != 'recorded' THEN
    RAISE EXCEPTION 'Dispute has already been submitted or resolved for this absence';
  END IF;

  -- Insert dispute
  INSERT INTO public.absence_disputes (
    absence_id, participant_id, activity_id, reason,
    evidence_text, evidence_url, status, created_at
  ) VALUES (
    p_absence_id, v_caller, v_absence.activity_id, p_reason,
    p_evidence_text, p_evidence_url, 'pending', now()
  ) RETURNING id INTO v_dispute_id;

  -- Update absence status
  UPDATE public.activity_absences
  SET status = 'disputed'
  WHERE id = p_absence_id;

  -- Notify the organizer who marked it
  INSERT INTO public.notifications (
    user_id, actor_id, activity_id, type, title, body, read, created_at
  ) VALUES (
    v_absence.marked_by, v_caller, v_absence.activity_id, 'absence_disputed',
    'Absence disputed by participant',
    'A participant has disputed their absence record for your activity. Review pending.',
    false, now()
  );

  RETURN jsonb_build_object(
    'success', true,
    'dispute_id', v_dispute_id,
    'status', 'pending'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_absence_dispute(UUID, TEXT, TEXT, TEXT) TO authenticated;

-- 8.6 Resolve Absence Dispute (Moderator or Organizer review)
CREATE OR REPLACE FUNCTION public.resolve_absence_dispute(
  p_dispute_id UUID,
  p_decision TEXT, -- 'overturned' | 'upheld'
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_dispute RECORD;
  v_absence RECORD;
  v_rep_reversal JSONB;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_decision NOT IN ('overturned', 'upheld') THEN
    RAISE EXCEPTION 'Decision must be overturned or upheld';
  END IF;

  SELECT * INTO v_dispute
  FROM public.absence_disputes
  WHERE id = p_dispute_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Dispute not found';
  END IF;

  IF v_dispute.status != 'pending' THEN
    RAISE EXCEPTION 'Dispute is already resolved';
  END IF;

  SELECT * INTO v_absence
  FROM public.activity_absences
  WHERE id = v_dispute.absence_id;

  -- If decision is overturned:
  IF p_decision = 'overturned' THEN
    -- 1. Reverse reputation deduction: Add 15 points back
    v_rep_reversal := public.apply_reputation_change(
      'participant',
      v_dispute.participant_id,
      'dispute_reversal',
      15,
      'Penalty reversed: Dispute overturned for absence #' || v_absence.id,
      v_dispute.activity_id,
      v_caller,
      v_dispute.id,
      jsonb_build_object('dispute_id', v_dispute.id, 'original_absence_id', v_absence.id)
    );

    -- 2. Revoke associated restriction immediately
    UPDATE public.user_restrictions
    SET is_active = false,
        revoked_at = now(),
        revocation_reason = 'Dispute overturned by reviewer'
    WHERE source_absence_id = v_absence.id
      AND is_active = true;

    -- 3. Update absence status
    UPDATE public.activity_absences
    SET status = 'overturned'
    WHERE id = v_absence.id;

    -- 4. Notify participant
    INSERT INTO public.notifications (
      user_id, actor_id, activity_id, type, title, body, read, created_at
    ) VALUES (
      v_dispute.participant_id, v_caller, v_dispute.activity_id, 'dispute_resolved',
      'Absence Dispute Upheld — Penalty Reversed',
      'Your dispute was successful! 15 reputation points have been restored, and any active restriction has been lifted.',
      false, now()
    );

  ELSE -- Upheld
    -- Update absence status
    UPDATE public.activity_absences
    SET status = 'upheld'
    WHERE id = v_absence.id;

    -- Notify participant
    INSERT INTO public.notifications (
      user_id, actor_id, activity_id, type, title, body, read, created_at
    ) VALUES (
      v_dispute.participant_id, v_caller, v_dispute.activity_id, 'dispute_resolved',
      'Absence Dispute Decision: Penalty Maintained',
      'Following review, the absence penalty for your activity has been upheld.',
      false, now()
    );
  END IF;

  -- Update dispute record
  UPDATE public.absence_disputes
  SET status = p_decision,
      reviewed_by = v_caller,
      reviewer_notes = p_notes,
      resolved_at = now()
  WHERE id = p_dispute_id;

  RETURN jsonb_build_object(
    'success', true,
    'decision', p_decision,
    'reputation_reversal', v_rep_reversal
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_absence_dispute(UUID, TEXT, TEXT) TO authenticated;

-- 8.7 Report Organizer Issue
CREATE OR REPLACE FUNCTION public.report_organizer_issue(
  p_activity_id UUID,
  p_reason TEXT,
  p_details TEXT,
  p_evidence_url TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_act RECORD;
  v_is_participant BOOLEAN;
  v_report_id UUID;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_act
  FROM public.activities
  WHERE id = p_activity_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  -- Must be an accepted participant
  SELECT true INTO v_is_participant
  FROM public.activity_participants
  WHERE activity_id = p_activity_id
    AND user_id = v_caller
    AND status IN ('accepted', 'joined');

  IF NOT COALESCE(v_is_participant, false) THEN
    RAISE EXCEPTION 'Only confirmed participants can report organizer issues';
  END IF;

  INSERT INTO public.organizer_reports (
    activity_id, reporter_id, organizer_id, organization_id,
    reason, details, evidence_url, status, created_at
  ) VALUES (
    p_activity_id, v_caller, v_act.creator_id, v_act.organization_id,
    p_reason, p_details, p_evidence_url, 'pending', now()
  ) RETURNING id INTO v_report_id;

  RETURN jsonb_build_object(
    'success', true,
    'report_id', v_report_id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.report_organizer_issue(UUID, TEXT, TEXT, TEXT) TO authenticated;

-- 8.8 Resolve Organizer Report
CREATE OR REPLACE FUNCTION public.resolve_organizer_report(
  p_report_id UUID,
  p_decision TEXT, -- 'upheld' | 'dismissed'
  p_penalty_points INTEGER DEFAULT 10,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_rep RECORD;
  v_event_type TEXT;
  v_rep_result JSONB;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_rep
  FROM public.organizer_reports
  WHERE id = p_report_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found';
  END IF;

  IF v_rep.status != 'pending' THEN
    RAISE EXCEPTION 'Report has already been resolved';
  END IF;

  IF p_decision = 'upheld' THEN
    v_event_type := CASE
      WHEN v_rep.reason = 'incorrect_time_location' THEN 'material_inaccuracy'
      WHEN v_rep.reason = 'facilities_not_provided' THEN 'promised_facility_missing'
      WHEN v_rep.reason = 'organizer_no_show' THEN 'organizer_cancel_no_notice'
      ELSE 'repeated_failure_penalty'
    END;

    -- Apply penalty to organization if hosted by organization, else individual organizer
    IF v_rep.organization_id IS NOT NULL THEN
      v_rep_result := public.apply_reputation_change(
        'organization',
        v_rep.organization_id,
        v_event_type,
        -ABS(p_penalty_points),
        'Upheld report: ' || v_rep.details,
        v_rep.activity_id,
        v_caller,
        NULL,
        jsonb_build_object('report_id', v_rep.id)
      );
    ELSE
      v_rep_result := public.apply_reputation_change(
        'organizer',
        v_rep.organizer_id,
        v_event_type,
        -ABS(p_penalty_points),
        'Upheld report: ' || v_rep.details,
        v_rep.activity_id,
        v_caller,
        NULL,
        jsonb_build_object('report_id', v_rep.id)
      );
    END IF;

    UPDATE public.organizer_reports
    SET status = 'upheld',
        penalty_applied = ABS(p_penalty_points),
        reviewed_by = v_caller,
        reviewer_notes = p_notes,
        resolved_at = now()
    WHERE id = p_report_id;

    -- Notify organizer
    INSERT INTO public.notifications (
      user_id, actor_id, activity_id, type, title, body, read, created_at
    ) VALUES (
      v_rep.organizer_id, v_caller, v_rep.activity_id, 'organizer_report_resolved',
      'Organizer Report Upheld — Reputation Penalty Applied',
      'A report regarding your activity delivery was upheld. ' || ABS(p_penalty_points) || ' reputation points were deducted.',
      false, now()
    );

  ELSE
    UPDATE public.organizer_reports
    SET status = 'dismissed',
        reviewed_by = v_caller,
        reviewer_notes = p_notes,
        resolved_at = now()
    WHERE id = p_report_id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'decision', p_decision,
    'reputation_result', v_rep_result
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_organizer_report(UUID, TEXT, INTEGER, TEXT) TO authenticated;

-- 8.9 Weekly Streak Calculation & Recomputation
CREATE OR REPLACE FUNCTION public.recompute_user_streak(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cur_week_start DATE;
  v_prev_week_start DATE;
  v_week_row RECORD;
  v_expected_week DATE := NULL;
  v_current_streak INTEGER := 0;
  v_longest_streak INTEGER := 0;
  v_last_act_week DATE := NULL;
  v_last_act_at TIMESTAMPTZ := NULL;
  v_qualifying_weeks DATE[] := ARRAY[]::DATE[];
  v_recovered_weeks DATE[] := ARRAY[]::DATE[];
  v_last_recovery TIMESTAMPTZ := NULL;
  v_next_eligible_recovery TIMESTAMPTZ := NULL;
  v_has_recovery_available BOOLEAN := true;
BEGIN
  -- Week policy: Monday UTC 00:00:00
  v_cur_week_start := date_trunc('week', now() AT TIME ZONE 'UTC')::DATE;
  v_prev_week_start := v_cur_week_start - 7;

  -- Load recovered weeks from streak_recovery_redemptions
  SELECT ARRAY_AGG(missed_week_start) INTO v_recovered_weeks
  FROM public.streak_recovery_redemptions
  WHERE user_id = p_user_id;

  IF v_recovered_weeks IS NULL THEN
    v_recovered_weeks := ARRAY[]::DATE[];
  END IF;

  -- Check latest recovery date and cooldown (rolling 3 calendar months)
  SELECT redeemed_at, next_eligible_at INTO v_last_recovery, v_next_eligible_recovery
  FROM public.streak_recovery_redemptions
  WHERE user_id = p_user_id
  ORDER BY redeemed_at DESC
  LIMIT 1;

  IF v_last_recovery IS NOT NULL AND v_last_recovery > (now() - INTERVAL '3 months') THEN
    v_has_recovery_available := false;
  ELSE
    v_has_recovery_available := true;
  END IF;

  -- Combine:
  -- 1) Attended activities without active/upheld absence
  -- 2) Successfully organized activities (not cancelled, end_at <= now())
  -- 3) Manually recovered weeks
  FOR v_week_row IN (
    WITH qualifying AS (
      -- Participant attendance: accepted/joined in activity that ended, NO active or upheld absence
      SELECT DISTINCT date_trunc('week', a.scheduled_at AT TIME ZONE 'UTC')::DATE AS week_start,
             MAX(a.end_at) AS latest_at
      FROM public.activities a
      JOIN public.activity_participants ap ON ap.activity_id = a.id
      WHERE ap.user_id = p_user_id
        AND ap.status IN ('accepted', 'joined')
        AND a.status != 'cancelled'
        AND a.end_at <= now()
        AND NOT EXISTS (
          SELECT 1 FROM public.activity_absences ab
          WHERE ab.activity_id = a.id
            AND ab.participant_id = p_user_id
            AND ab.status IN ('recorded', 'upheld')
        )
      GROUP BY date_trunc('week', a.scheduled_at AT TIME ZONE 'UTC')::DATE

      UNION

      -- Organizer delivery: creator of activity that ended and was not cancelled
      SELECT DISTINCT date_trunc('week', a.scheduled_at AT TIME ZONE 'UTC')::DATE AS week_start,
             MAX(a.end_at) AS latest_at
      FROM public.activities a
      WHERE a.creator_id = p_user_id
        AND a.status != 'cancelled'
        AND a.end_at <= now()
      GROUP BY date_trunc('week', a.scheduled_at AT TIME ZONE 'UTC')::DATE

      UNION

      -- Recovered weeks
      SELECT UNNEST(v_recovered_weeks) AS week_start, now() AS latest_at
    )
    SELECT week_start, MAX(latest_at) as week_latest_at
    FROM qualifying
    GROUP BY week_start
    ORDER BY week_start DESC
  ) LOOP
    v_qualifying_weeks := ARRAY_APPEND(v_qualifying_weeks, v_week_row.week_start);

    IF v_last_act_week IS NULL THEN
      v_last_act_week := v_week_row.week_start;
      v_last_act_at := v_week_row.week_latest_at;

      IF v_week_row.week_start = v_cur_week_start OR v_week_row.week_start = v_prev_week_start THEN
        v_current_streak := 1;
        v_expected_week := v_week_row.week_start - 7;
      ELSE
        v_current_streak := 0;
        v_expected_week := NULL;
      END IF;
    ELSIF v_expected_week IS NOT NULL AND v_week_row.week_start = v_expected_week THEN
      v_current_streak := v_current_streak + 1;
      v_expected_week := v_expected_week - 7;
    END IF;
  END LOOP;

  -- Longest streak
  SELECT longest_streak_weeks INTO v_longest_streak
  FROM public.reward_user_streaks
  WHERE user_id = p_user_id;

  v_longest_streak := GREATEST(COALESCE(v_longest_streak, 0), v_current_streak);

  -- Upsert streak table
  INSERT INTO public.reward_user_streaks (
    user_id, current_streak_weeks, longest_streak_weeks,
    last_activity_week, last_activity_at,
    last_recovery_at, streak_history, updated_at
  ) VALUES (
    p_user_id, v_current_streak, v_longest_streak,
    v_last_act_week, v_last_act_at,
    v_last_recovery, to_jsonb(v_qualifying_weeks), now()
  ) ON CONFLICT (user_id) DO UPDATE SET
    current_streak_weeks = EXCLUDED.current_streak_weeks,
    longest_streak_weeks = GREATEST(public.reward_user_streaks.longest_streak_weeks, EXCLUDED.longest_streak_weeks),
    last_activity_week = EXCLUDED.last_activity_week,
    last_activity_at = EXCLUDED.last_activity_at,
    last_recovery_at = EXCLUDED.last_recovery_at,
    streak_history = EXCLUDED.streak_history,
    updated_at = now();

  RETURN jsonb_build_object(
    'current_streak_weeks', v_current_streak,
    'longest_streak_weeks', v_longest_streak,
    'last_activity_week', v_last_act_week,
    'has_recovery_available', v_has_recovery_available,
    'last_recovery_at', v_last_recovery,
    'next_eligible_recovery', COALESCE(v_next_eligible_recovery, now()),
    'qualifying_weeks_count', array_length(v_qualifying_weeks, 1)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.recompute_user_streak(UUID) TO authenticated;

-- 8.10 Free Streak Recovery Redemption (Rolling 3 Months)
CREATE OR REPLACE FUNCTION public.redeem_free_streak_recovery(p_missed_week DATE)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_last_redemption TIMESTAMPTZ;
  v_streak_before INTEGER := 0;
  v_streak_after INTEGER := 0;
  v_recompute_res JSONB;
  v_next_eligible TIMESTAMPTZ;
  v_current_week DATE;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- 1. Rolling 3‑month cooldown (existing logic)
  SELECT redeemed_at INTO v_last_redemption
  FROM public.streak_recovery_redemptions
  WHERE user_id = v_caller
    AND redeemed_at > (now() - INTERVAL '3 months')
  ORDER BY redeemed_at DESC
  LIMIT 1;

  IF v_last_redemption IS NOT NULL THEN
    RAISE EXCEPTION 'Free streak recovery is available only once every rolling 3 months. Next available: %',
      to_char(v_last_redemption + INTERVAL '3 months', 'YYYY-MM-DD');
  END IF;

  -- 2. Validate missed week is a past week (cannot be current or future)
  p_missed_week := date_trunc('week', p_missed_week::timestamp)::date;
  v_current_week := date_trunc('week', now() AT TIME ZONE 'UTC')::date;
  IF p_missed_week >= v_current_week THEN
    RAISE EXCEPTION 'The missed week must be a past week before the current week';
  END IF;

  -- 3. Ensure the week is actually missed (no qualifying activity recorded in base tables)
  --    Uses the same source-of-truth query as recompute_user_streak; user_weekly_activities
  --    is not a guaranteed table, so we query directly.
  IF EXISTS (
    SELECT 1
    FROM public.activity_participants ap
    JOIN public.activities a ON a.id = ap.activity_id
    WHERE ap.user_id = v_caller
      AND date_trunc('week', a.scheduled_at AT TIME ZONE 'UTC')::date = p_missed_week
      AND ap.status IN ('accepted', 'joined')
      AND a.status != 'cancelled'
      AND a.end_at <= now()
      AND NOT EXISTS (
        SELECT 1 FROM public.activity_absences ab
        WHERE ab.activity_id = a.id
          AND ab.participant_id = v_caller
          AND ab.status IN ('recorded', 'upheld')
      )
  ) THEN
    RAISE EXCEPTION 'The specified week already has activity recorded and cannot be recovered';
  END IF;

  -- 4. Prevent duplicate recovery for the same week
  IF EXISTS (
    SELECT 1 FROM public.streak_recovery_redemptions
    WHERE user_id = v_caller
      AND missed_week_start = p_missed_week
  ) THEN
    RAISE EXCEPTION 'This week has already been recovered';
  END IF;

  -- 5. Capture current streak before recovery
  SELECT current_streak_weeks INTO v_streak_before
  FROM public.reward_user_streaks
  WHERE user_id = v_caller;

  -- 6. Compute next eligibility timestamp
  v_next_eligible := now() + INTERVAL '3 months';

  -- 7. Record redemption (row‑level lock via INSERT ensures atomicity)
  INSERT INTO public.streak_recovery_redemptions (
    user_id, missed_week_start, redeemed_at,
    next_eligible_at, streak_before, streak_after, notes
  ) VALUES (
    v_caller, p_missed_week, now(),
    v_next_eligible, COALESCE(v_streak_before,0), 0,
    'Manual user redemption via UI'
  );

  -- 8. Recompute streak which will treat the recovered week as attended
  v_recompute_res := public.recompute_user_streak(v_caller);
  v_streak_after := (v_recompute_res->>'current_streak_weeks')::INTEGER;

  -- 9. Update redemption record with resulting streak
  UPDATE public.streak_recovery_redemptions
  SET streak_after = v_streak_after
  WHERE user_id = v_caller AND missed_week_start = p_missed_week;

  -- 10. Notify user
  INSERT INTO public.notifications (
    user_id, actor_id, activity_id, type, title, body, read, created_at
  ) VALUES (
    v_caller, NULL, NULL, 'streak_recovered',
    'Streak Repaired!',
    'Your streak recovery was applied for the week of ' || to_char(p_missed_week, 'Mon DD, YYYY') || '. Your streak is now ' || v_streak_after || ' weeks. Next free recovery will be available in 3 months.',
    false, now()
  );

  RETURN jsonb_build_object(
    'success', true,
    'streak_before', v_streak_before,
    'streak_after', v_streak_after,
    'missed_week', p_missed_week,
    'next_eligible_at', v_next_eligible
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.redeem_free_streak_recovery(DATE) TO authenticated;

-- 8.11 Submit Event Application (with 12h restriction guard & duplicate guard)
CREATE OR REPLACE FUNCTION public.submit_event_application(
  p_activity_id UUID,
  p_answers JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_act RECORD;
  v_restriction RECORD;
  v_existing_app RECORD;
  v_form RECORD;
  v_app_id UUID;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- 1. Server restriction check (12-hour join ban)
  SELECT * INTO v_restriction
  FROM public.user_restrictions
  WHERE user_id = v_caller
    AND is_active = true
    AND expires_at > now()
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'Cannot apply: You have an active restriction until % due to a recent absence (% seconds remaining).',
      to_char(v_restriction.expires_at, 'YYYY-MM-DD HH24:MI:SS UTC'),
      EXTRACT(EPOCH FROM (v_restriction.expires_at - now()))::INTEGER;
  END IF;

  -- 2. Validate activity
  SELECT * INTO v_act
  FROM public.activities
  WHERE id = p_activity_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  IF v_act.status = 'cancelled' THEN
    RAISE EXCEPTION 'This event has been cancelled';
  END IF;

  IF v_act.end_at <= now() THEN
    RAISE EXCEPTION 'This event has already ended';
  END IF;

  -- Check registration window
  IF v_act.registration_opens_at IS NOT NULL AND v_act.registration_opens_at > now() THEN
    RAISE EXCEPTION 'Registration has not opened yet';
  END IF;

  IF v_act.registration_closes_at IS NOT NULL AND v_act.registration_closes_at < now() THEN
    RAISE EXCEPTION 'Registration for this event has closed';
  END IF;

  -- 3. Duplicate application check
  SELECT * INTO v_existing_app
  FROM public.event_applications
  WHERE activity_id = p_activity_id AND applicant_id = v_caller;

  IF FOUND THEN
    IF v_existing_app.status IN ('submitted', 'under_review', 'accepted', 'waitlisted') THEN
      RAISE EXCEPTION 'You already have an active application for this event (status: %)', v_existing_app.status;
    END IF;
  END IF;

  -- 4. Find active form
  SELECT * INTO v_form
  FROM public.event_application_forms
  WHERE activity_id = p_activity_id
  ORDER BY version DESC
  LIMIT 1;

  -- 5. Insert application
  INSERT INTO public.event_applications (
    activity_id, applicant_id, form_id, form_version,
    status, answers, submitted_at, created_at, updated_at
  ) VALUES (
    p_activity_id, v_caller, v_form.id, COALESCE(v_form.version, 1),
    'submitted', p_answers, now(), now(), now()
  ) ON CONFLICT (activity_id, applicant_id) DO UPDATE SET
    status = 'submitted',
    answers = EXCLUDED.answers,
    form_id = EXCLUDED.form_id,
    form_version = EXCLUDED.form_version,
    submitted_at = now(),
    updated_at = now()
  RETURNING id INTO v_app_id;

  -- 6. Insert audit trail
  INSERT INTO public.application_status_history (
    application_id, from_status, to_status, changed_by, reason, created_at
  ) VALUES (
    v_app_id, COALESCE(v_existing_app.status, 'none'), 'submitted', v_caller, 'Initial submission', now()
  );

  -- 7. Notify organizer
  INSERT INTO public.notifications (
    user_id, actor_id, activity_id, type, title, body, read, created_at
  ) VALUES (
    v_act.creator_id, v_caller, p_activity_id, 'application_submitted',
    'New Application for ' || v_act.title,
    'A new applicant has submitted an application for review.',
    false, now()
  );

  RETURN jsonb_build_object(
    'success', true,
    'application_id', v_app_id,
    'status', 'submitted'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_event_application(UUID, JSONB) TO authenticated;

-- 8.12 Update Application Status (Accept, Reject, Waitlist, Release Capacity)
CREATE OR REPLACE FUNCTION public.update_application_status(
  p_application_id UUID,
  p_new_status TEXT, -- 'accepted' | 'rejected' | 'waitlisted' | 'under_review' | 'withdrawn'
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_app RECORD;
  v_act RECORD;
  v_is_authorized BOOLEAN := false;
  v_current_accepted_count INTEGER := 0;
  v_old_status TEXT;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_app
  FROM public.event_applications
  WHERE id = p_application_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Application not found';
  END IF;

  v_old_status := v_app.status;

  SELECT * INTO v_act
  FROM public.activities
  WHERE id = v_app.activity_id
  FOR UPDATE;

  -- Check authority:
  -- Applicant can withdraw their own application
  IF p_new_status = 'withdrawn' AND v_app.applicant_id = v_caller THEN
    v_is_authorized := true;
  -- Otherwise, must be host or org member with manage_applications permission
  ELSIF v_act.creator_id = v_caller THEN
    v_is_authorized := true;
  ELSIF v_act.organization_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.organization_id = v_act.organization_id
        AND om.user_id = v_caller
        AND (om.role IN ('owner', 'admin') OR (om.permissions->>'manage_applications')::boolean IS TRUE)
    ) INTO v_is_authorized;
  END IF;

  IF NOT v_is_authorized THEN
    RAISE EXCEPTION 'Not authorized to change status of this application';
  END IF;

  -- Capacity check when transitioning to 'accepted'
  IF p_new_status = 'accepted' AND v_old_status != 'accepted' THEN
    -- Count current accepted applications + joined participants
    SELECT COUNT(*) INTO v_current_accepted_count
    FROM public.event_applications
    WHERE activity_id = v_act.id AND status = 'accepted';

    IF v_act.max_participants IS NOT NULL AND v_current_accepted_count >= v_act.max_participants THEN
      IF v_act.waitlist_enabled THEN
        -- Move to waitlist instead if requested
        p_new_status := 'waitlisted';
      ELSE
        RAISE EXCEPTION 'Event capacity is full (% / %)', v_current_accepted_count, v_act.max_participants;
      END IF;
    END IF;

    IF p_new_status = 'accepted' THEN
      -- Also ensure an accepted row in activity_participants so chat & attendee listings work seamlessly!
      INSERT INTO public.activity_participants (activity_id, user_id, status, created_at)
      VALUES (v_act.id, v_app.applicant_id, 'accepted', now())
      ON CONFLICT (activity_id, user_id) DO UPDATE SET status = 'accepted';
    END IF;
  END IF;

  -- If moving away from 'accepted' (e.g. withdrawn, rejected), release participant row
  IF v_old_status = 'accepted' AND p_new_status != 'accepted' THEN
    UPDATE public.activity_participants
    SET status = 'left'
    WHERE activity_id = v_act.id AND user_id = v_app.applicant_id;
  END IF;

  -- Update application
  UPDATE public.event_applications
  SET status = p_new_status,
      reviewed_by = v_caller,
      reviewer_notes = p_notes,
      reviewed_at = now(),
      updated_at = now()
  WHERE id = p_application_id;

  -- Record audit trail
  INSERT INTO public.application_status_history (
    application_id, from_status, to_status, changed_by, reason, created_at
  ) VALUES (
    p_application_id, v_old_status, p_new_status, v_caller, p_notes, now()
  );

  -- Notify applicant if reviewer made the change
  IF v_caller != v_app.applicant_id THEN
    INSERT INTO public.notifications (
      user_id, actor_id, activity_id, type, title, body, read, created_at
    ) VALUES (
      v_app.applicant_id, v_caller, v_act.id, 'application_status_changed',
      'Application Update: ' || v_act.title,
      'Your application status has been updated to: ' || upper(p_new_status),
      false, now()
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'application_id', p_application_id,
    'old_status', v_old_status,
    'new_status', p_new_status
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_application_status(UUID, TEXT, TEXT) TO authenticated;

-- 8.13 Log Applicant Export (with authorization check)
CREATE OR REPLACE FUNCTION public.log_applicant_export(
  p_activity_id UUID,
  p_format TEXT,
  p_filter_status TEXT DEFAULT NULL,
  p_count INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_act RECORD;
  v_is_authorized BOOLEAN := false;
  v_log_id UUID;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_act FROM public.activities WHERE id = p_activity_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  -- Must be creator or organization member with export_applicant_data permission
  IF v_act.creator_id = v_caller THEN
    v_is_authorized := true;
  ELSIF v_act.organization_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.organization_id = v_act.organization_id
        AND om.user_id = v_caller
        AND (
          om.role IN ('owner', 'admin')
          OR (
            (om.permissions->>'export_applicant_data')::boolean IS TRUE
            AND (om.permissions->>'manage_applications')::boolean IS TRUE
          )
        )
    ) INTO v_is_authorized;
  END IF;

  IF NOT v_is_authorized THEN
    RAISE EXCEPTION 'Not authorized to export applicant data for this activity';
  END IF;

  INSERT INTO public.applicant_export_logs (
    activity_id, exported_by, export_format, filter_status, record_count, created_at
  ) VALUES (
    p_activity_id, v_caller, p_format, p_filter_status, p_count, now()
  ) RETURNING id INTO v_log_id;

  RETURN jsonb_build_object('success', true, 'log_id', v_log_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.log_applicant_export(UUID, TEXT, TEXT, INTEGER) TO authenticated;

-- 8.15 Get Activity Applications for Organizer (Server-Enforced PII Redaction)
CREATE OR REPLACE FUNCTION public.get_activity_applications_for_organizer(
  p_activity_id UUID,
  p_filter_status TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_act RECORD;
  v_can_view_pii BOOLEAN := false;
  v_is_authorized BOOLEAN := false;
  v_result JSONB;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_act FROM public.activities WHERE id = p_activity_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  -- Check if caller has organizer rights (creator or org member with manage_applications)
  IF v_act.creator_id = v_caller THEN
    v_is_authorized := true;
    v_can_view_pii := true;
  ELSIF v_act.organization_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.organization_id = v_act.organization_id
        AND om.user_id = v_caller
        AND (om.role IN ('owner', 'admin') OR (om.permissions->>'manage_applications')::boolean IS TRUE)
    ) INTO v_is_authorized;

    IF v_is_authorized THEN
      SELECT COALESCE(
        (SELECT (om.role IN ('owner', 'admin') OR (om.permissions->>'view_applicant_pii')::boolean IS TRUE)
         FROM public.organization_members om
         WHERE om.organization_id = v_act.organization_id
           AND om.user_id = v_caller),
        false
      ) INTO v_can_view_pii;
    END IF;
  END IF;

  IF NOT v_is_authorized THEN
    RAISE EXCEPTION 'Not authorized to view applications for this event';
  END IF;

  IF v_can_view_pii THEN
    -- Full PII: answers and profile contact/work/college
    SELECT jsonb_agg(
      jsonb_build_object(
        'id', ea.id,
        'activity_id', ea.activity_id,
        'applicant_id', ea.applicant_id,
        'form_id', ea.form_id,
        'form_version', ea.form_version,
        'status', ea.status,
        'answers', ea.answers,
        'reviewed_by', ea.reviewed_by,
        'reviewer_notes', ea.reviewer_notes,
        'submitted_at', ea.submitted_at,
        'reviewed_at', ea.reviewed_at,
        'created_at', ea.created_at,
        'updated_at', ea.updated_at,
        'applicant', jsonb_build_object(
          'id', p.id,
          'first_name', p.first_name,
          'avatar_url', p.avatar_url,
          'username', p.username,
          'college', p.college,
          'occupation', p.occupation
        ),
        'activity', jsonb_build_object(
          'id', v_act.id,
          'title', v_act.title,
          'scheduled_at', v_act.scheduled_at,
          'location_name', v_act.location_name,
          'max_participants', v_act.max_participants
        )
      ) ORDER BY ea.submitted_at DESC
    ) INTO v_result
    FROM public.event_applications ea
    JOIN public.profiles p ON p.id = ea.applicant_id
    WHERE ea.activity_id = p_activity_id
      AND (p_filter_status IS NULL OR ea.status = p_filter_status);
  ELSE
    -- PII Redacted: answers empty, college and occupation omitted
    SELECT jsonb_agg(
      jsonb_build_object(
        'id', ea.id,
        'activity_id', ea.activity_id,
        'applicant_id', ea.applicant_id,
        'form_id', ea.form_id,
        'form_version', ea.form_version,
        'status', ea.status,
        'answers', '{}'::jsonb,
        'reviewed_by', ea.reviewed_by,
        'reviewer_notes', ea.reviewer_notes,
        'submitted_at', ea.submitted_at,
        'reviewed_at', ea.reviewed_at,
        'created_at', ea.created_at,
        'updated_at', ea.updated_at,
        'applicant', jsonb_build_object(
          'id', p.id,
          'first_name', p.first_name,
          'avatar_url', p.avatar_url,
          'username', p.username
        ),
        'activity', jsonb_build_object(
          'id', v_act.id,
          'title', v_act.title,
          'scheduled_at', v_act.scheduled_at,
          'location_name', v_act.location_name,
          'max_participants', v_act.max_participants
        )
      ) ORDER BY ea.submitted_at DESC
    ) INTO v_result
    FROM public.event_applications ea
    JOIN public.profiles p ON p.id = ea.applicant_id
    WHERE ea.activity_id = p_activity_id
      AND (p_filter_status IS NULL OR ea.status = p_filter_status);
  END IF;

  RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_activity_applications_for_organizer(UUID, TEXT) TO authenticated;

-- 8.16 Get Application Detail (Single Application, Server-Enforced PII Redaction)
CREATE OR REPLACE FUNCTION public.get_application_detail(p_application_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_app RECORD;
  v_act RECORD;
  v_can_view_pii BOOLEAN := false;
  v_is_authorized BOOLEAN := false;
  v_applicant RECORD;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_app FROM public.event_applications WHERE id = p_application_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Application not found';
  END IF;

  SELECT * INTO v_act FROM public.activities WHERE id = v_app.activity_id;
  SELECT * INTO v_applicant FROM public.profiles WHERE id = v_app.applicant_id;

  -- Applicant can always view their own full application
  IF v_app.applicant_id = v_caller THEN
    v_is_authorized := true;
    v_can_view_pii := true;
  ELSIF v_act.creator_id = v_caller THEN
    v_is_authorized := true;
    v_can_view_pii := true;
  ELSIF v_act.organization_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.organization_id = v_act.organization_id
        AND om.user_id = v_caller
        AND (om.role IN ('owner', 'admin') OR (om.permissions->>'manage_applications')::boolean IS TRUE)
    ) INTO v_is_authorized;

    IF v_is_authorized THEN
      SELECT COALESCE(
        (SELECT (om.role IN ('owner', 'admin') OR (om.permissions->>'view_applicant_pii')::boolean IS TRUE)
         FROM public.organization_members om
         WHERE om.organization_id = v_act.organization_id
           AND om.user_id = v_caller),
        false
      ) INTO v_can_view_pii;
    END IF;
  END IF;

  IF NOT v_is_authorized THEN
    RAISE EXCEPTION 'Not authorized to view this application';
  END IF;

  RETURN jsonb_build_object(
    'id', v_app.id,
    'activity_id', v_app.activity_id,
    'applicant_id', v_app.applicant_id,
    'form_id', v_app.form_id,
    'form_version', v_app.form_version,
    'status', v_app.status,
    'answers', CASE WHEN v_can_view_pii THEN v_app.answers ELSE '{}'::jsonb END,
    'reviewed_by', v_app.reviewed_by,
    'reviewer_notes', v_app.reviewer_notes,
    'submitted_at', v_app.submitted_at,
    'reviewed_at', v_app.reviewed_at,
    'created_at', v_app.created_at,
    'updated_at', v_app.updated_at,
    'applicant', jsonb_build_object(
      'id', v_applicant.id,
      'first_name', v_applicant.first_name,
      'avatar_url', v_applicant.avatar_url,
      'username', v_applicant.username,
      'college', CASE WHEN v_can_view_pii THEN v_applicant.college ELSE NULL END,
      'occupation', CASE WHEN v_can_view_pii THEN v_applicant.occupation ELSE NULL END
    ),
    'activity', jsonb_build_object(
      'id', v_act.id,
      'title', v_act.title,
      'scheduled_at', v_act.scheduled_at,
      'location_name', v_act.location_name,
      'max_participants', v_act.max_participants
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_application_detail(UUID) TO authenticated;

-- 8.14 Update request_to_join_activity with restriction check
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
  v_restriction RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- 1. SERVER-ENFORCED 12-HOUR RESTRICTION CHECK
  SELECT * INTO v_restriction
  FROM public.user_restrictions
  WHERE user_id = v_uid
    AND is_active = true
    AND expires_at > now()
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'Cannot join activities: You have an active restriction until % due to a recent absence (% seconds remaining).',
      to_char(v_restriction.expires_at, 'YYYY-MM-DD HH24:MI:SS UTC'),
      EXTRACT(EPOCH FROM (v_restriction.expires_at - now()))::INTEGER;
  END IF;

  SELECT * INTO v_act
  FROM public.activities
  WHERE id = p_activity_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  -- Professional application event check
  IF v_act.registration_mode = 'application' THEN
    RAISE EXCEPTION 'This event requires a submitted application. Please use the application form.';
  END IF;

  -- Community membership guard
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
  END IF;

  IF v_cur_status = 'requested' THEN
    RAISE EXCEPTION 'You have already requested to join this activity';
  END IF;

  -- Capacity check if max_participants set
  IF v_act.max_participants IS NOT NULL THEN
    SELECT COUNT(*) INTO v_accepted_count
    FROM public.activity_participants
    WHERE activity_id = p_activity_id
      AND status IN ('accepted', 'joined');

    IF v_accepted_count >= v_act.max_participants THEN
      RAISE EXCEPTION 'Activity is full';
    END IF;
  END IF;

  -- Insert or update to 'requested'
  INSERT INTO public.activity_participants (activity_id, user_id, status, created_at)
  VALUES (p_activity_id, v_uid, 'requested', now())
  ON CONFLICT (activity_id, user_id) DO UPDATE SET status = 'requested';

  -- Get applicant's name
  SELECT first_name INTO v_user_name
  FROM public.profiles
  WHERE id = v_uid;

  -- Notify host
  INSERT INTO public.notifications (
    user_id, actor_id, activity_id, type, title, body, read, created_at
  ) VALUES (
    v_act.creator_id, v_uid, p_activity_id, 'activity_join_requested',
    COALESCE(v_user_name, 'Someone') || ' requested to join ' || v_act.title,
    'Tap to review the request and accept or decline.',
    false, now()
  );

  RETURN jsonb_build_object('success', true, 'status', 'requested');
END;
$$;

GRANT EXECUTE ON FUNCTION public.request_to_join_activity(UUID) TO authenticated;
