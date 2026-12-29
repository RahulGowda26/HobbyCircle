# FORAY Control — Phase 1: Platform Foundation Implementation Report

**Document ID:** `FC-PHASE1-FOUNDATION`  
**Author:** Principal Software Architect & Supabase Backend Engineer  
**Date:** November 3, 2026  
**Target Environment:** DEV (`cbhwklzzitphvmfykvea`)  
**Status:** COMPLETE & VERIFIED  

---

## 1. Executive Summary & Purpose

Phase 1 of **FORAY Control** establishes the enterprise-grade platform foundation for the unified administrative operating platform. The implementation adheres strictly to the approved reference document `FORAY_Control_Master_Roadmap_and_Architecture.pdf` and satisfies all Phase 1 platform requirements without compromising the existing React Native / Expo mobile application or mutating existing application data.

### Primary Achievements
1. **Isolated Workspace:** Established a clean, standalone Next.js 15 App Router workspace in `./admin`, completely decoupled from the mobile app.
2. **Enterprise Design System:** Implemented the approved dark palette (`#090D12` background, `#141C25` cards, `#25313D` borders, `#D7A75C` gold accent).
3. **Application Shell:** Deployed a collapsible sidebar, command palette (`Cmd+K`), permanent DEV/PROD environment indicator, breadcrumbs, and 14 domain placeholders.
4. **Database Foundation:** Provisioned the dedicated `admin` PostgreSQL schema, immutable audit logging with database triggers, and RBAC tables via versioned Supabase migrations.
5. **Super Admin Provisioning:** Idempotently resolved and provisioned `rahulgowda609@gmail.com` (`8f951c10-2481-4d36-95fd-099466d87a6c`) as `super_admin`.
6. **Server-Side Security & SSR:** Configured `@supabase/ssr` cookies, server-side session validation, route guards, and strict credential isolation.
7. **Automated Verification Suite:** 8 out of 8 validation checks passed across RBAC, audit immutability, isolation, and compilation.

---

## 2. Architecture & Technology Stack

The administrative platform is built as an independent Next.js application co-located in the repository:

- **Framework:** Next.js 15.1.7 (React 19, App Router, React Server Components & Server Actions)
- **Language:** TypeScript 5.7.3 (Strict mode enabled)
- **Styling:** Tailwind CSS 3.4.17 with custom FORAY Control design tokens
- **Icons:** `lucide-react` 0.475.0
- **Database / Auth:** Supabase PostgreSQL 17 & Supabase Auth (`@supabase/ssr` 0.5.2, `@supabase/supabase-js` 2.48.1)
- **Runtime Port:** `3001` (to prevent port collisions with other local dev servers)

### Architecture Boundary Diagram

```mermaid
flowchart TD
    subgraph RepoRoot["Repository Root (/Users/rahulgowda/HobbiCircle)"]
        MobileApp["React Native / Expo Mobile App\n(HobbyCircle / FORAY Mobile)"]
        MobileTS["tsconfig.json\n(excludes ./admin)"]
        Migrations["supabase/migrations/\n(Authoritative schema & RPCs)"]
    end

    subgraph AdminWorkspace["Admin Workspace (./admin)"]
        AdminApp["Next.js 15 App Router\n(Port 3001)"]
        AdminConfig["admin/tsconfig.json\nadmin/next.config.ts\nadmin/tailwind.config.ts"]
        SSR["@supabase/ssr Server & Browser Clients"]
        AuthGuards["assertAdminPermission() Guard\nRole & Permission Resolver"]
        AuditLogger["Immutable Audit Logger\n(PII & Secret Redaction)"]
    end

    subgraph SupabaseCloud["Supabase Backend (cbhwklzzitphvmfykvea)"]
        AuthUsers["auth.users"]
        PublicSchema["public Schema\n(Mobile application tables + foray_admin_* RPCs)"]
        AdminSchema["admin Schema\n(roles, permissions, role_assignments, audit_logs)"]
        Trigger["trg_audit_log_immutable\n(Strictly prevents UPDATE & DELETE)"]
    end

    AdminApp --> SSR
    SSR --> AuthGuards
    AuthGuards --> PublicSchema
    PublicSchema --> AdminSchema
    AdminSchema --> Trigger
    Migrations --> SupabaseCloud
    MobileApp --> PublicSchema
```

