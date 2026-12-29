# FORAY Production Hardening, Teen Safety & Million-User Scalability Plan

> **Production Project Only**: `cbhwklzzitphvmfykvea` (Staging `txqvyqclvuwbyqgzfppa` strictly excluded).  
> **Note**: Database/RLS SQL changes in `docs/PROPOSED_DB_SECURITY_REMEDIATIONS.sql` are **unexecuted** proposals awaiting explicit authorization.

---

## 1. Prioritized Vulnerability Register

| ID | Severity | Domain | Issue Summary & Evidence | Current Remediation Status |
|---|---|---|---|---|
| **SEC-01** | **CRITICAL** | Database / RLS | `20261103000000` reverted `public.profiles` `SELECT` back to `onboarding_completed = true OR auth.uid() = id`, exposing `date_of_birth` & suspension fields across authenticated users (`production_schema_raw.sql:15667`). | Proposed SQL in `docs/PROPOSED_DB_SECURITY_REMEDIATIONS.sql` (requires DB approval). |
| **SEC-02** | **CRITICAL** | Database / RLS | Baseline `production_schema_raw.sql` retains permissive `USING (true)` / `WITH CHECK (true)` + `GRANT ALL TO anon` on `messages`, `connections`, `notifications`, `ratings`, `user_hobbies`, `hangouts`. | Proposed SQL in `docs/PROPOSED_DB_SECURITY_REMEDIATIONS.sql` (requires DB approval). |
| **SEC-03** | **CRITICAL** | Payments / Edge | `verify_payment` in `supabase/functions/razorpay-checkout/index.ts` verifies HMAC without server-side `order_id <-> hold_id <-> user_id <-> amount` DB binding, and `verify_and_confirm_booking` calls `confirm_turf_booking` where `auth.uid()` is `NULL` under `service_role`. | Edge Function hardened with constant-time compare + `p_user_id`; SQL binding requires DB approval. |
| **SEC-04** | **CRITICAL** | RPC Authorization | `admin_verify_partner`, `apply_reputation_change`, `resolve_absence_dispute`, `resolve_organizer_report`, and `checkin_event_ticket` lack caller identity/role checks (`auth.uid()` / `admin.has_permission`). | Proposed SQL `REVOKE`/role-checks documented (requires DB approval). |
| **SEC-05** | **CRITICAL** | Realtime / Scale | `SyncService.initRealtime` subscribed globally without user filters (`activities`, `activity_participants`, `turf_bookings`, `communities`, `community_members`, `connections`), triggering cross-user fan-out storms and full-screen reloads. | **FIXED** in `src/services/sync.service.ts` (scoped to `user_id=eq.${userId}`, capped exponential backoff, 15s background threshold). |
| **SEC-06** | **CRITICAL** | Messaging / Bug | `ChatListScreen.tsx` filtered on `c.partner_id` when `ConnectionService.getAcceptedConnections` returned flattened `{ ...partner, connection_id }`, dropping 1:1 DMs and streaming unbounded `messages` rows. | **FIXED** in `src/screens/chat/ChatListScreen.tsx` + `src/services/chat.service.ts` & `activity.service.ts` latest-100 `desc`+`reverse` ordering. |
| **SEC-07** | **HIGH** | Edge Functions | Reflected XSS & client-trusted query params in `razorpay-checkout` `GET` checkout HTML; non-timing-safe `===` secret/HMAC compares across all 3 Edge Functions; random fallback event ID in `razorpay-webhook`; missing `[functions.razorpay-webhook] verify_jwt = false` in `config.toml`. | **FIXED** locally in `supabase/functions/*` (constant-time compare, HTML/JSON escaping, `x-razorpay-event-id` + SHA-256 fallback). Edge deploy requires approval. |
| **SEC-08** | **HIGH** | Payments & Holds | Turf booking hold was 10 min instead of 5 min; `getPaymentProvider(forceSandbox)` could run sandbox in release; `RazorpayPaymentProvider.refundPayment` returned fake client refund success; `.env` uses `rzp_test_*`. | **FIXED** client 5-min hold, `__DEV__`-only sandbox, fail-closed refund; server SQL hold (`5 minutes`), Route split transfers, and live Razorpay key require authorization/infra. |
| **SEC-09** | **HIGH** | Privacy & Location | Raw GPS `route_summary` written to `tracked_activities` with `privacy_redacted_route` unused; `AuthService.deleteAccount()` cleaned `@hobbycircle` instead of `@hobbicircle` (leaving GPS history) and failed on `storage.objects` SQL delete in `delete_user_account()`; no 30-day soft-delete grace period yet. | **FIXED** client `@hobbicircle` + `'posts'` storage cleanup in `auth.service.ts` & persisted privacy toggles in `SettingsModal.tsx`; `delete_user_account()` SQL trigger & 30-day grace state require DB approval. |
| **SEC-10** | **HIGH** | Teen Safety (13+) | Current DB enforces `18+` (`check_age_18_plus`) with no parental consent, minor-safe profile/discovery gates, or anti-adult-minor DM triggers; also `SignUpScreen` & `EditProfileModal` permit missing/free-text DOB paths. | Documented product & schema migration required before enabling 13–17 accounts. |
| **SEC-11** | **HIGH** | Admin Control Center | Admin pages called `requireAdminContext()` without granular `users.read`/`content.read`/`growth.read`/`admin.read`; `reactivateUserAction` checked `users.suspend`; `foray_admin_reconcile_expired_statuses` callable anonymously; missing `SET search_path` & RLS on `admin.app_configurations`. | **FIXED** page guards (`requireAdminPermission`), open-redirect validation in `admin/src/app/login/page.tsx`, error scrubbing, and `users.reactivate`. SQL RPCs require DB approval. |
| **SEC-12** | **HIGH** | Secrets & Build | Plaintext `WEBHOOK_SECRET` in `production_schema_raw.sql` / `assemble_baseline.py`; `.env` absent from `.gitignore`; `android:allowBackup="true"` allowed ADB token extraction; `AsyncStorage` stores unencrypted JWTs (`expo-secure-store` absent); Android R8/ProGuard off. | **FIXED** `.gitignore` (`.env`, backups) & `android:allowBackup="false"`; secret rotation, Encrypted Storage/SecureStore install, and ProGuard testing require coordinated rollout. |
| **SEC-13** | **HIGH** | Mass Assignment & Storage | Client services spread unvalidated objects into `.upsert`/`.update` (`profiles`, `communities`, `activities`); `exportApplicants` checked permission after reading PII; community/activity uploads to `avatars/communities/...` & `avatars/activities/...` conflict with first-segment UID storage RLS. | **FIXED** field whitelisting (`ProfileService`, `CommunityService`, `ActivityService`), fail-first export auth (`ProfessionalService`), user-safe error mapping; storage RLS & `posts` policies require DB approval. |

