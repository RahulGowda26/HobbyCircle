import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';

console.log('🧪 Starting iOS Readiness and Configuration Verification Suite...\n');

let passed = 0;
let failed = 0;

function test(description, fn) {
  try {
    fn();
    console.log(`✅ PASS: ${description}`);
    passed++;
  } catch (err) {
    console.error(`❌ FAIL: ${description}`);
    console.error(`   Error: ${err.message}`);
    failed++;
  }
}

const rootDir = process.cwd();

// 1. Verify app.json
test('app.json has correct iOS bundle identifier and name', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'app.json'), 'utf8'));
  assert.strictEqual(appJson.expo.name, 'FORAY');
  assert.strictEqual(appJson.expo.ios.bundleIdentifier, 'com.hobbicircle');
  assert.strictEqual(appJson.expo.ios.supportsTablet, false);
});

test('app.json has all necessary iOS permission descriptions and background modes', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'app.json'), 'utf8'));
  const infoPlist = appJson.expo.ios.infoPlist;
  assert.ok(infoPlist.NSCameraUsageDescription, 'Missing NSCameraUsageDescription');
  assert.ok(infoPlist.NSPhotoLibraryUsageDescription, 'Missing NSPhotoLibraryUsageDescription');
  assert.ok(infoPlist.NSPhotoLibraryAddUsageDescription, 'Missing NSPhotoLibraryAddUsageDescription');
  assert.ok(infoPlist.NSLocationWhenInUseUsageDescription, 'Missing NSLocationWhenInUseUsageDescription');
  assert.ok(infoPlist.NSLocationAlwaysAndWhenInUseUsageDescription, 'Missing NSLocationAlwaysAndWhenInUseUsageDescription');
  assert.deepStrictEqual(infoPlist.UIBackgroundModes, ['location'], 'UIBackgroundModes must contain location');
});

// 2. Verify ios/HobbiCircle/Info.plist
test('ios/HobbiCircle/Info.plist contains matching permissions and configuration', () => {
  const plistContent = fs.readFileSync(path.join(rootDir, 'ios/HobbiCircle/Info.plist'), 'utf8');
  assert.ok(plistContent.includes('<key>CFBundleDisplayName</key>\n\t<string>FORAY</string>'), 'CFBundleDisplayName must be FORAY');
  assert.ok(plistContent.includes('<key>CFBundleShortVersionString</key>\n\t<string>1.0.0</string>'), 'CFBundleShortVersionString must be 1.0.0');
  assert.ok(plistContent.includes('<key>NSCameraUsageDescription</key>'), 'Missing NSCameraUsageDescription in Info.plist');
  assert.ok(plistContent.includes('<key>NSPhotoLibraryUsageDescription</key>'), 'Missing NSPhotoLibraryUsageDescription in Info.plist');
  assert.ok(plistContent.includes('<key>NSPhotoLibraryAddUsageDescription</key>'), 'Missing NSPhotoLibraryAddUsageDescription in Info.plist');
  assert.ok(plistContent.includes('<key>NSLocationWhenInUseUsageDescription</key>'), 'Missing NSLocationWhenInUseUsageDescription in Info.plist');
  assert.ok(plistContent.includes('<key>NSLocationAlwaysAndWhenInUseUsageDescription</key>'), 'Missing NSLocationAlwaysAndWhenInUseUsageDescription in Info.plist');
  assert.ok(plistContent.includes('<key>UIBackgroundModes</key>'), 'Missing UIBackgroundModes in Info.plist');
  assert.ok(plistContent.includes('<string>UIInterfaceOrientationPortrait</string>'), 'Portrait orientation must be configured');
  assert.ok(!plistContent.includes('<string>UIInterfaceOrientationLandscapeLeft</string>'), 'Landscape orientations should not be included for iPhone');
});

// 3. Verify offline bundle existence and integrity
test('ios/main.jsbundle exists and is valid', () => {
  const bundlePath = path.join(rootDir, 'ios/main.jsbundle');
  assert.ok(fs.existsSync(bundlePath), 'ios/main.jsbundle should exist');
  const stats = fs.statSync(bundlePath);
  assert.ok(stats.size > 1000000, `Bundle size is suspiciously small: ${stats.size} bytes`);
});

// 4. Verify eas.json profiles
test('eas.json contains simulator and device profiles for iOS', () => {
  const easJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'eas.json'), 'utf8'));
  assert.ok(easJson.build['preview-simulator'], 'preview-simulator profile must exist');
  assert.strictEqual(easJson.build['preview-simulator'].ios?.simulator, true);
  assert.ok(easJson.build['preview-device'], 'preview-device profile must exist');
  assert.strictEqual(easJson.build['preview-device'].ios?.simulator, false);
});

// 5. Verify production Supabase config
test('Environment config points strictly to production Supabase project', () => {
  const envLocal = fs.existsSync(path.join(rootDir, '.env.local')) 
    ? fs.readFileSync(path.join(rootDir, '.env.local'), 'utf8') 
    : '';
  const env = fs.existsSync(path.join(rootDir, '.env')) 
    ? fs.readFileSync(path.join(rootDir, '.env'), 'utf8') 
    : '';
  const combined = envLocal + '\n' + env;
  assert.ok(combined.includes('cbhwklzzitphvmfykvea'), 'Must use production Supabase project cbhwklzzitphvmfykvea');
  assert.ok(!combined.includes('txqvyqclvuwbyqgzfppa'), 'Must NOT use staging Supabase project txqvyqclvuwbyqgzfppa');
});

console.log('\n========================================');
console.log(`Total: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
console.log('========================================\n');

if (failed > 0) {
  process.exit(1);
} else {
  console.log('🎉 All iOS readiness tests passed successfully!');
}
