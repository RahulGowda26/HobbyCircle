-- PROPOSED MIGRATION (NOT APPLIED TO PRODUCTION)
-- Purpose: Multi-person / Team registration state machine & secure single-use invitation tokens
-- Rollback plan included at bottom.

CREATE TABLE IF NOT EXISTS public.activity_team_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  primary_application_id UUID REFERENCES public.event_applications(id) ON DELETE CASCADE,
  primary_registrant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  registration_mode TEXT NOT NULL CHECK (registration_mode IN ('team', 'group')),
  team_name TEXT NOT NULL,
  min_size INTEGER NOT NULL DEFAULT 2 CHECK (min_size >= 2),
  max_size INTEGER NOT NULL DEFAULT 4 CHECK (max_size >= min_size),
  require_all_approvals BOOLEAN NOT NULL DEFAULT true,
  allow_member_replacement BOOLEAN NOT NULL DEFAULT true,
  state TEXT NOT NULL DEFAULT 'pending_member_approvals' CHECK (
    state IN (
      'draft', 'pending_member_approvals', 'partially_approved',
      'all_members_approved', 'registration_submitted', 'confirmed',
      'waitlisted', 'rejected', 'cancelled'
    )
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_registration_id UUID NOT NULL REFERENCES public.activity_team_registrations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  contact_email TEXT,
  contact_phone TEXT,
  submitted_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  invite_token_hash TEXT UNIQUE,
  token_expires_at TIMESTAMPTZ,
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    approval_status IN ('pending', 'approved', 'declined', 'expired', 'replaced')
  ),
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.activity_team_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_team_members ENABLE ROW LEVEL SECURITY;

-- Rollback Plan:
-- DROP TABLE IF EXISTS public.activity_team_members;
-- DROP TABLE IF EXISTS public.activity_team_registrations;
