// scripts/test-communities-people-redesign.mjs
// Automated verification suite for Discover Communities and Discover People redesigns
// Verifies visual hierarchy, screenshot fidelity, monochromatic palette,
// real logos and fallbacks, 2-column grids, and privacy/friendship states.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function readProjectFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('AllCommunitiesScreen & CommunitiesView implement exact redesign from screenshot reference', () => {
  const allScreenSrc = readProjectFile('src/screens/explore/AllCommunitiesScreen.tsx');
  const viewSrc = readProjectFile('src/screens/explore/CommunitiesView.tsx');

  for (const src of [allScreenSrc, viewSrc]) {
    // Glass & Monochromatic tokens
    assert.ok(src.includes('useGlassTokens'), 'Must use glass tokens');
    assert.ok(src.includes('GlassSurface'), 'Must use GlassSurface components');
    assert.ok(!src.includes('#A6BB58'), 'No lime/green accents allowed in communities redesign');
    assert.ok(!src.includes('#10B981'), 'No emerald accents allowed in communities redesign');

    // Header elements: Back, Title Communities, Create (+), Options (•••)
    assert.ok(src.includes('arrow-back'), 'Header must have back navigation button');
    assert.ok(src.includes('Communities'), 'Header must display Communities title');
    assert.ok(src.includes('name="add"'), 'Header must include Create (+) action');
    assert.ok(src.includes('name="ellipsis-horizontal"'), 'Header must include Options (•••) action');

    // Search input
    assert.ok(src.includes('placeholder="Search communities..."'), 'Search input placeholder must match "Search communities..."');

    // Category pills
    assert.ok(src.includes("'Sports'"), 'Must include Sports category');
    assert.ok(src.includes("'Arts'"), 'Must include Arts category');
    assert.ok(src.includes("'Music'"), 'Must include Music category');
    assert.ok(src.includes("'Gaming'"), 'Must include Gaming category');
    assert.ok(src.includes("'Fitness'"), 'Must include Fitness category');
    assert.ok(src.includes("'Outdoors'"), 'Must include Outdoors category');
    assert.ok(src.includes('categoryPillActive'), 'Must have distinct active pill styling');
    assert.ok(src.includes('#FFFFFF'), 'Active pill background must be pure white');
    assert.ok(src.includes('#050505'), 'Active pill text must be black');

    // My Communities section (compact horizontal row with circular logos + names only, no descriptions or member counts)
    assert.ok(src.includes('My Communities'), 'Must include My Communities section');
    assert.ok(src.includes('myCommunitiesScroll'), 'Must render horizontal scroll row for My Communities');
    assert.ok(src.includes('myCommunityCircle'), 'Must render circular logos');
    assert.ok(src.includes('myCommunityName'), 'Must render community name');
    assert.ok(!src.includes('myCommunityCount'), 'Strictly NO member counts in My Communities');
    assert.ok(src.includes('resizeMode="contain"'), 'Must render logos with contain resize mode');
    assert.ok(!src.includes('myCommunityDescription'), 'Strictly NO descriptions in My Communities');

    // Explore Communities 2-column grid (unobstructed cover image + clean footer + deduplication)
    assert.ok(src.includes('Explore Communities'), 'Must include Explore Communities section');
    assert.ok(src.includes('isDefaultUnfilteredBrowse'), 'Must deduplicate My Communities from unfiltered Explore Communities');
    assert.ok(src.includes('gridContainer'), 'Must use 2-column grid layout');
    assert.ok(src.includes('gridTile'), 'Must have tile styling');
    assert.ok(!src.includes('tileLogoCircle'), 'No overlapping circular logo clutter over cover image');
    assert.ok(src.includes('tileFooter'), 'Each tile must have a clean footer below the cover image');
    assert.ok(src.includes('tileActionBtn'), 'Each tile must have a Join/Joined action button');

    // Contextual membership action labels
    assert.ok(src.includes("actionLabel = 'Joined'"));
    assert.ok(src.includes("actionLabel = 'Pending'"));
    assert.ok(src.includes("actionLabel = 'Invited'"));
    assert.ok(src.includes("actionLabel = 'Request to Join'"));
    assert.ok(src.includes("actionLabel = 'Join'"));

    // Creation integration
    assert.ok(src.includes('CreateCommunityModal'), 'Must integrate CreateCommunityModal');
  }
});

