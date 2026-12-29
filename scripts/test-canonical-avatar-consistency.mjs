// scripts/test-canonical-avatar-consistency.mjs
// Verification suite for Canonical Profile Avatar Resolution & Consistency across FORAY

import assert from 'node:assert/strict';
import {
  getCanonicalAvatarUrl,
  isIllustrationUrl,
  isRealPhotoUrl,
  getInitials,
  getAvatarCacheKey,
  AVATAR_IMAGES,
  DEFAULT_AVATARS,
} from '../src/utils/avatar.ts';

console.log('🧪 Starting FORAY Canonical Avatar Consistency Test Suite...\n');

// ─── Test 1: Illustration and SVG Detection ──────────────────────────────────
console.log('Test 1: Illustration and SVG Detection');
assert.equal(isIllustrationUrl('https://api.dicebear.com/7.x/bottts/svg?seed=Meera'), true);
assert.equal(isIllustrationUrl('https://avatars.dicebear.com/api/male/john.svg'), true);
assert.equal(isIllustrationUrl('https://avatar.iran.liara.run/public/boy'), true);
assert.equal(isIllustrationUrl('https://example.com/profile.svg'), true);
assert.equal(isIllustrationUrl('https://images.unsplash.com/photo-1534528741775-53994a69daeb'), false);
assert.equal(
  isIllustrationUrl('https://cbhwklzzitphvmfykvea.supabase.co/storage/v1/object/public/avatars/uid/photo.jpg'),
  false
);
console.log('  ✅ Correctly identifies SVG and illustrated avatar URLs\n');

// ─── Test 2: Authentic Real Photo Preservation ──────────────────────────────
console.log('Test 2: Authentic Real Photo Preservation');
const uploadedPhotoUrl =
  'https://cbhwklzzitphvmfykvea.supabase.co/storage/v1/object/public/avatars/u-999/avatar_169999999.jpg';
assert.equal(isRealPhotoUrl(uploadedPhotoUrl), true);

const profileWithUpload = {
  id: 'u-999',
  first_name: 'CustomUser',
  avatar_url: uploadedPhotoUrl,
};
assert.equal(getCanonicalAvatarUrl(profileWithUpload), uploadedPhotoUrl);
console.log('  ✅ Legitimate uploaded photo in Supabase Storage preserved intact\n');

// ─── Test 3: Meera Consistency Bug Fix (Discover vs Profile) ─────────────────
console.log('Test 3: Meera Consistency Fix Across Discover and Profile');
const meeraWithDiceBear = {
  id: 'meera-id-123',
  first_name: 'Meera',
  last_name: 'Patel',
  avatar_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Meera',
};

const meeraWithoutAvatar = {
  id: 'meera-id-123',
  first_name: 'Meera',
  avatar_url: null,
};

const meeraNameOnly = 'Meera';

const urlFromProfile = getCanonicalAvatarUrl(meeraWithDiceBear);
const urlFromDiscover = getCanonicalAvatarUrl(meeraWithoutAvatar);
const urlFromName = getCanonicalAvatarUrl(meeraNameOnly);

// Must all match Meera's canonical photography URL
assert.equal(urlFromProfile, AVATAR_IMAGES.Meera);
assert.equal(urlFromDiscover, AVATAR_IMAGES.Meera);
assert.equal(urlFromName, AVATAR_IMAGES.Meera);
assert.equal(urlFromProfile, urlFromDiscover);
console.log('  ✅ Meera resolves to identical authentic photograph across all callers:', urlFromProfile, '\n');

// ─── Test 4: Screen Reference Consistency (Aarav, Sneha, Vihaan, Diya) ───────
console.log('Test 4: Design Reference Profiles Consistency');
const testProfiles = [
  { name: 'Aarav Sharma', first_name: 'Aarav', expected: AVATAR_IMAGES.Aarav },
  { name: 'Sneha Rao', first_name: 'Sneha', expected: AVATAR_IMAGES.Sneha },
  { name: 'Vihaan Mehta', first_name: 'Vihaan', expected: AVATAR_IMAGES.Vihaan },
  { name: 'Diya Nair', first_name: 'Diya', expected: AVATAR_IMAGES.Diya },
];

for (const p of testProfiles) {
  const resolved = getCanonicalAvatarUrl({ first_name: p.first_name, name: p.name });
  assert.equal(resolved, p.expected);
  console.log(`  ✅ ${p.name} -> Canonical: ${resolved.substring(0, 50)}...`);
}
console.log();

// ─── Test 5: Deterministic Fallback by User ID ───────────────────────────────
console.log('Test 5: Deterministic Fallback by User ID');
const unknownUserA = { id: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d', first_name: 'UnknownA' };
const unknownUserB = { id: 'f9e8d7c6-b5a4-3210-fedc-ba9876543210', first_name: 'UnknownB' };

const urlA1 = getCanonicalAvatarUrl(unknownUserA);
const urlA2 = getCanonicalAvatarUrl(unknownUserA);
assert.equal(urlA1, urlA2, 'Same user ID must always yield the exact same avatar');

const urlB = getCanonicalAvatarUrl(unknownUserB);
assert.ok(DEFAULT_AVATARS.includes(urlA1));
assert.ok(DEFAULT_AVATARS.includes(urlB));
console.log('  ✅ Stable, repeatable deterministic avatar hashing verified\n');

// ─── Test 6: Neutral Initials Extraction ────────────────────────────────────
console.log('Test 6: Neutral Initials Extraction');
assert.equal(getInitials('Meera'), 'M');
assert.equal(getInitials('Sneha Rao'), 'SR');
assert.equal(getInitials('Aarav Sharma'), 'AS');
assert.equal(getInitials('Vihaan Mehta'), 'VM');
assert.equal(getInitials('Diya Nair'), 'DN');
assert.equal(getInitials(''), '');
assert.equal(getInitials(null), '');
console.log('  ✅ Neutral monogram initials generated cleanly\n');

// ─── Test 7: Cache Key Generation ───────────────────────────────────────────
console.log('Test 7: Cache Key Isolation');
const key1 = getAvatarCacheKey('user-1', 'https://example.com/p1.jpg');
const key2 = getAvatarCacheKey('user-2', 'https://example.com/p1.jpg');
const key3 = getAvatarCacheKey('user-1', 'https://example.com/p2.jpg');
assert.notEqual(key1, key2);
assert.notEqual(key1, key3);
assert.equal(key1, 'avatar_user-1_https://example.com/p1.jpg');
console.log('  ✅ Cache keys uniquely isolated by user ID and URL\n');

console.log('🎉 ALL 7 TEST SUITES PASSED! Canonical avatar resolution is 100% consistent.\n');
