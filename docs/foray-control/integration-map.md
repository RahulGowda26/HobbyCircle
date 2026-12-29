# FORAY Control — Phase 0: System Integration Map

**Document:** `docs/foray-control/integration-map.md`  
**Date:** 2026-11-03  
**Status:** APPROVED FOR PHASE 0 REVIEW  
**Author:** Principal Software Architect & Senior Engineering Team  

---

## 1. Architectural System Context

```mermaid
flowchart TB
    subgraph MobileClients["Client Layer (FORAY Mobile App)"]
        ExpoApp["React Native / Expo App (iOS & Android)"]
        PulseSDK["Telemetry & Outbox Client (Pulse SDK)"]
    end

    subgraph AdminPortal["Admin Layer (FORAY Control)"]
        NextAdmin["Next.js 15 Administrative Portal"]
        AdminAPI["Server Actions & Secure Route Handlers"]
    end

    subgraph BackendLayer["Authoritative Backend (Supabase Cloud)"]
        Auth["Supabase Auth (auth.users)"]
        DB[(PostgreSQL 15+ with PostGIS)]
        Storage["Storage Buckets (avatars, posts, stories, chat-media)"]
        Edge["Edge Functions (checkout, webhook, push, pulse)"]
    end

    subgraph ExternalServices["External Providers"]
        Razorpay["Razorpay Payments & Refunds API"]
        ExpoPush["Expo Push Notification Gateway"]
        MapLibre["MapLibre / PostGIS Spatial Services"]
    end

    ExpoApp -->|Anon Key / RLS| DB
    ExpoApp -->|Auth Sessions| Auth
    ExpoApp -->|Media Uploads| Storage
    ExpoApp -->|Invoke| Edge
    PulseSDK -->|Buffered Telemetry| Edge

    NextAdmin -->|Authenticated Admin Session| AdminAPI
    AdminAPI -->|Service Role / Elevated RPCs| DB
    AdminAPI -->|Audit Trail Logger| DB
    AdminAPI -->|Refund API| Razorpay
    AdminAPI -->|Trigger Campaigns| ExpoPush

    Edge -->|Verify Payments| Razorpay
    Edge -->|Send Alerts| ExpoPush
```

---

## 2. Mapping the 14 Core Domains to Authoritative Data Entities

| Admin Domain | Primary Authoritative Tables (Existing) | Target Administrative Entities (To Create) | Mobile App Interactivity |
| :--- | :--- | :--- | :--- |
| **1. Executive Overview** | `profiles`, `activities`, `turf_bookings`, `turf_payments`, `user_reports` | `admin.metric_snapshots`, `admin.kpi_caches` | Real-time aggregate KPIs derived from live tables |
| **2. User Management** | `profiles`, `auth.users`, `user_hobbies`, `user_availability`, `user_restrictions`, `user_blocks` | `admin.user_notes`, `admin.session_revocations` | User 360 profile, feature restriction enforcement |
| **3. Content Management** | `activities`, `posts`, `post_comments`, `communities`, `turf_courts`, `hobbies` | `cms.content_reviews`, `cms.publishing_queue` | Publishing queues, moderation state changes |
| **4. Growth & Experience** | `profiles`, `user_locations` | `cms.spotlights`, `cms.home_banners`, `growth.remote_config` | Mobile app dynamically queries active Spotlight & banners |
| **5. Marketing & Campaigns**| `user_push_tokens`, `notifications` | `growth.campaigns`, `growth.templates`, `growth.deliveries` | Background push delivery via `send-push-notification` |
| **6. Advertising & Monetization** | `activities`, `communities`, `turf_courts` | `ads.advertisers`, `ads.campaigns`, `ads.creatives`, `ads.impressions` | Native and banner ad placements in mobile feed |
| **7. Activity Operations** | `activities`, `activity_participants`, `activity_absences`, `absence_disputes` | `operations.activity_logs`, `operations.dispute_cases` | Live activity monitoring, attendance dispute resolution |
| **8. Venue & Bookings** | `turf_bookings`, `turf_courts`, `turf_inventory_slots`, `turf_payments` | `operations.booking_cases`, `operations.refund_orders` | Booking Command Center, cancellation & refund triggers |
| **9. Finance** | `turf_payments`, `turf_bookings` | `finance.ledger_entries`, `finance.payouts`, `finance.invoices` | Immutable double-entry ledger, reconciliation |
| **10. Trust & Safety** | `user_reports`, `community_reports`, `organizer_reports`, `user_restrictions` | `trust.moderation_cases`, `trust.evidence_logs`, `trust.appeals` | Case investigation, restriction enforcement, appeal path |
| **11. Customer Support** | `profiles`, `turf_bookings`, `activities` | `support.tickets`, `support.ticket_messages`, `support.canned_responses` | Support ticket inbox linked to User 360 |
| **12. FORAY Pulse** | `task_logs` | `pulse.events`, `pulse.batches`, `pulse.incidents`, `pulse.health_checks` | Telemetry pipeline, incident detection, data quality |
| **13. Intelligence & Automation** | All domain tables | `automation.workflows`, `automation.runs`, `growth.experiments` | Natural language command execution, A/B experiments |
| **14. Administration** | `auth.users` | `admin.roles`, `admin.permissions`, `admin.role_assignments`, `admin.audit_logs` | Server-side RBAC, granular permission guards, audit log |

