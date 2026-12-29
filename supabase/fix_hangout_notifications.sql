-- Fix notifications constraint and user_hobbies RLS
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check CHECK (type IN (
  'system',
  'activity_joined',
  'activity_left',
  'activity_starting',
  'activity_cancelled',
  'activity_join_requested',
  'activity_join_accepted',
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

-- Allow public reads and inserts on user_hobbies
DROP POLICY IF EXISTS "User hobbies viewable by all" ON public.user_hobbies;
CREATE POLICY "User hobbies viewable by all" ON public.user_hobbies FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "User hobbies manageable by all" ON public.user_hobbies;
CREATE POLICY "User hobbies manageable by all" ON public.user_hobbies FOR ALL TO public USING (true) WITH CHECK (true);

-- Seed user hobbies for Arjun, Meera, Karthik
INSERT INTO public.user_hobbies (user_id, hobby_id, skill_level)
SELECT 'a1111111-aaaa-4aaa-aaaa-111111111111', id, 'advanced'
FROM public.hobbies WHERE name IN ('Gaming', 'Football', 'Badminton')
ON CONFLICT DO NOTHING;

INSERT INTO public.user_hobbies (user_id, hobby_id, skill_level)
SELECT 'b2222222-bbbb-4bbb-bbbb-222222222222', id, 'intermediate'
FROM public.hobbies WHERE name IN ('Food', 'Photography', 'Music')
ON CONFLICT DO NOTHING;

INSERT INTO public.user_hobbies (user_id, hobby_id, skill_level)
SELECT 'c3333333-cccc-4ccc-cccc-333333333333', id, 'advanced'
FROM public.hobbies WHERE name IN ('Gaming', 'Music', 'Basketball')
ON CONFLICT DO NOTHING;
