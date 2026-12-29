// FORAY Control Phase 2 Validation & Test Suite
// Verifies all Phase 2 User Management, Moderation, Search, Dossier, and Security requirements.

import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const SUPER_ADMIN_UUID = '8f951c10-2481-4d36-95fd-099466d87a6c'; // rahulgowda609@gmail.com
const NON_ADMIN_UUID = 'c6625460-d959-422a-9a2f-0161f136563d'; // brewster test account
const TARGET_TEST_USER_UUID = '790d077f-588a-461b-9a14-f0d7939115c7'; // pilot_foray_test@gmail.com

const isInsideAdmin = fs.existsSync(path.resolve(process.cwd(), 'src/verify-phase2.ts'));
const repoRoot = isInsideAdmin ? path.resolve(process.cwd(), '..') : process.cwd();
const adminDir = isInsideAdmin ? process.cwd() : path.resolve(process.cwd(), 'admin');

interface TestResult {
  name: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

function runDbQuery(sql: string, asUserUuid?: string, retries = 2): any {
  let lastErr: any;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      let fullSql = sql;
      if (asUserUuid) {
        fullSql = `SET LOCAL "request.jwt.claims" = '{"sub": "${asUserUuid}"}'; ${sql}`;
      }
      const raw = execSync(
        `npx supabase db query --linked "${fullSql.replace(/"/g, '\\"')}"`,
        { encoding: 'utf-8', cwd: repoRoot, timeout: 45000, stdio: ['pipe', 'pipe', 'pipe'] }
      );
      const jsonStart = raw.indexOf('{\n  "boundary":');
      if (jsonStart !== -1) {
        const parsed = JSON.parse(raw.slice(jsonStart));
        return parsed.rows || [];
      }
      return [];
    } catch (err: any) {
      lastErr = err;
      if (err.stdout) {
        try {
          const jsonStart = err.stdout.indexOf('{\n  "boundary":');
          if (jsonStart !== -1) {
            const parsed = JSON.parse(err.stdout.slice(jsonStart));
            return parsed.rows || [];
          }
        } catch {}
      }
      if (attempt < retries) {
        // Short backoff before retry
        execSync('sleep 1');
      }
    }
  }
  throw lastErr;
}

