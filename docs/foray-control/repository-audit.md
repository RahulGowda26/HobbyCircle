# FORAY Control — Phase 0: Repository Audit

**Document:** `docs/foray-control/repository-audit.md`  
**Date:** 2026-11-03  
**Status:** APPROVED FOR PHASE 0 REVIEW  
**Author:** Principal Software Architect & Senior Engineering Team  

---

## 1. Executive Summary

This repository audit inspects the existing FORAY codebase (`/Users/rahulgowda/HobbiCircle`), its package ecosystem, build infrastructure, mobile application architecture, service layers, existing Edge Functions, and deployment configurations.

The primary objective is to baseline the existing software assets before implementing **FORAY Control**, the master administrative operating platform, ensuring zero regressions to mobile client operations and zero data integrity risks to the authoritative Supabase backend.

---

## 2. Repository Structure & Workspace Conventions

### 2.1 Git & Branch Status
- **Current Branch:** `security/remediation-phase-2`
- **Tracked Upstream / Base:** `master` (synchronized commit `950d1c8`)
- **Git State:** 
  - Release pipeline checkpoint completed (`FORAY-v1.0.0-release.apk` signed and validated).
  - Clean build status with 0 TypeScript compiler errors (`npx tsc --noEmit` PASS).

### 2.2 Package Ecosystem & Toolchain
- **Package Manager:** `npm` (backed by deterministic `package-lock.json` v3).
- **Core Engine:**
  - `react`: `19.2.3`
  - `react-native`: `0.86.3` (Hermes bytecode engine enabled)
  - `expo`: `~57.0.19`
  - `@supabase/supabase-js`: `^2.115.0`
  - `typescript`: `^7.0.2`
- **Root Directory Layout:**
  ```text
  HobbiCircle/
  ├── android/                 # Bare Android native project (Gradle 8.8, AGP 8.6.0)
  ├── ios/                     # Bare iOS native project (Xcode CLT workspace)
  ├── assets/                  # High-density app icons and splash branding
  ├── src/                     # React Native / Expo mobile application source
  │   ├── assets/              # Logos, vector icons, illustrations
  │   ├── components/          # Reusable UI widgets, brand elements, modals
  │   ├── constants/           # Activity catalogues, layout standards, theme
  │   ├── features/            # AuthContext, session management
  │   ├── hooks/               # Custom hooks (useAuth, useDebounce, etc.)
  │   ├── lib/                 # Supabase client singleton, logger
  │   ├── navigation/          # Navigation hierarchy (Root, Auth, Tabs)
  │   ├── screens/             # 45+ feature screens across all mobile domains
  │   ├── services/            # 34 domain service modules
  │   ├── theme/               # Dark-mode color tokens, typography, spacing
  │   ├── types/               # TypeScript interfaces, database schemas
  │   └── utils/               # Map clustering, formatting, story composition
  ├── supabase/                # Database migrations, seed scripts, Edge Functions
  │   ├── functions/           # Deno Edge Functions
  │   └── migrations/          # 58 versioned SQL schema migrations
  ├── docs/                    # Architectural and security documentation
  │   └── foray-control/       # FORAY Control master specifications
  ├── App.tsx                  # Mobile application root component
  ├── app.json                 # Expo application manifest (FORAY, slug: foray)
  └── package.json             # Root dependencies and script definitions
  ```

---

## 3. Mobile App Architecture & Navigation

### 3.1 Startup & Lifecycle Orchestration
- **Application Entry (`App.tsx`):**
  - Eliminates blocking React splash screens; hands off directly from native Android splash (`MainActivity.kt` with `HobbyCircleLaunchOverlay`).
  - Executes dynamic runtime module imports (`AuthContext`, `RootNavigator`, `AppDialog`) in parallel with `StartupService.initialize()`.
  - Cold start launch latency benchmarked at **598 ms** (`TotalTime`) via `adb shell am start-activity -W`.

