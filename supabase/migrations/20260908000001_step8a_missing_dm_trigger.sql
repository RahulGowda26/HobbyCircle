-- ==============================================================================
-- HobbyCircle — Step 8A Missing Trigger Correction
-- ==============================================================================
-- Root Cause: The `trg_message_notification` trigger was defined in the Step 8A 
-- migration but was not successfully created in the production database. 
-- As a result, DM `INSERT` operations succeeded, but the `handle_message_notification` 
-- function was never invoked.
--
-- This migration safely creates the missing trigger.
-- ==============================================================================

DROP TRIGGER IF EXISTS trg_message_notification ON public.messages;

CREATE TRIGGER trg_message_notification
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_message_notification();
