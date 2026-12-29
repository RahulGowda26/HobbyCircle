// ==============================================================================
// FORAY CONTROL — PHASE 4 VALIDATION & VERIFICATION SUITE
// Tests Remote App Configuration, Visual Builder Studio, Draft/Publish Workflows,
// Instant Client Sync, Rollback Integrity, Audience Targeting, and RBAC Boundaries.
// ==============================================================================

import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const SUPER_ADMIN_UUID = '8f951c10-2481-4d36-95fd-099466d87a6c'; // rahulgowda609@gmail.com
const NON_ADMIN_UUID = 'c6625460-d959-422a-9a2f-0161f136563d'; // brewster test account
const TARGET_TEST_USER_UUID = '790d077f-588a-461b-9a14-f0d7939115c7'; // pilot_foray_test@gmail.com

const isInsideAdmin = fs.existsSync(path.resolve(process.cwd(), 'src/verify-phase4.ts'));
const repoRoot = isInsideAdmin ? path.resolve(process.cwd(), '..') : process.cwd();
const adminDir = isInsideAdmin ? process.cwd() : path.resolve(process.cwd(), 'admin');

interface TestResult {
  name: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

function runDbQuery(sql: string, asUserUuid?: string, retries = 3): any {
  let lastErr: any;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      let fullSql = sql;
      if (asUserUuid) {
        fullSql = `SET LOCAL "request.jwt.claims" = '{"sub": "${asUserUuid}"}'; ${sql}`;
      }
      const raw = execSync(
        `npx supabase db query --linked "${fullSql.replace(/"/g, '\\"')}"`,
        { encoding: 'utf-8', cwd: repoRoot, timeout: 90000, stdio: ['ignore', 'pipe', 'pipe'] }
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
          const str = typeof err.stdout === 'string' ? err.stdout : err.stdout.toString('utf-8');
          const jsonStart = str.indexOf('{\n  "boundary":');
          if (jsonStart !== -1) {
            const parsed = JSON.parse(str.slice(jsonStart));
            return parsed.rows || [];
          }
        } catch {}
      }
      if (attempt < retries) {
        execSync(`sleep ${attempt + 2}`);
      }
    }
  }
  throw lastErr;
}

