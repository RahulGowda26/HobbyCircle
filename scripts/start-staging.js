#!/usr/bin/env node
/**
 * FORAY Staging Dev Server Runner
 *
 * Guarantees that .env.staging is explicitly prioritized and validated
 * before Expo/Metro starts, without modifying or deleting .env.local.
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const STAGING_ENV_PATH = path.join(PROJECT_ROOT, '.env.staging');
const REQUIRED_STAGING_PROJECT_REF = 'txqvyqclvuwbyqgzfppa';

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Environment file not found at: ${filePath}`);
  }
  const content = fs.readFileSync(filePath, 'utf8');
  const env = {};
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

// 1. Parse .env.staging
let stagingEnv;
try {
  stagingEnv = parseEnvFile(STAGING_ENV_PATH);
} catch (err) {
  console.error('[FORAY Staging Safety Check] ERROR:', err.message);
  process.exit(1);
}

// 2. Strict Safety Check: Verify project reference
const supabaseUrl = stagingEnv.EXPO_PUBLIC_SUPABASE_URL || '';
const match = supabaseUrl.match(/^https:\/\/([^.]+)\.supabase\.co/);
const resolvedRef = match ? match[1] : null;

if (!resolvedRef || resolvedRef !== REQUIRED_STAGING_PROJECT_REF) {
  console.error(
    `[FORAY Staging Safety Check] REFUSED: Staging Supabase project reference must be "${REQUIRED_STAGING_PROJECT_REF}".\n` +
    `Found: "${resolvedRef || 'none'}" from EXPO_PUBLIC_SUPABASE_URL.`
  );
  process.exit(1);
}

console.log(`[FORAY Staging Safety Check] PASSED: Verified Supabase project ref is "${REQUIRED_STAGING_PROJECT_REF}".`);

// 3. Inject staging environment into process.env
process.env.EXPO_PUBLIC_APP_ENV = 'staging';
for (const [key, val] of Object.entries(stagingEnv)) {
  process.env[key] = val;
}

// 4. Pass extra arguments to Expo CLI (e.g. --port 8082, --host lan)
const userArgs = process.argv.slice(2);
const defaultArgs = ['start', '--dev-client', '-c'];
const finalArgs = userArgs.length > 0 ? ['start', ...userArgs] : defaultArgs;

// If user didn't specify -c, ensure cache is cleared so Metro picks up staging
if (!finalArgs.includes('-c') && !finalArgs.includes('--clear')) {
  finalArgs.push('-c');
}

const expoBin = path.join(PROJECT_ROOT, 'node_modules', '.bin', 'expo');

console.log(`[FORAY Staging] Launching Expo with args: ${finalArgs.join(' ')}`);

const child = spawn(expoBin, finalArgs, {
  cwd: PROJECT_ROOT,
  env: process.env,
  stdio: 'inherit',
});

child.on('error', (err) => {
  console.error('[FORAY Staging] Failed to start Expo:', err);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
  } else {
    process.exit(code ?? 0);
  }
});