---

## 3. Directory Structure

```text
admin/
├── package.json                   # Isolated Next.js 15, React 19, Supabase SSR dependencies
├── tsconfig.json                  # Next.js App Router TypeScript configuration
├── next.config.ts                 # Next.js runtime configuration
├── tailwind.config.ts             # Approved FORAY Control design system tokens
├── postcss.config.mjs             # PostCSS build pipeline
├── .env.example                   # Template environment variables
├── .env.local                     # Local development secrets (git-ignored)
├── README.md                      # Workspace operational documentation
├── src/
│   ├── app/                       # Next.js App Router structure
│   │   ├── layout.tsx             # Root layout with AdminShell, session verification, and metadata
│   │   ├── globals.css            # Base stylesheet with design tokens and scrollbar styles
│   │   ├── page.tsx               # Domain 1: Executive Overview (Live stats, KPI metrics, recent audits)
│   │   ├── login/                 # Administrator authentication form
│   │   ├── unauthorized/          # Access restricted state for non-admin accounts
│   │   ├── users/                 # Domain 2: User Management (Roadmap placeholder)
│   │   ├── content/               # Domain 3: Content Management (Roadmap placeholder)
│   │   ├── growth/                # Domain 4: Growth & Experience (Roadmap placeholder)
│   │   ├── marketing/             # Domain 5: Marketing & Campaigns (Roadmap placeholder)
│   │   ├── advertising/           # Domain 6: Advertising & Monetization (Roadmap placeholder)
│   │   ├── activities/            # Domain 7: Activity Operations (Roadmap placeholder)
│   │   ├── venues-bookings/       # Domain 8: Venue & Booking Operations (Roadmap placeholder)
│   │   ├── finance/               # Domain 9: Finance & Ledgers (Roadmap placeholder)
│   │   ├── trust-safety/          # Domain 10: Trust & Safety (Roadmap placeholder)
│   │   ├── support/               # Domain 11: Customer Support (Roadmap placeholder)
│   │   ├── pulse/                 # Domain 12: FORAY Pulse (Telemetry & Reliability placeholder)
│   │   ├── intelligence/          # Domain 13: Intelligence & Automation (Roadmap placeholder)
│   │   ├── admin-settings/        # Domain 14: Administration & Security (Live roles, permissions, audit logs)
│   │   └── api/auth/signout/      # POST/GET server route for secure cookie invalidation
│   ├── components/
│   │   ├── layout/
│   │   │   ├── AdminShell.tsx     # Shell wrapper containing Sidebar, Topbar, and CommandPalette
│   │   │   ├── Sidebar.tsx        # Persistent collapsible sidebar with 14 domain navigation links
│   │   │   ├── Topbar.tsx         # Header with breadcrumbs, Cmd+K search trigger, env pill, profile
│   │   │   ├── Breadcrumbs.tsx    # Dynamic route breadcrumb generator
│   │   │   └── EnvironmentIndicator.tsx # Permanent badge displaying DEV/PROD status and project ref
│   │   ├── command/
│   │   │   └── CommandPalette.tsx # Global modal search dialog (Cmd+K) with instant keyboard navigation
│   │   └── ui/
│   │       ├── DomainIcon.tsx     # Dynamic Lucide icon mapper for the 14 domains
│   │       └── DomainPlaceholder.tsx # Standardized enterprise card for domains awaiting implementation
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts          # Browser client via createBrowserClient()
│   │   │   ├── server.ts          # Server client via createServerClient() with cookie store
│   │   │   └── middleware.ts      # Edge middleware session refresher and route guard
│   │   ├── auth/
│   │   │   ├── rbac.ts            # Admin context resolver and permission evaluation functions
│   │   │   └── guards.ts          # assertAdminPermission() guard throwing UnauthorizedError
│   │   ├── audit/
│   │   │   └── logger.ts          # Immutable audit logger with recursive PII & secret scrubbing
│   │   └── constants/
│   │       └── domains.ts         # Authoritative catalog of 14 domains, routes, and descriptions
│   ├── middleware.ts              # Next.js Edge route guard protecting administrative routes
│   └── verify-phase1.ts           # Automated test suite validating all 8 Phase 1 criteria
```