### 3.2 Navigation Topology (`src/navigation/`)
1. **`RootNavigator.tsx`:**
   - Switches between `AuthNavigator`, `RecoveryNavigator`, and `AppNavigator` based on authenticated session state.
   - Deep-linking configuration handles both `foray://` and legacy `hobbicircle://` URL schemes.
2. **`AuthNavigator.tsx`:**
   - Handles Welcome, Login, Signup, OTP Verification, and Password Recovery.
3. **`AppNavigator.tsx`:**
   - Evaluates `isOnboarded` flag:
     - `false`: Displays 7-step `OnboardingCoordinatorScreen`.
     - `true`: Loads `MainTabNavigator` and registers 38 stack screens (Communities, Activities, Tracking, Professional, Reputation, Attendance).
4. **`MainTabNavigator.tsx`:**
   - Bottom Tab bar with 5 destinations:
     - **Home** (`HomeScreen.tsx`): Header, agenda, quick actions, recommended items.
     - **Discovery** (`DiscoveryHomeScreen.tsx`): Search, filter chips, nearby activities.
     - **Create (+)** (`CreateOptionsModal.tsx`): Action sheet for Post, Story, Activity, Community.
     - **Chat** (`ChatListScreen.tsx`): Conversations, direct messages, community chats.
     - **Profile** (`ProfileScreen.tsx`): User profile, stats, professional dashboard, settings.

---

## 4. Supabase Client & Service Layer Audit

### 4.1 Client Configuration (`src/lib/supabase.ts`)
- Configured as a singleton using `@supabase/supabase-js`.
- Configured with `AsyncStorage` persistence, auto-refresh tokens, and `detectSessionInUrl: false` for React Native.
- Environment variables: `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

### 4.2 Comprehensive Service Inventory
The mobile application encapsulates backend interactions within 34 domain services in `src/services/`:

| Service | Primary Scope | Underlying Supabase Tables / Endpoints |
| :--- | :--- | :--- |
| `auth.service.ts` | Authentication, password reset, session | `auth.users`, `profiles` |
| `profile.service.ts` | Profile CRUD, onboarding sync, bio, DOB | `profiles`, `user_hobbies`, `user_availability` |
| `hobby-mapping.service.ts` | Bidirectional slug-to-UUID resolution | `public.hobbies` |
| `activity.service.ts` | Activity creation, joining, status lifecycle | `activities`, `activity_participants`, `activity_invitations` |
| `community.service.ts` | Community CRUD, roles, membership | `communities`, `community_members`, `community_join_requests` |
| `community-chat.service.ts` | Group chat within communities | `community_messages`, `storage:chat-media` |
| `community-discussion.service.ts`| Forum threads, polls, replies | `community_discussions`, `community_discussion_replies` |
| `chat.service.ts` | Direct 1:1 messaging | `messages`, `connections`, `user_blocks` |
| `chat-media.service.ts` | Image attachment upload & signed URLs | `storage:chat-media` |
| `turf-booking.service.ts` | Venues, court inventory, booking flow | `turf_bookings`, `turf_courts`, `turf_inventory_slots`, `turf_payments` |
| `payment.provider.ts` | Razorpay gateway integration | Edge Functions: `razorpay-checkout`, `razorpay-webhook` |
| `post.service.ts` | Feed posts, comments, likes | `posts`, `post_comments`, `post_likes`, `storage:posts` |
| `professional.service.ts` | Verified coach/organizer dashboard, events | `professional_profiles`, `event_applications`, `organizations` |
| `reputation.service.ts` | Player karma, streak scores, reliability | `reputation_scores`, `reputation_events` |
| `review.service.ts` | Post-activity player reviews & ratings | `user_reviews`, `ratings` |
| `rewards.service.ts` | Gamification badges and streak rewards | `reward_badges`, `reward_user_badges`, `reward_user_streaks` |
| `task.service.ts` | Daily/weekly engagement goals | `tasks`, `task_logs`, `task_nudges` |
| `cache.service.ts` | In-memory stale-while-revalidate caching | Client RAM cache with TTL |
| `mobile-notification.service.ts` | Push notification device token sync | `user_push_tokens`, Edge Function: `send-push-notification` |
| `friend-plan.service.ts` | Social meetup coordination | `hangouts`, `hangout_participants` |
| `matching.service.ts` | Geo-distance matching & recommendations | PostGIS distance calculations, `user_locations` |

---

## 5. Next.js Admin Portal — Current State & Gap Analysis

### 5.1 Existing Admin Artifacts in Repository
- The current repository contains the complete Expo/React Native mobile codebase and the Supabase backend configuration.
- **Finding:** No Next.js application currently exists inside `/Users/rahulgowda/HobbiCircle`.
- **Architectural Fit:** 
  The approved master architecture specifies:
  - Admin Frontend: Next.js / React within the shared repository.
  - Structure: A clean, modular workspace layout where FORAY Control lives under `apps/foray-control` (or `admin/`) in the repository.
  - Next.js Version: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, `@supabase/ssr`, Lucide icons.

---

## 6. Supabase Edge Functions Audit

Existing Edge Functions located in `supabase/functions/`:

1. **`razorpay-checkout/index.ts`:**
   - Creates authenticated Razorpay order objects via server-side Razorpay API keys.
   - Computes checksums and returns checkout payload.
2. **`razorpay-webhook/index.ts`:**
   - Validates webhook signatures using `RAZORPAY_WEBHOOK_SECRET`.
   - Transitions `turf_payments` and `turf_bookings` records transactionally via `service_role`.
3. **`send-push-notification/index.ts`:**
   - Sends Expo Push Notifications to active mobile devices registered in `user_push_tokens`.

---

## 7. Environment Configuration & Deployment Setup

### 7.1 Environment Variable Audit (Names Only)
- **Mobile Client (`.env`, `.env.local`):**
  - `EXPO_PUBLIC_SUPABASE_URL`: Active Supabase project URL (`https://cbhwklzzitphvmfykvea.supabase.co`).
  - `EXPO_PUBLIC_SUPABASE_ANON_KEY`: Public client anonymous key.
