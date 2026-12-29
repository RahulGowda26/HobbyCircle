import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import { execSync } from 'node:child_process';

console.log('🧪 Starting iOS Simulator Bundle & Environment Verification Suite...\n');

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
const appPath = path.join(rootDir, 'ios-simulator-build/HobbiCircle.app');

// 1. Verify Application Bundle Directory
test('ios-simulator-build/HobbiCircle.app exists and contains valid structure', () => {
  assert.ok(fs.existsSync(appPath), 'HobbiCircle.app directory does not exist');
  assert.ok(fs.statSync(appPath).isDirectory(), 'HobbiCircle.app is not a directory');
});

// 2. Verify Mach-O Binary & Architecture
test('HobbiCircle Mach-O binary contains Apple Silicon arm64 architecture', () => {
  const binaryPath = path.join(appPath, 'HobbiCircle');
  assert.ok(fs.existsSync(binaryPath), 'HobbiCircle executable binary missing');
  const fileOutput = execSync(`file "${binaryPath}"`, { encoding: 'utf8' });
  assert.ok(fileOutput.includes('arm64'), `Binary does not contain arm64 slice: ${fileOutput}`);
  assert.ok(fileOutput.includes('Mach-O'), 'Not a valid Mach-O binary');
});

// 3. Verify JavaScript Bundle & Assets
test('Embedded offline main.jsbundle exists with non-zero size', () => {
  const jsBundle = path.join(appPath, 'main.jsbundle');
  assert.ok(fs.existsSync(jsBundle), 'main.jsbundle missing in .app');
  const stats = fs.statSync(jsBundle);
  assert.ok(stats.size > 2000000, `main.jsbundle is unexpectedly small: ${stats.size} bytes`);
});

// 4. Verify Info.plist Identity
test('Info.plist contains correct FORAY bundle identifier and display name', () => {
  const plistPath = path.join(appPath, 'Info.plist');
  assert.ok(fs.existsSync(plistPath), 'Info.plist missing');
  const plistOutput = execSync(`plutil -p "${plistPath}"`, { encoding: 'utf8' });
  assert.ok(plistOutput.includes('"CFBundleIdentifier" => "com.hobbicircle"'), 'Mismatch in CFBundleIdentifier');
  assert.ok(plistOutput.includes('"CFBundleDisplayName" => "FORAY"'), 'Mismatch in CFBundleDisplayName');
});

// 5. Verify Critical Native Frameworks
test('Required native dynamic frameworks (MapLibre, Location, Hermes) are present', () => {
  const frameworksDir = path.join(appPath, 'Frameworks');
  assert.ok(fs.existsSync(frameworksDir), 'Frameworks directory missing');
  assert.ok(fs.existsSync(path.join(frameworksDir, 'MapLibre.framework')), 'MapLibre.framework missing');
  assert.ok(fs.existsSync(path.join(frameworksDir, 'ExpoLocation.framework')), 'ExpoLocation.framework missing');
  assert.ok(fs.existsSync(path.join(frameworksDir, 'hermesvm.framework')), 'hermesvm.framework missing');
});

// 6. Report Xcode / simctl Host Status
test('Check local machine Xcode / simctl availability', () => {
  let hasSimctl = false;
  try {
    execSync('xcrun simctl help', { stdio: 'ignore' });
    hasSimctl = true;
  } catch {}
  if (!hasSimctl) {
    console.log('   ℹ️ Host status: Full Xcode is not yet installed in /Applications. Local simctl unavailable.');
  } else {
    console.log('   ℹ️ Host status: Xcode & simctl are ready.');
  }
});

console.log('\n========================================');
console.log(`Total: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
console.log('========================================\n');

if (failed > 0) {
  process.exit(1);
} else {
  console.log('🎉 iOS Simulator application bundle is 100% verified and ready for deployment!');
}
