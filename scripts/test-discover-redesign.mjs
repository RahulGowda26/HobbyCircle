import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_ACTIVITY_FILTERS,
  filterActivities,
  rankNearbyActivities,
  rankRecommendedActivities,
  expandNearbyRadiusIfNeeded,
  resolveActivityDiscoveryStatus,
  matchesDateFilters,
} from '../src/utils/activityDiscovery.ts';

const ROOT = process.cwd();

function readProjectFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

// ─── 1. Discover Landing & Universal Search Structure ─────────────────────────

test('Discover landing has minimal header and exactly three editorial destinations', () => {
  const src = readProjectFile('src/screens/explore/NewDiscoverScreen.tsx');
  assert.ok(src.includes("key: 'activities'"));
  assert.ok(src.includes("key: 'communities'"));
  assert.ok(src.includes("key: 'people'"));
  assert.ok(src.includes('UniversalSearchModal'));
  assert.ok(!src.includes('Spotlight'));
  assert.ok(src.includes('useWindowDimensions'));
});

test('UniversalSearchModal supports All, Activities, Communities, People and history controls', () => {
  const src = readProjectFile('src/screens/explore/components/UniversalSearchModal.tsx');
  assert.ok(src.includes("{ key: 'all', label: 'All' }"));
  assert.ok(src.includes("{ key: 'activities', label: 'Activities' }"));
  assert.ok(src.includes("{ key: 'communities', label: 'Communities' }"));
  assert.ok(src.includes("{ key: 'people', label: 'People' }"));
  assert.ok(src.includes('clearSearchHistory'));
  assert.ok(src.includes('clearViewedHistory'));
  assert.ok(src.includes('resetRecommendationPreferences'));
});

// ─── 2. Activity Discovery Filtering, Date Logic & Ranking ────────────────────

test('Multi-select category and date filters use OR logic', () => {
  const now = new Date('2026-11-26T08:00:00Z').getTime();
  const sample = [
    {
      id: 'a1',
      title: 'Morning Hike',
      hobby: { name: 'Hiking', category: 'Outdoor' },
      scheduled_at: '2026-11-26T10:00:00Z',
      end_at: '2026-11-26T12:00:00Z',
      status: 'open',
      participants: [{ status: 'accepted' }],
    },
    {
      id: 'a2',
      title: 'Street Photo Walk',
      hobby: { name: 'Photography', category: 'Arts' },
      scheduled_at: '2026-11-27T10:00:00Z',
      end_at: '2026-11-27T12:00:00Z',
      status: 'open',
      participants: [{ status: 'accepted' }],
    },
    {
      id: 'a3',
      title: 'Badminton Doubles',
      hobby: { name: 'Badminton', category: 'Sports' },
      scheduled_at: '2026-11-30T10:00:00Z',
      end_at: '2026-11-30T12:00:00Z',
      status: 'open',
      participants: [{ status: 'accepted' }],
    },
  ];

  // Category OR: Hiking + Photography matches a1 and a2, excludes a3
  const catFiltered = filterActivities(
    sample,
    { ...DEFAULT_ACTIVITY_FILTERS, categories: ['Hiking', 'Photography'] },
    now
  );
  assert.deepEqual(
    catFiltered.map((a) => a.id),
    ['a1', 'a2']
  );

  // Date OR: Today + Tomorrow matches a1 and a2, excludes a3
  assert.equal(matchesDateFilters('2026-11-26T10:00:00Z', ['today', 'tomorrow'], null, now), true);
  assert.equal(matchesDateFilters('2026-11-27T10:00:00Z', ['today', 'tomorrow'], null, now), true);
  assert.equal(matchesDateFilters('2026-11-30T10:00:00Z', ['today', 'tomorrow'], null, now), false);
});

test('Automatic distance expansion expands when < 3 results unless strictDistance is true', () => {
  const now = new Date('2026-11-26T08:00:00Z').getTime();
  const acts = [
    { id: 'near1', scheduled_at: '2026-11-26T12:00:00Z', end_at: '2026-11-26T14:00:00Z', status: 'open', distance_km: 3 },
    { id: 'far1', scheduled_at: '2026-11-26T12:00:00Z', end_at: '2026-11-26T14:00:00Z', status: 'open', distance_km: 18 },
    { id: 'far2', scheduled_at: '2026-11-26T12:00:00Z', end_at: '2026-11-26T14:00:00Z', status: 'open', distance_km: 22 },
  ];

  const expanded = expandNearbyRadiusIfNeeded(
    acts,
    { ...DEFAULT_ACTIVITY_FILTERS, maxDistanceKm: 5, strictDistance: false },
    now
  );
  assert.equal(expanded.wasExpanded, true);
  assert.equal(expanded.effectiveRadiusKm, 25);
  assert.equal(expanded.results.length, 3);

  const strict = expandNearbyRadiusIfNeeded(
    acts,
    { ...DEFAULT_ACTIVITY_FILTERS, maxDistanceKm: 5, strictDistance: true },
    now
  );
  assert.equal(strict.wasExpanded, false);
  assert.equal(strict.effectiveRadiusKm, 5);
  assert.equal(strict.results.length, 1);
});

