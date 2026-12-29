/**
 * FORAY Controlled Load & Stress Test Suite (k6 Template)
 *
 * SAFETY GUARD:
 * Refuses to execute against FORAY production (cbhwklzzitphvmfykvea) or
 * forbidden staging (txqvyqclvuwbyqgzfppa). Supply an isolated synthetic
 * load-testing Supabase URL via LOAD_TEST_SUPABASE_URL before running.
 *
 * Usage:
 *   k6 run -e LOAD_TEST_SUPABASE_URL=https://your-isolated-loadtest.supabase.co \
 *          -e LOAD_TEST_ANON_KEY=... \
 *          -e TEST_USER_JWT=... \
 *          scripts/load-test-k6-template.js
 */

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';

const BASE_URL = __ENV.LOAD_TEST_SUPABASE_URL || '';
const ANON_KEY = __ENV.LOAD_TEST_ANON_KEY || '';
const USER_JWT = __ENV.TEST_USER_JWT || '';

if (
  !BASE_URL ||
  BASE_URL.includes('cbhwklzzitphvmfykvea') ||
  BASE_URL.includes('txqvyqclvuwbyqgzfppa')
) {
  throw new Error(
    '[FORAY Load Test] Refusing to run against production or staging. Set LOAD_TEST_SUPABASE_URL to an isolated load-test environment.'
  );
}

const discoveryLatency = new Trend('foray_discovery_duration');
const chatReadLatency = new Trend('foray_chat_read_duration');
const errorRate = new Rate('foray_errors');

export const options = {
  stages: [
    { duration: '1m', target: 50 },   // Ramp to 50 concurrent VUs
    { duration: '3m', target: 250 },  // Stage 1 Beta concurrency (~10k MAU peak)
    { duration: '3m', target: 1000 }, // Stress ramp toward Stage 2/3 gateway validation
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500', 'p(99)<1200'],
    foray_discovery_duration: ['p(95)<450'],
    foray_chat_read_duration: ['p(95)<300'],
    foray_errors: ['rate<0.01'],
  },
};

function authHeaders() {
  return {
    apikey: ANON_KEY,
    Authorization: `Bearer ${USER_JWT}`,
    'Content-Type': 'application/json',
  };
}

export default function () {
  const headers = authHeaders();

  group('1. Profile Loading & Config', () => {
    const res = http.post(
      `${BASE_URL}/rest/v1/rpc/foray_get_active_app_config`,
      JSON.stringify({ p_scope: 'home_screen', p_environment: 'production', p_app_version: '1.0.0' }),
      { headers }
    );
    const ok = check(res, { 'config 200': (r) => r.status === 200 });
    errorRate.add(!ok);
  });

  group('2. Discover Activities (Paginated)', () => {
    const res = http.get(
      `${BASE_URL}/rest/v1/activities?select=id,title,scheduled_at,end_at,location_name,max_participants,status&status=eq.open&order=scheduled_at.asc&limit=20`,
      { headers }
    );
    discoveryLatency.add(res.timings.duration);
    const ok = check(res, { 'activities 200': (r) => r.status === 200 });
    errorRate.add(!ok);
  });

  group('3. Discover Communities', () => {
    const res = http.get(
      `${BASE_URL}/rest/v1/communities?select=id,name,handle,category,member_count,avatar_url&visibility=eq.public&limit=20`,
      { headers }
    );
    const ok = check(res, { 'communities 200': (r) => r.status === 200 });
    errorRate.add(!ok);
  });

  group('4. Chat Inbox Read (Latest Messages)', () => {
    const res = http.get(
      `${BASE_URL}/rest/v1/messages?select=id,connection_id,sender_id,content,created_at&order=created_at.desc&limit=50`,
      { headers }
    );
    chatReadLatency.add(res.timings.duration);
    const ok = check(res, { 'messages 200': (r) => r.status === 200 });
    errorRate.add(!ok);
  });

  group('5. Notifications Feed', () => {
    const res = http.get(
      `${BASE_URL}/rest/v1/notifications?select=id,type,is_read,created_at&order=created_at.desc&limit=20`,
      { headers }
    );
    const ok = check(res, { 'notifications 200': (r) => r.status === 200 });
    errorRate.add(!ok);
  });

  sleep(1);
}
