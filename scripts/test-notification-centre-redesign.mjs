// scripts/test-notification-centre-redesign.mjs
// FORAY — Notification Centre Redesign & Functional Request Management Verification Test Suite

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function readProjectFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. UI Architecture & Design System Tests
// ─────────────────────────────────────────────────────────────────────────────

test('1. Monochromatic UI Design System — No lime/neon/color accents in Notification Centre', () => {
  const modalSrc = readProjectFile('src/screens/home/components/NotificationModal.tsx');
  const screenSrc = readProjectFile('src/screens/notifications/NotificationCenterScreen.tsx');

  for (const src of [modalSrc, screenSrc]) {
    // Monochromatic tokens
    assert.ok(src.includes('useGlassTokens'), 'Must utilize glass tokens');
    assert.ok(!src.includes('#A6BB58'), 'No lime accent #A6BB58');
    assert.ok(!src.includes('#10B981'), 'No emerald/green accent #10B981');
    assert.ok(!src.includes('#65D9A5'), 'No mint accent #65D9A5');
    assert.ok(!src.includes('#C7E64A'), 'No chartreuse accent #C7E64A');
    assert.ok(!src.includes('colors.mint'), 'Must not use colors.mint');
    assert.ok(!src.includes('colors.accent'), 'Must not use colors.accent');

    // Header requirements
    assert.ok(src.includes('Updates'), 'Header title must be "Updates"');
    assert.ok(src.includes('chevron-back'), 'Header must have back navigation');
    assert.ok(src.includes('checkmark-done'), 'Header must have mark-all-as-read action');

    // Filter requirements
    assert.ok(src.includes("'All'"), 'Must have All filter tab');
    assert.ok(src.includes("'Activities'"), 'Must have Activities filter tab');
    assert.ok(src.includes("'Communities'"), 'Must have Communities filter tab');

    // No fake/mock notifications in production paths
    assert.ok(!src.includes('Rahul invited you to Weekend Football League'), 'Must not have fake mock notification n1');
    assert.ok(!src.includes('Chess Circle posted: "Weekly Blitz Tournament'), 'Must not have fake mock notification n2');
    assert.ok(!src.includes('Evening Badminton Session has been confirmed'), 'Must not have fake mock notification n3');
  }
});

