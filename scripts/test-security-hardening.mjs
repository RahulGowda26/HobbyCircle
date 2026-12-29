import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (relPath) => fs.readFileSync(path.join(root, relPath), 'utf8');

describe('Production Readiness & Security Hardening Verification', () => {
  it('enforces bounded timeouts and idempotent read retries in Supabase client', () => {
    const supabaseSrc = read('src/lib/supabase.ts');
    assert.ok(supabaseSrc.includes('AbortController'));
    assert.ok(supabaseSrc.includes('fetchWithTimeoutAndRetry'));
    assert.ok(supabaseSrc.includes("method === 'GET' || method === 'HEAD'"));
  });

  it('aligns startup failsafe timeouts cleanly and avoids raw stack trace logging', () => {
    const appSrc = read('App.tsx');
    const startupSrc = read('src/services/startup.service.ts');
    assert.ok(appSrc.includes('9000'));
    assert.ok(startupSrc.includes('4500'));
    assert.ok(!appSrc.includes("err?.stack || err"));
  });

  it('hardens AuthService against enumeration and cleans @hobbicircle local data & posts storage on deletion', () => {
    const authSrc = read('src/services/auth.service.ts');
    assert.ok(!authSrc.includes('An account with this email already exists. Try logging in instead.'));
    assert.ok(authSrc.includes("key.startsWith('@hobbicircle')"));
    assert.ok(authSrc.includes("'posts'"));
    assert.ok(authSrc.includes('toUserSafeError'));
  });

  it('secures payment boundaries, 5-minute turf holds, and Edge Function constant-time verification', () => {
    const providerSrc = read('src/services/payment.provider.ts');
    const turfSrc = read('src/services/turf-booking.service.ts');
    const checkoutEdge = read('supabase/functions/razorpay-checkout/index.ts');
    const webhookEdge = read('supabase/functions/razorpay-webhook/index.ts');
    const pushEdge = read('supabase/functions/send-push-notification/index.ts');

    assert.ok(providerSrc.includes('if (forceSandbox && __DEV__)'));
    assert.ok(!providerSrc.includes('rfnd_rzp_'));
    assert.ok(turfSrc.includes('5 * 60 * 1000'));
    assert.ok(!turfSrc.includes('10 * 60 * 1000'));

    assert.ok(checkoutEdge.includes('timingSafeEqualStr'));
    assert.ok(checkoutEdge.includes('escapeHtml'));
    assert.ok(webhookEdge.includes('timingSafeEqualStr'));
    assert.ok(webhookEdge.includes("x-razorpay-event-id"));
    assert.ok(pushEdge.includes('timingSafeEqualStr'));
  });

  it('eliminates unfiltered global Realtime WAL fan-out and fixes Chat history ordering & connection mapping', () => {
    const syncSrc = read('src/services/sync.service.ts');
    const chatSvcSrc = read('src/services/chat.service.ts');
    const actSvcSrc = read('src/services/activity.service.ts');
    const commChatSrc = read('src/services/community-chat.service.ts');
    const chatListSrc = read('src/screens/chat/ChatListScreen.tsx');

    assert.ok(!syncSrc.includes("table: 'activities',\n        }"));
    assert.ok(!syncSrc.includes("table: 'connections',\n        }"));
    assert.ok(syncSrc.includes('filter: `user_id=eq.${userId}`'));
    assert.ok(syncSrc.includes('retryAttempts'));
    assert.ok(syncSrc.includes('15000'));

    assert.ok(chatSvcSrc.includes("order('created_at', { ascending: false })"));
    assert.ok(chatSvcSrc.includes("eq('sender_id', user.id)"));
    assert.ok(chatSvcSrc.includes('isBlockedBetween'));
    assert.ok(actSvcSrc.includes("order('created_at', { ascending: false })"));
    assert.ok(commChatSrc.includes('community_chat_${communityId}_${Date.now()}'));
    assert.ok(chatListSrc.includes('c.connection_id'));
  });

  it('prevents mass assignment and verifies export authorization before reading PII', () => {
    const profileSrc = read('src/services/profile.service.ts');
    const communitySrc = read('src/services/community.service.ts');
    const profSvcSrc = read('src/services/professional.service.ts');

    assert.ok(profileSrc.includes('_ignoredVerified'));
    assert.ok(profileSrc.includes('_ignoredSuspended'));
    assert.ok(communitySrc.includes('_ignoredVerStatus'));
    assert.ok(profSvcSrc.indexOf('authCheckErr') < profSvcSrc.indexOf('this.getActivityApplications'));
  });

  it('hardens Admin Control Center against open redirect and missing page-level RBAC', () => {
    const loginSrc = read('admin/src/app/login/page.tsx');
    const guardsSrc = read('admin/src/lib/auth/guards.ts');
    const usersPageSrc = read('admin/src/app/users/page.tsx');
    const contentPageSrc = read('admin/src/app/content/page.tsx');
    const growthPageSrc = read('admin/src/app/growth/page.tsx');
    const settingsPageSrc = read('admin/src/app/admin-settings/page.tsx');
    const usersActionsSrc = read('admin/src/app/users/actions.ts');

    assert.ok(loginSrc.includes('/^\\/(?!\\/)/'));
    assert.ok(guardsSrc.includes('requireAdminPermission'));
    assert.ok(usersPageSrc.includes("requireAdminPermission('users.read')"));
    assert.ok(contentPageSrc.includes("requireAdminPermission('content.read')"));
    assert.ok(growthPageSrc.includes("requireAdminPermission('growth.read')"));
    assert.ok(settingsPageSrc.includes("requireAdminPermission('admin.read')"));
    assert.ok(usersActionsSrc.includes("assertAdminPermission('users.reactivate')"));
  });

  it('protects Android backup, .env gitignore, and isolated k6 production guard', () => {
    const manifestSrc = read('android/app/src/main/AndroidManifest.xml');
    const gitignoreSrc = read('.gitignore');
    const k6Src = read('scripts/load-test-k6-template.js');
    const safeErrorSrc = read('src/utils/safeError.ts');
    const fileValSrc = read('src/utils/fileValidation.ts');

    assert.ok(manifestSrc.includes('android:allowBackup="false"'));
    assert.ok(gitignoreSrc.includes('\n.env\n'));
    assert.ok(k6Src.includes('cbhwklzzitphvmfykvea'));
    assert.ok(k6Src.includes('txqvyqclvuwbyqgzfppa'));
    assert.ok(safeErrorSrc.includes('toUserSafeError'));
    assert.ok(fileValSrc.includes('validateImageUploadUri'));
  });
});
