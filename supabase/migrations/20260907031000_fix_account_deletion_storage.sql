-- Migration: 20260907031000_fix_account_deletion_storage.sql
-- Step 3 Corrective Migration: Remove direct storage.objects deletion
--
-- Supabase's hosted PostgreSQL disallows direct SQL DELETE queries against
-- storage.objects (enforced by internal trigger: "Direct deletion from storage tables
-- is not allowed. Use the Storage API instead.").
--
-- Authoritative physical and metadata storage cleanup is handled exclusively
-- by the client-side Supabase Storage API (supabase.storage.from(bucket).remove(paths))
-- in AuthService.deleteAccount() prior to RPC invocation.

CREATE OR REPLACE FUNCTION public.delete_user_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  -- 1. Get authenticated user ID from execution context (zero spoofing risk)
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- 2. Notify participants and cancel ONLY genuinely active/upcoming activities hosted by this user
  -- Status must be 'open' or 'full', and end_at must be in the future.
  -- This triggers the trg_notify_activity_cancelled trigger for all enrolled participants.
  -- Historical/expired/completed activities are NOT cancelled and generate no spurious notifications.
  UPDATE public.activities
  SET status = 'cancelled'
  WHERE creator_id = v_user_id
    AND status IN ('open', 'full')
    AND end_at > pg_catalog.now();

  -- 3. Detach activity references on notifications for activities hosted by this user
  -- so participants retain their activity_cancelled notifications when the activity cascades
  UPDATE public.notifications
  SET activity_id = NULL
  WHERE activity_id IN (
    SELECT id FROM public.activities WHERE creator_id = v_user_id
  );

  -- 4. Delete the auth.users record
  -- Cascades to public.profiles and all 22 child relational tables:
  -- - user_hobbies, user_hobby_playstyles, user_availability, user_motivations, user_locations
  -- - connections, messages
  -- - activities, activity_participants, activity_messages
  -- - notifications (recipient cascade; actor_id SET NULL)
  -- - moments, stories, story_views, posts, post_likes, post_comments
  -- - tasks, task_logs, task_nudges
  -- - user_blocks, user_reports
  DELETE FROM auth.users WHERE id = v_user_id;

END;
$$;

-- Revoke execute from public and anonymous users
REVOKE EXECUTE ON FUNCTION public.delete_user_account() FROM public;
REVOKE EXECUTE ON FUNCTION public.delete_user_account() FROM anon;

-- Grant execute exclusively to authenticated users
GRANT EXECUTE ON FUNCTION public.delete_user_account() TO authenticated;
