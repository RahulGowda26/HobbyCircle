// scripts/test-home-my-communities.mjs
// Verification suite for:
// FORAY — Redesign My Communities Section on Home Screen
// 1. Section Header: "My Communities" (left) and "View all →" (right)
// 2. Horizontal scrollable row (no 2-column grid cards)
// 3. Square logo container (76–88px, rounded corners)
// 4. Canonical community logo source with neutral initials fallback
// 5. Readable community name (up to 2 lines, gracefully truncated)
// 6. Member count (smaller neutral text below name)
// 7. Navigation: Tapping item opens CommunityDetail; View all opens AllCommunities
// 8. Monochromatic UI styling with preserved natural logo colours

import { readFileSync } from 'fs';
import { resolve } from 'path';

let passCount = 0;
let failCount = 0;

function assert(condition, testName, details = '') {
  if (condition) {
    console.log(`✅ PASS: ${testName}`);
    passCount++;
  } else {
    console.error(`❌ FAIL: ${testName}`);
    if (details) console.error(`   Details: ${details}`);
    failCount++;
  }
}

console.log('🧪 Starting Home My Communities Redesign Verification Suite...\n');

// 1. Read HomeJoinedCommunitiesSection source
const sectionSrc = readFileSync(resolve('src/screens/home/components/HomeJoinedCommunitiesSection.tsx'), 'utf8');

assert(
  sectionSrc.includes('ScrollView') && sectionSrc.includes('horizontal'),
  'My Communities renders as a horizontally scrollable row'
);

assert(
  !sectionSrc.includes("width: '48.5%'") && !sectionSrc.includes('flexWrap: \'wrap\''),
  'Large rectangular 2-column grid cards are completely removed'
);

assert(
  sectionSrc.includes('View all →') || sectionSrc.includes('View all ->'),
  'Section header includes "View all →" action aligned right'
);

assert(
  sectionSrc.includes('onPressSeeAll') && sectionSrc.includes('accessibilityLabel="View all communities"'),
  'Tapping "View all →" invokes onPressSeeAll handler'
);

assert(
  sectionSrc.includes('LOGO_SIZE = 82') || (sectionSrc.includes('width: 82') && sectionSrc.includes('height: 82')),
  'Square logo container uses recommended size within 76–88 px (82px)'
);

assert(
  sectionSrc.includes('borderRadius: 16'),
  'Square logo container uses consistent rounded corners'
);

assert(
  sectionSrc.includes('getCanonicalCommunityLogo') &&
  sectionSrc.includes('comm.avatar_url') &&
  sectionSrc.includes('resolveCommunityVisualUrl'),
  'Uses canonical community logo source (avatar_url) with clean cover/hobby visual fallback'
);

assert(
  sectionSrc.includes('getCommunityInitials') && sectionSrc.includes('initialsFallback'),
  'Provides clean neutral fallback using community initials when logo is missing or fails'
);

assert(
  sectionSrc.includes('communityName') && sectionSrc.includes('numberOfLines={2}'),
  'Community name is displayed below logo and supports spanning up to 2 lines'
);

assert(
  sectionSrc.includes('memberCountText') && sectionSrc.includes('numberOfLines={1}'),
  'Member count is displayed below name with smaller neutral text'
);

assert(
  !sectionSrc.includes('comm.description') &&
  !sectionSrc.includes('comm.tagline') &&
  !sectionSrc.includes('upcomingBadge'),
  'Does not display community descriptions, taglines, categories, or upcoming activity badges'
);

assert(
  sectionSrc.includes('Your people are out there.') &&
  sectionSrc.includes('onExploreCommunities'),
  'Displays compact empty state with discover action when user has joined no communities'
);

// 2. Read HomeScreen source
const homeScreenSrc = readFileSync(resolve('src/screens/home/HomeScreen.tsx'), 'utf8');

assert(
  homeScreenSrc.includes("navigation.navigate('AllCommunities',") &&
  homeScreenSrc.includes("type: 'all',") &&
  homeScreenSrc.includes("title: 'Communities',"),
  'HomeScreen onPressSeeAll navigates to the existing AllCommunities page'
);

assert(
  homeScreenSrc.includes("navigation.navigate('CommunityDetail', { communityId: comm.id })"),
  'HomeScreen onPressCommunity navigates to CommunityDetail with communityId'
);

// 3. Read HomeSkeleton source
const skeletonSrc = readFileSync(resolve('src/screens/home/components/HomeSkeleton.tsx'), 'utf8');

assert(
  skeletonSrc.includes('communityHorizontalScroll') &&
  skeletonSrc.includes('communityHorizontalItem'),
  'HomeSkeleton JoinedCommunitiesGridSkeleton matches horizontal logo-first layout'
);

console.log(`\n========================================`);
console.log(`Total: ${passCount + failCount} | Passed: ${passCount} | Failed: ${failCount}`);
console.log(`========================================\n`);

if (failCount > 0) {
  process.exit(1);
} else {
  console.log('🎉 All My Communities redesign tests passed successfully!');
  process.exit(0);
}
