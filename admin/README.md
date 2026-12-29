# FORAY Control — Master Administrative Operating Platform

FORAY Control is the unified administrative operating platform for the FORAY product and business operations. It provides centralized management across all 14 platform domains, integrated with the authoritative Supabase PostgreSQL backend.

---

## 1. Architecture & Technology Stack

- **Framework:** Next.js 15 (App Router, Server Actions, Server Components)
- **UI Library:** React 19
- **Language:** TypeScript 5.7 (Strict mode)
- **Styling:** Tailwind CSS (Dark enterprise theme with `#090D12` background, `#141C25` cards, `#25313D` borders, `#D7A75C` gold accent)
- **Icons:** `lucide-react`
- **Backend / Authentication:** Supabase Auth & PostgreSQL (`@supabase/ssr`, `@supabase/supabase-js`)
- **Isolation:** Standalone workspace in `./admin` — completely decoupled from the React Native / Expo mobile application.

---

## 2. Directory Structure

```text
admin/
├── package.json               # Isolated Next.js dependencies
├── tsconfig.json              # Next.js App Router TypeScript configuration
├── next.config.ts             # Next.js runtime configuration
├── tailwind.config.ts         # Approved FORAY Control design system tokens
├── postcss.config.js          # Standard PostCSS pipeline
├── .env.example               # Environment variables template
├── .env.local                 # Local development secrets (git-ignored)
├── README.md                  # Workspace documentation
├── src/
│   ├── app/                   # App Router
│   │   ├── layout.tsx         # Root layout with AdminShell & server RBAC context
│   │   ├── globals.css        # Enterprise dark theme base styles
│   │   ├── page.tsx           # Domain 1: Executive Overview
│   │   ├── login/             # Administrator authentication
│   │   ├── unauthorized/      # Access restricted state
│   │   ├── users/             # Domain 2: User Management
│   │   ├── content/           # Domain 3: Content Management
│   │   ├── growth/            # Domain 4: Growth & Experience
│   │   ├── marketing/         # Domain 5: Marketing & Campaigns
│   │   ├── advertising/       # Domain 6: Advertising & Monetization
│   │   ├── activities/        # Domain 7: Activity Operations
│   │   ├── venues-bookings/   # Domain 8: Venue & Booking Operations
│   │   ├── finance/           # Domain 9: Finance & Ledgers
│   │   ├── trust-safety/      # Domain 10: Trust & Safety
│   │   ├── support/           # Domain 11: Customer Support
│   │   ├── pulse/             # Domain 12: FORAY Pulse (Telemetry & Reliability)
│   │   ├── intelligence/      # Domain 13: Intelligence & Automation
│   │   ├── admin-settings/    # Domain 14: Administration & Security
│   │   └── api/auth/signout/  # Server-side session termination
│   ├── components/
│   │   ├── layout/            # AdminShell, Sidebar, Topbar, Breadcrumbs, EnvironmentIndicator
│   │   ├── command/           # Global Command Palette (Cmd+K)
│   │   └── ui/                # DomainIcon, DomainPlaceholder, Badges
│   ├── lib/
│   │   ├── supabase/          # Browser client, server client (@supabase/ssr), middleware
│   │   ├── auth/              # RBAC resolution, assertAdminPermission() guard
│   │   ├── audit/             # Immutable audit logger with PII/secret redaction
│   │   └── constants/         # 14 domains navigation catalogue & permissions
│   └── middleware.ts          # Edge route guard & session refresher
```

---

## 3. RBAC Model & Authorization Flow

### System Roles
1. `super_admin`: Universal platform control; bypasses granular checks.
2. `moderator`: Content moderation, reports, user suspensions, restrictions.
3. `finance_operator`: Ledgers, refunds, invoices, payment reconciliation.
4. `support_agent`: Support tickets, customer communication, user read access.
5. `operations_manager`: Activity monitor, attendance, venue operations, bookings.
6. `analyst`: Read-only access across overview, finance, pulse, and metrics.

### Authorization Enforcement
All administrative mutations must invoke:
```typescript
import { assertAdminPermission } from '@/lib/auth/guards';

export async function approveRefund(bookingId: string) {
  // Server-side guard: throws UnauthorizedError if caller lacks permission
  const admin = await assertAdminPermission('finance.refund_approve');
  // ... proceed with audited mutation
}
```

---

## 4. Immutable Audit Trail