- **Backend / Edge Functions Secrets (Supabase Vault / Secret Manager):**
  - `SUPABASE_SERVICE_ROLE_KEY`: Privileged backend execution key (never shipped to clients).
  - `RAZORPAY_KEY_ID`: Payment provider public merchant identifier.
  - `RAZORPAY_KEY_SECRET`: Payment provider private HMAC signing key.
  - `RAZORPAY_WEBHOOK_SECRET`: Webhook verification secret.
- **FORAY Control Admin Portal Requirements:**
  - `NEXT_PUBLIC_SUPABASE_URL`: Public Supabase endpoint.
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Public anon key for client-side session handoff.
  - `SUPABASE_SERVICE_ROLE_KEY`: Server-only secret for privileged admin operations and audit logging.
  - `NEXT_PUBLIC_APP_ENV`: Strict environment marker (`development` | `production`).

---

## 8. Summary of Risks & Reuse Points

1. **Authoritative Entities Must Not Be Recreated:**
   - `profiles`, `activities`, `communities`, `turf_bookings`, and `posts` are authoritative. FORAY Control will query and manage these existing tables directly.
2. **New Dedicated Schemas Required:**
   - To avoid polluting `public`, administrative tables (`admin`, `cms`, `growth`, `ads`, `operations`, `finance`, `trust`, `support`, `pulse`, `automation`) will be structured as clean, logically separated schemas or clearly namespaced relational structures.
3. **Service Role Security Boundary:**
   - The Next.js admin app must execute all mutations through Server Actions or API Route Handlers using authenticated server-side role and permission checks. No service-role keys may ever be exposed to the browser.

