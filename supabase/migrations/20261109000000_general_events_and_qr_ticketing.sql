-- supabase/migrations/20261109000000_general_events_and_qr_ticketing.sql
-- FORAY — General Events, Dynamic Registration Form Builder, QR Ticketing & Check-In System
-- Supports Hackathons, College Fests, Conferences, Workshops, Exhibitions, Parties & Seminars

-- -----------------------------------------------------------------------------
-- 1. General Events Table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL, -- 'hackathon', 'college_fest', 'conference', 'workshop', 'exhibition', 'competition', 'seminar', 'party', 'gathering', 'other'
  cover_url TEXT,
  organizer_name TEXT NOT NULL,
  contact_email TEXT,
  contact_phone TEXT,
  website_url TEXT,
  tags TEXT[] DEFAULT '{}',

  -- Schedule
  start_date TIMESTAMPTZ,
  end_date TIMESTAMPTZ,
  is_undecided_schedule BOOLEAN NOT NULL DEFAULT false,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  registration_deadline TIMESTAMPTZ,

  -- Location
  location_type TEXT NOT NULL DEFAULT 'venue', -- 'venue', 'search', 'custom', 'map', 'online', 'tbd'
  location_name TEXT,
  location_address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  online_meeting_url TEXT,
  online_instructions TEXT,
  is_location_hidden BOOLEAN NOT NULL DEFAULT false, -- Reveal exact location later to ticket holders

  -- Visibility & Registration
  visibility TEXT NOT NULL DEFAULT 'public', -- 'public', 'private', 'invite_only'
  requires_approval BOOLEAN NOT NULL DEFAULT false,
  capacity_limit INTEGER NULL, -- NULL = "No Limit"
  is_paid BOOLEAN NOT NULL DEFAULT false,
  ticket_price_inr NUMERIC(10, 2) DEFAULT 0.00,

  -- Lifecycle Status
  status TEXT NOT NULL DEFAULT 'published', -- 'draft', 'published', 'cancelled', 'completed'
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_events_creator ON public.events(creator_id);
CREATE INDEX IF NOT EXISTS idx_events_category ON public.events(category);
CREATE INDEX IF NOT EXISTS idx_events_status_start ON public.events(status, start_date);

-- -----------------------------------------------------------------------------
-- 2. Custom Registration Form Questions
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_custom_form_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  helper_text TEXT,
  field_type TEXT NOT NULL, -- 'short_text', 'long_text', 'email', 'phone', 'number', 'single_choice', 'multiple_choice', 'yes_no', 'dropdown', 'date'
  is_required BOOLEAN NOT NULL DEFAULT false,
  options JSONB DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_event_questions_event ON public.event_custom_form_questions(event_id, sort_order);