async function runTests() {
  console.log('====================================================');
  console.log('FORAY CONTROL PHASE 2: USER MANAGEMENT & MODERATION');
  console.log('Target Database: cbhwklzzitphvmfykvea (Supabase Postgres 17)');
  console.log('====================================================\n');

  // TEST 1: User Directory List & Field Verification
  try {
    const rows = runDbQuery(
      `SELECT public.foray_admin_list_users(NULL, 'all', 'created_at_desc', 10, 0);`,
      SUPER_ADMIN_UUID
    );
    const payload = rows[0]?.foray_admin_list_users;
    const users = payload?.users || [];
    const hasUsers = users.length >= 3;
    const sample = users[0];
    const hasRequiredFields =
      sample &&
      'id' in sample &&
      'username' in sample &&
      'email' in sample &&
      'account_status' in sample &&
      'hobbies_count' in sample &&
      'activities_count' in sample;

    results.push({
      name: 'User Directory Retrieval & Attribute Projection',
      passed: Boolean(hasUsers && hasRequiredFields),
      details: hasUsers && hasRequiredFields
        ? `Successfully fetched ${payload.total_count} users. Verified schema projection (${users.map((u: any) => u.username).join(', ')}).`
        : `User listing failed or missing schema attributes.`,
    });
  } catch (err: any) {
    results.push({ name: 'User Directory Retrieval', passed: false, details: err.message });
  }

  // TEST 2: User Search by Name, Username, and Email
  try {
    const rowsBrewster = runDbQuery(
      `SELECT public.foray_admin_list_users('brewster', 'all', 'created_at_desc', 10, 0);`,
      SUPER_ADMIN_UUID
    );
    const brewsterUsers = rowsBrewster[0]?.foray_admin_list_users?.users || [];
    const brewsterMatched = brewsterUsers.length === 1 && brewsterUsers[0].username === 'brewster';

    const rowsEmail = runDbQuery(
      `SELECT public.foray_admin_list_users('pilot_foray_test@gmail.com', 'all', 'created_at_desc', 10, 0);`,
      SUPER_ADMIN_UUID
    );
    const emailUsers = rowsEmail[0]?.foray_admin_list_users?.users || [];
    const emailMatched = emailUsers.length === 1 && emailUsers[0].email === 'pilot_foray_test@gmail.com';

    results.push({
      name: 'User Directory Advanced Search',
      passed: brewsterMatched && emailMatched,
      details: brewsterMatched && emailMatched
        ? `Search accurately matched username 'brewster' (1 result) and email 'pilot_foray_test@gmail.com' (1 result).`
        : `Search failed to match expected target records.`,
    });
  } catch (err: any) {
    results.push({ name: 'User Directory Advanced Search', passed: false, details: err.message });
  }

  // TEST 3: User 360 Comprehensive Dossier Retrieval
  try {
    const rows = runDbQuery(
      `SELECT public.foray_admin_get_user_360('${NON_ADMIN_UUID}');`,
      SUPER_ADMIN_UUID
    );
    const dossier = rows[0]?.foray_admin_get_user_360;
    const hasUser = dossier?.user?.id === NON_ADMIN_UUID;
    const hasHobbies = Array.isArray(dossier?.hobbies) && dossier.hobbies.length > 0;
    const hasActivities = Array.isArray(dossier?.activities);
    const hasCommunities = Array.isArray(dossier?.communities);

    results.push({
      name: 'User 360 Full Dossier & Relational Aggregation',
      passed: Boolean(hasUser && hasHobbies && hasActivities && hasCommunities),
      details: hasUser && hasHobbies
        ? `Retrieved User 360 for brewster: ${dossier.hobbies.length} hobbies, ${dossier.activities.length} activities, ${dossier.communities.length} communities.`
        : `User 360 retrieval failed to aggregate relations.`,
    });
  } catch (err: any) {
    results.push({ name: 'User 360 Full Dossier', passed: false, details: err.message });
  }

  // TEST 4: Unauthorized Access Rejection (Non-admin caller)
  try {
    let accessBlocked = false;
    try {
      runDbQuery(
        `SELECT public.foray_admin_list_users(NULL, 'all', 'created_at_desc', 10, 0);`,
        NON_ADMIN_UUID
      );
    } catch (err: any) {
      const msg = err.stdout?.toString() || err.stderr?.toString() || err.message;
      if (msg.includes('42501') || msg.includes('Access denied')) {
        accessBlocked = true;
      }
    }

    results.push({
      name: 'Unauthorized User Directory Rejection (Non-Admin Blocked)',
      passed: accessBlocked,
      details: accessBlocked
        ? `Non-admin user ${NON_ADMIN_UUID} was rejected with SQLSTATE 42501 (Access denied).`
        : `Non-admin user was unexpectedly permitted to access user directory!`,
    });
  } catch (err: any) {
    results.push({ name: 'Unauthorized Access Rejection', passed: false, details: err.message });
  }

  // TEST 5: Moderation Action — Account Suspension & Audit Trail
  try {
    const suspendReason = 'Phase 2 automated test: Suspension verification';
    const suspendRows = runDbQuery(
      `SELECT public.foray_admin_suspend_user('${TARGET_TEST_USER_UUID}', '${suspendReason}', 3);`,
      SUPER_ADMIN_UUID
    );
    const suspendRes = suspendRows[0]?.foray_admin_suspend_user;

    // Verify profile state
    const profileRows = runDbQuery(
      `SELECT is_suspended, suspended_until, suspension_reason FROM public.profiles WHERE id = '${TARGET_TEST_USER_UUID}';`
    );
    const isSuspended = profileRows[0]?.is_suspended === true;

    // Verify auth.users state
    const authRows = runDbQuery(
      `SELECT banned_until FROM auth.users WHERE id = '${TARGET_TEST_USER_UUID}';`
    );
    const hasBanUntil = Boolean(authRows[0]?.banned_until);

    // Verify moderation_actions entry
    const modRows = runDbQuery(
      `SELECT action_type, reason FROM admin.moderation_actions WHERE user_id = '${TARGET_TEST_USER_UUID}' ORDER BY created_at DESC LIMIT 1;`
    );
    const hasModRecord = modRows[0]?.action_type === 'suspend';

    // Verify audit log entry
    const auditRows = runDbQuery(
      `SELECT action, module FROM admin.audit_logs WHERE target_id = '${TARGET_TEST_USER_UUID}' AND action = 'user.suspend' ORDER BY created_at DESC LIMIT 1;`
    );
    const hasAuditRecord = auditRows[0]?.action === 'user.suspend';

    const suspendPassed = Boolean(
      suspendRes?.success && isSuspended && hasBanUntil && hasModRecord && hasAuditRecord
    );

    results.push({
      name: 'Moderation Action — Account Suspension, Auth Ban & Audit Trail',
      passed: suspendPassed,
      details: suspendPassed
        ? `Suspension applied. Profile is_suspended=true, auth.users banned_until set, moderation_action recorded, audit_log created.`
        : `Suspension verification failed.`,
    });
  } catch (err: any) {
    results.push({ name: 'Moderation Action — Account Suspension', passed: false, details: err.message });
  }

  // TEST 6: Moderation Action — Internal Administrative Notes
  try {
    const noteText = 'Phase 2 automated test note: User identity verified via government ID.';
    const noteRows = runDbQuery(
      `SELECT public.foray_admin_add_user_note('${TARGET_TEST_USER_UUID}', '${noteText}');`,
      SUPER_ADMIN_UUID
    );
    const noteRes = noteRows[0]?.foray_admin_add_user_note;

    const dbNotes = runDbQuery(
      `SELECT note, admin_id FROM admin.user_admin_notes WHERE user_id = '${TARGET_TEST_USER_UUID}' ORDER BY created_at DESC LIMIT 1;`
    );
    const hasNote = dbNotes[0]?.note === noteText;

    results.push({
      name: 'Moderation Action — Internal Team Note Creation & Retrieval',
      passed: Boolean(noteRes?.success && hasNote),
      details: noteRes?.success && hasNote
        ? `Admin note recorded in admin.user_admin_notes with author ${dbNotes[0].admin_id}.`
        : `Internal note creation failed.`,
    });
  } catch (err: any) {
    results.push({ name: 'Internal Admin Note Creation', passed: false, details: err.message });
  }

  // TEST 7: Moderation Action — Account Reactivation & Cleared State
  try {
    const reactivateReason = 'Phase 2 automated test: Suspension lifted after review';
    const reactivateRows = runDbQuery(
      `SELECT public.foray_admin_reactivate_user('${TARGET_TEST_USER_UUID}', '${reactivateReason}');`,
      SUPER_ADMIN_UUID
    );
    const reactivateRes = reactivateRows[0]?.foray_admin_reactivate_user;

    // Verify profile state
    const profileRows = runDbQuery(
      `SELECT is_suspended, suspended_until, suspension_reason FROM public.profiles WHERE id = '${TARGET_TEST_USER_UUID}';`
    );
    const isClean = profileRows[0]?.is_suspended === false && profileRows[0]?.suspended_until === null;

    // Verify auth.users state
    const authRows = runDbQuery(
      `SELECT banned_until FROM auth.users WHERE id = '${TARGET_TEST_USER_UUID}';`
    );
    const authBanCleared = authRows[0]?.banned_until === null;

    // Verify moderation_actions entry
    const modRows = runDbQuery(
      `SELECT action_type, reason FROM admin.moderation_actions WHERE user_id = '${TARGET_TEST_USER_UUID}' ORDER BY created_at DESC LIMIT 1;`
    );
    const hasReactivateRecord = modRows[0]?.action_type === 'reactivate';

    const reactivatePassed = Boolean(
      reactivateRes?.success && isClean && authBanCleared && hasReactivateRecord
    );

    results.push({
      name: 'Moderation Action — Account Reactivation & State Restoration',
      passed: reactivatePassed,
      details: reactivatePassed
        ? `Reactivation succeeded. Profile is_suspended=false, auth ban cleared, and action audited.`
        : `Reactivation verification failed.`,
    });
  } catch (err: any) {
    results.push({ name: 'Account Reactivation', passed: false, details: err.message });
  }

  // TEST 8: Next.js 15 Admin Workspace Build (Isolated Build Mode)
  try {
    execSync('npm run build', {
      encoding: 'utf-8',
      cwd: adminDir,
      env: { ...process.env, NEXT_DIST_DIR: '.next-verify' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    execSync('rm -rf .next-verify', { cwd: adminDir });
    results.push({
      name: 'Next.js 15 Admin Workspace Build (/users & /users/[id])',
      passed: true,
      details: 'admin/ compiled successfully with 0 errors across all routes in isolated build directory.',
    });
  } catch (err: any) {
    results.push({ name: 'Next.js 15 Admin Workspace Build', passed: false, details: err.message });
  }

  // TEST 9: Mobile App Isolation Integrity
  try {
    execSync('npx tsc --noEmit', { encoding: 'utf-8', cwd: repoRoot, stdio: ['pipe', 'pipe', 'pipe'] });
    results.push({
      name: 'Mobile App Architecture & Build Isolation',
      passed: true,
      details: 'Root TypeScript check succeeds with 0 errors. React Native/Expo app is 100% unaffected.',
    });
  } catch (err: any) {
    results.push({ name: 'Mobile App Build Isolation', passed: false, details: err.message });
  }

  // Print Summary Table
  console.log('\nTEST EXECUTION SUMMARY:');
  console.log('----------------------------------------------------');
  let passCount = 0;
  for (const r of results) {
    const statusText = r.passed ? '✓ PASSED' : '✗ FAILED';
    console.log(`${statusText} | ${r.name}`);
    console.log(`   ${r.details}`);
    if (r.passed) passCount++;
  }
  console.log('----------------------------------------------------');
  console.log(`TOTAL: ${passCount}/${results.length} checks passed.\n`);

  if (passCount !== results.length) {
    process.exit(1);
  }
}

runTests();
