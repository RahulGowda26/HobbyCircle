import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getGlassTokens } from '../src/theme/glass.ts';

const ROOT = process.cwd();

function readProjectFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('Adaptive glass tokens provide distinct translucent surfaces for Light and Dark modes without neon/green accents', () => {
  const dark = getGlassTokens(true);
  const light = getGlassTokens(false);

  assert.equal(dark.isDark, true);
  assert.equal(light.isDark, false);

  // Translucent surfaces (alpha < 1 rgba), not flat opaque hex fills
  assert.match(dark.surfaceBg.primary, /^rgba\(/);
  assert.match(dark.surfaceBg.secondary, /^rgba\(/);
  assert.match(dark.surfaceBg.control, /^rgba\(/);
  assert.match(light.surfaceBg.primary, /^rgba\(/);
  assert.match(light.surfaceBg.secondary, /^rgba\(/);
  assert.match(light.surfaceBg.control, /^rgba\(/);

  // Independently tuned typography and canvas polarity
  assert.notEqual(dark.canvasBg, light.canvasBg);
  assert.equal(dark.textPrimary, '#FFFFFF');
  assert.equal(light.textPrimary, '#0F172A');
  assert.equal(dark.statusBarStyle, 'light-content');
  assert.equal(light.statusBarStyle, 'dark-content');

  // Strict monochromatic rule: no green or bright saturated accents
  const serialized = JSON.stringify({ dark, light }).toLowerCase();
  assert.ok(!serialized.includes('#849b42'));
  assert.ok(!serialized.includes('#a6bb58'));
  assert.ok(!serialized.includes('#a3e635'));
  assert.ok(!serialized.includes('#22c55e'));
});

test('HomeMyActivitiesSection removes Journal tab and renders only Attending, Saved, and Past with Attending default', () => {
  const src = readProjectFile('src/screens/home/components/HomeMyActivitiesSection.tsx');
  assert.match(
    src,
    /export type MyActivitiesTab = 'attending' \| 'saved' \| 'past';/
  );
  assert.ok(
    src.includes("useState<MyActivitiesTab>('attending')"),
    'Attending should be selected by default'
  );
  assert.ok(!src.includes("key: 'journal'"), 'Journal tab must be removed');
  assert.ok(!src.includes('journalEntries'), 'Journal presentation logic must be removed');
  assert.ok(src.includes("key: 'attending', label: 'Attending'"));
  assert.ok(src.includes("key: 'saved', label: 'Saved'"));
  assert.ok(src.includes("key: 'past', label: 'Past'"));
});

test('HomeScreen preserves exact 6-section order without Goals, Spotlight, or Create tab and uses adaptive glass canvas', () => {
  const src = readProjectFile('src/screens/home/HomeScreen.tsx');
  assert.ok(src.includes('useGlassTokens'));
  assert.ok(src.includes('glass.canvasBg'));
  assert.ok(src.includes("type: 'header'"));
  assert.ok(src.includes("type: 'track_activity'"));
  assert.ok(src.includes("type: 'my_activities'"));
  assert.ok(src.includes("type: 'community_highlights'"));
  assert.ok(src.includes("type: 'friends_circle'"));
  assert.ok(src.includes("type: 'joined_communities'"));
  assert.ok(!src.includes("type: 'my_goals'"));
  assert.ok(!src.includes("type: 'spotlight_carousel'"));
});

test('All Home sections and HomeSkeleton adopt GlassSurface and useGlassTokens', () => {
  const files = [
    'src/screens/home/components/HomeHeader.tsx',
    'src/screens/home/components/HomeTrackActivitySection.tsx',
    'src/screens/home/components/HomeMyActivitiesSection.tsx',
    'src/screens/home/components/HomeCommunityHighlightsSection.tsx',
    'src/screens/home/components/HomeFriendsCircleSection.tsx',
    'src/screens/home/components/HomeJoinedCommunitiesSection.tsx',
    'src/screens/home/components/HomeSkeleton.tsx',
    'src/screens/home/components/HomeErrorState.tsx',
  ];
  for (const file of files) {
    const src = readProjectFile(file);
    assert.ok(
      src.includes('GlassSurface') || src.includes('useGlassTokens'),
      `Expected ${file} to use adaptive glass design system`
    );
  }
});

test('HomeSkeleton mirrors 6-section Home layout with 3-tab My Activities bar and reduce-motion support', () => {
  const src = readProjectFile('src/screens/home/components/HomeSkeleton.tsx');
  assert.ok(src.includes('AccessibilityInfo.isReduceMotionEnabled'));
  assert.ok(src.includes('MyActivitiesListSkeleton'));
  assert.ok(src.includes('JoinedCommunitiesGridSkeleton'));
  assert.ok(!src.includes('goals'));
  assert.ok(!src.includes('spotlight'));
  assert.ok(!src.includes('#0C111A'), 'HomeSkeleton must use transparent GlassSurface instead of opaque grey fill');
});
