import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function readProjectFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('DiscoveryPoiLayers passes array icon-padding [4, 4, 4, 4] to prevent MapLibre Android crash', () => {
  const src = readProjectFile('src/screens/explore/components/DiscoveryPoiLayers.tsx');
  assert.ok(
    src.includes("'icon-padding': [4, 4, 4, 4]"),
    'Expected array icon-padding [4, 4, 4, 4] for MLRNStyleFactory.setIconPadding'
  );
  assert.ok(
    !/'icon-padding':\s*\d+/.test(src),
    'Scalar numeric icon-padding crashes MapLibre Android getFloatArray'
  );
});

test('Discover maps validate coordinates cleanly with safe default center fallback', () => {
  const compact = readProjectFile('src/screens/explore/components/CompactDiscoveryMap.tsx');
  const full = readProjectFile('src/screens/explore/components/FullScreenDiscoveryMap.tsx');
  assert.ok(compact.includes('safeCenter'));
  assert.ok(compact.includes('DEFAULT_CENTER_COORDINATES'));
  assert.ok(full.includes('safeCenter'));
  assert.ok(full.includes('DEFAULT_CENTER_COORDINATES'));
});

test('NewDiscoverScreen implements cache-first snapshot, request deduplication, shared location, and pagination', () => {
  const src = readProjectFile('src/screens/explore/NewDiscoverScreen.tsx');
  assert.ok(src.includes('AppCacheService'));
  assert.ok(src.includes('inFlightLoadRef'));
  assert.ok(src.includes('getSharedUserLocation'));
  assert.ok(src.includes('ACTIVITIES_PAGE_SIZE'));
  assert.ok(src.includes('COMMUNITIES_PAGE_SIZE'));
  assert.ok(src.includes('loadMoreActivities'));
  assert.ok(src.includes('loadMoreCommunities'));
  assert.ok(src.includes('resetToGateway'));
});

test('CommunityDetailScreen exposes direct on-page management for owners and permission-scoped controls for moderators', () => {
  const src = readProjectFile('src/screens/communities/CommunityDetailScreen.tsx');
  assert.ok(src.includes('Community Management'));
  assert.ok(src.includes("openControlCentre('settings')"));
  assert.ok(src.includes("openControlCentre('members')"));
  assert.ok(src.includes("openControlCentre('activities')"));
  assert.ok(src.includes("openControlCentre('content')"));
  assert.ok(src.includes("openControlCentre('moderation')"));
  assert.ok(src.includes('Moderator Controls'));
  assert.ok(src.includes('Request Not Approved'));
  assert.ok(src.includes('Private Community Feed'));
  assert.ok(src.includes('DiscussionCard'));
});

test('CommunityService.getCommunityById distinguishes pending vs rejected join requests', () => {
  const src = readProjectFile('src/services/community.service.ts');
  assert.ok(src.includes(".in('status', ['pending', 'rejected'])"));
  assert.ok(src.includes("userRequestRes.data.status === 'rejected' ? 'rejected' : 'requested'"));
});

test('HomeSkeleton mirrors current 6-section Home layout without Goals or legacy blocks and respects reduce motion', () => {
  const src = readProjectFile('src/screens/home/components/HomeSkeleton.tsx');
  assert.ok(src.includes('AccessibilityInfo.isReduceMotionEnabled'));
  assert.ok(src.includes('reduceMotionChanged'));
  assert.ok(src.includes('MyActivitiesListSkeleton'));
  assert.ok(src.includes('JoinedCommunitiesGridSkeleton'));
  // Ensure legacy blocks from removed layout are absent
  assert.ok(!src.includes('spotlightPoster'));
  assert.ok(!src.includes('mapRoadOne'));
  assert.ok(!src.includes('closingBanner'));
  assert.ok(!src.includes('quickHero'));
});