test('Recommended ranking excludes Not Interested and boosts More Like This', () => {
  const now = new Date('2026-11-26T08:00:00Z').getTime();
  const acts = [
    {
      id: 'skip_me',
      hobby: { name: 'Chess' },
      scheduled_at: '2026-11-26T12:00:00Z',
      end_at: '2026-11-26T14:00:00Z',
      status: 'open',
    },
    {
      id: 'boost_me',
      hobby: { name: 'Photography' },
      scheduled_at: '2026-11-28T12:00:00Z',
      end_at: '2026-11-28T14:00:00Z',
      status: 'open',
    },
    {
      id: 'normal',
      hobby: { name: 'Running' },
      scheduled_at: '2026-11-27T12:00:00Z',
      end_at: '2026-11-27T14:00:00Z',
      status: 'open',
    },
  ];

  const ranked = rankRecommendedActivities(acts, {
    notInterestedIds: new Set(['skip_me']),
    moreLikeThisHobbies: new Set(['photography']),
    nowMs: now,
  });

  assert.deepEqual(
    ranked.map((a) => a.id),
    ['boost_me', 'normal']
  );
});

test('resolveActivityDiscoveryStatus returns consistent non-contradictory statuses', () => {
  const now = new Date('2026-11-26T08:00:00Z').getTime();
  assert.equal(
    resolveActivityDiscoveryStatus({ requests_closed: true, status: 'open' }, now).status,
    'Registration Closed'
  );
  assert.equal(
    resolveActivityDiscoveryStatus({ status: 'full', waitlist_enabled: true }, now).status,
    'Waitlist'
  );
  assert.equal(
    resolveActivityDiscoveryStatus({ status: 'full', waitlist_enabled: false }, now).status,
    'Full'
  );
  assert.equal(
    resolveActivityDiscoveryStatus({ status: 'open', who_can_join: 'invite_only' }, now).status,
    'Invite Only'
  );
  assert.equal(
    resolveActivityDiscoveryStatus({ status: 'open', registration_mode: 'application' }, now).status,
    'Application Required'
  );
});

// ─── 3. Screen & Workflow Integrations ────────────────────────────────────────

test('NearbyActivitiesScreen implements 3 tabs, sticky toolbar, pagination of 8, and List/Map switcher', () => {
  const src = readProjectFile('src/screens/activities/NearbyActivitiesScreen.tsx');
  assert.ok(src.includes('const PAGE_SIZE = 8;'));
  assert.ok(src.includes("key: 'nearby'"));
  assert.ok(src.includes("key: 'recommended'"));
  assert.ok(src.includes("key: 'coming_up'"));
  assert.ok(src.includes('isToolbarCollapsed'));
  assert.ok(src.includes('LocationSelectionModal'));
  assert.ok(src.includes('DiscoverFilterSheet'));
  assert.ok(src.includes('EditorialActivityCard'));
  assert.ok(src.includes('computeClusteredMarkers'));
});

test('ActivityDetailView & ParticipantManagement fix related activity reload, waitlist withdrawal, and venue notifications', () => {
  const detailSrc = readProjectFile('src/screens/activities/detail/ActivityDetailView.tsx');
  assert.ok(detailSrc.includes('setActiveActivityId(rel.id)'));
  assert.ok(detailSrc.includes("userApplication?.status === 'waitlisted'"));
  assert.ok(detailSrc.includes('reconfirm attendance within 12 hours'));

  const mgmtSrc = readProjectFile('src/screens/activities/detail/ActivityParticipantManagement.tsx');
  assert.ok(mgmtSrc.includes('onAcceptRequest(w.user_id)'));
  assert.ok(mgmtSrc.includes('onDeclineRequest(w.user_id)'));
});

test('Communities and People discovery remove hardcoded mocks and stub alerts', () => {
  const allCommSrc = readProjectFile('src/screens/explore/AllCommunitiesScreen.tsx');
  assert.ok(!allCommSrc.includes('comm-ref-hikers'));
  assert.ok(!allCommSrc.includes("'12 active'"));

  const commViewSrc = readProjectFile('src/screens/explore/CommunitiesView.tsx');
  assert.ok(!commViewSrc.includes('useState<number>(3)'));
  assert.ok(!commViewSrc.includes("'12 active'"));

  const pplSrc = readProjectFile('src/screens/people/RecommendedPeopleScreen.tsx');
  assert.ok(pplSrc.includes("navigation.navigate('Chat'"));
  assert.ok(pplSrc.includes('ConnectionService.blockUser'));
});
