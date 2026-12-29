-- ==============================================================================
-- FORAY — Approved Complete Clean Wipe Script
-- Purges all users, user-generated data, reference tables, and turf inventory
-- Preserves schema, tables, columns, indexes, triggers, functions, and RLS policies
-- ==============================================================================

BEGIN;

-- 1. Turf & Booking Transactions & Inventory
DELETE FROM public.turf_payment_webhooks;
DELETE FROM public.turf_payments;
DELETE FROM public.turf_bookings;
DELETE FROM public.turf_holds;
DELETE FROM public.turf_partner_admins;
DELETE FROM public.turf_inventory_slots;
DELETE FROM public.community_places;
DELETE FROM public.turf_courts;

-- 2. Professional & Event applications
DELETE FROM public.applicant_export_logs;
DELETE FROM public.application_status_history;
DELETE FROM public.event_applications;
DELETE FROM public.event_form_questions;
DELETE FROM public.event_application_forms;
DELETE FROM public.organization_members;
DELETE FROM public.organizations;

-- 3. Reputation & Absences
DELETE FROM public.absence_disputes;
DELETE FROM public.activity_absences;
DELETE FROM public.organizer_reports;
DELETE FROM public.reputation_events;
DELETE FROM public.reputation_scores;
DELETE FROM public.streak_recovery_redemptions;
DELETE FROM public.user_restrictions;

-- 4. Activities & Tracking
DELETE FROM public.tracked_activities;
DELETE FROM public.activity_invitations;
DELETE FROM public.activity_participants;
DELETE FROM public.activity_messages;
DELETE FROM public.user_reviews;
DELETE FROM public.ratings;
DELETE FROM public.activities;

-- 5. Hangouts & Free Now
DELETE FROM public.hangout_participants;
DELETE FROM public.hangout_requests;
DELETE FROM public.hangouts;
DELETE FROM public.free_now_sessions;
DELETE FROM public.announcements;

-- 6. Communities
DELETE FROM public.community_discussion_poll_votes;
DELETE FROM public.community_discussion_poll_options;
DELETE FROM public.community_discussion_replies;
DELETE FROM public.community_discussions;
DELETE FROM public.community_join_requests;
DELETE FROM public.community_invites;
DELETE FROM public.community_messages;
DELETE FROM public.community_members;
DELETE FROM public.community_reports;
DELETE FROM public.communities;

-- 7. Social & Messaging
DELETE FROM public.post_comments;
DELETE FROM public.post_likes;
DELETE FROM public.posts;
DELETE FROM public.story_views;
DELETE FROM public.stories;
DELETE FROM public.messages;
DELETE FROM public.connections;
DELETE FROM public.notifications;
DELETE FROM public.task_nudges;
DELETE FROM public.task_logs;
DELETE FROM public.tasks;

-- 8. Rewards & Streaks
DELETE FROM public.reward_user_badges;
DELETE FROM public.reward_user_benefits;
DELETE FROM public.reward_user_levels;
DELETE FROM public.reward_user_streaks;
DELETE FROM public.reward_partners;
DELETE FROM public.reward_badges;

-- 9. User Attributes & Profiles
DELETE FROM public.user_photos;
DELETE FROM public.user_reports;
DELETE FROM public.user_blocks;
DELETE FROM public.user_push_tokens;
DELETE FROM public.user_motivations;
DELETE FROM public.user_locations;
DELETE FROM public.user_availability;
DELETE FROM public.user_hobby_playstyles;
DELETE FROM public.user_hobbies;
DELETE FROM public.professional_profiles;
DELETE FROM public.profiles;

-- 10. Hobbies reference table
DELETE FROM public.hobbies;

-- 11. Auth users and identities
DELETE FROM auth.identities;
DELETE FROM auth.users;

COMMIT;