---

## 2. Million-User Scalability Capacity & Architecture Model

Distinguishing user counts prevents fatal under-provisioning:

| Growth Stage | Registered Users | MAU (30-Day) | DAU (20–30% MAU) | Peak Concurrent (8–12% DAU online at once) | Est. Peak API RPS (REST + RPC) | Peak Concurrent WebSockets | Infrastructure Required |
|---|---:|---:|---:|---:|---:|---:|---|
| **Stage 1 (Launch / Beta)** | 10,000–25,000 | 10,000 | 2,500 | 250–350 | 40–100 req/s | 350 | Supabase Pro + Supavisor Transaction Pooling (port 6543) + scoped `user_id` Realtime filters + composite DB indexes. |
| **Stage 2 (Growth)** | 250,000 | 100,000 | 25,000 | 2,500–4,000 | 400–1,200 req/s | 4,000 | Dedicated Postgres Compute (4–8 vCPU / 16–32 GB RAM) + 1 Read Replica (for Discover/Search/Home) + Cloudflare CDN in front of Storage + Upstash Redis for rate limits/hot feed cache + Async notification workers. |
| **Stage 3 (Scale Target)** | 1,000,000 | 350,000 | 100,000 | 10,000–15,000 | 1,500–4,500 req/s | 15,000 | High-memory Primary + 2+ Read Replicas (PostGIS / Geo-sharded discovery) + Dedicated Realtime tier / Fan-out Worker Queue (SQS/BullMQ/pgmq) + Separate read-optimized search (Typesense/Meilisearch) + Cursor pagination everywhere (zero `OFFSET` on large tables). |
| **Stage 4 (1M MAU)** | 3M–5M+ | **1,000,000** | 300,000 | 30,000–50,000 | 6,000–15,000 req/s | 50,000+ | Multi-region CDN (`expo-image` immutable cache keys), dedicated chat & push broker cluster decoupled from Postgres WAL (`postgres_changes` replaced by Broadcast/Redis pub-sub for >50k sockets), partitioned `messages` & `notifications` tables by time/tenant, and automated PII retention jobs. |

