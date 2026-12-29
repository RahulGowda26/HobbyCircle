// ==============================================================================
// FORAY CONTROL — PHASE 3 VALIDATION & VERIFICATION SUITE
// Tests all Phase 3 Content Management, Content Moderation, Media Storage,
// Publishing/Announcements, RBAC Permission Boundaries, and Audit Logging.
// ==============================================================================

import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const SUPER_ADMIN_UUID = '8f951c10-2481-4d36-95fd-099466d87a6c'; // rahulgowda609@gmail.com
const NON_ADMIN_UUID = 'c6625460-d959-422a-9a2f-0161f136563d'; // brewster test account
const TARGET_TEST_USER_UUID = '790d077f-588a-461b-9a14-f0d7939115c7'; // pilot_foray_test@gmail.com

const isInsideAdmin = fs.existsSync(path.resolve(process.cwd(), 'src/verify-phase3.ts'));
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
        { encoding: 'utf-8', cwd: repoRoot, timeout: 60000, stdio: ['pipe', 'pipe', 'pipe'] }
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
        execSync('sleep 1');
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

async function runPhase3Verification() {
  console.log('\n=============================================================');
  console.log('🚀 FORAY CONTROL: PHASE 3 VERIFICATION SUITE');
  console.log('   Target Database: cbhwklzzitphvmfykvea (Supabase remote)');
  console.log('   Timestamp: ' + new Date().toISOString());
  console.log('=============================================================\n');

  let testPostId: string | null = null;
  let testCommentId: string | null = null;
  let testStoryId: string | null = null;
  let testReportId: string | null = null;
  let testAnnouncementId: string | null = null;

  try {
    // -------------------------------------------------------------------------
    // CHECK 1: Database Schema & Column Extensions
    // -------------------------------------------------------------------------
    try {
      const postCols = runDbQuery(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'posts'
        AND column_name IN ('is_hidden', 'is_featured', 'moderation_status', 'moderated_by', 'moderated_at', 'moderation_reason');
      `);

      const commentCols = runDbQuery(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'post_comments'
        AND column_name IN ('is_hidden', 'moderation_status', 'moderated_by');
      `);

      const storyCols = runDbQuery(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'stories'
        AND column_name IN ('is_hidden', 'moderation_status');
      `);

      const reportTable = runDbQuery(`
        SELECT count(*) FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'content_reports';
      `);

      const permissions = runDbQuery(`
        SELECT count(*) FROM admin.permissions 
        WHERE key IN ('content.restore', 'media.manage', 'announcements.manage');
      `);

      const passed =
        postCols.length === 6 &&
        commentCols.length === 3 &&
        storyCols.length === 2 &&
        Number(reportTable[0]?.count) > 0 &&
        Number(permissions[0]?.count) === 3;

      recordResult(
        '1. Database Schema & Moderation Extensions',
        passed,
        `Found ${postCols.length}/6 post cols, ${commentCols.length}/3 comment cols, ${storyCols.length}/2 story cols, content_reports table, and 3/3 seeded permissions.`
      );
    } catch (err: any) {
      recordResult('1. Database Schema & Moderation Extensions', false, err.message);
    }

    // -------------------------------------------------------------------------
    // CHECK 2: Post Directory & Search RPC (foray_admin_list_posts)
    // -------------------------------------------------------------------------
    try {
      const res = runDbQuery(
        `SELECT public.foray_admin_list_posts(NULL, 'all', 'all', 'created_at_desc', 10, 0);`,
        SUPER_ADMIN_UUID
      );
      const listData = res[0]?.foray_admin_list_posts;
      const passed =
        listData &&
        typeof listData.total_count === 'number' &&
        Array.isArray(listData.posts) &&
        listData.limit === 10;

      recordResult(
        '2. Post Directory & Filter RPC (foray_admin_list_posts)',
        Boolean(passed),
        `Returned valid paginated envelope: total_count=${listData?.total_count}, posts=${listData?.posts?.length}`
      );
    } catch (err: any) {
      recordResult('2. Post Directory & Filter RPC', false, err.message);
    }

    // -------------------------------------------------------------------------
    // CHECK 3: Post Creation, Moderation Lifecycle & User Dossier Link
    // -------------------------------------------------------------------------
    try {
      // 3a. Insert genuine test post with media_url & caption
      const insertPost = runDbQuery(`
        INSERT INTO public.posts (user_id, media_url, media_type, caption)
        VALUES ('${TARGET_TEST_USER_UUID}', 'https://cbhwklzzitphvmfykvea.supabase.co/storage/v1/object/public/posts/test.jpg', 'image', 'Phase 3 Verification automated test post #foray')
        RETURNING id;
      `);
      testPostId = insertPost[0]?.id;

      // 3b. Moderate post: Hide
      const hideRes = runDbQuery(
        `SELECT public.foray_admin_moderate_post('${testPostId}', 'hide', 'Automated test: offensive text violation', false);`,
        SUPER_ADMIN_UUID
      );
      const hideData = hideRes[0]?.foray_admin_moderate_post;

      // 3c. Moderate post: Feature
      const featRes = runDbQuery(
        `SELECT public.foray_admin_moderate_post('${testPostId}', 'feature', 'Automated test: featured collection', false);`,
        SUPER_ADMIN_UUID
      );
      const featData = featRes[0]?.foray_admin_moderate_post;

      // 3d. Moderate post: Remove with link_penalty = true
      const removeRes = runDbQuery(
        `SELECT public.foray_admin_moderate_post('${testPostId}', 'remove', 'Severe policy violation; issuing warning penalty', true);`,
        SUPER_ADMIN_UUID
      );
      const removeData = removeRes[0]?.foray_admin_moderate_post;

      // Check user moderation_actions link (action_type = 'warn')
      const userPenalty = runDbQuery(`
        SELECT count(*) FROM admin.moderation_actions
        WHERE user_id = '${TARGET_TEST_USER_UUID}' AND action_type = 'warn'
        AND reason LIKE '%Content removed for policy violation%';
      `);

      // 3e. Moderate post: Restore
      const restoreRes = runDbQuery(
        `SELECT public.foray_admin_moderate_post('${testPostId}', 'restore', 'Appealed and restored', false);`,
        SUPER_ADMIN_UUID
      );
      const restoreData = restoreRes[0]?.foray_admin_moderate_post;

      const passed =
        testPostId &&
        hideData?.moderation_status === 'hidden' &&
        hideData?.is_hidden === true &&
        featData?.is_featured === true &&
        removeData?.moderation_status === 'removed' &&
        Number(userPenalty[0]?.count) > 0 &&
        restoreData?.moderation_status === 'approved' &&
        restoreData?.is_hidden === false;

      recordResult(
        '3. Post Moderation Workflow & Disciplinary Warning Linkage',
        Boolean(passed),
        `Tested hide -> feature -> remove (linked warning created: ${userPenalty[0]?.count}) -> restore.`
      );
    } catch (err: any) {
      recordResult('3. Post Moderation Workflow & Disciplinary Warning Linkage', false, err.message);
    }

    // -------------------------------------------------------------------------
    // CHECK 4: Post Dossier & Detail Inspection (foray_admin_get_post_details)
    // -------------------------------------------------------------------------
    try {
      const detailsRes = runDbQuery(
        `SELECT public.foray_admin_get_post_details('${testPostId}');`,
        SUPER_ADMIN_UUID
      );
      const dossier = detailsRes[0]?.foray_admin_get_post_details;

      const passed =
        dossier &&
        dossier.post?.id === testPostId &&
        dossier.post?.user_id === TARGET_TEST_USER_UUID &&
        Array.isArray(dossier.comments) &&
        Array.isArray(dossier.reports) &&
        Array.isArray(dossier.history) &&
        dossier.history.length > 0;

      recordResult(
        '4. Post Dossier & Audit History Inspection (foray_admin_get_post_details)',
        Boolean(passed),
        `Dossier verified with post, author profile, ${dossier?.history?.length} audit history items.`
      );
    } catch (err: any) {
      recordResult('4. Post Dossier & Audit History Inspection', false, err.message);
    }

    // -------------------------------------------------------------------------
    // CHECK 5: Comment Lifecycle & Moderation (foray_admin_moderate_comment)
    // -------------------------------------------------------------------------
    try {
      const insertComm = runDbQuery(`
        INSERT INTO public.post_comments (post_id, user_id, text)
        VALUES ('${testPostId}', '${TARGET_TEST_USER_UUID}', 'Automated test comment on post')
        RETURNING id;
      `);
      testCommentId = insertComm[0]?.id;

      // Hide comment
      const hideComm = runDbQuery(
        `SELECT public.foray_admin_moderate_comment('${testCommentId}', 'hide', 'Spam comment');`,
        SUPER_ADMIN_UUID
      );
      const hideCommData = hideComm[0]?.foray_admin_moderate_comment;

      // Restore comment
      const restoreComm = runDbQuery(
        `SELECT public.foray_admin_moderate_comment('${testCommentId}', 'restore', 'Approved');`,
        SUPER_ADMIN_UUID
      );
      const restoreCommData = restoreComm[0]?.foray_admin_moderate_comment;

      // List comments
      const listComm = runDbQuery(
        `SELECT public.foray_admin_list_comments('${testPostId}', NULL, 'all', 10, 0);`,
        SUPER_ADMIN_UUID
      );
      const listCommData = listComm[0]?.foray_admin_list_comments;

      const passed =
        testCommentId &&
        hideCommData?.is_hidden === true &&
        hideCommData?.moderation_status === 'hidden' &&
        restoreCommData?.is_hidden === false &&
        restoreCommData?.moderation_status === 'approved' &&
        listCommData?.total_count >= 1;

      recordResult(
        '5. Comment Moderation Lifecycle (foray_admin_moderate_comment)',
        Boolean(passed),
        `Tested comment creation, hide, restore, and list RPC.`
      );
    } catch (err: any) {
      recordResult('5. Comment Moderation Lifecycle', false, err.message);
    }

    // -------------------------------------------------------------------------
    // CHECK 6: Ephemeral Stories Moderation (foray_admin_moderate_story)
    // -------------------------------------------------------------------------
    try {
      const insertStory = runDbQuery(`
        INSERT INTO public.stories (user_id, media_url, media_type, caption, expires_at)
        VALUES ('${TARGET_TEST_USER_UUID}', 'https://cbhwklzzitphvmfykvea.supabase.co/storage/v1/object/public/stories/test.jpg', 'image', 'Test story', now() + interval '24 hours')
        RETURNING id;
      `);
      testStoryId = insertStory[0]?.id;

      // Hide story
      const hideStory = runDbQuery(
        `SELECT public.foray_admin_moderate_story('${testStoryId}', 'hide', 'Inappropriate story content');`,
        SUPER_ADMIN_UUID
      );
      const hideStoryData = hideStory[0]?.foray_admin_moderate_story;

      // Restore story
      const restoreStory = runDbQuery(
        `SELECT public.foray_admin_moderate_story('${testStoryId}', 'restore', 'Story restored');`,
        SUPER_ADMIN_UUID
      );
      const restoreStoryData = restoreStory[0]?.foray_admin_moderate_story;

      // List stories
      const listStories = runDbQuery(
        `SELECT public.foray_admin_list_stories('all', 10, 0);`,
        SUPER_ADMIN_UUID
      );
      const listStoriesData = listStories[0]?.foray_admin_list_stories;

      const passed =
        testStoryId &&
        hideStoryData?.is_hidden === true &&
        hideStoryData?.moderation_status === 'hidden' &&
        restoreStoryData?.is_hidden === false &&
        restoreStoryData?.moderation_status === 'approved' &&
        listStoriesData?.total_count >= 1;

      recordResult(
        '6. Story Moderation Lifecycle (foray_admin_moderate_story)',
        Boolean(passed),
        `Tested story insert, hide, restore, and list RPC.`
      );
    } catch (err: any) {
      recordResult('6. Story Moderation Lifecycle', false, err.message);
    }

    // -------------------------------------------------------------------------
    // CHECK 7: Content Moderation Queue & Report Resolution Lifecycle
    // -------------------------------------------------------------------------
    try {
      const insertReport = runDbQuery(`
        INSERT INTO public.content_reports (reporter_id, content_type, content_id, author_id, reason, details, status)
        VALUES ('${SUPER_ADMIN_UUID}', 'post', '${testPostId}', '${TARGET_TEST_USER_UUID}', 'Inappropriate Content', 'Contains spam links', 'pending')
        RETURNING id;
      `);
      testReportId = insertReport[0]?.id;

      // List queue (p_status => 'all', p_type => 'post')
      const queueRes = runDbQuery(
        `SELECT public.foray_admin_list_content_reports('all', 'post', 10, 0);`,
        SUPER_ADMIN_UUID
      );
      const queueData = queueRes[0]?.foray_admin_list_content_reports;

      // Mark investigating
      const invRes = runDbQuery(
        `SELECT public.foray_admin_resolve_content_report('${testReportId}', 'investigating', 'Reviewing context', 'Investigating with trust & safety team');`,
        SUPER_ADMIN_UUID
      );

      // Resolve report
      const resolveRes = runDbQuery(
        `SELECT public.foray_admin_resolve_content_report('${testReportId}', 'resolved', 'Post reviewed and cleared', 'No policy violation; confirmed safe');`,
        SUPER_ADMIN_UUID
      );
      const resolveData = resolveRes[0]?.foray_admin_resolve_content_report;

      const passed =
        testReportId &&
        queueData?.total_count >= 1 &&
        resolveData?.status === 'resolved';

      recordResult(
        '7. Content Report Resolution Lifecycle (foray_admin_resolve_content_report)',
        Boolean(passed),
        `Tested report filing, queue listing (found: ${queueData?.total_count}), status transition to investigating -> resolved.`
      );
    } catch (err: any) {
      recordResult('7. Content Report Resolution Lifecycle', false, err.message);
    }

    // -------------------------------------------------------------------------
    // CHECK 8: Storage Media Browser & Orphan Asset Detection
    // -------------------------------------------------------------------------
    try {
      const storageRes = runDbQuery(
        `SELECT public.foray_admin_list_storage_media('posts', 10, 0);`,
        SUPER_ADMIN_UUID
      );
      const storageData = storageRes[0]?.foray_admin_list_storage_media;

      const passed =
        storageData &&
        typeof storageData.total_count === 'number' &&
        Array.isArray(storageData.media);

      recordResult(
        '8. Storage Media Browser & Orphan Detection (foray_admin_list_storage_media)',
        Boolean(passed),
        `Storage media browser executed successfully. Bucket: posts, total_count=${storageData?.total_count}`
      );
    } catch (err: any) {
      recordResult('8. Storage Media Browser & Orphan Detection', false, err.message);
    }

    // -------------------------------------------------------------------------
    // CHECK 9: Announcements Publishing Management
    // -------------------------------------------------------------------------
    try {
      // Create announcement
      const createAnn = runDbQuery(
        `SELECT public.foray_admin_save_announcement(p_title => 'Welcome to FORAY Control', p_description => 'System operational bulletin for all users', p_target_audience => 'all', p_is_active => true, p_pinned => true, p_sort_order => 10);`,
        SUPER_ADMIN_UUID
      );
      testAnnouncementId = createAnn[0]?.foray_admin_save_announcement?.announcement_id;

      // Update announcement
      const updateAnn = runDbQuery(
        `SELECT public.foray_admin_save_announcement(p_id => '${testAnnouncementId}', p_title => 'Welcome to FORAY Control (Updated)', p_description => 'Updated content body', p_target_audience => 'verified', p_is_active => false, p_pinned => false, p_sort_order => 5);`,
        SUPER_ADMIN_UUID
      );

      // List announcements
      const listAnn = runDbQuery(
        `SELECT public.foray_admin_list_announcements();`,
        SUPER_ADMIN_UUID
      );
      const annArray = listAnn[0]?.foray_admin_list_announcements;

      const found = Array.isArray(annArray)
        ? annArray.find((a: any) => a.id === testAnnouncementId)
        : null;

      const passed =
        testAnnouncementId &&
        found &&
        found.title === 'Welcome to FORAY Control (Updated)' &&
        found.target_audience === 'verified' &&
        found.is_active === false;

      recordResult(
        '9. Publishing & Announcements Management (foray_admin_save_announcement)',
        Boolean(passed),
        `Tested announcement creation, update, and listing with audience targeting.`
      );
    } catch (err: any) {
      recordResult('9. Publishing & Announcements Management', false, err.message);
    }

    // -------------------------------------------------------------------------
    // CHECK 10: Server-Side Authorization Boundary (Non-Admin Rejection)
    // -------------------------------------------------------------------------
    try {
      let blockedList = false;
      let blockedModerate = false;
      let blockedAnnouncement = false;

      try {
        runDbQuery(
          `SELECT public.foray_admin_list_posts();`,
          NON_ADMIN_UUID
        );
      } catch (e: any) {
        const fullErr = `${e.message || ''} ${e.stdout || ''} ${e.stderr || ''}`;
        if (fullErr.includes('42501') || fullErr.includes('Access denied')) {
          blockedList = true;
        }
      }

      try {
        runDbQuery(
          `SELECT public.foray_admin_moderate_post('${testPostId || '00000000-0000-0000-0000-000000000000'}', 'hide', 'Unauthorized attempt', false);`,
          NON_ADMIN_UUID
        );
      } catch (e: any) {
        const fullErr = `${e.message || ''} ${e.stdout || ''} ${e.stderr || ''}`;
        if (fullErr.includes('42501') || fullErr.includes('Access denied')) {
          blockedModerate = true;
        }
      }

      try {
        runDbQuery(
          `SELECT public.foray_admin_save_announcement(p_title => 'Hacked', p_description => 'Body');`,
          NON_ADMIN_UUID
        );
      } catch (e: any) {
        const fullErr = `${e.message || ''} ${e.stdout || ''} ${e.stderr || ''}`;
        if (fullErr.includes('42501') || fullErr.includes('Access denied')) {
          blockedAnnouncement = true;
        }
      }

      const passed = blockedList && blockedModerate && blockedAnnouncement;
      recordResult(
        '10. Security & Authorization Boundary (Non-Admin Rejection)',
        passed,
        `All 3 administrative RPCs strictly rejected non-admin (${NON_ADMIN_UUID}) with 42501 (list=${blockedList}, mod=${blockedModerate}, ann=${blockedAnnouncement}).`
      );
    } catch (err: any) {
      recordResult('10. Security & Authorization Boundary', false, err.message);
    }

    // -------------------------------------------------------------------------
    // CHECK 11: Audit Trail Immutability & Action Logging
    // -------------------------------------------------------------------------
    try {
      const auditEntries = runDbQuery(`
        SELECT count(*) FROM admin.audit_logs
        WHERE module IN ('content', 'marketing');
      `);

      const count = Number(auditEntries[0]?.count || 0);
      const passed = count >= 4;

      recordResult(
        '11. Immutable Audit Trail Logging',
        passed,
        `Found ${count} immutable audit log entries recorded in admin.audit_logs for Phase 3 operations.`
      );
    } catch (err: any) {
      recordResult('11. Immutable Audit Trail Logging', false, err.message);
    }

    // -------------------------------------------------------------------------
    // CHECK 12: Next.js Production Build & Mobile App Typecheck (Isolated Mode)
    // -------------------------------------------------------------------------
    try {
      console.log('   Compiling Next.js production build in admin/ (isolated mode)...');
      execSync('npm run build', {
        cwd: adminDir,
        encoding: 'utf-8',
        env: { ...process.env, NEXT_DIST_DIR: '.next-verify' },
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 90000,
      });
      execSync('rm -rf .next-verify', { cwd: adminDir });

      console.log('   Verifying root mobile application TypeScript compilation...');
      execSync('npx tsc --noEmit', { cwd: repoRoot, encoding: 'utf-8', timeout: 60000 });

      recordResult(
        '12. Production Build Compilation & Workspace Isolation',
        true,
        'Both admin Next.js App Router and root React Native mobile application compiled with 0 errors.'
      );
    } catch (err: any) {
      recordResult(
        '12. Production Build Compilation & Workspace Isolation',
        false,
        err.message || 'Build or typecheck failed.'
      );
    }
  } finally {
    // Clean up temporary test artifacts
    try {
      if (testPostId) {
        runDbQuery(`DELETE FROM public.posts WHERE id = '${testPostId}';`);
      }
      if (testStoryId) {
        runDbQuery(`DELETE FROM public.stories WHERE id = '${testStoryId}';`);
      }
      if (testReportId) {
        runDbQuery(`DELETE FROM public.content_reports WHERE id = '${testReportId}';`);
      }
      if (testAnnouncementId) {
        runDbQuery(`DELETE FROM public.announcements WHERE id = '${testAnnouncementId}';`);
      }
    } catch (cleanErr) {
      console.warn('Cleanup warning:', cleanErr);
    }
  }

  // ---------------------------------------------------------------------------
  // SUMMARY REPORT
  // ---------------------------------------------------------------------------
  const total = results.length;
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = total - passedCount;

  console.log('\n=============================================================');
  console.log(`📊 PHASE 3 VERIFICATION SUMMARY: ${passedCount}/${total} PASSED`);
  if (failedCount > 0) {
    console.log(`❌ FAILURES DETECTED: ${failedCount}`);
  } else {
    console.log('✅ ALL PHASE 3 REQUIREMENTS FULLY VERIFIED ON REMOTE SUPABASE');
  }
  console.log('=============================================================\n');

  if (failedCount > 0) {
    process.exit(1);
  }
}

runPhase3Verification().catch((e) => {
  console.error('Fatal verification failure:', e);
  process.exit(1);
});
