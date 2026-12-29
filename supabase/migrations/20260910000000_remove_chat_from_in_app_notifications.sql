-- ==============================================================================
-- Migration: 20260910000000_remove_chat_from_in_app_notifications.sql
-- Description: Remove chat messages from the in-app notifications table.
-- Drop the trigger that inserts 'new_message' into public.notifications.
-- Clean up any existing historical 'new_message' rows from public.notifications.
-- ==============================================================================

-- 1. Drop the trigger on messages
DROP TRIGGER IF EXISTS trg_message_notification ON public.messages;

-- 2. Delete existing chat-message rows from the in-app notifications table
DELETE FROM public.notifications WHERE type = 'new_message';

-- 3. Replace handle_message_notification with a safe no-op
CREATE OR REPLACE FUNCTION public.handle_message_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Chat messages are delivered via Supabase Realtime and native mobile notifications,
  -- and do NOT enter the in-app social notifications feed.
  RETURN NEW;
END;
$$;

-- Revoke execute permissions on the trigger function
REVOKE EXECUTE ON FUNCTION public.handle_message_notification() FROM public;
REVOKE EXECUTE ON FUNCTION public.handle_message_notification() FROM anon;