---

## 3. Authoritative State Machines & Data Lifecycles

### 3.1 Booking & Financial Transaction Lifecycle
```mermaid
stateDiagram-v2
    [*] --> Pending: Client requests slot hold
    Pending --> Confirmed: Razorpay webhook confirms payment
    Pending --> Failed: Payment gateway error / timeout
    Confirmed --> Completed: Activity session concluded
    Confirmed --> CancellationRequested: User / Organizer initiates cancel
    CancellationRequested --> RefundInitiated: Admin / Policy approves refund
    RefundInitiated --> Refunded: Payment gateway processes refund
    Confirmed --> Disputed: User flags chargeback / absence
    Disputed --> Resolved: Operator adjudicates dispute
```

### 3.2 Trust & Safety Incident Lifecycle
```mermaid
stateDiagram-v2
    [*] --> Submitted: User / Automated signal reports violation
    Submitted --> Open: Case triage & prioritization
    Open --> UnderInvestigation: Assigned to Trust & Safety officer
    UnderInvestigation --> ActionApplied: Warning, restriction, or suspension issued
    UnderInvestigation --> Dismissed: Report unfounded / insufficient evidence
    ActionApplied --> Appealed: User requests reconsideration
    Appealed --> Resolved: Final senior operator review
```

---

## 4. Mobile Integration & Remote Configuration Contract

FORAY Control will manage client experience through versioned remote configuration published to Supabase:

1. **Spotlight & Home Banners:**
   - Mobile app calls `cms.get_active_spotlight()` or queries `cms.spotlights` where `status = 'published'` and `now() BETWEEN starts_at AND ends_at`.
   - Fallback: Local curated activities if remote configuration is unreachable or empty.
2. **Feature Flags & Remote Configuration:**
   - Config payload contains versioned layout tokens, dynamic feature toggles, and frequency caps.
   - Cached locally on device with `AppCacheService.TTL.STATIC` to guarantee sub-second startup without network blocking.
3. **App-Open Promotions & Native Ads:**
   - Evaluated server-side or via cached policy; rate-limited to once-per-day default.
   - Non-blocking: If ad delivery times out (> 1.5s), mobile app proceeds to Home without delay.

---

## 5. Telemetry & Pulse Ingestion Contract

1. **Client Telemetry Pipeline (`packages/pulse-sdk/`):**
   - Buffers events in SQLite / AsyncStorage with bounded queue capacity (max 500 events).
   - Flushes in batches of 25-50 events or on app pause/exit.
   - Automatically sanitizes PII: no passwords, tokens, full message contents, or raw GPS coordinates.
2. **Ingestion Edge Function (`pulse-ingest`):**
   - Validates event schema version, client timestamp, and app version.
   - Enqueues into `pulse.batches` and acknowledges payload receipt.
3. **Transactional Outbox for Critical Events:**
   - High-value events (e.g. `booking.confirmed`, `payment.failed`, `account.suspended`) write to an outbox table in the same Postgres transaction as the business operation, guaranteeing zero data loss.