### Key Bottlenecks Identified in Current App & Required Mitigations
1. **Home Load Storm (~35–45 concurrent queries/open)**: Consolidate Home preflight + feed + tasks + communities into 1–2 aggregated Edge/RPC endpoints cached per-user/per-geohash in Redis (30–60s TTL), and defer off-screen modals/sections.
2. **Community Member Counting (`CommunityService.getCommunities`)**: Currently downloads all `community_members` rows to count in JS (`O(N)` payload growth). Maintain materialized/trigger-updated `member_count` or server `COUNT` views.
3. **Unbounded Search & Pagination**: Enforce server `limit <= 25` + keyset `(created_at, id)` cursors across activities, discussions, comments, and chat history.
4. **Media Egress & Image Decoding**: Replace `<Image>` with `expo-image` using stable object keys as `cacheKey` (so rotating signed URL tokens do not invalidate disk cache), resize avatars/thumbnails to 200px/400px at upload/CDN transform layer, and set `Cache-Control: public, max-age=31536000, immutable` on immutable media paths.
5. **Realtime WAL Bottleneck**: `postgres_changes` runs single-threaded RLS checks per subscriber per write in Postgres. At >5,000 concurrent sockets, migrate room/chat broadcasts to Supabase Broadcast or external WebSocket gateway, keeping `postgres_changes` strictly for 1:1 inbox notifications.

---

## 3. Incident Response & Recovery Playbooks

1. **Account Takeover**: Force global session revocation (`supabase.auth.admin.signOut(userId, 'global')`), lock account via `is_suspended = true`, reset MFA/OAuth links, audit `admin.audit_logs` & `auth.audit_log_entries`, notify verified recovery email.
2. **Credential / Secret Leakage**: Immediately generate replacement secret (`WEBHOOK_SECRET`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`), update Supabase Edge Function secrets vault (`supabase secrets set`), audit webhook/API access logs around exposure window, invalidate old key.
3. **Unauthorized Data Exposure / RLS Regression**: Deploy hotfix RLS policy / `REVOKE` SQL immediately, snapshot `pg_stat_activity` / API gateway logs, identify affected record IDs/users, notify DPO/legal within SLA if PII was accessed.
4. **Payment / Webhook Reconciliation Incident**: Pause new holds on affected venue via `remote_config`/feature flag, replay missed Razorpay events from Razorpay Dashboard/Events API against `handle_razorpay_webhook`, reconcile `turf_holds` (`status = 'held'` past `expires_at`) vs `turf_payments` vs Razorpay Settlements before issuing automated refunds.
5. **Spam, Bot & Abuse Surge**: Tighten Cloudflare/API Gateway WAF + Turnstile CAPTCHA on auth/message/signup endpoints, suspend offending accounts cleanly, batch-quarantine reported spam content via Admin Control Center.
6. **Malicious File Upload**: Disable public object URL / delete offending path from bucket via Storage API, tighten bucket MIME + byte limits, suspend uploader if malicious intent confirmed, scan recent uploads in bucket prefix.
7. **Database / Pool Exhaustion Outage**: Fail fast via client 15s `AbortController` timeouts (already installed in `src/lib/supabase.ts`), shed non-critical Home widgets via `RemoteConfig`, inspect long-running queries in `pg_stat_activity`, verify Supavisor transaction pooling limits.
8. **Backup & Recovery**: Verify daily automated Postgres PITR snapshots in Supabase Production dashboard monthly; run quarterly isolated restore drill onto ephemeral verification environment (never touching staging `txqvyqclvuwbyqgzfppa` or live prod).