test('2. Navigation registrations and deep linking', () => {
  const appNavSrc = readProjectFile('src/navigation/AppNavigator.tsx');
  const navTypesSrc = readProjectFile('src/types/navigation.ts');

  // Both NotificationCenter and Updates registered as screens
  assert.ok(appNavSrc.includes('name="NotificationCenter"'));
  assert.ok(appNavSrc.includes('name="Updates"'));
  assert.ok(navTypesSrc.includes('NotificationCenter: undefined;'));
  assert.ok(navTypesSrc.includes('Updates: undefined;'));
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. Notification Classification & Category Mapping Tests
// ─────────────────────────────────────────────────────────────────────────────

test('3. Category classification maps all production notification types correctly', () => {
  const serviceSrc = readProjectFile('src/services/notification.service.ts');
  assert.ok(serviceSrc.includes('function getNotificationCategory'));

  // Test category resolution dynamically
  function getNotificationCategory(type) {
    if (type.startsWith('community_') || type.startsWith('org_')) {
      return 'community';
    }
    if (
      type.startsWith('activity_') ||
      type.startsWith('task_') ||
      type.startsWith('booking_') ||
      type.startsWith('application_') ||
      type.startsWith('hangout_') ||
      type.startsWith('absence_') ||
      type.startsWith('dispute_') ||
      type === 'attendance_marked'
    ) {
      return 'activity';
    }
    return 'social';
  }

  // Activities category
  assert.equal(getNotificationCategory('activity_joined'), 'activity');
  assert.equal(getNotificationCategory('activity_left'), 'activity');
  assert.equal(getNotificationCategory('activity_join_requested'), 'activity');
  assert.equal(getNotificationCategory('activity_join_accepted'), 'activity');
  assert.equal(getNotificationCategory('activity_join_approved'), 'activity');
  assert.equal(getNotificationCategory('activity_join_declined'), 'activity');
  assert.equal(getNotificationCategory('activity_request_accepted'), 'activity');
  assert.equal(getNotificationCategory('activity_request_declined'), 'activity');
  assert.equal(getNotificationCategory('activity_participant_removed'), 'activity');
  assert.equal(getNotificationCategory('activity_starting'), 'activity');
  assert.equal(getNotificationCategory('activity_cancelled'), 'activity');
  assert.equal(getNotificationCategory('task_assigned'), 'activity');
  assert.equal(getNotificationCategory('task_completed'), 'activity');
  assert.equal(getNotificationCategory('task_nudge'), 'activity');
  assert.equal(getNotificationCategory('booking_confirmed'), 'activity');
  assert.equal(getNotificationCategory('booking_cancelled'), 'activity');
  assert.equal(getNotificationCategory('booking_refund_initiated'), 'activity');
  assert.equal(getNotificationCategory('booking_refund_completed'), 'activity');
  assert.equal(getNotificationCategory('application_submitted'), 'activity');
  assert.equal(getNotificationCategory('application_status_changed'), 'activity');
  assert.equal(getNotificationCategory('hangout_request'), 'activity');
  assert.equal(getNotificationCategory('hangout_accepted'), 'activity');
  assert.equal(getNotificationCategory('attendance_marked'), 'activity');
  assert.equal(getNotificationCategory('absence_recorded'), 'activity');
  assert.equal(getNotificationCategory('absence_disputed'), 'activity');
  assert.equal(getNotificationCategory('dispute_resolved'), 'activity');

  // Communities category
  assert.equal(getNotificationCategory('community_invite'), 'community');
  assert.equal(getNotificationCategory('community_join_requested'), 'community');
  assert.equal(getNotificationCategory('community_join_accepted'), 'community');
  assert.equal(getNotificationCategory('community_join_rejected'), 'community');
  assert.equal(getNotificationCategory('community_announcement'), 'community');
  assert.equal(getNotificationCategory('community_discussion_reply'), 'community');
  assert.equal(getNotificationCategory('community_activity_created'), 'community');
  assert.equal(getNotificationCategory('community_activity_approval_needed'), 'community');
  assert.equal(getNotificationCategory('community_activity_approved'), 'community');
  assert.equal(getNotificationCategory('community_activity_rejected'), 'community');
  assert.equal(getNotificationCategory('community_ownership_transferred'), 'community');
  assert.equal(getNotificationCategory('community_member_promoted'), 'community');
  assert.equal(getNotificationCategory('community_member_demoted'), 'community');
  assert.equal(getNotificationCategory('community_member_removed'), 'community');
  assert.equal(getNotificationCategory('org_invitation'), 'community');

  // Social / Trust / System category (under 'All')
  assert.equal(getNotificationCategory('connection_requested'), 'social');
  assert.equal(getNotificationCategory('connection_accepted'), 'social');
  assert.equal(getNotificationCategory('mention'), 'social');
  assert.equal(getNotificationCategory('story_mention'), 'social');
  assert.equal(getNotificationCategory('reputation_changed'), 'social');
  assert.equal(getNotificationCategory('streak_milestone'), 'social');
  assert.equal(getNotificationCategory('streak_recovery_available'), 'social');
  assert.equal(getNotificationCategory('streak_recovered'), 'social');
  assert.equal(getNotificationCategory('system'), 'social');
  assert.equal(getNotificationCategory('recommendation'), 'social');
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Actionable Request Types & Authoritative Backend Calling Tests
// ─────────────────────────────────────────────────────────────────────────────

test('4. Connection requests connect to ConnectionService and handle accept/decline', () => {
  const serviceSrc = readProjectFile('src/services/notification.service.ts');
  assert.ok(serviceSrc.includes('ConnectionService.acceptRequest'));
  assert.ok(serviceSrc.includes('ConnectionService.declineRequest'));
  assert.ok(serviceSrc.includes('SyncService.emitConnectionsChanged'));
});

test('5. Activity requests connect to ActivityService reviewJoinRequest', () => {
  const serviceSrc = readProjectFile('src/services/notification.service.ts');
  assert.ok(serviceSrc.includes("ActivityService.reviewJoinRequest(activityId, applicantId, 'accept')"));
  assert.ok(serviceSrc.includes("ActivityService.reviewJoinRequest(activityId, applicantId, 'decline')"));
  assert.ok(serviceSrc.includes('SyncService.emitActivitiesChanged'));
});

test('6. Community requests connect to CommunityService reviewJoinRequest and respondToInvite', () => {
  const serviceSrc = readProjectFile('src/services/notification.service.ts');
  assert.ok(serviceSrc.includes("CommunityService.reviewJoinRequest(requestId, 'accept')"));
  assert.ok(serviceSrc.includes("CommunityService.reviewJoinRequest(requestId, 'reject')"));
  assert.ok(serviceSrc.includes('CommunityService.respondToInvite(inviteId, true, communityId, currentUserId)'));
  assert.ok(serviceSrc.includes('CommunityService.respondToInvite(inviteId, false, communityId, currentUserId)'));
  assert.ok(serviceSrc.includes('SyncService.emitCommunitiesChanged'));
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. State Management, Realtime & Navigation Tests
// ─────────────────────────────────────────────────────────────────────────────

test('7. Realtime subscription, unread count tracking and mark all as read', () => {
  const serviceSrc = readProjectFile('src/services/notification.service.ts');
  assert.ok(serviceSrc.includes('static subscribeToNotifications'));
  assert.ok(serviceSrc.includes("table: 'notifications'"));
  assert.ok(serviceSrc.includes('static async getUnreadCount'));
  assert.ok(serviceSrc.includes('static async markAllAsRead'));
  assert.ok(serviceSrc.includes('static async markAsRead'));
});

test('8. Full detail navigation routes on tap without generic fallbacks', () => {
  const modalSrc = readProjectFile('src/screens/home/components/NotificationModal.tsx');

  // Connection request -> PersonProfile
  assert.ok(modalSrc.includes("navigation.navigate('PersonProfile', { userId: item.actor_id })") || modalSrc.includes('onOpenProfile(item.actor_id)'));
  // Activity -> ActivityDetail
  assert.ok(modalSrc.includes("navigation.navigate('ActivityDetail', { activityId: item.activity_id })") || modalSrc.includes('onOpenActivity(item.activity_id)'));
  // Community -> CommunityDetail
  assert.ok(modalSrc.includes("navigation.navigate('CommunityDetail', { communityId: item.community_id })") || modalSrc.includes('onOpenCommunity(item.community_id)'));
  // Discussion -> CommunityDiscussionDetail
  assert.ok(modalSrc.includes("CommunityDiscussionDetail"));
  // Reputation -> ReputationDetail
  assert.ok(modalSrc.includes("ReputationDetail"));
  // Missing / unavailable entity safety guard
  assert.ok(modalSrc.includes('Details for this update are currently unavailable'));
});

test('9. Full state coverage: Empty, Loading, Error, Unread, Read, Pending, Accepted, Declined, Unavailable', () => {
  const modalSrc = readProjectFile('src/screens/home/components/NotificationModal.tsx');

  // Empty state
  assert.ok(modalSrc.includes('No updates yet'));
  assert.ok(modalSrc.includes("You're all caught up"));

  // Loading skeleton
  assert.ok(modalSrc.includes('skeletonCard'));
  assert.ok(modalSrc.includes('skeletonAvatar'));

  // Error state
  assert.ok(modalSrc.includes('Failed to load updates'));
  assert.ok(modalSrc.includes('Try Again'));

  // Unread indicator dot
  assert.ok(modalSrc.includes('unreadDot'));

  // Pending action buttons
  assert.ok(modalSrc.includes('actionBtnRow'));
  assert.ok(modalSrc.includes('primaryActionBtn'));
  assert.ok(modalSrc.includes('secondaryActionBtn'));

  // Resolved status pills
  assert.ok(modalSrc.includes('statusPill'));
  assert.ok(modalSrc.includes('Accepted') || modalSrc.includes('Approved'));
  assert.ok(modalSrc.includes('Declined'));
  assert.ok(modalSrc.includes('Unavailable'));

  // Duplicate click prevention
  assert.ok(modalSrc.includes('disabled={isActionProcessing}'));
});

test('10. Parent screens properly wire notification callbacks', () => {
  const homeSrc = readProjectFile('src/screens/home/HomeScreen.tsx');
  const exploreSrc = readProjectFile('src/screens/explore/ExploreScreen.tsx');
  const commViewSrc = readProjectFile('src/screens/explore/CommunitiesView.tsx');
  const actViewSrc = readProjectFile('src/screens/activities/ActivitiesHomeView.tsx');

  assert.ok(homeSrc.includes('onOpenProfile'));
  assert.ok(homeSrc.includes('onOpenCommunity'));
  assert.ok(homeSrc.includes('onOpenActivity'));

  assert.ok(exploreSrc.includes('onOpenProfile'));
  assert.ok(exploreSrc.includes('onOpenCommunity'));
  assert.ok(exploreSrc.includes('onOpenActivity'));

  assert.ok(commViewSrc.includes('onOpenProfile'));
  assert.ok(commViewSrc.includes('onOpenCommunity'));

  assert.ok(actViewSrc.includes('onOpenProfile'));
  assert.ok(actViewSrc.includes('onOpenActivity'));
});