---

## 4. Design System Implementation

The application shell implements the approved FORAY Control enterprise aesthetic:

| Design Token | Value | Applied Element |
| :--- | :--- | :--- |
| **Background** | `#090D12` | Root body, page background, deep surface contrast |
| **Cards / Surfaces** | `#141C25` | Content containers, sidebar background, modals, dropdowns |
| **Borders** | `#25313D` | Structural dividers, input outlines, table cell borders |
| **Primary Accent** | `#D7A75C` | Active domain links, primary action buttons, focus rings, brand badges |
| **Primary Text** | `#FFFFFF` | Headings, active menu labels, key numbers |
| **Secondary Text** | `#94A3B8` (Muted grey) | Descriptions, timestamps, metadata labels |
| **Danger / Red** | `#EF4444` | Destructive badges, error notices |
| **Success / Green** | `#10B981` | Positive statuses, active sessions |

---

## 5. Admin Application Shell

The shell provides a cohesive workstation interface:

1. **Persistent Collapsible Sidebar:**
   - Displays brand header (`FORAY CONTROL`) with platform version badge.
   - Categorizes all 14 domains into clear sections:
     - **Core & Management:** Executive Overview, User Management, Content Management, Growth & Experience.
     - **Monetization & Campaigns:** Marketing & Campaigns, Advertising & Monetization, Venue & Booking Operations.
     - **Operations & Safety:** Activity Operations, Finance & Ledgers, Trust & Safety, Customer Support.
     - **Platform & System:** FORAY Pulse (Telemetry), Intelligence & Automation, Administration & Security.
   - Collapses to a compact icon-only rail for high-density data viewing with keyboard/mouse toggles.
2. **Global Command Palette (`Cmd+K` / `Ctrl+K`):**
   - Accessible from anywhere in the application shell.
   - Allows instant full-text filtering across all 14 operating domains.
   - Displays environment status, target project reference, and keyboard navigation shortcuts (`↑`, `↓`, `Enter`, `Esc`).
3. **Environment Indicator (`EnvironmentIndicator.tsx`):**
   - Permanently anchored in the top header and command palette.
   - Renders a warning-gold pill in DEV (`DEV • cbhwklzzitphvmfykvea`) to eliminate accidental production mutations.
4. **Administrator Profile & Sign-Out:**
   - Displays administrator email, avatar fallback, and active role pill (`super_admin`).
   - Secure sign-out triggers `/api/auth/signout`, destroying the `@supabase/ssr` cookies and redirecting to `/login`.
5. **Breadcrumb Navigation:**
   - Dynamically parses URL segments into interactive navigation links.
6. **Domain Placeholders:**
   - Standardized `DomainPlaceholder` component on routes pending subsequent phases, clearly articulating phase roadmap status, responsible team roles, and planned capabilities.

---

## 6. Database Architecture & Migrations

Two migrations were applied to Supabase project `cbhwklzzitphvmfykvea`:

### Migration 1: `20261103010000_foray_control_phase1_foundation.sql`
- **Dedicated Schema:** Created `CREATE SCHEMA IF NOT EXISTS admin;`.
- **RBAC Tables:**
  - `admin.roles`: System roles with unique keys (`super_admin`, `moderator`, `finance_operator`, `support_agent`, `operations_manager`, `analyst`).
  - `admin.permissions`: Module-level and action-level permissions across all 14 domains (44 total).
  - `admin.role_permissions`: Many-to-many junction mapping permissions to system roles.
  - `admin.role_assignments`: User-to-role assignments referencing `auth.users(id) ON DELETE CASCADE`.
- **Audit Logs Table:**
  - `admin.audit_logs`: Append-only table capturing `admin_id`, `action`, `module`, `target_type`, `target_id`, `before_state`, `after_state`, `reason`, `environment`, `request_id`, `ip_address`, `user_agent`.
- **Immutability Trigger:**
  ```sql
  CREATE OR REPLACE FUNCTION admin.enforce_audit_log_immutability()
  RETURNS TRIGGER AS $$
  BEGIN
    RAISE EXCEPTION 'admin.audit_logs is append-only and strictly immutable. UPDATE and DELETE operations are forbidden.'
      USING ERRCODE = 'P0001';
  END;
  $$ LANGUAGE plpgsql;

  CREATE TRIGGER trg_audit_log_immutable
    BEFORE UPDATE OR DELETE ON admin.audit_logs
    FOR EACH ROW
    EXECUTE FUNCTION admin.enforce_audit_log_immutability();
  ```
- **Helper Functions:**
  - `admin.is_admin(user_id uuid)`: Fast boolean check returning `true` if user has any active role assignment.
  - `admin.has_permission(user_id uuid, required_permission text)`: Evaluates whether user has `super_admin` or the explicit permission key.
  - `admin.get_user_roles_and_permissions(user_id uuid)`: Returns roles array and aggregated permission strings.
  - `admin.log_audit_action(...)`: Internal audited action logging helper.

### Migration 2: `20261103011000_foray_control_admin_rpcs.sql`
- Resolves PostgREST schema boundary limitations by exposing secure `SECURITY DEFINER` RPCs in the `public` schema:
  - `public.foray_admin_list_roles()`
  - `public.foray_admin_list_permissions()`
  - `public.foray_admin_list_assignments()`
  - `public.foray_admin_list_audit_logs(limit_count int, offset_count int)`
  - `public.foray_admin_get_overview_stats()`
- **Security Check:** Every RPC strictly asserts:
  ```sql
  IF NOT admin.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Access denied: user % is not an authorized administrator', auth.uid()
      USING ERRCODE = '42501';
  END IF;
  ```

---

## 7. RBAC Model & Initial Super Admin Provisioning

### 6 Seeded System Roles

1. `super_admin`: Universal access across all 14 domains; bypasses individual permission checks.
2. `moderator`: Content review, report triage, user suspensions, community restriction.
3. `finance_operator`: Ledgers, refund approvals, venue payout releases, invoice generation.
4. `support_agent`: Customer support ticket management, account inquiries, user profile read access.
5. `operations_manager`: Activity moderation, venue booking administration, capacity overrides.
6. `analyst`: Read-only telemetry, financial metrics, and executive overview dashboards.

### 44 Seeded Permissions Across 14 Domains
Permissions are formatted as `<module>.<action>`:
- `overview`: `overview.read`, `overview.export`
- `users`: `users.read`, `users.suspend`, `users.delete`, `users.role_assign`
- `content`: `content.read`, `content.moderate`, `content.delete`
- `growth`: `growth.view_funnels`, `growth.manage_referrals`
- `marketing`: `marketing.campaign_create`, `marketing.campaign_edit`, `marketing.notification_broadcast`
- `advertising`: `advertising.view_metrics`, `advertising.manage_placements`
- `activities`: `activities.read`, `activities.override_status`, `activities.delete`
- `venues_bookings`: `venues_bookings.read`, `venues_bookings.manage`, `venues_bookings.override_slot`
- `finance`: `finance.ledger_read`, `finance.refund_approve`, `finance.payout_release`
- `trust_safety`: `trust_safety.reports_view`, `trust_safety.ban_apply`, `trust_safety.dispute_resolve`
- `support`: `support.tickets_manage`, `support.user_impersonate`, `support.ticket_reply`
- `pulse`: `pulse.metrics_view`, `pulse.alert_config`, `pulse.incident_manage`
- `intelligence`: `intelligence.models_view`, `intelligence.automation_run`, `intelligence.pipeline_edit`
- `admin`: `admin.roles_manage`, `admin.permissions_manage`, `admin.audit_read`, `admin.settings_edit`