-- -----------------------------------------------------------------------------
-- 3. Event Registrations Table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'confirmed', -- 'pending_approval', 'confirmed', 'rejected', 'waitlisted', 'cancelled'
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_event_registration UNIQUE(event_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_event_reg_event ON public.event_registrations(event_id, status);
CREATE INDEX IF NOT EXISTS idx_event_reg_user ON public.event_registrations(user_id);

-- -----------------------------------------------------------------------------
-- 4. Event Digital Tickets & QR Payload Table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  registration_id UUID NOT NULL REFERENCES public.event_registrations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  ticket_code TEXT NOT NULL UNIQUE, -- Human-readable token: FORAY-EVT-XXXX-YYYY
  qr_payload TEXT NOT NULL UNIQUE, -- Digitally signed/hash-validated payload
  status TEXT NOT NULL DEFAULT 'valid', -- 'valid', 'checked_in', 'cancelled', 'revoked'
  checked_in_at TIMESTAMPTZ NULL,
  checked_in_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_event_tickets_code ON public.event_tickets(ticket_code);
CREATE INDEX IF NOT EXISTS idx_event_tickets_user ON public.event_tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_event_tickets_event ON public.event_tickets(event_id, status);

-- -----------------------------------------------------------------------------
-- 5. Concurrency-Safe Check-In RPC Function
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.checkin_event_ticket(
  p_ticket_code TEXT,
  p_event_id UUID,
  p_scanner_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_ticket public.event_tickets%ROWTYPE;
  v_event public.events%ROWTYPE;
BEGIN
  -- Verify organizer authority
  SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Event not found');
  END IF;

  IF v_event.creator_id != p_scanner_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized: Only event organizers can scan tickets');
  END IF;

  -- Lock ticket row for update
  SELECT * INTO v_ticket 
  FROM public.event_tickets 
  WHERE UPPER(ticket_code) = UPPER(p_ticket_code) AND event_id = p_event_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid ticket or ticket does not belong to this event', 'status', 'not_found');
  END IF;

  IF v_ticket.status = 'checked_in' THEN
    RETURN jsonb_build_object(
      'success', false, 
      'error', 'Ticket was already scanned at ' || v_ticket.checked_in_at::text, 
      'status', 'already_checked_in'
    );
  ELSIF v_ticket.status = 'cancelled' OR v_ticket.status = 'revoked' THEN
    RETURN jsonb_build_object(
      'success', false, 
      'error', 'This ticket has been ' || v_ticket.status || '. Access denied.', 
      'status', v_ticket.status
    );
  END IF;

  -- Perform check-in
  UPDATE public.event_tickets
  SET status = 'checked_in',
      checked_in_at = now(),
      checked_in_by = p_scanner_id
  WHERE id = v_ticket.id;

  RETURN jsonb_build_object(
    'success', true,
    'ticket_id', v_ticket.id,
    'user_id', v_ticket.user_id,
    'checked_in_at', now(),
    'status', 'checked_in'
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 6. Row Level Security Policies
-- -----------------------------------------------------------------------------
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_custom_form_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_tickets ENABLE ROW LEVEL SECURITY;

-- Events RLS
DROP POLICY IF EXISTS "Public events viewable by all authenticated users" ON public.events;
CREATE POLICY "Public events viewable by all authenticated users"
  ON public.events FOR SELECT
  TO authenticated
  USING (
    visibility = 'public' 
    OR creator_id = auth.uid() 
    OR EXISTS (SELECT 1 FROM public.event_registrations r WHERE r.event_id = events.id AND r.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Creators can manage their events" ON public.events;
CREATE POLICY "Creators can manage their events"
  ON public.events FOR ALL
  TO authenticated
  USING (creator_id = auth.uid());

-- Questions RLS
DROP POLICY IF EXISTS "Questions viewable by authenticated users" ON public.event_custom_form_questions;
CREATE POLICY "Questions viewable by authenticated users"
  ON public.event_custom_form_questions FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Creators can manage form questions" ON public.event_custom_form_questions;
CREATE POLICY "Creators can manage form questions"
  ON public.event_custom_form_questions FOR ALL
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_custom_form_questions.event_id AND e.creator_id = auth.uid())
  );

-- Registrations RLS
DROP POLICY IF EXISTS "Users can view own registrations" ON public.event_registrations;
CREATE POLICY "Users can view own registrations"
  ON public.event_registrations FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid() 
    OR EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_registrations.event_id AND e.creator_id = auth.uid())
  );

DROP POLICY IF EXISTS "Users can create own registrations" ON public.event_registrations;
CREATE POLICY "Users can create own registrations"
  ON public.event_registrations FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Organizers can review registrations" ON public.event_registrations;
CREATE POLICY "Organizers can review registrations"
  ON public.event_registrations FOR UPDATE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_registrations.event_id AND e.creator_id = auth.uid())
  );

-- Tickets RLS
DROP POLICY IF EXISTS "Users can view own tickets" ON public.event_tickets;
CREATE POLICY "Users can view own tickets"
  ON public.event_tickets FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid() 
    OR EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_tickets.event_id AND e.creator_id = auth.uid())
  );

DROP POLICY IF EXISTS "Organizers can update ticket status" ON public.event_tickets;
CREATE POLICY "Organizers can update ticket status"
  ON public.event_tickets FOR UPDATE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_tickets.event_id AND e.creator_id = auth.uid())
  );