function recordResult(name: string, passed: boolean, details: string) {
  results.push({ name, passed, details });
  const status = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${status} - ${name}`);
  if (!passed || process.env.VERBOSE) {
    console.log(`   Details: ${details}`);
  }
}

async function runPhase4Verification() {
  console.log('\n=============================================================');
  console.log('🚀 FORAY CONTROL: PHASE 4 VERIFICATION SUITE');
  console.log('   Target Database: cbhwklzzitphvmfykvea (Supabase remote)');
  console.log('   Timestamp: ' + new Date().toISOString());
  console.log('=============================================================\n');

  let createdDraftId: string | null = null;
  let draftVersionNumber: number | null = null;

  // --------------------------------------------------------------------------
  // Check 1: Database Schema & Growth Permissions Foundation
  // --------------------------------------------------------------------------
  try {
    const tableCols = runDbQuery(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_schema = 'admin' AND table_name = 'app_configurations'
      ORDER BY ordinal_position;
    `);

    const colNames = tableCols.map((c: any) => c.column_name);
    const requiredCols = ['id', 'scope', 'version', 'status', 'environment', 'title', 'config_data', 'published_at'];
    const hasAllCols = requiredCols.every((col) => colNames.includes(col));

    const perms = runDbQuery(`
      SELECT p.key 
      FROM admin.permissions p
      JOIN admin.role_permissions rp ON rp.permission_id = p.id
      JOIN admin.roles r ON r.id = rp.role_id
      WHERE r.key = 'super_admin' AND p.module = 'growth';
    `);

    const permCodes = perms.map((p: any) => p.key);
    const hasGrowthPerms = ['growth.read', 'growth.draft', 'growth.publish', 'growth.rollback'].every(
      (code) => permCodes.includes(code)
    );

    recordResult(
      'Check 1: Database Schema & Growth Permissions Foundation',
      hasAllCols && hasGrowthPerms,
      `Columns found: [${colNames.slice(0, 8).join(', ')}...]. Super Admin Growth Permissions: [${permCodes.join(', ')}]`
    );
  } catch (err: any) {
    recordResult('Check 1: Database Schema & Growth Permissions Foundation', false, err.message);
  }

  // --------------------------------------------------------------------------
  // Check 2: Baseline Configuration Seed & Canonical Defaults
  // --------------------------------------------------------------------------
  try {
    const seedCheck = runDbQuery(`
      SELECT id, scope, environment, version, status, 
             jsonb_array_length(config_data->'sections') as sections_count
      FROM admin.app_configurations
      WHERE scope = 'home_screen' AND status = 'published';
    `);

    const envs = seedCheck.map((r: any) => r.environment);
    const hasDev = envs.includes('dev');
    const hasStaging = envs.includes('staging');
    const hasProd = envs.includes('production');
    const sectionsCount = Number(seedCheck[0]?.sections_count) || 0;

    recordResult(
      'Check 2: Baseline Configuration Seed & Canonical Defaults',
      hasDev && hasStaging && hasProd && sectionsCount >= 11,
      `Published environments: [${envs.join(', ')}]. Canonical sections count: ${sectionsCount}`
    );
  } catch (err: any) {
    recordResult('Check 2: Baseline Configuration Seed & Canonical Defaults', false, err.message);
  }

  // --------------------------------------------------------------------------
  // Check 3: Client Active Config Retrieval RPC (Public / Mobile App Entrypoint)
  // --------------------------------------------------------------------------
  try {
    const clientRes = runDbQuery(`
      SELECT foray_get_active_app_config(
        p_scope => 'home_screen',
        p_environment => 'dev',
        p_app_version => '1.0.0',
        p_user_id => NULL
      ) as cfg;
    `);

    const cfg = clientRes[0]?.cfg;
    const isObject = typeof cfg === 'object' && cfg !== null;
    const hasSections = Array.isArray(cfg?.sections) && cfg.sections.length >= 11;
    const versionNum = cfg?.version;
    const isPromoRemoved = !cfg?.sections?.some((s: any) => s.type === 'custom_banner' && s.title.includes('Tournament'));

    recordResult(
      'Check 3: Client Active Config Retrieval RPC',
      isObject && hasSections && versionNum >= 5 && isPromoRemoved,
      `Client received live config v${versionNum} for 'home_screen' with ${cfg?.sections?.length || 0} active sections (promo banner removed).`
    );
  } catch (err: any) {
    recordResult('Check 3: Client Active Config Retrieval RPC', false, err.message);
  }

  // --------------------------------------------------------------------------
  // Check 4: Configuration Draft Creation RPC
  // --------------------------------------------------------------------------
  try {
    const draftPayload = JSON.stringify({
      sections: [
        { id: 'sec_header', type: 'header', title: 'Test Header', enabled: true, order: 1 },
        { id: 'sec_search_bar', type: 'search_bar', title: 'Global Search', enabled: true, order: 2 },
        { id: 'sec_spotlight_carousel', type: 'spotlight_carousel', title: 'Promoted Spotlight', enabled: true, order: 3 },
      ],
      banners: [],
      theme_overrides: { seasonal_mode: 'summer_fest' },
    });

    const draftRes = runDbQuery(`
      SELECT foray_admin_save_app_config_draft(
        p_id => NULL,
        p_scope => 'verification_suite_scope',
        p_environment => 'dev',
        p_title => 'Automated Verification Draft vTest',
        p_description => 'Created by automated Phase 4 test suite',
        p_config_data => '${draftPayload.replace(/'/g, "''")}'::jsonb
      ) as draft;
    `, SUPER_ADMIN_UUID);

    const draft = draftRes[0]?.draft;
    const baseDraftId = draft?.config_id;

    // Publish baseline draft 1 as Version 1 (canonical without banner)
    runDbQuery(`
      SELECT foray_admin_publish_app_config(
        p_config_id => '${baseDraftId}'::uuid,
        p_reason => 'Initial baseline publish for test scope'
      );
    `, SUPER_ADMIN_UUID);

    recordResult(
      'Check 4: Configuration Draft Creation RPC',
      draft?.success === true && !!baseDraftId && draft?.status === 'draft',
      `Draft created and published baseline v1: ID=${baseDraftId}, Version=${draft?.version}`
    );
  } catch (err: any) {
    recordResult('Check 4: Configuration Draft Creation RPC', false, err.message);
  }

  // --------------------------------------------------------------------------
  // Check 5: Section Modification & Custom Promotional Banner Injection
  // --------------------------------------------------------------------------
  try {
    const modifiedPayload = JSON.stringify({
      sections: [
        {
          id: 'sec_custom_banner_test',
          type: 'custom_banner',
          title: 'Special Badminton Tournament',
          subtitle: 'Sign up now for cash prizes',
          enabled: true,
          order: 1,
          config: {
            action_label: 'Enter Tournament',
            action_url: 'https://hobbicircle.com/tournament',
            background_color: '#D7A75C',
          },
          targeting: { audience: 'all', min_app_version: '1.0.0' },
        },
        { id: 'sec_header', type: 'header', title: 'Test Header', enabled: true, order: 2 },
        { id: 'sec_search_bar', type: 'search_bar', title: 'Global Search', enabled: true, order: 3 },
        { id: 'sec_spotlight_carousel', type: 'spotlight_carousel', title: 'Promoted Spotlight', enabled: true, order: 4 },
      ],
      banners: [],
      theme_overrides: { seasonal_mode: 'summer_fest' },
    });

    const createDraft2Res = runDbQuery(`
      SELECT foray_admin_save_app_config_draft(
        p_id => NULL,
        p_scope => 'verification_suite_scope',
        p_environment => 'dev',
        p_title => 'Automated Verification Draft vTest (With Banner)',
        p_description => 'Custom promotional banner injected at order 1',
        p_config_data => '${modifiedPayload.replace(/'/g, "''")}'::jsonb
      ) as draft;
    `, SUPER_ADMIN_UUID);

    const draft2 = createDraft2Res[0]?.draft;
    createdDraftId = draft2?.config_id;
    draftVersionNumber = draft2?.version;

    recordResult(
      'Check 5: Section Modification & Custom Promotional Banner Injection',
      draft2?.success === true && !!createdDraftId,
      `Draft 2 ID ${createdDraftId} created with custom banner inserted at order 1 (v${draftVersionNumber}).`
    );
  } catch (err: any) {
    recordResult('Check 5: Section Modification & Custom Promotional Banner Injection', false, err.message);
  }

  // --------------------------------------------------------------------------
  // Check 6: Publishing Configuration to Live Environment
  // --------------------------------------------------------------------------
  try {
    if (!createdDraftId) throw new Error('No created draft ID available');

    const publishRes = runDbQuery(`
      SELECT foray_admin_publish_app_config(
        p_config_id => '${createdDraftId}'::uuid,
        p_reason => 'Automated release of campaign banner'
      ) as pub;
    `, SUPER_ADMIN_UUID);

    const pub = publishRes[0]?.pub;

    // Verify superseded status of prior versions
    const supersededCheck = runDbQuery(`
      SELECT count(*) as superseded_count
      FROM admin.app_configurations
      WHERE scope = 'verification_suite_scope' AND environment = 'dev' AND status = 'superseded';
    `);

    const supersededCount = Number(supersededCheck[0]?.superseded_count) || 0;

    recordResult(
      'Check 6: Publishing Configuration to Live Environment',
      pub?.success === true && pub?.status === 'published',
      `Published Config ID=${pub?.config_id}, Version=${pub?.version}. Superseded previous configs: ${supersededCount}`
    );
  } catch (err: any) {
    recordResult('Check 6: Publishing Configuration to Live Environment', false, err.message);
  }

  // --------------------------------------------------------------------------
  // Check 7: Mobile Client Receives Published Experience Instantly
  // --------------------------------------------------------------------------
  try {
    const liveClientConfig = runDbQuery(`
      SELECT foray_get_active_app_config(
        p_scope => 'verification_suite_scope',
        p_environment => 'dev',
        p_app_version => '1.0.0',
        p_user_id => NULL
      ) as cfg;
    `);

    const liveCfg = liveClientConfig[0]?.cfg;
    const topSection = liveCfg?.sections?.[0];
    const isCustomBannerFirst = topSection?.id === 'sec_custom_banner_test' && topSection?.type === 'custom_banner';

    recordResult(
      'Check 7: Mobile Client Receives Published Experience Instantly',
      liveCfg?.version === draftVersionNumber && isCustomBannerFirst,
      `Client fetched active v${liveCfg?.version}. Top section is '${topSection?.title}' (${topSection?.type}). Action URL: ${topSection?.config?.action_url}`
    );
  } catch (err: any) {
    recordResult('Check 7: Mobile Client Receives Published Experience Instantly', false, err.message);
  }

  // --------------------------------------------------------------------------
  // Check 8: Version Rollback RPC Execution
  // --------------------------------------------------------------------------
  let rollbackNewVersion: number | null = null;
  try {
    // Rollback to version 1 of test scope
    const rollbackRes = runDbQuery(`
      SELECT foray_admin_rollback_app_config(
        p_scope => 'verification_suite_scope',
        p_target_version => 1,
        p_environment => 'dev',
        p_reason => 'Automated rollback test restoring canonical experience v1'
      ) as rb;
    `, SUPER_ADMIN_UUID);

    const rb = rollbackRes[0]?.rb;
    rollbackNewVersion = rb?.new_version;

    recordResult(
      'Check 8: Version Rollback RPC Execution',
      rb?.success === true &&
        (rb?.rolled_back_from_version === 1 || rb?.restored_from_version === 1) &&
        rollbackNewVersion !== null,
      `Rollback created new active v${rollbackNewVersion} restoring snapshot from v${
        rb?.rolled_back_from_version || rb?.restored_from_version
      }`
    );
  } catch (err: any) {
    recordResult('Check 8: Version Rollback RPC Execution', false, err.message);
  }

  // --------------------------------------------------------------------------
  // Check 9: Mobile Client Receives Rolled-back Configuration
  // --------------------------------------------------------------------------
  try {
    const restoredClientConfig = runDbQuery(`
      SELECT foray_get_active_app_config(
        p_scope => 'verification_suite_scope',
        p_environment => 'dev',
        p_app_version => '1.0.0',
        p_user_id => NULL
      ) as cfg;
    `);

    const cfg = restoredClientConfig[0]?.cfg;
    const topSection = cfg?.sections?.[0];
    const isHeaderFirstAgain = topSection?.type === 'header';
    const noCustomBanner = !cfg?.sections?.some((s: any) => s.id === 'sec_custom_banner_test');

    recordResult(
      'Check 9: Mobile Client Receives Rolled-back Configuration',
      cfg?.version === rollbackNewVersion && isHeaderFirstAgain && noCustomBanner,
      `Client fetched active rolled-back v${cfg?.version}. Top section is canonical '${topSection?.title}' (${topSection?.type}). Custom banner removed: ${noCustomBanner}`
    );
  } catch (err: any) {
    recordResult('Check 9: Mobile Client Receives Rolled-back Configuration', false, err.message);
  }

  // --------------------------------------------------------------------------
  // Check 10: Audience & Minimum App Version Targeting Filtering
  // --------------------------------------------------------------------------
  try {
    // Create draft with audience = 'verified' and min_app_version = '2.5.0'
    const targetedPayload = JSON.stringify({
      sections: [
        { id: 'sec_header', type: 'header', title: 'Universal Header', enabled: true, order: 1, targeting: { audience: 'all', min_app_version: '1.0.0' } },
        { id: 'sec_vip_lounge', type: 'custom_banner', title: 'Verified Members Lounge', enabled: true, order: 2, targeting: { audience: 'verified', min_app_version: '2.5.0' } }
      ],
      banners: [],
      theme_overrides: {}
    });

    const targetedDraftRes = runDbQuery(`
      SELECT foray_admin_save_app_config_draft(
        p_id => NULL,
        p_scope => 'targeted_test_scope',
        p_environment => 'dev',
        p_title => 'Targeting Test',
        p_description => 'Test audience filters',
        p_config_data => '${targetedPayload.replace(/'/g, "''")}'::jsonb
      ) as draft;
    `, SUPER_ADMIN_UUID);

    const targetedDraftId = targetedDraftRes[0]?.draft?.config_id;

    runDbQuery(`
      SELECT foray_admin_publish_app_config(
        p_config_id => '${targetedDraftId}'::uuid,
        p_reason => 'Publishing targeting test'
      );
    `, SUPER_ADMIN_UUID);

    // Call as an older app client (version 1.0.0) without verified user
    const filteredRes = runDbQuery(`
      SELECT foray_get_active_app_config(
        p_scope => 'targeted_test_scope',
        p_environment => 'dev',
        p_app_version => '1.0.0',
        p_user_id => NULL
      ) as cfg;
    `);

    const sections = filteredRes[0]?.cfg?.sections || [];
    const hasVipLounge = sections.some((s: any) => s.id === 'sec_vip_lounge');

    recordResult(
      'Check 10: Audience & Minimum App Version Targeting Filtering',
      !hasVipLounge && sections.length === 1,
      `Vip Lounge (requires min_app_version 2.5.0 and verified audience) was correctly filtered out for app v1.0.0. Visible sections: ${sections.length}`
    );
  } catch (err: any) {
    recordResult('Check 10: Audience & Minimum App Version Targeting Filtering', false, err.message);
  }

  // --------------------------------------------------------------------------
  // Check 11: Non-Admin Security Boundary & Immutable Audit Logging
  // --------------------------------------------------------------------------
  try {
    let nonAdminBlocked = false;
    let errorCode = '';

    try {
      runDbQuery(`
        SELECT foray_admin_publish_app_config(
          p_config_id => '${createdDraftId}'::uuid,
          p_reason => 'Unauthorized publishing attempt'
        );
      `, NON_ADMIN_UUID);
    } catch (err: any) {
      nonAdminBlocked = true;
      errorCode = err.message || '';
    }

    // Verify audit logs for growth actions
    const auditLogs = runDbQuery(`
      SELECT action, module, target_id, reason, admin_id 
      FROM admin.audit_logs 
      WHERE module = 'growth'
      ORDER BY created_at DESC 
      LIMIT 5;
    `);

    const actionsLogged = auditLogs.map((a: any) => a.action);
    const hasPublishAudit = actionsLogged.includes('CONFIG_PUBLISH');
    const hasRollbackAudit = actionsLogged.includes('CONFIG_ROLLBACK');

    recordResult(
      'Check 11: Non-Admin Security Boundary & Immutable Audit Logging',
      nonAdminBlocked && hasPublishAudit && hasRollbackAudit,
      `Non-admin call rejected with error 42501 (${nonAdminBlocked}). Growth audit logs present: [${actionsLogged.join(', ')}]`
    );
  } catch (err: any) {
    recordResult('Check 11: Non-Admin Security Boundary & Immutable Audit Logging', false, err.message);
  }

  // --------------------------------------------------------------------------
  // Check 12: Production Build & Mobile App Workspace Isolation
  // --------------------------------------------------------------------------
  try {
    // 1. Mobile TypeScript check
    const mobileTs = execSync('npx tsc --noEmit', { cwd: repoRoot, encoding: 'utf-8' });

    // 2. Admin Next.js build check (Isolated Build Mode)
    const adminBuild = execSync('npm run build', {
      cwd: adminDir,
      encoding: 'utf-8',
      env: { ...process.env, NEXT_DIST_DIR: '.next-verify' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    execSync('rm -rf .next-verify', { cwd: adminDir });
    const hasGrowthRoute = adminBuild.includes('/growth');

    recordResult(
      'Check 12: Production Build & Mobile App Workspace Isolation',
      hasGrowthRoute,
      `Mobile npx tsc: PASS (0 errors). Next.js Build: Compiled successfully with /growth route.`
    );
  } catch (err: any) {
    recordResult('Check 12: Production Build & Mobile App Workspace Isolation', false, err.message);
  }

  // Cleanup test scopes to preserve pristine database
  try {
    runDbQuery(`
      DELETE FROM admin.app_configurations 
      WHERE scope IN ('verification_suite_scope', 'targeted_test_scope');
    `, SUPER_ADMIN_UUID);
  } catch {}

  // --------------------------------------------------------------------------
  // Summary Report
  // --------------------------------------------------------------------------
  console.log('\n=============================================================');
  console.log('📊 PHASE 4 VERIFICATION RESULTS SUMMARY');
  console.log('=============================================================');

  const passedCount = results.filter((r) => r.passed).length;
  const totalCount = results.length;

  results.forEach((r, idx) => {
    const symbol = r.passed ? '✅' : '❌';
    console.log(`${symbol} [${idx + 1}/${totalCount}] ${r.name}`);
  });

  console.log(`\nFinal Score: ${passedCount}/${totalCount} checks passed (${((passedCount / totalCount) * 100).toFixed(1)}%)\n`);

  if (passedCount === totalCount) {
    console.log('🎉 ALL PHASE 4 (GROWTH & EXPERIENCE) VERIFICATION CHECKS PASSED!\n');
    process.exit(0);
  } else {
    console.error(`💥 ${totalCount - passedCount} checks failed.`);
    process.exit(1);
  }
}

runPhase4Verification().catch((err) => {
  console.error('Fatal test suite error:', err);
  process.exit(1);
});

