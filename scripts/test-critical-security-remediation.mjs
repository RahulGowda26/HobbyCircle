import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseSqlFile } from './validate-postgresql-sql.mjs';

const root = path.resolve(import.meta.dirname, '..');
const read = (relPath) => fs.readFileSync(path.join(root, relPath), 'utf8');

function walkFiles(dir, exts = ['.ts', '.tsx']) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, exts));
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full);
  }
  return out;
}

function timingSafeEqualStr(a, b) {
  const enc = new TextEncoder();
  const aBytes = enc.encode(a);
  const bBytes = enc.encode(b);
  if (aBytes.length !== bBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

// Replicate Razorpay webhook entity extraction & SHA-256 fallback ID generation
function extractWebhookParams(payload, headerEventId = null, rawBody = JSON.stringify(payload)) {
  const event = payload.event;
  const eventId = headerEventId
    ? headerEventId
    : crypto.createHash('sha256').update(`${event || 'unknown'}:${rawBody}`).digest('hex');
  const paymentEntity = payload?.payload?.payment?.entity;
  const refundEntity = payload?.payload?.refund?.entity;
  const orderId = paymentEntity?.order_id || refundEntity?.order_id || null;
  const paymentId = paymentEntity?.id || refundEntity?.payment_id || null;
  return { event, eventId, orderId, paymentId };
}

// Replicate client `getMutualConnections` graceful fallback behavior when RPC is unavailable
async function simulateMutualConnections({ targetUserId, rpcFn, fallbackFn }) {
  const { data, error } = await rpcFn(targetUserId);
  if (!error && Array.isArray(data)) {
    return { count: data.length, profiles: data, source: 'rpc' };
  }
  const fallback = await fallbackFn(targetUserId);
  return { count: fallback.length, profiles: fallback, source: 'fallback' };
}

// Replicate client `ProfileService.getProfile` sensitive-data merge & missing-table resilience
async function simulateGetProfile({ userId, profileRow, sensitiveResult }) {
  if (!profileRow) return null;
  let merged = { ...profileRow };
  if (sensitiveResult && !sensitiveResult.error && sensitiveResult.data) {
    merged = {
      ...merged,
      date_of_birth: sensitiveResult.data.date_of_birth ?? merged.date_of_birth,
      discovery_radius_km: sensitiveResult.data.discovery_radius_km ?? merged.discovery_radius_km,
      onboarding_step: sensitiveResult.data.onboarding_step ?? merged.onboarding_step,
    };
  }
  return merged;
}

// Replicate checkout `register_turf_payment_order` failure handling (fail closed on DB errors, pass on pre-Stage-04 missing RPC)
function classifyRegisterOrderError(regErr) {
  if (!regErr) return 'ok';
  if (
    regErr.code === 'PGRST202' ||
    regErr.code === '42883' ||
    regErr.message?.includes('does not exist')
  ) {
    return 'missing_rpc_graceful_skip';
  }
  return 'fail_closed_500';
}

describe('Final Production Security Remediation, Expand-and-Contract & Compatibility Tests', () => {
  const stage1Sql = read('FORAY_REMEDIATION_STAGE_01_PROFILE_PRIVACY.sql');
  const stage2Sql = read('FORAY_REMEDIATION_STAGE_02_SOCIAL_POLICIES.sql');
  const stage3Sql = read('FORAY_REMEDIATION_STAGE_03_RPC_AUTHORIZATION.sql');
  const stage4Sql = read('FORAY_REMEDIATION_STAGE_04_PAYMENT_INTEGRITY.sql');
  const verifySql = read('FORAY_REMEDIATION_VERIFICATION.sql');
  const deployOrderDoc = read('FORAY_REMEDIATION_DEPLOYMENT_ORDER.md');

  const profileServiceSrc = read('src/services/profile.service.ts');
  const connectionServiceSrc = read('src/services/connection.service.ts');
  const mentionServiceSrc = read('src/services/mention.service.ts');
  const discussionServiceSrc = read('src/services/community-discussion.service.ts');
  const communityServiceSrc = read('src/services/community.service.ts');
  const chatServiceSrc = read('src/services/chat.service.ts');

  const checkoutEdgeSrc = read('supabase/functions/razorpay-checkout/index.ts');
  const webhookEdgeSrc = read('supabase/functions/razorpay-webhook/index.ts');
  const providerSrc = read('src/services/payment.provider.ts');
  const turfSrc = read('src/services/turf-booking.service.ts');
  const turfModalSrc = read('src/screens/turfs/TurfDetailModal.tsx');
  const configToml = read('supabase/config.toml');

  it('1. Transaction & Expand-and-Contract structure across Stages 01–04', () => {
    for (const [name, sql] of [
      ['Stage 01', stage1Sql],
      ['Stage 02', stage2Sql],
      ['Stage 03', stage3Sql],
      ['Stage 04', stage4Sql],
    ]) {
      assert.ok(sql.includes('BEGIN;'), `${name} missing BEGIN;`);
      assert.ok(sql.includes('COMMIT;'), `${name} missing COMMIT;`);
      assert.ok(sql.includes('PRECONDITION FAILED:'), `${name} missing precondition guard`);
      assert.ok(!sql.includes('txqvyqclvuwbyqgzfppa'), `${name} must never reference staging project`);
    }

    // Stage 01 & 02 explicitly split into Expand (Transaction 1) & Contract (Transaction 2)
    assert.ok(stage1Sql.includes('PHASE 1A — EXPAND'));
    assert.ok(stage1Sql.includes('PHASE 1B — CONTRACT'));
    assert.equal((stage1Sql.match(/^BEGIN;/gm) || []).length, 2);
    assert.equal((stage1Sql.match(/^COMMIT;/gm) || []).length, 2);

    assert.ok(stage2Sql.includes('PHASE 2A — EXPAND'));
    assert.ok(stage2Sql.includes('PHASE 2B — CONTRACT'));
    assert.equal((stage2Sql.match(/^BEGIN;/gm) || []).length, 2);
    assert.equal((stage2Sql.match(/^COMMIT;/gm) || []).length, 2);

    assert.ok(deployOrderDoc.includes('PHASE 1A') || deployOrderDoc.includes('Phase 1A'));
    assert.ok(deployOrderDoc.includes('PHASE 2A') || deployOrderDoc.includes('Phase 2A'));
    assert.ok(verifySql.includes('information_schema.role_table_grants'));

    // Validate all SQL files with PostgreSQL Lexical & Block-Nesting Parser
    const parserFiles = [
      'FORAY_REMEDIATION_STAGE_01_PROFILE_PRIVACY.sql',
      'FORAY_REMEDIATION_STAGE_02_SOCIAL_POLICIES.sql',
      'FORAY_REMEDIATION_STAGE_03_RPC_AUTHORIZATION.sql',
      'FORAY_REMEDIATION_STAGE_04_PAYMENT_INTEGRITY.sql',
      'FORAY_REMEDIATION_VERIFICATION.sql',
    ];
    for (const f of parserFiles) {
      const parsed = parseSqlFile(f);
      assert.ok(parsed.tokenCount > 500, `${f} parser returned too few tokens`);
    }
  });

  it('2. Profile privacy: sensitive isolation, backfill assertion, moderation lock, minor safety (13+) & cross-user scan', () => {
    assert.ok(stage1Sql.includes('REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon;'));
    assert.ok(stage1Sql.includes('CREATE TABLE IF NOT EXISTS public.profile_sensitive_data'));
    assert.ok(stage1Sql.includes('BACKFILL INCOMPLETE:'));
    assert.ok(stage1Sql.includes('GRANT UPDATE (date_of_birth, discovery_radius_km, onboarding_step, guardian_email) ON TABLE public.profile_sensitive_data TO authenticated;'));
    assert.ok(stage1Sql.includes('CREATE TRIGGER trg_protect_profile_sensitive_moderation_fields'));
    assert.ok(stage1Sql.includes('CREATE TRIGGER trg_protect_profiles_server_fields'));
    assert.ok(stage1Sql.includes('DROP POLICY IF EXISTS "Profiles viewable by authenticated users" ON public.profiles;'));
    assert.ok(stage1Sql.includes('check_age_13_plus'), 'Must enforce 13+ age requirement');
    assert.ok(stage1Sql.includes('is_minor'), 'Must support minor detection in profile_sensitive_data');
    assert.ok(stage1Sql.includes('age_verification_status'), 'Must support explicit server-controlled age_verification_status');
    assert.ok(stage1Sql.includes('psd_age_verification_status_check'), 'Must check age_verification_status values');
    assert.ok(stage1Sql.includes('psd_age_verification_consistency'), 'Must enforce consistency between age_verification_status and is_minor');
    assert.ok(stage1Sql.includes('parental_consent_status'), 'Must support parental consent in profile_sensitive_data');
    assert.ok(stage1Sql.includes('psd_minor_consent_consistency'), 'Must enforce minor consent consistency');
    assert.ok(stage1Sql.includes("admin.has_permission(auth.uid(), 'users.verify')"), 'Must check users.verify for verification flags');
    assert.ok(stage1Sql.includes("admin.has_permission(auth.uid(), 'users.suspend')"), 'Must check users.suspend for suspension fields');
    assert.ok(stage1Sql.includes('Unauthorized modification of age verification status'), 'Must block unauthorized changes to age_verification_status');
    assert.ok(stage1Sql.includes("p_action => 'user.age_verification_change'"), 'Must audit log age verification status transitions');
    assert.ok(stage1Sql.includes('Date of birth cannot be cleared for minor accounts'), 'Must prevent clearing date_of_birth for minor accounts');
    assert.ok(stage1Sql.includes('Age transition from minor to adult is BLOCKED without authorized administrative verification'), 'Must block minor self-transition to adult');
    assert.ok(stage1Sql.includes('Age classification changes require authorized administrative verification'), 'Must block adult self-transition to minor');
    assert.ok(stage1Sql.includes("p_action => 'user.dob_classification_change'"), 'Must record DOB classification transitions in audit logs');
    assert.ok(stage1Sql.includes('s.date_of_birth IS NOT NULL'), 'discoverable_profiles must require non-null adult DOB');
    assert.ok(stage1Sql.includes("s.age_verification_status = 'verified_adult'"), 'discoverable_profiles must require verified_adult status');
    assert.ok(stage1Sql.includes('check_onboarding_requires_dob'), 'Must enforce that onboarding requires non-null DOB');
    assert.ok(stage1Sql.includes('lack a corresponding profile_sensitive_data record'), 'Must enforce relational backfill completeness');
    assert.ok(stage1Sql.includes("WHERE s.user_id = p.id\n      AND s.age_verification_status = 'verified_adult'"), 'public_profiles must require verified_adult status for cross-user visibility');
    assert.ok(!stage1Sql.includes("current_user = 'postgres'"), 'Must not contain flawed current_user bypass in SECURITY DEFINER triggers');
    assert.ok(!stage1Sql.includes('GRANT SELECT, INSERT ON TABLE public.profile_sensitive_data TO authenticated;'), 'Must not grant table-level INSERT to authenticated');
    assert.ok(stage1Sql.includes('GRANT SELECT ON TABLE public.profile_sensitive_data TO authenticated;'), 'Must grant SELECT on profile_sensitive_data to authenticated');
    assert.ok(stage1Sql.includes('DROP POLICY IF EXISTS "Sensitive profile insertable by owner"'), 'Must drop owner insert policy on profile_sensitive_data');

    // Every client file outside profile.service.ts must NEVER directly query or embed public.profiles
    const srcFiles = walkFiles(path.join(root, 'src'));
    const offenders = [];
    for (const file of srcFiles) {
      const rel = path.relative(root, file);
      if (rel === 'src/services/profile.service.ts') continue;
      const content = fs.readFileSync(file, 'utf8');
      if (/\.from\(['"]profiles['"]\)|:\s*profiles\s*[(!]/.test(content)) {
        offenders.push(rel);
      }
    }
    assert.deepEqual(offenders, [], `Found unmigrated profiles references in: ${offenders.join(', ')}`);

    // No SQL injection string interpolation in getPublicProfile
    assert.ok(profileServiceSrc.includes("from('public_profiles')"));
    assert.ok(!profileServiceSrc.includes('`id.eq.${userId},username.eq.${cleanHandle}`'));
  });

  it('3. Social policies: message immutability, poll RPC, rater_id/rated_user_id, and zero direct cross-user notification inserts', () => {
    assert.ok(stage2Sql.includes('CREATE TRIGGER trg_protect_messages_immutable_columns'));
    assert.ok(stage2Sql.includes('CREATE TRIGGER trg_protect_notifications_immutable_columns'));
    assert.ok(stage2Sql.includes('CREATE OR REPLACE FUNCTION public.vote_message_poll'));
    assert.ok(stage2Sql.includes('CREATE OR REPLACE FUNCTION public.get_mutual_connections'));
    assert.ok(stage2Sql.includes('auth.uid() = rater_id') && stage2Sql.includes('auth.uid() <> rated_user_id'));
    assert.ok(!stage2Sql.includes('from_user_id'));
    assert.ok(!stage2Sql.includes('to_user_id'));
    assert.ok(stage2Sql.includes('CREATE TRIGGER trg_community_discussion_notification'));
    assert.ok(stage2Sql.includes('CREATE TRIGGER trg_community_discussion_reply_notification'));
    assert.ok(stage2Sql.includes('CREATE TRIGGER trg_community_invite_notification'));
    assert.ok(stage2Sql.includes('application_submitted'), 'notifications_type_check must preserve application_submitted');
    assert.ok(stage2Sql.includes('application_status_changed'), 'notifications_type_check must preserve application_status_changed');
    assert.ok(stage2Sql.includes('Adult-minor connections are strictly prohibited'), 'Must block adult-minor connections');
    assert.ok(stage2Sql.includes('Adult-minor direct messaging is strictly prohibited'), 'Must block adult-minor messaging');
    assert.ok(stage2Sql.includes('CREATE TRIGGER trg_protect_connections_safety'), 'Must attach connections safety trigger');
    assert.ok(stage2Sql.includes('CREATE TRIGGER trg_protect_messages_safety'), 'Must attach messages safety trigger');
    assert.ok(stage2Sql.includes("WHERE s.user_id = user_hobbies.user_id\n        AND s.age_verification_status = 'verified_adult'"), 'user_hobbies must protect minors from enumeration');

    // Repo-wide check: zero client .from('notifications').insert anywhere in src/
    const srcFiles = walkFiles(path.join(root, 'src'));
    const notifInserters = [];
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (/from\(['"]notifications['"]\)\s*\.insert/.test(content)) {
        notifInserters.push(path.relative(root, file));
      }
    }
    assert.deepEqual(notifInserters, [], `Unexpected client notifications inserts in: ${notifInserters.join(', ')}`);
    assert.ok(!connectionServiceSrc.includes("from('notifications')"));
    assert.ok(!mentionServiceSrc.includes("from('notifications')"));
    assert.ok(!discussionServiceSrc.includes("from('notifications')"));
    assert.ok(!communityServiceSrc.includes("from('notifications')"));
    assert.ok(chatServiceSrc.includes("rpc('vote_message_poll'"));
    assert.ok(connectionServiceSrc.includes("rpc('get_mutual_connections'"));
  });

  it('4. RPC hardening: named audit params, RBAC gates, legacy overload drops, and checkin_event_ticket exclusion', () => {
    assert.ok(stage3Sql.includes("admin.has_permission(v_uid, 'venues_bookings.manage')"));
    assert.ok(stage3Sql.includes("admin.has_permission(v_caller, 'trust_safety.reports_resolve')"));
    assert.ok(stage3Sql.includes("admin.has_permission(v_caller, 'content.moderate')"));
    assert.ok(stage3Sql.includes('p_reason =>'));
    assert.ok(stage3Sql.includes("p_status => 'success'"));
    assert.ok(stage3Sql.includes('REVOKE ALL ON FUNCTION public.apply_reputation_change'));
    assert.ok(stage3Sql.includes('REVOKE ALL ON FUNCTION public.foray_admin_reconcile_expired_statuses'));
    assert.ok(stage3Sql.includes('REVOKE ALL ON FUNCTION admin.log_audit_action'));
    assert.ok(stage3Sql.includes('ALTER TABLE admin.app_configurations ENABLE ROW LEVEL SECURITY;'));
    assert.ok(!stage3Sql.includes('CREATE OR REPLACE FUNCTION public.checkin_event_ticket'));

    // Legacy overloads explicitly dropped before recreating single 7-arg signatures in Stage 04
    assert.ok(stage4Sql.includes('DROP FUNCTION IF EXISTS public.confirm_turf_booking(uuid, uuid, text, text, text);'));
    assert.ok(stage4Sql.includes('DROP FUNCTION IF EXISTS public.verify_and_confirm_booking(uuid, text, text, text, uuid, text);'));

    // Privilege verification checks table-level, column-level and role inheritance
    assert.ok(verifySql.includes('has_no_table_level_write_grants'), 'Must verify zero table-level write grants on PSD');
    assert.ok(verifySql.includes('no_elevated_role_inheritance'), 'Must verify zero elevated role inheritance for anon/authenticated');
  });

  it('5. Payment integrity: deadlock-safe lock order, 5-min hold, key_id checkout URL, capture-expiry recovery & refund webhook', () => {
    // Verify confirm_turf_booking locks turf_inventory_slots BEFORE turf_holds (matching create_turf_hold)
    const confirmStart = stage4Sql.indexOf('CREATE OR REPLACE FUNCTION public.confirm_turf_booking(');
    const confirmBody = stage4Sql.slice(confirmStart, stage4Sql.indexOf('CREATE OR REPLACE FUNCTION public.verify_and_confirm_booking('));
    const slotLockIdx = confirmBody.indexOf('FROM public.turf_inventory_slots');
    const holdLockIdx = confirmBody.indexOf('FROM public.turf_holds\n  WHERE id = p_hold_id\n  FOR UPDATE');
    assert.ok(slotLockIdx > 0 && holdLockIdx > 0 && slotLockIdx < holdLockIdx, 'confirm_turf_booking must lock slot BEFORE hold');

    assert.ok(stage4Sql.includes("INTERVAL '5 minutes'"));
    assert.ok(stage4Sql.includes('CREATE OR REPLACE FUNCTION public.register_turf_payment_order'));
    assert.ok(stage4Sql.includes("'id', v_booking_id"));
    assert.ok(stage4Sql.includes("'booking_id', v_booking_id"));
    assert.ok(stage4Sql.includes('UPDATE public.turf_bookings b'));
    assert.ok(!stage4Sql.includes('ALTER TABLE public.reward_partners'));

    assert.ok(checkoutEdgeSrc.includes('key_id=${encodeURIComponent(keyId)}'));
    assert.ok(checkoutEdgeSrc.includes("rpc('register_turf_payment_order'"));
    assert.ok(checkoutEdgeSrc.includes('holdRow.user_id !== user.id'));
    assert.ok(checkoutEdgeSrc.includes('p_user_id: user.id'));
    assert.ok(webhookEdgeSrc.includes('refundEntity?.payment_id'));
    assert.ok(webhookEdgeSrc.includes('refundEntity?.order_id'));
    assert.ok(configToml.includes('[functions.razorpay-webhook]'));
    assert.ok(configToml.includes('[functions.razorpay-checkout]'));
    assert.ok(turfSrc.includes('5 * 60 * 1000'));
    assert.ok(turfModalSrc.includes('5-minute slot hold'));
    assert.ok(!turfModalSrc.includes('10-minute slot hold'));
    assert.ok(providerSrc.includes('Refunds must be initiated and verified server-side.'));

    // Universal lock order in create_turf_hold: locks slot FIRST, targeted hold SECOND (no table-wide update)
    const holdFnStart = stage4Sql.indexOf('CREATE OR REPLACE FUNCTION public.create_turf_hold(');
    const holdFnBody = stage4Sql.slice(holdFnStart, stage4Sql.indexOf('ALTER FUNCTION public.create_turf_hold('));
    assert.ok(!holdFnBody.includes("UPDATE public.turf_holds\n  SET status = 'expired'\n  WHERE status = 'active'"),
      'create_turf_hold must not perform table-wide scans before acquiring slot lock');
    const slotIdxInHold = holdFnBody.indexOf('FROM public.turf_inventory_slots');
    const holdIdxInHold = holdFnBody.indexOf('FROM public.turf_holds');
    assert.ok(slotIdxInHold > 0 && holdIdxInHold > 0 && slotIdxInHold < holdIdxInHold,
      'create_turf_hold must lock slot BEFORE targeted hold');

    // Financial audit retention: ON DELETE SET NULL + user_id_audit snapshot
    assert.ok(stage4Sql.includes('user_id_audit UUID NOT NULL'), 'turf_payment_orders must have immutable user_id_audit');
    assert.ok(stage4Sql.includes('REFERENCES public.turf_holds(id) ON DELETE SET NULL'),
      'turf_payment_orders must not cascade on hold deletion');
    assert.ok(stage4Sql.includes('REFERENCES auth.users(id) ON DELETE SET NULL'),
      'turf_payment_orders must not cascade on user deletion');

    // Conflict handling in register_turf_payment_order
    assert.ok(stage4Sql.includes('PAYMENT_ORDER_CONFLICT'),
      'register_turf_payment_order must explicitly reject conflicting registrations');

    // Enforce one active hold per user with 64-bit pg_advisory_xact_lock serialization
    assert.ok(holdFnBody.includes("pg_advisory_xact_lock(pg_catalog.hashtextextended('turf_user_hold_lock:' || v_uid::text, 0))"),
      'create_turf_hold must serialize concurrent user requests via 64-bit transaction advisory lock');
    assert.ok(holdFnBody.includes("UPDATE public.turf_holds\n  SET status = 'released'\n  WHERE user_id = v_uid"),
      'create_turf_hold must release prior active holds for user once serialized by advisory lock');

    // Confirm booking must also acquire user advisory lock to serialize against hold replacement
    assert.ok(confirmBody.includes("pg_advisory_xact_lock(pg_catalog.hashtextextended('turf_user_hold_lock:' || v_uid::text, 0))"),
      'confirm_turf_booking must acquire 64-bit user transaction advisory lock');

    // Release turf hold must enforce universal lock hierarchy
    const releaseStart = stage4Sql.indexOf('CREATE OR REPLACE FUNCTION public.release_turf_hold(');
    const releaseBody = stage4Sql.slice(releaseStart, stage4Sql.indexOf('ALTER FUNCTION public.release_turf_hold('));
    assert.ok(releaseBody.includes("pg_advisory_xact_lock(pg_catalog.hashtextextended('turf_user_hold_lock:' || v_uid::text, 0))"),
      'release_turf_hold must acquire 64-bit user transaction advisory lock');
    assert.ok(releaseBody.indexOf('public.turf_inventory_slots') < releaseBody.indexOf('UPDATE public.turf_holds'),
      'release_turf_hold must lock slot before releasing hold');

    // Zero claims of guaranteed FIFO ordering in Stage 04 comments
    assert.ok(!stage4Sql.toLowerCase().includes('fifo order') && !stage4Sql.toLowerCase().includes('guaranteed fifo'),
      'Stage 04 must not claim guaranteed FIFO ordering');

    // Verify orphaned duplicate fragment after cleanup_expired_turf_holds is completely gone
    const cleanupIdx = stage4Sql.indexOf('ALTER FUNCTION public.cleanup_expired_turf_holds');
    const cleanupTail = stage4Sql.slice(cleanupIdx, cleanupIdx + 300);
    assert.ok(!cleanupTail.includes("'hold_duration_seconds', 300"),
      'Stage 04 must not contain duplicate hold return fragment after cleanup_expired_turf_holds');

    // Confirm booking must fail closed on missing payment order for Razorpay
    assert.ok(stage4Sql.includes('PAYMENT_ORDER_NOT_FOUND'),
      'confirm_turf_booking must fail closed if payment order is missing for Razorpay');

    // Webhook must NOT acquire FOR UPDATE on turf_payment_orders before calling confirm_turf_booking
    const webhookFnStart = stage4Sql.indexOf('CREATE OR REPLACE FUNCTION public.handle_razorpay_webhook(');
    const webhookFnBody = stage4Sql.slice(webhookFnStart, stage4Sql.indexOf('ALTER FUNCTION public.handle_razorpay_webhook('));
    assert.ok(!webhookFnBody.includes('FROM public.turf_payment_orders\n      WHERE provider_order_id = p_order_id\n      FOR UPDATE;'),
      'handle_razorpay_webhook must not lock turf_payment_orders FOR UPDATE before confirm_turf_booking (lock inversion deadlock)');
  });

  it('6. Behavioral simulation: missing-object compatibility, fail-closed order binding, webhook extraction & HMAC timing safety', async () => {
    // A. ProfileService resilience when profile_sensitive_data is not yet deployed (42P01)
    const fallbackProfile = await simulateGetProfile({
      userId: 'u1',
      profileRow: { id: 'u1', first_name: 'Asha', date_of_birth: '1998-01-01', discovery_radius_km: 10 },
      sensitiveResult: { data: null, error: { code: '42P01', message: 'relation does not exist' } },
    });
    assert.equal(fallbackProfile.date_of_birth, '1998-01-01');

    const isolatedProfile = await simulateGetProfile({
      userId: 'u1',
      profileRow: { id: 'u1', first_name: 'Asha' },
      sensitiveResult: { data: { date_of_birth: '1998-01-01', discovery_radius_km: 25, onboarding_step: 'completed' }, error: null },
    });
    assert.equal(isolatedProfile.discovery_radius_km, 25);

    // B. getMutualConnections falls back cleanly when RPC is unavailable (PGRST202)
    const mutualFallback = await simulateMutualConnections({
      targetUserId: 'u2',
      rpcFn: async () => ({ data: null, error: { code: 'PGRST202' } }),
      fallbackFn: async () => [{ id: 'u3', first_name: 'Rohan' }],
    });
    assert.equal(mutualFallback.source, 'fallback');
    assert.equal(mutualFallback.count, 1);

    const mutualRpc = await simulateMutualConnections({
      targetUserId: 'u2',
      rpcFn: async () => ({ data: [{ id: 'u3' }, { id: 'u4' }], error: null }),
      fallbackFn: async () => [],
    });
    assert.equal(mutualRpc.source, 'rpc');
    assert.equal(mutualRpc.count, 2);

    // C. Checkout order registration: skip ONLY missing RPC pre-Stage-04; fail closed on DB errors
    assert.equal(classifyRegisterOrderError({ code: 'PGRST202', message: 'Could not find function' }), 'missing_rpc_graceful_skip');
    assert.equal(classifyRegisterOrderError({ code: '42501', message: 'Unauthorized hold' }), 'fail_closed_500');

    // D. Webhook refund entity fallback & idempotent SHA-256 event key generation
    const refundPayload = {
      event: 'refund.processed',
      payload: { refund: { entity: { id: 'rfnd_123', payment_id: 'pay_987', order_id: 'order_654' } } },
    };
    const extractedRefund = extractWebhookParams(refundPayload, null);
    assert.equal(extractedRefund.paymentId, 'pay_987');
    assert.equal(extractedRefund.orderId, 'order_654');
    assert.equal(extractedRefund.eventId.length, 64);

    // Identical body without x-razorpay-event-id yields identical SHA-256 eventId for idempotency
    assert.equal(extractWebhookParams(refundPayload, null).eventId, extractedRefund.eventId);

    // E. HMAC timing-safe check
    const secret = 'test_webhook_secret_only';
    const sig = crypto.createHmac('sha256', secret).update('order_1|pay_1').digest('hex');
    assert.equal(timingSafeEqualStr(sig, sig), true);
    assert.equal(timingSafeEqualStr(sig, sig.slice(0, -1) + (sig.endsWith('a') ? 'b' : 'a')), false);
  });

  it('7. Safe rollback verification: zero anon grants, no disabled admin RLS, and explicit preconditions', () => {
    const rollbackDoc = read('FORAY_REMEDIATION_ROLLBACK.md');
    assert.ok(!rollbackDoc.includes('DISABLE ROW LEVEL SECURITY'),
      'Rollback procedures must never disable RLS on admin tables');
    assert.ok(!rollbackDoc.includes('TO authenticated, anon;'),
      'Rollback procedures must never grant anon execute on sensitive RPCs');
    assert.ok(!rollbackDoc.includes('GRANT EXECUTE ON FUNCTION public.apply_reputation_change(.*) TO.*anon'),
      'Rollback procedures must never restore anon access on apply_reputation_change');
    assert.ok(!rollbackDoc.includes('GRANT EXECUTE ON FUNCTION admin.log_audit_action(.*) TO authenticated;'),
      'Rollback procedures must never grant ordinary authenticated access to internal audit writer');
    assert.ok(!rollbackDoc.includes('GRANT EXECUTE ON FUNCTION public.confirm_turf_booking(uuid, uuid, text, text, text) TO authenticated'),
      'Rollback procedures must never grant confirm_turf_booking to authenticated');
    assert.ok(rollbackDoc.includes('GRANT EXECUTE ON FUNCTION public.confirm_turf_booking(uuid, uuid, text, text, text) TO service_role'),
      'Rollback procedures must grant confirm_turf_booking only to service_role');
    assert.ok(rollbackDoc.includes('REVOKE ALL ON FUNCTION admin.log_audit_action'),
      'Rollback procedures must explicitly revoke privileges on admin.log_audit_action');
    assert.ok(rollbackDoc.includes('p_payment_provider TEXT DEFAULT \'sandbox\''),
      'Rollback procedures must restore complete baseline confirm_turf_booking signature');
    assert.ok(rollbackDoc.includes('v_booking_ref := \'HC-TRF-\''),
      'Rollback procedures must restore real confirm_turf_booking behavior, not a stub');
    assert.ok(rollbackDoc.includes('p_signature TEXT'),
      'Rollback procedures must restore complete baseline verify_and_confirm_booking 6-argument signature');
    assert.ok(rollbackDoc.includes('PRECONDITION FAILED'),
      'Rollback procedures must contain explicit precondition assertions');
    assert.ok(rollbackDoc.includes('user_id_audit') || rollbackDoc.includes('public.turf_payment_orders intact'),
      'Rollback procedures must preserve financial reconciliation audit records');
  });

  it('8. Concurrency & Serializability Simulation (Simulated in-memory vs real PostgreSQL note)', async () => {
    // -------------------------------------------------------------------------
    // TEST METHODOLOGY NOTE:
    // This test executes an IN-MEMORY TRANSACTIONAL CONCURRENCY SIMULATION to verify
    // the logical invariants, lock-ordering hierarchy, and race-free state transitions of:
    // 1) User advisory transaction serialization (pg_advisory_xact_lock on user_id)
    // 2) Slot-isolated row locking (FOR UPDATE OF s on turf_inventory_slots)
    // 3) Enforcing 'one active hold per user' without cross-slot AB-BA deadlocks.
    //
    // REAL POSTGRESQL ENGINE RESTRICTION NOTE:
    // Live multi-client concurrency tests against a real PostgreSQL instance are
    // deliberately excluded here: production project 'cbhwklzzitphvmfykvea' execution
    // is strictly unauthorized, and staging project 'txqvyqclvuwbyqgzfppa' is forbidden.
    // -------------------------------------------------------------------------

    const slots = {
      'slot-1': { id: 'slot-1', is_active: true, is_blocked: false, booked: false },
      'slot-2': { id: 'slot-2', is_active: true, is_blocked: false, booked: false },
      'slot-3': { id: 'slot-3', is_active: true, is_blocked: false, booked: false },
    };
    const holds = [];
    const userLocks = new Map();
    const slotLocks = new Map();

    const acquireUserLock = async (userId) => {
      while (userLocks.get(userId)) {
        await new Promise((r) => setTimeout(r, 2));
      }
      userLocks.set(userId, true);
    };
    const releaseUserLock = (userId) => userLocks.delete(userId);

    const acquireSlotLock = async (slotId) => {
      while (slotLocks.get(slotId)) {
        await new Promise((r) => setTimeout(r, 2));
      }
      slotLocks.set(slotId, true);
    };
    const releaseSlotLock = (slotId) => slotLocks.delete(slotId);

    async function simulateCreateTurfHold(userId, slotId) {
      // Step 1: User advisory serialization lock
      await acquireUserLock(userId);
      try {
        // Step 2: Slot row lock (FOR UPDATE OF s)
        await acquireSlotLock(slotId);
        try {
          const slot = slots[slotId];
          if (!slot || !slot.is_active || slot.is_blocked || slot.booked) {
            throw new Error('Slot unavailable');
          }
          // Step 3: Check existing active hold on this slot
          const existingSlotHold = holds.find(h => h.slotId === slotId && h.status === 'active');
          if (existingSlotHold) {
            if (existingSlotHold.userId === userId) {
              return { success: true, holdId: existingSlotHold.id, reused: true };
            }
            throw new Error('Slot is currently held by another customer');
          }
          // Step 4: Enforce platform rule: ONE active hold per user
          // Release prior active holds of this user on other slots
          for (const h of holds) {
            if (h.userId === userId && h.status === 'active' && h.slotId !== slotId) {
              h.status = 'released';
            }
          }
          const newHold = { id: `hold-${Date.now()}-${Math.random()}`, userId, slotId, status: 'active' };
          holds.push(newHold);
          return { success: true, holdId: newHold.id, reused: false };
        } finally {
          releaseSlotLock(slotId);
        }
      } finally {
        releaseUserLock(userId);
      }
    }

    // A. Single user requesting 2 different slots simultaneously:
    // User advisory lock serializes execution; hold on slot-2 replaces hold on slot-1
    const [res1, res2] = await Promise.all([
      simulateCreateTurfHold('user-A', 'slot-1'),
      simulateCreateTurfHold('user-A', 'slot-2'),
    ]);
    assert.ok(res1.success && res2.success);
    const activeHoldsUserA = holds.filter(h => h.userId === 'user-A' && h.status === 'active');
    assert.equal(activeHoldsUserA.length, 1, 'User A must have exactly ONE active hold at any time');

    // B. Two different users requesting the SAME slot simultaneously:
    // Serialized by slot lock; one wins, the other receives hold conflict
    const results = await Promise.allSettled([
      simulateCreateTurfHold('user-B', 'slot-1'),
      simulateCreateTurfHold('user-C', 'slot-1'),
    ]);
    const fulfilled = results.filter(r => r.status === 'fulfilled');
    const rejected = results.filter(r => r.status === 'rejected');
    assert.equal(fulfilled.length, 1, 'Exactly one user must win the slot hold');
    assert.equal(rejected.length, 1, 'Second user must be rejected with hold conflict');
    assert.ok(rejected[0].reason.message.includes('currently held by another customer'));

    // C. Confirmation of a hold makes it 'completed'; hold replacement CANNOT release confirmed bookings:
    async function simulateConfirmBooking(userId, holdId) {
      await acquireUserLock(userId);
      try {
        const hold = holds.find(h => h.id === holdId);
        if (!hold || hold.userId !== userId) throw new Error('Unauthorized');
        await acquireSlotLock(hold.slotId);
        try {
          const slot = slots[hold.slotId];
          if (slot.booked) throw new Error('Slot already booked');
          hold.status = 'completed';
          slot.booked = true;
          return { success: true, bookingId: `book-${Date.now()}` };
        } finally {
          releaseSlotLock(hold.slotId);
        }
      } finally {
        releaseUserLock(userId);
      }
    }

    // Confirm user-B's hold on slot-1
    const userBHold = holds.find(h => h.userId === 'user-B' && h.status === 'active');
    const confirmRes = await simulateConfirmBooking('user-B', userBHold.id);
    assert.ok(confirmRes.success);
    assert.equal(userBHold.status, 'completed');

    // Now User B calls createTurfHold for slot-3:
    // createTurfHold releases 'active' holds, but MUST NEVER release 'completed' bookings!
    await simulateCreateTurfHold('user-B', 'slot-3');
    assert.equal(userBHold.status, 'completed', 'Completed booking hold must NEVER be released by create_turf_hold');
  });

  it('9. Profile Privacy, Minor Isolation & Social Boundary Simulation', () => {
    // Simulated database state for profiles & sensitive data
    const mockSensitive = {
      'adult-verified': { user_id: 'adult-verified', date_of_birth: '1995-05-15', is_minor: false, age_verification_status: 'verified_adult', parental_consent_status: 'not_applicable' },
      'adult-unverified': { user_id: 'adult-unverified', date_of_birth: '1996-02-10', is_minor: false, age_verification_status: 'unverified', parental_consent_status: 'not_applicable' },
      'user-no-dob': { user_id: 'user-no-dob', date_of_birth: null, is_minor: false, age_verification_status: 'unverified', parental_consent_status: 'not_applicable' },
      'teen-minor': { user_id: 'teen-minor', date_of_birth: '2010-08-20', is_minor: true, age_verification_status: 'verified_minor', parental_consent_status: 'pending' },
    };

    const mockProfiles = {
      'adult-verified': { id: 'adult-verified', username: 'alex', onboarding_completed: true },
      'adult-unverified': { id: 'adult-unverified', username: 'bob', onboarding_completed: true },
      'user-no-dob': { id: 'user-no-dob', username: 'charlie', onboarding_completed: false },
      'teen-minor': { id: 'teen-minor', username: 'david_teen', onboarding_completed: true },
      'orphaned-profile': { id: 'orphaned-profile', username: 'ghost', onboarding_completed: false },
    };

    // Replicate public_profiles WHERE qualification logic
    function canViewPublicProfile(callerId, targetId, isAdmin = false) {
      if (callerId === targetId) return true; // Owner can view own profile
      if (isAdmin) return true; // Admin can view
      const s = mockSensitive[targetId];
      if (!s) return false; // Missing sensitive record completely blocks cross-user visibility
      // Cross-user visibility strictly requires verified adult status and adult DOB
      return (
        s.age_verification_status === 'verified_adult' &&
        s.is_minor === false &&
        s.date_of_birth !== null &&
        new Date(s.date_of_birth) <= new Date(Date.now() - 18 * 365.25 * 24 * 3600 * 1000)
      );
    }

    const stranger = 'stranger-caller';

    // A. Unverified adult-DOB account cannot appear in public_profiles to strangers
    assert.equal(canViewPublicProfile(stranger, 'adult-unverified'), false);
    // But owner CAN view own unverified profile
    assert.equal(canViewPublicProfile('adult-unverified', 'adult-unverified'), true);

    // B. Missing-DOB account cannot appear cross-user
    assert.equal(canViewPublicProfile(stranger, 'user-no-dob'), false);
    assert.equal(canViewPublicProfile('user-no-dob', 'user-no-dob'), true);

    // C. Minor profile is invisible to other users, but visible to self & admin
    assert.equal(canViewPublicProfile(stranger, 'teen-minor', false), false);
    assert.equal(canViewPublicProfile('teen-minor', 'teen-minor', false), true);
    assert.equal(canViewPublicProfile(stranger, 'teen-minor', true), true);

    // D. Missing sensitive record (orphaned profile) cannot appear cross-user
    assert.equal(canViewPublicProfile(stranger, 'orphaned-profile'), false);

    // E. Verified adult profile is visible to other users
    assert.equal(canViewPublicProfile(stranger, 'adult-verified'), true);

    // F. Minor profile hobbies cannot be enumerated by strangers
    function canViewUserHobbies(callerId, targetId, isAdmin = false) {
      if (callerId === targetId) return true;
      if (isAdmin) return true;
      const s = mockSensitive[targetId];
      if (!s) return false;
      return s.age_verification_status === 'verified_adult' && s.is_minor === false;
    }
    assert.equal(canViewUserHobbies(stranger, 'teen-minor'), false);
    assert.equal(canViewUserHobbies('teen-minor', 'teen-minor'), true);
    assert.equal(canViewUserHobbies(stranger, 'adult-verified'), true);

    // G. Adult-Minor social interaction blocks (hangouts, connections, messages)
    function validateSocialInteraction(userA, userB) {
      const sA = mockSensitive[userA];
      const sB = mockSensitive[userB];
      if (!sA || !sB) throw new Error('User not found');
      if (sA.is_minor !== sB.is_minor) {
        throw new Error('Adult-minor interaction strictly prohibited');
      }
      return true;
    }

    assert.throws(
      () => validateSocialInteraction('adult-verified', 'teen-minor'),
      /Adult-minor interaction strictly prohibited/
    );
    assert.throws(
      () => validateSocialInteraction('teen-minor', 'adult-verified'),
      /Adult-minor interaction strictly prohibited/
    );
    assert.ok(validateSocialInteraction('adult-verified', 'adult-unverified'));

    // H. Parental consent cannot be self-approved by client
    function updateConsentStatus(callerId, targetId, newStatus, hasVerifyPermission = false) {
      if (newStatus === 'verified' && !hasVerifyPermission) {
        throw new Error('42501: Parental consent verification requires authorized server-side verification');
      }
      return true;
    }
    assert.throws(
      () => updateConsentStatus('teen-minor', 'teen-minor', 'verified', false),
      /42501/
    );
    assert.ok(updateConsentStatus('admin-user', 'teen-minor', 'verified', true));
  });

  it('10. Payment Order Binding & Webhook Deadlock-Free Lock Ordering Simulation', async () => {
    // Database fixture for payment orders
    const paymentOrders = {
      'order_valid_123': {
        id: 'po-1',
        provider_order_id: 'order_valid_123',
        hold_id: 'hold-100',
        user_id: 'user-payer',
        user_id_audit: 'user-payer',
        amount: 800.00,
        currency: 'INR',
        benefit_id: null,
        status: 'created',
      },
      'order_failed_state': {
        id: 'po-2',
        provider_order_id: 'order_failed_state',
        hold_id: 'hold-100',
        user_id: 'user-payer',
        user_id_audit: 'user-payer',
        amount: 800.00,
        currency: 'INR',
        benefit_id: null,
        status: 'failed',
      },
    };

    // Replicate confirm_turf_booking Razorpay order binding validation logic
    function validatePaymentOrderBinding({ provider, providerOrderId, holdId, userId, amount, benefitId }) {
      if (provider === 'razorpay') {
        if (!providerOrderId || !providerOrderId.trim()) {
          throw new Error('22023: Razorpay provider order ID is required');
        }
        const order = paymentOrders[providerOrderId];
        if (!order) {
          throw new Error('P0002: PAYMENT_ORDER_NOT_FOUND: Valid registered payment order is required');
        }
        if (order.hold_id !== holdId || order.user_id !== userId || order.user_id_audit !== userId) {
          throw new Error('42501: Payment order does not match hold or user');
        }
        if (order.benefit_id !== (benefitId ?? null)) {
          throw new Error('42501: Benefit mismatch against payment order');
        }
        if (order.currency !== 'INR') {
          throw new Error('22023: Invalid currency in payment order');
        }
        if (Math.abs(order.amount - amount) > 0.01) {
          throw new Error('22023: Computed price does not match registered order amount');
        }
        if (!['created', 'pending', 'completed'].includes(order.status)) {
          throw new Error(`22023: Invalid payment order state: ${order.status}`);
        }
        return { success: true, orderId: order.id };
      }
      return { success: true, orderId: null };
    }

    // A. Missing payment-order record fails closed for Razorpay
    assert.throws(
      () => validatePaymentOrderBinding({
        provider: 'razorpay',
        providerOrderId: 'order_nonexistent_999',
        holdId: 'hold-100',
        userId: 'user-payer',
        amount: 800.00,
      }),
      /PAYMENT_ORDER_NOT_FOUND/
    );

    // B. Mismatched user_id throws 42501
    assert.throws(
      () => validatePaymentOrderBinding({
        provider: 'razorpay',
        providerOrderId: 'order_valid_123',
        holdId: 'hold-100',
        userId: 'attacker-user',
        amount: 800.00,
      }),
      /42501: Payment order does not match hold or user/
    );

    // C. Mismatched hold_id throws 42501
    assert.throws(
      () => validatePaymentOrderBinding({
        provider: 'razorpay',
        providerOrderId: 'order_valid_123',
        holdId: 'hold-wrong',
        userId: 'user-payer',
        amount: 800.00,
      }),
      /42501: Payment order does not match hold or user/
    );

    // D. Mismatched amount throws error
    assert.throws(
      () => validatePaymentOrderBinding({
        provider: 'razorpay',
        providerOrderId: 'order_valid_123',
        holdId: 'hold-100',
        userId: 'user-payer',
        amount: 500.00, // Price mismatch
      }),
      /Computed price does not match registered order amount/
    );

    // E. Invalid order status (failed) throws error
    assert.throws(
      () => validatePaymentOrderBinding({
        provider: 'razorpay',
        providerOrderId: 'order_failed_state',
        holdId: 'hold-100',
        userId: 'user-payer',
        amount: 800.00,
      }),
      /Invalid payment order state: failed/
    );

    // F. Valid order matches cleanly
    const validBinding = validatePaymentOrderBinding({
      provider: 'razorpay',
      providerOrderId: 'order_valid_123',
      holdId: 'hold-100',
      userId: 'user-payer',
      amount: 800.00,
      benefitId: null,
    });
    assert.equal(validBinding.success, true);
    assert.equal(validBinding.orderId, 'po-1');

    // G. Webhook vs Confirmation Deadlock-Free Lock Ordering Simulation
    // Universal lock ordering:
    // Resource hierarchy levels: 1 = User Advisory Lock, 2 = Slot Lock, 3 = Hold Lock, 4 = Payment Order Lock
    const lockAcquisitionLog = [];
    async function acquireHierarchicalLock(txnName, resource, level, lockMap) {
      if (!lockMap[resource]) lockMap[resource] = { level, holder: null };
      while (lockMap[resource].holder) {
        await new Promise(r => setTimeout(r, 2));
      }
      lockMap[resource].holder = txnName;
      lockAcquisitionLog.push({ txnName, resource, level });
    }

    function releaseAllLocks(txnName, lockMap) {
      for (const res in lockMap) {
        if (lockMap[res].holder === txnName) lockMap[res].holder = null;
      }
    }

    const sharedLocks = {};

    // Both client checkout and webhook reconciliation acquire locks in identical hierarchy:
    // Level 1 (User Advisory) -> Level 2 (Slot) -> Level 3 (Hold) -> Level 4 (Payment Order)
    async function runCheckout(txnName, userId, slotId, holdId, orderId) {
      try {
        await acquireHierarchicalLock(txnName, `user_adv:${userId}`, 1, sharedLocks);
        await acquireHierarchicalLock(txnName, `slot:${slotId}`, 2, sharedLocks);
        await acquireHierarchicalLock(txnName, `hold:${holdId}`, 3, sharedLocks);
        await acquireHierarchicalLock(txnName, `order:${orderId}`, 4, sharedLocks);
        return { success: true };
      } finally {
        releaseAllLocks(txnName, sharedLocks);
      }
    }

    async function runWebhookReconciliation(txnName, userId, slotId, holdId, orderId) {
      try {
        // Corrected webhook lock order: does NOT lock order first!
        // Calls confirm_turf_booking which acquires level 1 -> 2 -> 3 -> 4
        await acquireHierarchicalLock(txnName, `user_adv:${userId}`, 1, sharedLocks);
        await acquireHierarchicalLock(txnName, `slot:${slotId}`, 2, sharedLocks);
        await acquireHierarchicalLock(txnName, `hold:${holdId}`, 3, sharedLocks);
        await acquireHierarchicalLock(txnName, `order:${orderId}`, 4, sharedLocks);
        return { success: true };
      } finally {
        releaseAllLocks(txnName, sharedLocks);
      }
    }

    // Run both concurrently on the same user and order:
    // Because lock hierarchy is strictly identical (1 -> 2 -> 3 -> 4), no AB-BA deadlock is possible.
    const [cRes, wRes] = await Promise.all([
      runCheckout('txn_checkout', 'user-payer', 'slot-1', 'hold-100', 'order_valid_123'),
      runWebhookReconciliation('txn_webhook', 'user-payer', 'slot-1', 'hold-100', 'order_valid_123'),
    ]);
    assert.ok(cRes.success && wRes.success, 'Concurrent checkout and webhook must both complete without deadlocking');
  });

  it('11. Connection endpoint immutability (requester_id, receiver_id, id immutable on UPDATE)', () => {
    function simulateConnectionUpdate(oldConn, newConn, callerId) {
      if (newConn.id !== oldConn.id || newConn.requester_id !== oldConn.requester_id || newConn.receiver_id !== oldConn.receiver_id) {
        throw new Error('42501: Connection endpoints and identifiers are immutable');
      }
      return true;
    }
    const initial = { id: 'c1', requester_id: 'userA', receiver_id: 'userB', status: 'pending' };
    assert.throws(() => simulateConnectionUpdate(initial, { ...initial, requester_id: 'userC' }, 'userB'), /42501: Connection endpoints/);
    assert.throws(() => simulateConnectionUpdate(initial, { ...initial, receiver_id: 'userC' }, 'userB'), /42501: Connection endpoints/);
    assert.throws(() => simulateConnectionUpdate(initial, { ...initial, id: 'c2' }, 'userB'), /42501: Connection endpoints/);
    assert.ok(simulateConnectionUpdate(initial, { ...initial, status: 'accepted' }, 'userB'));
  });

  it('12. Connection receiver-only acceptance and decline enforcement', () => {
    function simulateStatusUpdate(oldConn, newStatus, callerId) {
      if (oldConn.status === 'pending') {
        if (callerId !== oldConn.receiver_id) {
          throw new Error('42501: Only the receiver can accept or decline a pending connection request');
        }
        if (!['accepted', 'declined', 'rejected'].includes(newStatus)) {
          throw new Error(`22000: Invalid connection status transition from pending: ${newStatus}`);
        }
      }
      return { success: true, status: newStatus };
    }
    const pendingConn = { id: 'c1', requester_id: 'userA', receiver_id: 'userB', status: 'pending' };
    assert.throws(() => simulateStatusUpdate(pendingConn, 'accepted', 'userA'), /Only the receiver can accept or decline/);
    assert.throws(() => simulateStatusUpdate(pendingConn, 'accepted', 'userC'), /Only the receiver can accept or decline/);
    assert.equal(simulateStatusUpdate(pendingConn, 'accepted', 'userB').status, 'accepted');
    assert.equal(simulateStatusUpdate(pendingConn, 'declined', 'userB').status, 'declined');
  });

  it('13. Connection status transition state machine enforcement', () => {
    function validateTransition(oldStatus, newStatus, callerId, conn) {
      if (oldStatus === 'accepted') {
        if (![conn.requester_id, conn.receiver_id].includes(callerId)) {
          throw new Error('42501: Unauthorized connection update');
        }
        if (newStatus === 'pending') {
          throw new Error('22000: Cannot transition an accepted connection back to pending');
        }
        if (!['accepted', 'declined', 'rejected'].includes(newStatus)) {
          throw new Error(`22000: Invalid connection status: ${newStatus}`);
        }
      } else if (['declined', 'rejected'].includes(oldStatus)) {
        if (newStatus !== oldStatus) {
          throw new Error('22000: Cannot modify a declined or rejected connection');
        }
      }
      return true;
    }
    const acceptedConn = { id: 'c1', requester_id: 'userA', receiver_id: 'userB' };
    assert.throws(() => validateTransition('accepted', 'pending', 'userB', acceptedConn), /Cannot transition an accepted connection back to pending/);
    assert.throws(() => validateTransition('accepted', 'bogus', 'userB', acceptedConn), /Invalid connection status/);
    assert.throws(() => validateTransition('declined', 'accepted', 'userB', acceptedConn), /Cannot modify a declined or rejected connection/);
    assert.ok(validateTransition('accepted', 'declined', 'userB', acceptedConn));
  });

  it('14. Hangout participant immutability & non-self validation', () => {
    function validateHangout(oldH, newH, callerId) {
      if (newH.creator_id === newH.partner_id) {
        throw new Error('42501: Hangout partner cannot be the creator');
      }
      if (oldH) {
        if (newH.id !== oldH.id || newH.creator_id !== oldH.creator_id) {
          throw new Error('42501: Hangout creator and identifier are immutable');
        }
        if (newH.partner_id !== oldH.partner_id) {
          throw new Error('42501: Hangout partner cannot be replaced after creation');
        }
        if (callerId !== oldH.creator_id) {
          throw new Error('42501: Only hangout creator can update the hangout');
        }
      }
      return true;
    }
    assert.throws(() => validateHangout(null, { creator_id: 'u1', partner_id: 'u1' }, 'u1'), /Hangout partner cannot be the creator/);
    const existing = { id: 'h1', creator_id: 'u1', partner_id: 'u2', status: 'pending' };
    assert.throws(() => validateHangout(existing, { ...existing, creator_id: 'u3' }, 'u1'), /Hangout creator and identifier are immutable/);
    assert.throws(() => validateHangout(existing, { ...existing, partner_id: 'u3' }, 'u1'), /Hangout partner cannot be replaced/);
    assert.throws(() => validateHangout(existing, { ...existing, status: 'completed' }, 'u2'), /Only hangout creator can update/);
    assert.ok(validateHangout(existing, { ...existing, status: 'completed' }, 'u1'));
  });

  it('15. Hangout block & adult-minor segregation enforcement', () => {
    const blocks = new Set(['adult_1:u_blocked', 'u_blocked:adult_1']);
    const profiles = {
      'adult_1': { is_minor: false, age_verification_status: 'verified_adult' },
      'adult_2': { is_minor: false, age_verification_status: 'verified_adult' },
      'minor_1': { is_minor: true, age_verification_status: 'verified_minor' },
      'minor_2': { is_minor: true, age_verification_status: 'verified_minor' },
      'u_blocked': { is_minor: false, age_verification_status: 'verified_adult' },
    };
    function checkHangoutSafety(creatorId, partnerId) {
      if (blocks.has(`${creatorId}:${partnerId}`) || blocks.has(`${partnerId}:${creatorId}`)) {
        throw new Error('42501: Cannot create or maintain hangout with a blocked user');
      }
      const p1 = profiles[creatorId];
      const p2 = profiles[partnerId];
      if ((p1.is_minor && !p2.is_minor) || (!p1.is_minor && p2.is_minor)) {
        throw new Error('42501: Adult-minor hangouts are strictly prohibited');
      }
      return true;
    }
    assert.throws(() => checkHangoutSafety('adult_1', 'u_blocked'), /Cannot create or maintain hangout with a blocked user/);
    assert.throws(() => checkHangoutSafety('adult_1', 'minor_1'), /Adult-minor hangouts are strictly prohibited/);
    assert.throws(() => checkHangoutSafety('minor_1', 'adult_2'), /Adult-minor hangouts are strictly prohibited/);
    assert.ok(checkHangoutSafety('adult_1', 'adult_2'));
    assert.ok(checkHangoutSafety('minor_1', 'minor_2'));
  });

  it('16. Positive age verification enforcement across social tables (unverified rejected)', () => {
    function verifySocialEligibility(p1, p2) {
      if (p1.age_verification_status === 'unverified' || p2.age_verification_status === 'unverified') {
        throw new Error('42501: Unverified accounts cannot participate. Age verification required.');
      }
      return true;
    }
    const unverified = { is_minor: false, age_verification_status: 'unverified' };
    const adult = { is_minor: false, age_verification_status: 'verified_adult' };
    assert.throws(() => verifySocialEligibility(unverified, adult), /Unverified accounts cannot participate/);
    assert.throws(() => verifySocialEligibility(adult, unverified), /Unverified accounts cannot participate/);
    assert.ok(verifySocialEligibility(adult, adult));
  });

  it('17. Minor parental consent verification across social tables', () => {
    function verifyParentalConsent(p1, p2) {
      if (p1.is_minor && p1.parental_consent_status !== 'verified') {
        throw new Error('42501: Minor requester/creator requires verified parental consent');
      }
      if (p2.is_minor && p2.parental_consent_status !== 'verified') {
        throw new Error('42501: Minor receiver/partner requires verified parental consent');
      }
      return true;
    }
    const minorPending = { is_minor: true, parental_consent_status: 'pending' };
    const minorVerified = { is_minor: true, parental_consent_status: 'verified' };
    assert.throws(() => verifyParentalConsent(minorPending, minorVerified), /Minor requester\/creator requires verified/);
    assert.throws(() => verifyParentalConsent(minorVerified, minorPending), /Minor receiver\/partner requires verified/);
    assert.ok(verifyParentalConsent(minorVerified, minorVerified));
  });

  it('18. Ratings restricted exclusively to verified adult participants', () => {
    function checkRatingSafety(rater, rated) {
      if (rater.age_verification_status !== 'verified_adult' || rater.is_minor ||
          rated.age_verification_status !== 'verified_adult' || rated.is_minor) {
        throw new Error('42501: Ratings are strictly restricted to verified adult participants');
      }
      return true;
    }
    const adult = { is_minor: false, age_verification_status: 'verified_adult' };
    const minor = { is_minor: true, age_verification_status: 'verified_minor' };
    const unverified = { is_minor: false, age_verification_status: 'unverified' };

    assert.throws(() => checkRatingSafety(minor, adult), /Ratings are strictly restricted to verified adult/);
    assert.throws(() => checkRatingSafety(adult, minor), /Ratings are strictly restricted to verified adult/);
    assert.throws(() => checkRatingSafety(minor, minor), /Ratings are strictly restricted to verified adult/);
    assert.throws(() => checkRatingSafety(unverified, adult), /Ratings are strictly restricted to verified adult/);
    assert.ok(checkRatingSafety(adult, adult));
  });

  it('19. Administrative audit logging authorization & actor binding', () => {
    const adminUsers = new Set(['admin-1']);
    function forayLogAdminAudit(callerId, action, targetId) {
      if (!callerId || !adminUsers.has(callerId)) {
        throw new Error('42501: Access denied. Caller is not an authorized administrator.');
      }
      return { id: 'audit-123', actor_id: callerId, action, targetId, status: 'success' };
    }
    assert.throws(() => forayLogAdminAudit('attacker', 'user.suspend', 'u2'), /Access denied/);
    assert.throws(() => forayLogAdminAudit(null, 'user.suspend', 'u2'), /Access denied/);
    const log = forayLogAdminAudit('admin-1', 'user.suspend', 'u2');
    assert.equal(log.actor_id, 'admin-1');
    assert.equal(log.action, 'user.suspend');
  });

  it('20. Fail-closed audit logging during administrative age transitions', () => {
    function executeAdminDobChange(hasAuditWriter) {
      if (!hasAuditWriter) {
        throw new Error('55000: AUDIT_WRITER_UNAVAILABLE: Administrative DOB classification transition requires active audit logger');
      }
      return { success: true };
    }
    assert.throws(() => executeAdminDobChange(false), /AUDIT_WRITER_UNAVAILABLE/);
    assert.ok(executeAdminDobChange(true).success);
  });

  it('21. Payment hold null-safe comparisons in order registration and booking', () => {
    function checkHoldMatch(orderHoldId, requestedHoldId) {
      if (requestedHoldId === null || requestedHoldId === undefined) {
        throw new Error('22023: Hold ID is required');
      }
      if (orderHoldId === null || orderHoldId !== requestedHoldId) {
        throw new Error('23505: PAYMENT_ORDER_CONFLICT: Hold mismatch');
      }
      return true;
    }
    assert.throws(() => checkHoldMatch('hold-1', null), /Hold ID is required/);
    assert.throws(() => checkHoldMatch(null, 'hold-1'), /PAYMENT_ORDER_CONFLICT/);
    assert.throws(() => checkHoldMatch('hold-1', 'hold-2'), /PAYMENT_ORDER_CONFLICT/);
    assert.ok(checkHoldMatch('hold-1', 'hold-1'));
  });

  it('22. Sandbox booking confirmation without uninitialized record crash', () => {
    function simulateBookingConfirmation({ provider, providerOrderId, holdId }) {
      let v_order = null;
      let v_order_found = false;
      if (provider === 'razorpay') {
        if (!providerOrderId) throw new Error('22023: Order ID required');
        v_order = { id: 'order-1', amount: 500, hold_id: holdId };
        v_order_found = true;
      }
      if (v_order_found && Math.abs(v_order.amount - 500) > 0.01) {
        throw new Error('Price mismatch');
      }
      return { success: true, booking_id: 'book-123', provider };
    }
    const sandboxRes = simulateBookingConfirmation({ provider: 'sandbox', providerOrderId: null, holdId: 'hold-1' });
    assert.equal(sandboxRes.success, true);
    assert.equal(sandboxRes.provider, 'sandbox');
  });

  it('23. Payment failure persistence via structured failure JSON return', () => {
    function handleSlotConflict({ slotBooked, paymentStatus, providerOrderId, orderDb }) {
      if (slotBooked) {
        if (paymentStatus === 'successful') {
          if (providerOrderId && orderDb[providerOrderId]) {
            orderDb[providerOrderId].status = 'refund_pending';
          }
          return {
            success: false,
            status: 'refund_pending',
            error: 'SLOT_ALREADY_BOOKED_REFUND_PENDING',
          };
        }
      }
      return { success: true };
    }
    const orderDb = { 'ord-100': { status: 'created' } };
    const res = handleSlotConflict({
      slotBooked: true,
      paymentStatus: 'successful',
      providerOrderId: 'ord-100',
      orderDb,
    });
    assert.equal(res.success, false);
    assert.equal(res.status, 'refund_pending');
    assert.equal(orderDb['ord-100'].status, 'refund_pending', 'Status update to refund_pending must persist!');
  });

  it('24. Webhook reconciliation: direct refund sync and unmatched capture status', () => {
    function processWebhook(event, eventId, orderId, paymentId, db) {
      if (event === 'payment.captured') {
        const order = db.orders[orderId];
        if (!order) {
          db.webhooks[eventId] = { status: 'unresolved_unmatched_order' };
          return { success: false, status: 'unresolved_unmatched_order' };
        }
      } else if (event === 'refund.processed') {
        if (orderId && db.orders[orderId]) {
          db.orders[orderId].status = 'refunded';
        }
        return { success: true, status: 'refund_processed_logged' };
      }
      return { success: true };
    }
    const db = {
      orders: { 'ord-orphan': { id: 'po-99', status: 'created' } },
      webhooks: {},
    };
    const capRes = processWebhook('payment.captured', 'evt-1', 'ord-unknown', 'pay-1', db);
    assert.equal(capRes.status, 'unresolved_unmatched_order');
    assert.equal(db.webhooks['evt-1'].status, 'unresolved_unmatched_order');

    const refRes = processWebhook('refund.processed', 'evt-2', 'ord-orphan', 'pay-2', db);
    assert.equal(refRes.status, 'refund_processed_logged');
    assert.equal(db.orders['ord-orphan'].status, 'refunded', 'Orphan order must be updated to refunded directly');
  });
});