All administrative actions are captured in `admin.audit_logs`:
- Database trigger `trg_audit_log_immutable` strictly prohibits `UPDATE` and `DELETE` queries.
- Captures: `admin_id`, `action`, `module`, `target_type`, `target_id`, `before_state`, `after_state`, `reason`, `environment`, `request_id`, `ip_address`, `user_agent`.
- Automatic recursive redaction of sensitive credentials (`password`, `token`, `secret`, `otp`, `service_role_key`).

---

## 5. Setup & Development Instructions

```bash
# Navigate to admin workspace
cd admin

# Install isolated dependencies
npm install

# Start development server on port 3001
npm run dev

# Run type check
npm run typecheck

# Run Phase 1 platform verification
npm run verify

# Run Phase 2 user management & moderation verification
npm run verify:phase2
npm run verify:phase2:targeted

# Run Phase 3 content management & moderation verification
npm run verify:phase3

# Run Phase 4 growth & experience remote configuration verification
npm run verify:phase4

# Production build (safe runner with automatic dev server orchestration)
npm run build

# Isolated build (safe parallel build without touching active dev server)
npm run build:isolated
```

---

## 6. Build Safety & Cache Conflict Prevention

### The Problem: Concurrent Build Corruption
Next.js dev servers (`next dev`) keep in-memory webpack chunk maps pointing to generated chunk bundles inside the `.next` directory. When `next build` is executed concurrently against that same `.next` directory:
1. `next build` wipes and overwrites `.next/server` and `.next/static`.
2. The running `next dev` server loses referenced chunk files, throwing runtime errors such as:
   `Error: Cannot find module './627.js' Require stack: admin/.next/server/webpack-runtime.js`
3. Active developer browser sessions break immediately with missing module errors.

### Safe Build Workflow Architecture
FORAY Control implements a multi-layer isolation and orchestration workflow to guarantee that production builds and automated verification suites never corrupt active developer sessions:

1. **Automated Verification Suites Use Isolated Build Directories (`NEXT_DIST_DIR=.next-verify`):**
   - Verification suites (`verify-phase1.ts`, `verify-phase2.ts`, `verify-phase3.ts`, `verify-phase4.ts`) configure `NEXT_DIST_DIR=.next-verify`.
   - Next.js compiles into `.next-verify` without touching the developer's `.next` folder or terminating port 3001.
   - Active development sessions are **never** interrupted or killed during test runs.
   - Upon test completion, `.next-verify` is automatically cleaned up.

2. **Safe Production Build Runner (`scripts/safe-build.js`):**
   - Running `npm run build` executes `node scripts/safe-build.js`.
   - If targeting the default `.next` directory and an active `next dev` server is detected on port 3001:
     - The script gracefully stops the dev server to prevent file contention and chunk corruption.
     - Runs `next build` to compile the production bundle.
     - Automatically restarts the development server on port 3001 in the background once compilation finishes.
   - If `NEXT_DIST_DIR` is set to an isolated path (e.g. `npm run build:isolated`), it skips server shutdown entirely and compiles safely in parallel.

### Available Build Commands

| Command | Target Directory | Dev Server Behavior | Use Case |
| :--- | :--- | :--- | :--- |
| `npm run dev` | `.next` | Starts dev server on port 3001 | Daily interactive development |
| `npm run build` | `.next` | Auto-stops dev server, builds, auto-restarts dev server | Standard production build |
| `npm run build:isolated` | `.next-isolated` | Dev server remains running uninterrupted | Parallel build verification |
| `npm run build:direct` | `.next` | No process management (raw `next build`) | CI/CD pipelines & containerized builds |
| `npm run verify` | `.next-verify` | Dev server remains running uninterrupted | Phase 1 platform verification suite |
| `npm run verify:phase2` | `.next-verify` | Dev server remains running uninterrupted | Phase 2 user management suite |
| `npm run verify:phase3` | `.next-verify` | Dev server remains running uninterrupted | Phase 3 content & moderation suite |
| `npm run verify:phase4` | `.next-verify` | Dev server remains running uninterrupted | Phase 4 growth & remote config suite |

---

## 7. Environment Separation

- **DEV Environment:** `cbhwklzzitphvmfykvea`
- Displayed permanently in the topbar and command palette.
- Service-role keys must NEVER be prefixed with `NEXT_PUBLIC_` and must NEVER enter client bundles.

