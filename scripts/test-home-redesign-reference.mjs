// scripts/test-home-redesign-reference.mjs
// Verification suite for FORAY — Complete Home Screen Redesign Based on Reference Image

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function readProjectFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('1. HomeHeader displays FORAY logo emblem, wordmark, location selector, bell indicator, and circular avatar', () => {
  const src = readProjectFile('src/screens/home/components/HomeHeader.tsx');

  assert.ok(src.includes('ForayEmblem'), 'Must render FORAY logo emblem');
  assert.ok(src.includes('FORAY'), 'Must render FORAY wordmark');
  assert.ok(src.includes('#22C55E'), 'Must use FORAY green accent');
  assert.ok(src.includes('location-sharp'), 'Must render location pin icon');
  assert.ok(src.includes('currentCity'), 'Must render user current city');
  assert.ok(src.includes('chevron-down'), 'Must render location dropdown chevron');
  assert.ok(src.includes('onPressLocation'), 'Must wire location press');
  assert.ok(src.includes('notifications-outline'), 'Must render notification bell');
  assert.ok(src.includes('unreadDot'), 'Must render unread notification indicator');
  assert.ok(src.includes('avatarImg'), 'Must render circular user profile image');
});

test('2. HomeSearchBar renders dark rounded search bar with required placeholder, search icon, and filter icon', () => {
  const src = readProjectFile('src/screens/home/components/HomeSearchBar.tsx');

  assert.ok(
    src.includes("placeholder = 'Search activities, people, communities...'"),
    'Must use exact search placeholder'
  );
  assert.ok(src.includes('search-outline'), 'Must render search icon on left');
  assert.ok(src.includes('options-outline'), 'Must render filter icon on right');
  assert.ok(src.includes('#080D14'), 'Must use near-black dark background');
  assert.ok(src.includes('onPressFilter'), 'Must wire filter button');
});

test('3. Five cohesive local 3D illustration assets exist cleanly with zero remote image URLs', () => {
  const assets = [
    'src/assets/images/home_tiles/track_activity.png',
    'src/assets/images/home_tiles/log_activity.png',
    'src/assets/images/home_tiles/view_progress.png',
    'src/assets/images/home_tiles/set_goals.png',
    'src/assets/images/home_tiles/plan_friends.png',
  ];

  for (const relPath of assets) {
    const full = path.join(ROOT, relPath);
    assert.ok(fs.existsSync(full), `Missing local 3D asset: ${relPath}`);
    const stat = fs.statSync(full);
    assert.ok(stat.size > 10_000, `Asset looks empty: ${relPath}`);
  }

  const gridSrc = readProjectFile('src/screens/home/components/HomeFeaturedActivityGrid.tsx');
  assert.ok(!gridSrc.includes('https://'), 'Grid must not rely on remote image URLs');
  assert.ok(gridSrc.includes('home_tiles/track_activity.png'));
  assert.ok(gridSrc.includes('home_tiles/log_activity.png'));
  assert.ok(gridSrc.includes('home_tiles/view_progress.png'));
  assert.ok(gridSrc.includes('home_tiles/set_goals.png'));
  assert.ok(gridSrc.includes('home_tiles/plan_friends.png'));
});

test('4. HomeFeaturedActivityGrid creates borderless asymmetrical hierarchy with text outside illustrations', () => {
  const src = readProjectFile('src/screens/home/components/HomeFeaturedActivityGrid.tsx');

  // Borderless asymmetrical layout elements matching reference
  assert.ok(src.includes('heroZone'), 'Track an Activity must be largest hero zone');
  assert.ok(src.includes('logZone') && src.includes('progressZone'), 'Log an Activity and View Progress stacked in smaller upper-right zones');
  assert.ok(src.includes('goalsZone') && src.includes('planZone'), 'Set Goals and Plan with Friends occupy bottom row');
  assert.ok(src.includes('Track an\\nActivity'));
  assert.ok(src.includes('Log an\\nActivity'));
  assert.ok(src.includes('View\\nProgress'));
  assert.ok(src.includes('Set\\nGoals'));
  assert.ok(src.includes('Plan with\\nFriends'));

  // Text kept outside illustration containers
  assert.ok(src.includes('heroArtWrap') && src.includes('compactArtWrap'));
  assert.ok(src.includes('heroLabelRow') && src.includes('compactLabelRow'));

  // Pure black open canvas with color-ringed arrows
  assert.ok(src.includes('#000000'));
  assert.ok(src.includes('#22C55E'));
});

