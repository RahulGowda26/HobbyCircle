-- Migration: 20260907020000_secure_cross_user_notifications.sql
-- Description: Move cross-user notification creation from client-side inserts into
-- secure, authoritative database triggers (SECURITY DEFINER), while locking down
-- public.notifications RLS so authenticated users can only insert notifications for themselves.

-- 1. LOCK DOWN NOTIFICATIONS INSERT RLS POLICY
-- Authenticated clients cannot forge notifications for other users.
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can insert notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can insert self notifications" ON public.notifications;
CREATE POLICY "Users can insert self notifications"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Ensure SELECT and UPDATE policies exist
DROP POLICY IF EXISTS "Users can read their own notifications" ON public.notifications;
CREATE POLICY "Users can read their own notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
CREATE POLICY "Users can update their own notifications"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);


-- 2. TRIGGER FOR TASK ASSIGNMENT & ACCEPTANCE NOTIFICATIONS
CREATE OR REPLACE FUNCTION public.handle_task_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Task Assigned Notification
  IF TG_OP = 'INSERT' THEN
    IF NEW.creator_id != NEW.assignee_id THEN
      INSERT INTO public.notifications (
        user_id,
        actor_id,
        type,
        title,
        body,
        read
      ) VALUES (
        NEW.assignee_id,
        NEW.creator_id,
        'task_assigned',
        'New Hobby Challenge!',
        'You received a new task challenge: "' || NEW.title || '"',
        false
      );
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    -- Task Accepted Notification
    IF OLD.status = 'pending_acceptance' AND NEW.status = 'active' AND NEW.creator_id != NEW.assignee_id THEN
      INSERT INTO public.notifications (
        user_id,
        actor_id,
        type,
        title,
        body,
        read
      ) VALUES (
        NEW.creator_id,
        NEW.assignee_id,
        'system',
        'Challenge Accepted! 🎯',
        'Your partner accepted the task "' || NEW.title || '". Game on!',
        false
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_task_notification ON public.tasks;
CREATE TRIGGER trg_task_notification
  AFTER INSERT OR UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_task_notification();


-- 3. TRIGGER FOR TASK COMPLETION NOTIFICATION
CREATE OR REPLACE FUNCTION public.handle_task_completed_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_task RECORD;
BEGIN
  SELECT creator_id, title, current_streak
  INTO v_task
  FROM public.tasks
  WHERE id = NEW.task_id;

  IF FOUND AND v_task.creator_id != NEW.user_id THEN
    INSERT INTO public.notifications (
      user_id,
      actor_id,
      type,
      title,
      body,
      read
    ) VALUES (
      v_task.creator_id,
      NEW.user_id,
      'task_completed',
      'Task Completed! 🔥',
      'Your partner completed today''s target for "' || v_task.title || '" (Streak: ' || v_task.current_streak || ' days)!',
      false
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_task_completed_notification ON public.task_logs;
CREATE TRIGGER trg_task_completed_notification
  AFTER INSERT ON public.task_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_task_completed_notification();


-- 4. TRIGGER FOR TASK NUDGE & HIGH-FIVE NOTIFICATIONS
CREATE OR REPLACE FUNCTION public.handle_task_nudge_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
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
    'task_nudge',
    CASE WHEN NEW.nudge_type = 'high_five' THEN 'High Five! 🙌' ELSE 'Hobby Nudge! ⚡' END,
    CASE WHEN NEW.nudge_type = 'high_five'
      THEN 'Your accountability partner sent you a high-five for your progress!'
      ELSE 'Your accountability partner is cheering you on to complete today''s practice!'
    END,
    false
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_task_nudge_notification ON public.task_nudges;
CREATE TRIGGER trg_task_nudge_notification
  AFTER INSERT ON public.task_nudges
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_task_nudge_notification();


-- 5. TRIGGER FOR CONNECTION REQUEST & ACCEPTED NOTIFICATIONS
CREATE OR REPLACE FUNCTION public.handle_connection_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_actor_name TEXT;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    SELECT first_name INTO v_actor_name FROM public.profiles WHERE id = NEW.requester_id;
    INSERT INTO public.notifications (
      user_id,
      actor_id,
      type,
      title,
      body,
      read
    ) VALUES (
      NEW.receiver_id,
      NEW.requester_id,
      'connection_requested',
      'New Connection Request',
      COALESCE(v_actor_name, 'Someone') || ' wants to connect with you on HobbyCircle!',
      false
    );
  ELSIF TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status = 'accepted' THEN
    SELECT first_name INTO v_actor_name FROM public.profiles WHERE id = OLD.receiver_id;
    INSERT INTO public.notifications (
      user_id,
      actor_id,
      type,
      title,
      body,
      read
    ) VALUES (
      OLD.requester_id,
      OLD.receiver_id,
      'connection_accepted',
      'Connection Accepted',
      COALESCE(v_actor_name, 'Someone') || ' accepted your connection request! You can now message each other.',
      false
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_connection_notification ON public.connections;
CREATE TRIGGER trg_connection_notification
  AFTER INSERT OR UPDATE ON public.connections
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_connection_notification();


-- 6. TRIGGER FOR ACTIVITY CANCELLED NOTIFICATION
CREATE OR REPLACE FUNCTION public.handle_activity_cancelled_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF OLD.status != 'cancelled' AND NEW.status = 'cancelled' THEN
    INSERT INTO public.notifications (
      user_id,
      actor_id,
      activity_id,
      type,
      title,
      body,
      read
    )
    SELECT
      ap.user_id,
      NEW.creator_id,
      NEW.id,
      'activity_cancelled',
      'Activity Cancelled',
      '"' || NEW.title || '" has been cancelled by the host.',
      false
    FROM public.activity_participants ap
    WHERE ap.activity_id = NEW.id
      AND ap.user_id != NEW.creator_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_activity_cancelled_notification ON public.activities;
CREATE TRIGGER trg_activity_cancelled_notification
  AFTER UPDATE ON public.activities
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_activity_cancelled_notification();
