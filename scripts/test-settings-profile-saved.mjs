// scripts/test-settings-profile-saved.mjs
// Verification suite for:
// 1. Dark-Only Theme Architecture (src/theme/ThemeContext.tsx)
// 2. Profile Update Pipeline & Bug Fix (src/services/profile.service.ts, src/screens/profile/EditProfileModal.tsx, src/screens/profile/ProfileScreen.tsx)
// 3. Settings & Privacy Monochromatic Redesign (src/screens/profile/SettingsModal.tsx)
// 4. Saved Items Monochromatic Redesign (src/screens/profile/SavedItemsModal.tsx)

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

console.log('🧪 Starting Settings, Profile Save & Saved Screen Verification...\n');

// 1. ThemeContext Dark-Only Verification
const themeContextSrc = readFileSync(resolve('src/theme/ThemeContext.tsx'), 'utf8');

assert(
  themeContextSrc.includes('const resolvedTheme: AppThemeMode = \'dark\';') &&
  themeContextSrc.includes('const isDark = true;') &&
  themeContextSrc.includes('const colors = DarkThemeColors;'),
  'ThemeContext locks resolvedTheme to dark, isDark to true, and colors to DarkThemeColors'
);

assert(
  themeContextSrc.includes('AsyncStorage.setItem(THEME_STORAGE_KEY, \'dark\')'),
  'ThemeContext migrates legacy theme preferences to dark in AsyncStorage'
);

// 2. ProfileService updateProfile & Bug Fixes
const profileServiceSrc = readFileSync(resolve('src/services/profile.service.ts'), 'utf8');

assert(
  profileServiceSrc.includes('static async updateProfile(userId: string, fields: ProfileUpdate): Promise<ProfileRow>'),
  'ProfileService contains dedicated updateProfile method'
);

assert(
  profileServiceSrc.includes('.update(updatePayload)') &&
  profileServiceSrc.includes('.eq(\'id\', userId)'),
  'ProfileService.updateProfile performs direct .update().eq(\'id\', userId)'
);

assert(
  profileServiceSrc.includes('SyncService.emit(\'profile_updated\', fullResult);'),
  'ProfileService.updateProfile emits profile_updated sync event'
);

assert(
  profileServiceSrc.includes('AppCacheService.invalidate(`profile:${userId}`);') &&
  profileServiceSrc.includes('AppCacheService.invalidate(`public-profile:${userId}`);'),
  'ProfileService.updateProfile invalidates both profile and public-profile cache keys'
);

assert(
  profileServiceSrc.includes('originalFields.city = originalFields.location;') &&
  profileServiceSrc.includes('originalFields.location = originalFields.city;'),
  'ProfileService synchronizes city and location fields'
);

assert(
  profileServiceSrc.includes('delete originalFields.date_of_birth;'),
  'ProfileService sanitizes empty or blank date_of_birth to prevent Postgres DATE syntax errors'
);

// 3. EditProfileModal Payload Verification
const editProfileModalSrc = readFileSync(resolve('src/screens/profile/EditProfileModal.tsx'), 'utf8');

assert(
  editProfileModalSrc.includes('ProfileService.updateProfile(profile.id,'),
  'EditProfileModal calls ProfileService.updateProfile'
);

assert(
  editProfileModalSrc.includes('city: locationCity.trim() || null') &&
  editProfileModalSrc.includes('location: locationCity.trim() || null'),
  'EditProfileModal supplies both city and location'
);

assert(
  editProfileModalSrc.includes('avatar_url: avatarUrl || profile.avatar_url || null') &&
  editProfileModalSrc.includes('cover_image_url: coverUrl || profile.cover_image_url || null'),
  'EditProfileModal preserves avatar_url and cover_image_url in update payload'
);

// 4. ProfileScreen Force Refresh Bug Fix
const profileScreenSrc = readFileSync(resolve('src/screens/profile/ProfileScreen.tsx'), 'utf8');

assert(
  profileScreenSrc.includes('ProfileService.getProfile(user.id, true)'),
  'ProfileScreen always passes forceRefresh=true when loading user profile'
);

assert(
  profileScreenSrc.includes('SyncService.subscribe(ev, () => void loadProfile(true))'),
  'ProfileScreen subscribes to real-time sync events including profile_updated'
);

// 5. SettingsModal Monochromatic & Dark-Only Redesign
const settingsModalSrc = readFileSync(resolve('src/screens/profile/SettingsModal.tsx'), 'utf8');

assert(
  !settingsModalSrc.includes('APPEARANCE') &&
  !settingsModalSrc.includes('themeOptionPill') &&
  !settingsModalSrc.includes('System Default'),
  'SettingsModal completely removes Appearance selector and theme-switching controls'
);

assert(
  settingsModalSrc.includes('getCanonicalAvatarUrl'),
  'SettingsModal uses getCanonicalAvatarUrl for account profile photo'
);

assert(
  !settingsModalSrc.includes('#FEE2E2') &&
  !settingsModalSrc.includes('#F3EFFF') &&
  !settingsModalSrc.includes('#ECFDF5') &&
  !settingsModalSrc.includes('#EFF6FF') &&
  !settingsModalSrc.includes('#FEF3C7'),
  'SettingsModal removes all colorful icon backgrounds in favor of monochromatic styling'
);

assert(
  settingsModalSrc.includes('notifyActivities') &&
  settingsModalSrc.includes('notifyMessages') &&
  settingsModalSrc.includes('notifyStories') &&
  settingsModalSrc.includes('connectionsOnlyMessages') &&
  settingsModalSrc.includes('activityVisible'),
  'SettingsModal preserves all privacy and notification functional toggles'
);

// 6. SavedItemsModal Monochromatic Redesign
const savedItemsModalSrc = readFileSync(resolve('src/screens/profile/SavedItemsModal.tsx'), 'utf8');

assert(
  !savedItemsModalSrc.includes('colors.accent'),
  'SavedItemsModal removes colorful colors.accent bookmark icons'
);

assert(
  savedItemsModalSrc.includes('filterPillActive') &&
  savedItemsModalSrc.includes('filterPillInactive'),
  'SavedItemsModal uses monochromatic high-contrast active and inactive filter pills'
);

assert(
  savedItemsModalSrc.includes("backgroundColor: '#000000'") &&
  savedItemsModalSrc.includes("backgroundColor: '#111216'"),
  'SavedItemsModal adheres to FORAY editorial dark color tokens'
);

console.log(`\n========================================`);
console.log(`Total: ${passCount + failCount} | Passed: ${passCount} | Failed: ${failCount}`);
console.log(`========================================\n`);

if (failCount > 0) {
  process.exit(1);
} else {
  console.log('🎉 All Settings, Profile Save & Saved Screen tests passed successfully!');
  process.exit(0);
}