test('PeopleHomeView & PeoplePortraitCard implement exact 2-column grid from screenshot reference', () => {
  const viewSrc = readProjectFile('src/screens/people/PeopleHomeView.tsx');
  const cardSrc = readProjectFile('src/screens/people/components/PeoplePortraitCard.tsx');

  for (const src of [viewSrc, cardSrc]) {
    assert.ok(src.includes('useGlassTokens'), 'Must use glass tokens');
    assert.ok(!src.includes('#A6BB58'), 'No lime accents allowed in people redesign');
    assert.ok(!src.includes('#10B981'), 'No green accents allowed in people redesign');
  }

  // Header: Back, Title People, Filter sliders (options-outline), Sparkles (sparkles-outline)
  assert.ok(viewSrc.includes('arrow-back'), 'Header must have back navigation button');
  assert.ok(viewSrc.includes('People'), 'Header must display People title');
  assert.ok(viewSrc.includes('options-outline'), 'Header must have filter sliders icon');
  assert.ok(viewSrc.includes('sparkles-outline'), 'Header must have AI/recommendation sparkles icon');

  // Search input
  assert.ok(
    viewSrc.includes('placeholder="Search people, hobbies or location..."'),
    'Search placeholder must match "Search people, hobbies or location..."'
  );

  // Category filter tabs
  assert.ok(viewSrc.includes("'For You'"), 'Must include For You filter');
  assert.ok(viewSrc.includes("'Nearby'"), 'Must include Nearby filter');
  assert.ok(viewSrc.includes("'Same Hobbies'"), 'Must include Same Hobbies filter');
  assert.ok(
    viewSrc.includes("'Recent'") || viewSrc.includes("'Recently Active'"),
    'Must include Recent filter'
  );
  assert.ok(viewSrc.includes('filterPillActive'), 'Must have distinct active pill styling');

  // 2-Column Grid Layout
  assert.ok(viewSrc.includes('gridContainer'), 'Must use 2-column grid layout for people cards');
  assert.ok(viewSrc.includes('cardWidth'), 'Must compute card width for 2-column grid');

  // Card Structure (Instagram-inspired clean photo with info & connect action below)
  assert.ok(cardSrc.includes('backgroundImage'), 'Card must have portrait photograph');
  assert.ok(cardSrc.includes('resizeMode="cover"'), 'Portrait image must be cover mode');
  assert.ok(cardSrc.includes('infoFooter'), 'Card must place name and details below the photograph');
  assert.ok(cardSrc.includes('nameText'), 'Card must display person name');
  assert.ok(cardSrc.includes('hobbiesContainer'), 'Card must display hobbies container');
  assert.ok(cardSrc.includes('hobbyBadge'), 'Card must render individual hobby badges');
  assert.ok(!cardSrc.includes('hobbyEmoji'), 'Card must not use emoji icons');
  assert.ok(cardSrc.includes('circularConnectBtn'), 'Card must have circular connect action button');

  // Real friendship states & Privacy
  assert.ok(cardSrc.includes("actionLabel = 'Add Friend'"));
  assert.ok(cardSrc.includes("actionLabel = 'Request Sent'"));
  assert.ok(cardSrc.includes("actionLabel = 'Respond to Request'"));
  assert.ok(cardSrc.includes("actionLabel = 'Friends'"));
  assert.ok(cardSrc.includes("actionLabel = 'Unavailable'"));
  assert.ok(!cardSrc.includes('distanceKm'), 'Must not expose exact distance labels on People cards');
  assert.ok(viewSrc.includes('open_to_new_people !== false'), 'Must respect privacy opt-out');
});