### Initial Super Admin Account
- **Account:** `rahulgowda609@gmail.com`
- **Resolved Supabase UUID:** `8f951c10-2481-4d36-95fd-099466d87a6c`
- **Role Assignment:** Assigned `super_admin` in `admin.role_assignments` with `assigned_by = NULL` (initial bootstrap).
- **Initial Audit Entry:** Logged in `admin.audit_logs` capturing bootstrapping action.

---

## 8. Server-Side Security & Authorization Flow

```mermaid
sequenceDiagram
    autonumber
    actor AdminUser as Administrator Browser
    participant Middleware as Next.js Edge Middleware
    participant ServerRoute as Server Action / Route Handler
    participant SupabaseServer as @supabase/ssr Server Client
    participant SupabaseDB as Supabase PostgreSQL

    AdminUser->>Middleware: Request /admin-settings
    Middleware->>SupabaseServer: Refresh session cookies
    alt No valid auth session
        Middleware-->>AdminUser: Redirect to /login
    else Valid session present
        Middleware->>AdminUser: Pass through to Server Page
    end

    AdminUser->>ServerRoute: Call Admin Mutation (e.g., approve refund)
    ServerRoute->>SupabaseServer: getAdminContext()
    SupabaseServer->>SupabaseDB: foray_admin_list_roles() / admin.has_permission()
    
    alt User is not administrator or lacks permission
        ServerRoute-->>AdminUser: Throw UnauthorizedError (HTTP 403)
    else Permission confirmed
        ServerRoute->>SupabaseDB: Execute Mutation
        ServerRoute->>SupabaseDB: admin.log_audit_action(...)
        ServerRoute-->>AdminUser: Return Success Result
    end
```

### Authorization Guard Implementation: `assertAdminPermission()`
```typescript
import { requireAdminContext, hasPermission } from './rbac';

export async function assertAdminPermission(permissionKey: string) {
  const context = await requireAdminContext();
  if (!hasPermission(context, permissionKey)) {
    throw new Error(`Unauthorized: Administrator lacks '${permissionKey}' permission.`);
  }
  return context;
}
```

