// scripts/test-track-activity-redesign.mjs
// Automated verification suite for Track Activity Usability Redesign and Home View Past Tracks button

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function readProjectFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('Part A & B: Track Activity screen redesign is activity-first with horizontal inline action row and early location permission modal', () => {
  const modalSrc = readProjectFile('src/screens/tracker/HobbyTrackingHubModal.tsx');

  // Monochromatic check
  assert.ok(!modalSrc.includes('#A6BB58'), 'No lime accents allowed');
  assert.ok(!modalSrc.includes('#10B981'), 'No emerald accents allowed');

  // Header
  assert.ok(modalSrc.includes('Track Activity'), 'Header title must be Track Activity');
  assert.ok(modalSrc.includes('onOpenHistory'), 'History button must open activity history');
  assert.ok(modalSrc.includes('close'), 'Header must have close button');

  // Heading
  assert.ok(modalSrc.includes('What are you doing today?'), 'Must have heading "What are you doing today?"');
  assert.ok(modalSrc.includes('Choose an activity to get started.'), 'Must have supporting text');

  // Search
  assert.ok(modalSrc.includes('placeholder="Search activities..."'), 'Search placeholder must be "Search activities..."');

  // Category filters
  assert.ok(modalSrc.includes('CATEGORY_FILTERS'), 'Must define category filters');
  assert.ok(modalSrc.includes('categoryPillActive'), 'Must have active filter pill');
  assert.ok(modalSrc.includes('categoryPillGlass'), 'Must have glass filter pill');

  // Activity list & no preselection initially
  assert.ok(modalSrc.includes('selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null)'), 'Must not preselect an activity initially');
  assert.ok(!modalSrc.includes('styles.prepCard'), 'Old top bulky prep card must be removed');

  // Inline action buttons directly below selected activity
  assert.ok(modalSrc.includes('inlineActionArea'), 'Must have inline action area directly below activity');
  assert.ok(modalSrc.includes('trackLiveBtn'), 'Must have trackLiveBtn');
  assert.ok(modalSrc.includes('logActivityBtn'), 'Must have logActivityBtn');
  assert.ok(modalSrc.includes('Track Live'), 'Must have Track Live label');
  assert.ok(modalSrc.includes('Log Activity'), 'Must have Log Activity label');
  assert.ok(modalSrc.includes("flexDirection: 'row'"), 'Must place buttons side by side on same row');

  // Toggle selection on tap
  assert.ok(modalSrc.includes('setSelectedTemplateId(null)'), 'Tapping selected activity collapses action row');

  // Location Permission Modal (Part B)
  assert.ok(modalSrc.includes('Enable Location Access'), 'Must have permission modal title');
  assert.ok(modalSrc.includes('Allow location access to record your route, distance and activity metrics while you exercise.'), 'Must have permission modal description');
  assert.ok(modalSrc.includes('Allow Location Access'), 'Must have Allow Location Access button');
  assert.ok(modalSrc.includes('Not Now'), 'Must have Not Now button');
  assert.ok(modalSrc.includes('checkPermissionEarly'), 'Must check permission early on open');
});

test('Part C: Home Screen has one View Past Tracks button below Start Track with zero clutter', () => {
  const sectionSrc = readProjectFile('src/screens/home/components/HomeTrackActivitySection.tsx');
  const homeSrc = readProjectFile('src/screens/home/HomeScreen.tsx');

  // Start Track and View Past Tracks button
  assert.ok(sectionSrc.includes('Start Tracking'), 'Must include Start Tracking button');
  assert.ok(sectionSrc.includes('View Past Tracks'), 'Must include View Past Tracks button');
  assert.ok(sectionSrc.includes('ctaSecondary'), 'View Past Tracks must use secondary button style');
  assert.ok(sectionSrc.includes('time-outline'), 'View Past Tracks must include history icon');

  // Monochromatic check
  assert.ok(!sectionSrc.includes('#A6BB58'), 'No lime accents allowed');
  assert.ok(!sectionSrc.includes('#10B981'), 'No emerald accents allowed');

  // Wire to navigation
  assert.ok(homeSrc.includes("onPressViewPastTracks={() => navigation.navigate('HobbyHistory')}"), 'Home Screen must wire View Past Tracks to HobbyHistory');

  // Strict Home Screen restrictions
  assert.ok(!homeSrc.includes('RecentTracksSection'), 'No Recent Tracks section on Home');
  assert.ok(!homeSrc.includes('PastTracksSection'), 'No Past Tracks section on Home');
  assert.ok(!homeSrc.includes('RoutePreviewList'), 'No Route preview lists on Home');
});
