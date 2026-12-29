-- ==============================================================================
-- HobbyCircle — Migration: 20261020000000_community_schedule_and_style.sql
-- Add optional meeting_schedule, skill_range, and community_style to communities table
-- ==============================================================================

ALTER TABLE public.communities
  ADD COLUMN IF NOT EXISTS meeting_schedule TEXT,
  ADD COLUMN IF NOT EXISTS skill_range TEXT,
  ADD COLUMN IF NOT EXISTS community_style TEXT;
