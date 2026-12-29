import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function readProjectFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('Shared profile components adopt monochromatic GlassSurface and useGlassTokens without colourful accents', () => {
  const src = readProjectFile('src/screens/profile/components/ProfileSharedComponents.tsx');
  assert.ok(src.includes('ProfileCoverHero'));
  assert.ok(src.includes('ProfileJourneyMetrics'));
  assert.ok(src.includes('ProfileInterestTiles'));
  assert.ok(src.includes('ProfileMomentsGrid'));
  assert.ok(src.includes('ProfileCommunityLogosList'));
  assert.ok(src.includes('ProfileConnectionsPreview'));
  assert.ok(src.includes('useGlassTokens'));
  assert.ok(src.includes('GlassSurface'));
  assert.ok(!src.includes('#C7E64A'));
  assert.ok(!src.includes('#A6BB58'));
  assert.ok(!src.includes('#10B981'));
});

test('My Profile removes hardcoded fake stats/names, wires all modals, and uses real data', () => {
  const src = readProjectFile('src/screens/profile/ProfileScreen.tsx');
  assert.ok(src.includes('Your FORAY Journey'));
  assert.ok(src.includes('Activity History'));
  assert.ok(src.includes('No moments yet'));
  assert.ok(src.includes('Share experiences that make your FORAY journey yours.'));
  assert.ok(src.includes('isActivityEnded'));
  assert.ok(src.includes('userProfile={profile}'));
  assert.ok(src.includes('onSelectCommunity={(comm) =>'));
  assert.ok(src.includes('onSelectActivity={(id) =>'));

  // Must not contain hardcoded fake fallbacks
  assert.ok(!src.includes('Rahul Gowda'));
  assert.ok(!src.includes('rahul.gowda'));
  assert.ok(!src.includes(': 86'));
  assert.ok(!src.includes('|| 24'));
  assert.ok(!src.includes('#C7E64A'));
});

test('PersonProfileScreen is visitor-focused, enforces privacy/blocks, and uses monochromatic friendship UI', () => {
  const src = readProjectFile('src/screens/people/PersonProfileScreen.tsx');
  assert.ok(src.includes('Interests in Common'));
  assert.ok(src.includes('Profile Unavailable'));
  assert.ok(src.includes('isBlockedBetween'));
  assert.ok(src.includes('open_to_new_people === false'));
  assert.ok(src.includes('cover_image_url'));
  assert.ok(src.includes("c.visibility !== 'private'"));
  assert.ok(src.includes("a.who_can_join === 'invite_only'"));
  assert.ok(src.includes('Add Friend'));
  assert.ok(src.includes('Request Sent'));
  assert.ok(src.includes('Respond to Request'));
  assert.ok(src.includes('Friends'));

  // No colourful accents or hardcoded online dot
  assert.ok(!src.includes('#22C55E'));
  assert.ok(!src.includes('#A855F7'));
  assert.ok(!src.includes('#3B82F6'));
  assert.ok(!src.includes('onlineBadge'));
  assert.ok(!src.includes('Open to new activities'));
});