test('5. HomeScreen integrates Header, SearchBar, 5-tile Grid, and retains existing Home sections on pure black canvas', () => {
  const src = readProjectFile('src/screens/home/HomeScreen.tsx');

  assert.ok(src.includes("const homeCanvasBg = isDark ? '#000000' : glass.canvasBg;"));
  assert.ok(src.includes('<HomeHeader'));
  assert.ok(src.includes('<HomeSearchBar'));
  assert.ok(src.includes('<HomeFeaturedActivityGrid'));

  // Search and Filter modal wiring
  assert.ok(src.includes('setIsGlobalSearchModalVisible(true)'));
  assert.ok(src.includes('setIsDiscoverFilterModalVisible(true)'));

  // All 5 real flow handlers wired
  assert.ok(src.includes('onTrackActivity={handleQuickAccessTrackActivity}'));
  assert.ok(src.includes('onLogActivity={handleQuickAccessLogActivity}'));
  assert.ok(src.includes('onViewProgress={handleQuickAccessViewProgress}'));
  assert.ok(src.includes('onSetGoals={handleQuickAccessSetGoals}'));
  assert.ok(src.includes('onPlanWithFriends={handleQuickAccessPlanWithFriends}'));

  // Existing sections preserved
  assert.ok(src.includes('<HomeMyActivitiesSection'));
  assert.ok(src.includes('<HomeJoinedCommunitiesSection'));
  assert.ok(src.includes('<HomeCommunityHighlightsSection'));
  assert.ok(src.includes('<HomeFriendsCircleSection'));
  assert.ok(src.includes('getBottomScrollPadding(insets.bottom)'));
});

test('Home editorial sections below grid and bottom bar use pure black & ivory/gold editorial palette', () => {
  const myAct = readProjectFile('src/screens/home/components/HomeMyActivitiesSection.tsx');
  assert.ok(myAct.includes('#F5F0E8'), 'Warm ivory active tab & text expected');
  assert.ok(myAct.includes('#111214'), 'Deep charcoal surface expected');
  assert.ok(myAct.includes('horizontal'), 'Horizontal photographic activity cards expected');
  assert.ok(myAct.includes('Discover Activities'), 'Spacious empty-state action expected');

  const updates = readProjectFile('src/screens/home/components/HomeCommunityHighlightsSection.tsx');
  assert.ok(updates.includes('#000000'), 'Pure black editorial feed expected');
  assert.ok(updates.includes('#C9A96E'), 'Champagne gold accent expected');
  assert.ok(updates.includes('Community Updates'), 'Section title expected');

  const friends = readProjectFile('src/screens/home/components/HomeFriendsCircleSection.tsx');
  assert.ok(friends.includes('64'), 'Larger 64px circular friend avatars expected');
  assert.ok(friends.includes('Add Friend'), 'Add Friend circle action expected');
  assert.ok(friends.includes('first_name'), 'Real friend profile name resolution expected');

  const communities = readProjectFile('src/screens/home/components/HomeJoinedCommunitiesSection.tsx');
  assert.ok(communities.includes('getCanonicalCommunityLogo'), 'Real community logo resolver expected');
  assert.ok(communities.includes('getHobbyImageUrl'), 'Hobby photography fallback expected');
  assert.ok(communities.includes('#F5F0E8'), 'Warm ivory community name expected');

  const tabBar = readProjectFile('src/components/navigation/GlassmorphicTabBar.tsx');
  assert.ok(tabBar.includes('#F5F0E8'), 'Warm ivory active tab bar item expected');
  assert.ok(tabBar.includes('rgba(10, 10, 12, 0.92)'), 'Obsidian translucent tab bar surface expected');
  assert.ok(tabBar.includes('FLOATING_TAB_BAR_HEIGHT = 66'), 'Tab bar height constant preserved');
});