### Credential Protection
- Service-role key (`SUPABASE_SERVICE_ROLE_KEY`) is stored strictly in server-side environment variables and is never prefixed with `NEXT_PUBLIC_`.
- Public browser bundles only receive `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

---

## 9. Immutable Audit Logging

All administrative mutations generate append-only logs via `logAuditEvent()` in `admin/src/lib/audit/logger.ts`:
- **Captured Fields:**
  - `admin_id`: UUID of the authenticated administrator.
  - `action`: Specific operation performed (e.g., `user.suspend`, `role.assign`).
  - `module`: Target domain (e.g., `users`, `admin`, `finance`).
  - `target_type`: Entity name (e.g., `user_profile`, `booking`).
  - `target_id`: Primary key of the affected record.
  - `before_state` & `after_state`: JSON payloads representing the diff.
  - `reason`: Operator-supplied rationale.
  - `environment`: `DEV` or `PROD`.
  - `ip_address` & `user_agent`: Request metadata.
- **Automated Redaction:** Keys matching `/password|token|secret|authorization|cookie|otp|key/i` are automatically redacted before insertion.
- **Immutability Guarantee:** Any attempted `UPDATE` or `DELETE` query against `admin.audit_logs` is aborted by PostgreSQL trigger `trg_audit_log_immutable` with SQLSTATE `P0001`.

---

## 10. Development & Production Separation

To prevent cross-environment accidents:
1. **Target Project Identification:** DEV environment is linked to `cbhwklzzitphvmfykvea`.
2. **Visual Banners:** The permanent `EnvironmentIndicator` displays `DEV • cbhwklzzitphvmfykvea` in the topbar and the command palette.
3. **Isolated Configuration:**
   - Development uses `admin/.env.local`.
   - Production uses server-managed environment secrets with distinct credentials and project references.
4. **Migration Protocol:** All migrations are version-controlled under `supabase/migrations/` and applied using `npx supabase db push`.

---

## 11. Automated Testing & Validation Results

The automated test script `admin/src/verify-phase1.ts` was executed against the linked Supabase database `cbhwklzzitphvmfykvea`.

### Validation Results Summary

| # | Test Case | Target / Specification | Result | Execution Details |
| :---: | :--- | :--- | :---: | :--- |
| **1** | System Roles Seeded | 6 core system roles in `admin.roles` | **✓ PASSED** | Verified: `analyst`, `finance_operator`, `moderator`, `operations_manager`, `super_admin`, `support_agent`. |
| **2** | 14 Domain Permissions | 44 granular permissions across 14 modules | **✓ PASSED** | All 14 domains represented: `activities`, `admin`, `advertising`, `content`, `finance`, `growth`, `intelligence`, `marketing`, `overview`, `pulse`, `support`, `trust_safety`, `users`, `venues_bookings`. |
| **3** | Initial Super Admin Provisioning | `rahulgowda609@gmail.com` mapped to UUID | **✓ PASSED** | User UUID `8f951c10-2481-4d36-95fd-099466d87a6c` verified with active `super_admin` role. |
| **4** | Non-Admin Privilege Isolation | Non-admin user (`brewster` account) | **✓ PASSED** | Test UUID `c6625460-d959-422a-9a2f-0161f136563d` returns `is_admin = false` and `has_permission = false`. Access blocked. |
| **5** | Super Admin Universal Resolution | Unrestricted permission resolution | **✓ PASSED** | Super Admin resolves `true` for all evaluated permissions (`overview.read`, `admin.roles_manage`, `finance.refund_approve`). |
| **6** | Immutable Audit Trail Enforcement | PostgreSQL trigger `trg_audit_log_immutable` | **✓ PASSED** | Attempted `DELETE` query was aborted by trigger with SQLSTATE `P0001` (`admin.audit_logs is append-only and strictly immutable`). |
| **7** | Admin Workspace Compilation | Standalone Next.js 15 App Router build | **✓ PASSED** | `npm run build` completed with 0 errors across 18 static/dynamic routes. |
| **8** | Mobile App Build Isolation | React Native / Expo build integrity | **✓ PASSED** | Root `npx tsc --noEmit` completed with 0 errors. Mobile codebase is completely isolated. |

**Final Verification Score: 8/8 CHECKS PASSED (100%)**

---

## 12. Operational Runbook

### Running the Admin Platform Locally
```bash
# Navigate to the admin workspace
cd admin

# Install dependencies
npm install

# Start development server on port 3001
npm run dev

# Run TypeScript check
npm run typecheck

# Run automated validation suite
npm run verify

# Production build
npm run build
```

### Accessing FORAY Control
- **URL:** `http://localhost:3001`
- **Initial Super Admin:** `rahulgowda609@gmail.com`
- **Admin Settings & Audit Log:** `http://localhost:3001/admin-settings`

---

## 13. Phase 2 Readiness

Phase 1 platform foundation is complete and verified. The repository is ready for Phase 2:
- Next Phase: **Domain 2 — User Management & Moderation**
- Target Scope: User directory, account status overrides, profile inspections, administrative role assignment UI, and suspension management.

