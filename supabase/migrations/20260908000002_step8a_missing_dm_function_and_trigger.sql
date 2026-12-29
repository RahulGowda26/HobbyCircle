-- ==============================================================================
-- HobbyCircle — Step 8A Missing DM Function and Trigger Correction
-- ==============================================================================
-- Root Cause: Both `public.handle_message_notification()` and the 
-- `trg_message_notification` trigger were missing in production, likely due to 
-- an incomplete execution of the Step 8A migration in the SQL Editor.
--
-- This migration safely creates the function with strict SECURITY DEFINER 
-- and search_path='' configurations, explicitly qualifies all references, 
-- and then attaches the AFTER INSERT trigger to public.messages.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.handle_message_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_sender_name TEXT;
  v_snippet TEXT;
BEGIN
  -- Never notify self
  IF NEW.sender_id = NEW.receiver_id THEN
    RETURN NEW;
  END IF;

  -- Fetch sender name (fully qualified)
  SELECT first_name INTO v_sender_name
  FROM public.profiles
  WHERE id = NEW.sender_id;

  -- Truncate snippet to 80 chars max (using pg_catalog)
  IF pg_catalog.length(NEW.content) > 80 THEN
    v_snippet := pg_catalog.substr(NEW.content, 1, 77) || '...';
  ELSE
    v_snippet := NEW.content;
  END IF;

  -- Insert notification for receiver
  INSERT INTO public.notifications (
    user_id,
    actor_id,
    type,
    title,
    body,
    read
  ) VALUES (
    NEW.receiver_id,
    NEW.sender_id,
    'new_message',
    COALESCE(v_sender_name, 'New message'),
    v_snippet,
    false
  );

  RETURN NEW;
END;
$$;

-- Secure the trigger function: it should not be executable directly by the API
REVOKE EXECUTE ON FUNCTION public.handle_message_notification() FROM public;
REVOKE EXECUTE ON FUNCTION public.handle_message_notification() FROM anon;

DROP TRIGGER IF EXISTS trg_message_notification ON public.messages;

CREATE TRIGGER trg_message_notification
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_message_notification();
