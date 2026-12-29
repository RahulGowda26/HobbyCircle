# FORAY Control — Phase 0: Implementation Decisions & Architecture Baseline

**Document:** `docs/foray-control/implementation-decisions.md`  
**Date:** 2026-11-03  
**Status:** APPROVED FOR PHASE 0 REVIEW  
**Author:** Principal Software Architect & Senior Engineering Team  

---

## 1. Core Architectural Decisions

### 1.1 Technology Stack & Workspace Structure
- **Framework:** Next.js 15 (App Router with React Server Components).
- **Runtime:** React 19 (matching mobile client React 19 engine).
- **Language:** TypeScript 5.7+ / 7.0+ (strict mode enabled).
- **Styling & Design System:** Tailwind CSS v3/v4 configured with FORAY Control tokens:
  - Background: `#090D12` (near-black charcoal)
  - Surface / Cards: `#141C25` (deep charcoal-blue)
  - Borders: `#25313D` (subtle slate)
  - Accent: `#D7A75C` (restrained warm gold)
  - Text Primary: `#F8FAFC` (crisp white)
  - Text Secondary: `#94A3B8` (muted grey)
- **Component Icons:** `lucide-react` (clean, modern enterprise iconography).
- **Workspace Location:** `admin/` within the existing shared repository. This preserves all existing mobile React Native tooling and native folders (`android/`, `ios/`, `src/`) without disruptive monorepo restructuring.

---

## 2. Database Schema Strategy

Rather than overloading the existing `public` schema with administrative tables, FORAY Control uses dedicated logical schemas or clean namespaced tables in PostgreSQL:

| Logical Domain | Target Schemas / Namespaces | Key Relational Entities |
| :--- | :--- | :--- |
| **Authoritative Core** | `public` (Existing) | `profiles`, `activities`, `communities`, `turf_bookings`, `turf_payments`, `posts`, `user_hobbies`, `hobbies` |
| **Administration & RBAC** | `admin` | `roles`, `permissions`, `role_permissions`, `role_assignments`, `audit_logs` |
| **CMS & Spotlights** | `cms` | `spotlights`, `home_banners`, `home_layouts`, `content_reviews` |
| **Growth & Remote Config**| `growth` | `remote_configs`, `feature_flags`, `campaigns`, `campaign_deliveries`, `templates` |
| **Advertising** | `ads` | `advertisers`, `campaigns`, `creatives`, `placements`, `impressions`, `invoices` |
| **Operations** | `operations` | `activity_approvals`, `live_incidents`, `booking_cases`, `attendance_disputes` |
| **Finance** | `finance` | `ledger_entries`, `refund_requests`, `payouts`, `fee_schedules` |
| **Trust & Safety** | `trust` | `moderation_cases`, `evidence_logs`, `restrictions`, `appeals` |
| **Customer Support** | `support` | `tickets`, `ticket_messages`, `canned_responses` |
| **FORAY Pulse** | `pulse` | `events`, `batches`, `incidents`, `health_checks`, `data_quality_issues`, `alert_rules` |
| **Automation** | `automation` | `workflows`, `workflow_runs`, `action_history`, `experiments` |

### Database Integrity Rules
1. **Never Duplicate Authoritative Entities:** Users, activities, bookings, and venues are stored once in their existing authoritative tables. Admin features link via foreign keys.
2. **Strict RLS Enforcement:** All administrative tables are configured with `ENABLE ROW LEVEL SECURITY`. Non-admin public roles receive zero access.
3. **Immutable History:** Financial ledger entries and audit logs cannot be updated or deleted. Corrections are represented as linked offsetting entries.

---

## 3. Server-Side Execution & Service-Role Isolation

1. **Next.js Server Actions & Route Handlers:**
   - All data fetching and administrative mutations are performed server-side.
   - The browser client connects using the administrator's Supabase session cookie.
   - Server Actions use `createServerClient` from `@supabase/ssr` to resolve the administrator identity and verify permissions against `admin.role_assignments`.
2. **Elevated Execution Boundary:**
   - When an authorized administrator triggers an operation (e.g. suspending a user, issuing a refund), the server-side action verifies their permission, performs the database mutation via the service-role client, and writes the audit log entry in the same transaction.
   - The service-role key (`SUPABASE_SERVICE_ROLE_KEY`) is stored strictly in server-side environment variables and is never transmitted to the browser or mobile bundle.

---

## 4. Mobile App Integration Contract

1. **Zero Breaking Changes:**
   - No changes to existing mobile API contracts or core Supabase tables without backward compatibility.
2. **Remote Configuration Service:**
   - Mobile app consumes versioned remote configurations (`cms.spotlights`, `growth.remote_configs`) via cached read-only Supabase RPCs.
   - If remote configuration is unavailable or slow, the mobile client falls back immediately to local curated defaults.
3. **Telemetry Ingestion via Pulse SDK:**
   - `packages/pulse-sdk/` provides non-blocking, buffered telemetry for the Expo mobile app.
   - Telemetry failures never interrupt user actions (e.g., joining an activity or booking a turf).

---

## 5. Phase-by-Phase Implementation Roadmap

According to the master architecture specification, the implementation will proceed sequentially:

| Phase | Scope | Exit Condition |
| :--- | :--- | :--- |
| **Phase 0: Audit** | Complete repository, database, security, and integration inspection. | Four approved audit documents delivered; zero unauthorized code changes. |
| **Phase 1: Foundation** | Next.js admin shell, FORAY Control theme, persistent navigation, Supabase SSR auth, RBAC tables, server-side permission guards, immutable audit logger, DEV/PROD environment indicator. | Secure admin foundation operational with real database authentication. |
| **Phase 2: User Management** | User directory, multi-attribute filtering, User 360 drawer, account suspension, feature restrictions, session revocation, internal notes. | Real user operations connected to Supabase `profiles` and `auth.users` with audit trail. |
| **Phase 3: Content & Growth** | Content review queue, Daily Spotlight manager, Home Screen layout editor, versioned remote configuration publishing. | Published Spotlight configuration successfully retrievable by mobile client. |
| **Phase 4: Ads & Marketing** | Advertiser onboarding, campaign review, creative placements, push/email campaign automation, delivery analytics. | End-to-end ad lifecycle and push campaign delivery operational. |
| **Phase 5: Operations** | Live Activity Monitor, organizer verification, attendance dispute adjudicator, Booking Command Center. | Authoritative booking lifecycle management and real activity monitoring. |
| **Phase 6: Finance** | Immutable double-entry ledger, revenue overview, refund issuance via Razorpay integration, payout tracking. | Real payment reconciliation with linked immutable ledger entries. |
| **Phase 7: Trust, Safety & Support** | Moderation case queues, evidence timeline, user restriction enforcement, appeal path, support ticket inbox. | Case assignment, resolution tracking, and support ticket workflows. |
| **Phase 8: FORAY Pulse** | `pulse-sdk`, authenticated ingestion Edge Function, incident grouping, health checks, data quality monitor. | Telemetry pipeline with failure detection and stale-data indicators. |
| **Phase 9: Intelligence & Automation** | Global Admin Command Center (natural language queries), workflow builder, A/B testing experiment manager. | Guarded read-only command queries and automated triggers. |
| **Phase 10: Hardening & Release** | Cross-domain workflows, performance benchmarks, security review, runbooks, deployment documentation. | Production-ready operating platform with complete operational runbooks. |

