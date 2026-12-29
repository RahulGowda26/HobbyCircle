import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getActivityEndTimeMs,
  isActivityEnded,
  isActivityUpcoming,
  DEFAULT_ACTIVITY_DURATION_MS,
} from '../src/utils/activityDate.ts';

const ROOT = process.cwd();

function readProjectFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

// ─── 1. Activity Date Filtering Tests ────────────────────────────────────────

test('Past activities do not appear under Attending and are classified as ended', () => {
  const referenceTime = new Date('2026-11-26T12:00:00Z').getTime();

  // Activity from Nov 12 with explicit end_at in the past
  const pastWithEndAt = {
    id: 'act_past_1',
    scheduled_at: '2026-11-12T10:00:00Z',
    end_at: '2026-11-12T12:00:00Z',
    status: 'open',
  };
  assert.equal(isActivityEnded(pastWithEndAt, referenceTime), true);
  assert.equal(isActivityUpcoming(pastWithEndAt, referenceTime), false);

  // Activity from Nov 5 with missing end_at (falls back to scheduled_at + 2hrs)
  const pastMissingEndAt = {
    id: 'act_past_2',
    scheduled_at: '2026-11-05T08:00:00Z',
    end_at: null,
    status: 'open',
  };
  assert.equal(isActivityEnded(pastMissingEndAt, referenceTime), true);
  assert.equal(isActivityUpcoming(pastMissingEndAt, referenceTime), false);

  // Activity explicitly marked completed
  const completedAct = {
    id: 'act_past_3',
    scheduled_at: '2026-11-27T10:00:00Z', // even if scheduled in future
    end_at: '2026-11-27T12:00:00Z',
    status: 'completed',
  };
  assert.equal(isActivityEnded(completedAct, referenceTime), true);
  assert.equal(isActivityUpcoming(completedAct, referenceTime), false);

  // Activity explicitly marked cancelled
  const cancelledAct = {
    id: 'act_past_4',
    scheduled_at: '2026-11-28T10:00:00Z',
    end_at: '2026-11-28T12:00:00Z',
    status: 'cancelled',
  };
  assert.equal(isActivityEnded(cancelledAct, referenceTime), true);
  assert.equal(isActivityUpcoming(cancelledAct, referenceTime), false);
});

test('Ongoing activities remain under Attending until scheduled end time passes', () => {
  const referenceTime = new Date('2026-11-26T12:00:00Z').getTime();

  // Activity started 30 mins ago, ends in 90 mins
  const ongoingAct = {
    id: 'act_ongoing_1',
    scheduled_at: '2026-11-26T11:30:00Z',
    end_at: '2026-11-26T13:30:00Z',
    status: 'open',
  };
  assert.equal(isActivityEnded(ongoingAct, referenceTime), false);
  assert.equal(isActivityUpcoming(ongoingAct, referenceTime), true);

  // Activity scheduled for tomorrow
  const futureAct = {
    id: 'act_future_1',
    scheduled_at: '2026-11-27T09:00:00Z',
    end_at: '2026-11-27T11:00:00Z',
    status: 'open',
  };
  assert.equal(isActivityEnded(futureAct, referenceTime), false);
  assert.equal(isActivityUpcoming(futureAct, referenceTime), true);
});

test('Missing end_at gracefully falls back to scheduled_at + 2 hours default duration', () => {
  const startIso = '2026-11-26T10:00:00Z';
  const startMs = new Date(startIso).getTime();

  const actWithoutEndAt = {
    scheduled_at: startIso,
    end_at: null,
  };
  assert.equal(
    getActivityEndTimeMs(actWithoutEndAt),
    startMs + DEFAULT_ACTIVITY_DURATION_MS
  );

  // During the 2 hour window
  const duringSession = startMs + 60 * 60 * 1000;
  assert.equal(isActivityEnded(actWithoutEndAt, duringSession), false);

  // After the 2 hour window
  const afterSession = startMs + DEFAULT_ACTIVITY_DURATION_MS + 1000;
  assert.equal(isActivityEnded(actWithoutEndAt, afterSession), true);
});

// ─── 2. Saved Activities Independence & Tab Counts Test ──────────────────────

test('Saved activities remain independent and tab counts match filtered lists in HomeMyActivitiesSection', () => {
  const src = readProjectFile('src/screens/home/components/HomeMyActivitiesSection.tsx');

  // Must import and use date-aware utilities
  assert.ok(src.includes('isActivityUpcoming'));
  assert.ok(src.includes('filteredAttending'));
  assert.ok(src.includes('filteredPast'));

  // Counts must match filtered lists
  assert.ok(src.includes("{ key: 'attending', label: 'Attending', count: filteredAttending.length }"));
  assert.ok(src.includes("{ key: 'saved', label: 'Saved', count: savedActivities.length }"));
  assert.ok(src.includes("{ key: 'past', label: 'Past', count: filteredPast.length }"));

  // Saved items filtered strictly by type === 'activity' independently of date
  assert.ok(src.includes("savedItems.filter((i) => i.type === 'activity')"));
});

// ─── 3. Community Logo Presentation Test ─────────────────────────────────────

test('Community logos use their actual uploaded image when available with containment and error handling', () => {
  const src = readProjectFile('src/screens/home/components/HomeJoinedCommunitiesSection.tsx');

  // Resolves actual uploaded logo URLs without stripping valid images
  assert.ok(src.includes('getActualLogoUrl'));
  assert.ok(src.includes('comm.avatar_url'));

  // Uses contain resizeMode to preserve logo aspect ratio without awkward clipping
  assert.ok(src.includes('resizeMode="contain"'));

  // Has clean image error handling fallback
  assert.ok(src.includes('onError='));
  assert.ok(src.includes('failedLogoIds'));

  // Uses generous logo dimensions (>= 44dp)
  assert.ok(src.includes('width: 44'));
  assert.ok(src.includes('height: 44'));
});

// ─── 4. Scroll Padding & Tab Bar Overlap Test ─────────────────────────────────

test('Home content can scroll above the floating navigation across Android and iOS safe areas', () => {
  const tabBarSrc = readProjectFile('src/components/navigation/GlassmorphicTabBar.tsx');

  // Verify FLOATING_TAB_BAR_HEIGHT is 66
  assert.ok(tabBarSrc.includes('FLOATING_TAB_BAR_HEIGHT = 66'));

  // Verify getTabBarBottomOffset logic
  assert.ok(tabBarSrc.includes('getTabBarBottomOffset'));
  assert.ok(tabBarSrc.includes("Platform.OS === 'ios'"));

  // Verify getBottomScrollPadding includes extra breathing room (>= 36)
  assert.ok(tabBarSrc.includes('FLOATING_TAB_BAR_HEIGHT + bottomOffset + 36'));

  // Verify HomeScreen scroll content applies getBottomScrollPadding
  const homeSrc = readProjectFile('src/screens/home/HomeScreen.tsx');
  assert.ok(homeSrc.includes('getBottomScrollPadding(insets.bottom)'));
  assert.ok(homeSrc.includes('contentContainerStyle={[styles.scrollContent'));
});
