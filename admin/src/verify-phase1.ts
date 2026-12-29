// FORAY Control Phase 1 Validation & Test Suite
// Verifies all Phase 1 platform foundation, RBAC, security, and immutability requirements.

import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const SUPER_ADMIN_UUID = '8f951c10-2481-4d36-95fd-099466d87a6c'; // rahulgowda609@gmail.com
const NON_ADMIN_UUID = 'c6625460-d959-422a-9a2f-0161f136563d'; // brewster test account

const isInsideAdmin = fs.existsSync(path.resolve(process.cwd(), 'src/verify-phase1.ts'));
const repoRoot = isInsideAdmin ? path.resolve(process.cwd(), '..') : process.cwd();
const adminDir = isInsideAdmin ? process.cwd() : path.resolve(process.cwd(), 'admin');

interface TestResult {
  name: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

function runDbQuery(sql: string): any {
  try {
    const raw = execSync(
      `npx supabase db query --linked "${sql.replace(/"/g, '\\"')}"`,
      { encoding: 'utf-8', cwd: repoRoot, stdio: ['pipe', 'pipe', 'pipe'] }
    );
    // Find json boundary in output
    const jsonStart = raw.indexOf('{\n  "boundary":');
    if (jsonStart !== -1) {
      const parsed = JSON.parse(raw.slice(jsonStart));
      return parsed.rows || [];
    }
    return [];
  } catch (err: any) {
    if (err.stdout) {
      try {
        const jsonStart = err.stdout.indexOf('{\n  "boundary":');
        if (jsonStart !== -1) {
          const parsed = JSON.parse(err.stdout.slice(jsonStart));
          return parsed.rows || [];
        }
      } catch {}
    }
    throw err;
  }
}

async function runTests() {
  console.log('====================================================');
  console.log('FORAY CONTROL PHASE 1: AUTOMATED VALIDATION SUITE');
  console.log('Target Database: cbhwklzzitphvmfykvea (Supabase Postgres 17)');
  console.log('====================================================\n');

  // TEST 1: Schema admin Existence & System Roles
  try {
    const rows = runDbQuery('SELECT key, name FROM admin.roles ORDER BY key;');
    const expectedRoles = [
      'analyst',
      'finance_operator',
      'moderator',
      'operations_manager',
      'super_admin',
      'support_agent',
    ];
    const keys = rows.map((r: any) => r.key);
    const allFound = expectedRoles.every((er) => keys.includes(er));

    results.push({
      name: 'System Roles Seeded (6 System Roles)',
      passed: allFound && keys.length === 6,
      details: allFound
        ? `Found 6 system roles in admin.roles: ${keys.join(', ')}`
        : `Missing roles. Found: ${keys.join(', ')}`,
    });
  } catch (err: any) {
    results.push({ name: 'System Roles Seeded', passed: false, details: err.message });
  }

  // TEST 2: 14 Domain Granular Permissions Structure
  try {
    const rows = runDbQuery('SELECT module, count(*) as count FROM admin.permissions GROUP BY module ORDER BY module;');
    const modules = rows.map((r: any) => r.module);
    const totalCount = rows.reduce((acc: number, r: any) => acc + parseInt(r.count, 10), 0);
    const expectedModules = [
      'activities',
      'admin',
      'advertising',
      'content',
      'finance',
      'growth',
      'intelligence',
      'marketing',
      'overview',
      'pulse',
      'support',
      'trust_safety',
      'users',
      'venues_bookings',
    ];
    const allModulesPresent = expectedModules.every((m) => modules.includes(m));

    results.push({
      name: '14 Operating Domains Granular Permissions',
      passed: allModulesPresent && totalCount >= 30,
      details: allModulesPresent
        ? `Verified ${totalCount} permissions across all 14 domains (${modules.join(', ')}).`
        : `Missing domain modules. Found: ${modules.join(', ')}`,
    });
  } catch (err: any) {
    results.push({ name: '14 Operating Domains Permissions', passed: false, details: err.message });
  }

  // TEST 3: Initial Super Admin Provisioning & Verification
  try {
    const rows = runDbQuery(`
      SELECT ra.user_id, u.email, r.key as role_key
      FROM admin.role_assignments ra
      JOIN auth.users u ON u.id = ra.user_id
      JOIN admin.roles r ON r.id = ra.role_id
      WHERE u.email = 'rahulgowda609@gmail.com';
    `);

    const hasSuperAdmin = rows.length === 1 && rows[0].role_key === 'super_admin';
    results.push({
      name: 'Initial Super Admin Provisioning (rahulgowda609@gmail.com)',
      passed: hasSuperAdmin,
      details: hasSuperAdmin
        ? `User UUID ${rows[0].user_id} verified with role '${rows[0].role_key}'.`
        : 'Super admin role assignment not found for rahulgowda609@gmail.com.',
    });
  } catch (err: any) {
    results.push({ name: 'Initial Super Admin Provisioning', passed: false, details: err.message });
  }

  // TEST 4: Non-Admin Privilege Isolation
  try {
    const rows = runDbQuery(`
      SELECT 
        admin.is_admin('${NON_ADMIN_UUID}') as brewster_is_admin,
        admin.has_permission('${NON_ADMIN_UUID}', 'overview.read') as brewster_has_perm;
    `);

    const isNonAdminIsolated = rows[0]?.brewster_is_admin === false && rows[0]?.brewster_has_perm === false;
    results.push({
      name: 'Non-Admin Privilege Isolation (brewster test user)',
      passed: isNonAdminIsolated,
      details: isNonAdminIsolated
        ? `Non-admin user UUID ${NON_ADMIN_UUID} has is_admin = false, has_permission = false. Access blocked.`
        : 'Non-admin user was unexpectedly granted admin access!',
    });
  } catch (err: any) {
    results.push({ name: 'Non-Admin Privilege Isolation', passed: false, details: err.message });
  }

  // TEST 5: Super Admin Universal Permission Resolution
  try {
    const rows = runDbQuery(`
      SELECT 
        admin.is_admin('${SUPER_ADMIN_UUID}') as rahul_is_admin,
        admin.has_permission('${SUPER_ADMIN_UUID}', 'overview.read') as rahul_overview,
        admin.has_permission('${SUPER_ADMIN_UUID}', 'admin.roles_manage') as rahul_roles,
        admin.has_permission('${SUPER_ADMIN_UUID}', 'finance.refund_approve') as rahul_finance;
    `);

    const isSuperAuthorized =
      rows[0]?.rahul_is_admin === true &&
      rows[0]?.rahul_overview === true &&
      rows[0]?.rahul_roles === true &&
      rows[0]?.rahul_finance === true;

    results.push({
      name: 'Super Admin Universal Permission Resolution',
      passed: isSuperAuthorized,
      details: isSuperAuthorized
        ? `Super admin UUID ${SUPER_ADMIN_UUID} successfully resolves all checked permissions (overview, roles, finance).`
        : 'Super admin permissions failed to resolve correctly.',
    });
  } catch (err: any) {
    results.push({ name: 'Super Admin Universal Permission Resolution', passed: false, details: err.message });
  }

  // TEST 6: Immutable Audit Trail Logging & Immutability Trigger
  try {
    const rows = runDbQuery('SELECT id, action, module, target_type, target_id FROM admin.audit_logs LIMIT 1;');
    const hasLog = rows.length > 0;
    const testId = rows[0]?.id;

    let immutabilityRejected = false;
    try {
      execSync(
        `npx supabase db query --linked "DELETE FROM admin.audit_logs WHERE id = '${testId}';"`,
        { encoding: 'utf-8', cwd: repoRoot, stdio: ['pipe', 'pipe', 'pipe'] }
      );
    } catch (err: any) {
      const errMsg = err.stdout?.toString() || err.stderr?.toString() || err.message;
      if (errMsg.includes('admin.audit_logs is append-only and strictly immutable')) {
        immutabilityRejected = true;
      }
    }

    results.push({
      name: 'Immutable Audit Trail Enforcement',
      passed: hasLog && immutabilityRejected,
      details: hasLog && immutabilityRejected
        ? `Audit records exist and cannot be deleted. Attempted DELETE was aborted by PostgreSQL trigger (P0001).`
        : 'Audit trail or immutability trigger failed.',
    });
  } catch (err: any) {
    results.push({ name: 'Immutable Audit Trail Enforcement', passed: false, details: err.message });
  }

  // TEST 7: Independent Admin Workspace Compilation (Isolated Build Mode)
  try {
    execSync('npm run build', {
      encoding: 'utf-8',
      cwd: adminDir,
      env: { ...process.env, NEXT_DIST_DIR: '.next-verify' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    execSync('rm -rf .next-verify', { cwd: adminDir });
    results.push({
      name: 'Next.js 15 Admin Workspace Build',
      passed: true,
      details: 'admin/ builds independently with 0 errors in isolated directory without interrupting dev server.',
    });
  } catch (err: any) {
    results.push({ name: 'Next.js 15 Admin Workspace Build', passed: false, details: err.message });
  }

  // TEST 8: Mobile Application Isolation Check
  try {
    execSync('npx tsc --noEmit', { encoding: 'utf-8', cwd: repoRoot, stdio: ['pipe', 'pipe', 'pipe'] });
    results.push({
      name: 'Mobile App Architecture & Build Isolation',
      passed: true,
      details: 'Root TypeScript check succeeds with 0 errors. React Native/Expo mobile app is 100% unaffected.',
    });
  } catch (err: any) {
    results.push({ name: 'Mobile App Architecture Isolation', passed: false, details: err.message });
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
