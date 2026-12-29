# FORAY — HOME SCREEN DATA INTEGRITY & MOCK PURGE AUDIT

**Target Supabase Project:** `cbhwklzzitphvmfykvea` (`https://cbhwklzzitphvmfykvea.supabase.co`)  
**Target Environment:** Development & Pilot Verification  
**Device Under Test:** Android Emulator `emulator-5554` (Pixel 10 Pro, Android 16 / SDK 36)  
**Authenticated Test Account:** `pilot_foray_test@gmail.com` (`790d077f-588a-461b-9a14-f0d7939115c7`)  
**Audit Date:** 2026-11-03  
**Status:** `FIXED AND VERIFIED`

---

## 1. EXECUTIVE SUMMARY

An extensive audit of the FORAY mobile application Home screen was conducted to eliminate all AI-generated mock/demo data, hardcoded fallback fabrications, and local seed injections.

### Identified & Purged Mock Data Sources:
1. **Fake Social Posts:** Hardcoded `REFERENCE_POSTS` (Arjun Rao basketball post, Sneha Kulkarni hiking post, Rohit Kumar football post with fake likes, comments, and engagement metrics) in `src/services/post.service.ts` injected unconditionally into `getCircleFeed()`.
2. **Fake Activity Cards on Home:** Hardcoded `getInitialSeedPlans()` (`seed-plan-1` Badminton at Play Arena, `seed-plan-2` Football at Bangalore Football Turf, `seed-plan-3` Hiking at Nandi Hills, `seed-plan-4` Cycling at Cubbon Park) in `src/services/friend-plan.service.ts` auto-injected into device `AsyncStorage`.
3. **Hardcoded Participant Avatars:** Hardcoded participant avatars and names ("Arjun" and "Priya", plus `extraParticipantsCount: 2`) in `HomePlanAndChallengesSection.tsx` mapped onto real activities.
4. **Hardcoded Map Pins & Counts:** Hardcoded `BASELINE_EXPLORE_ACTIVITIES` (12 fake activities: Evening Badminton, 5v5 Turf Football, etc.) in `src/utils/mapClustering.ts` and `HomeMapPreviewCard.tsx`, forcing a hardcoded "12 activities nearby" count.
5. **Fabricated Category Recommendation Counts:** Fallback array `[12, 8, 6, 7, 5]` in `HomeRecommendedSection.tsx` fabricated counts when categories had 0 matches.
6. **Hardcoded Goals:** `SEED_GOALS` ("Run 50 km", "Gym 12 sessions", etc.) in `src/services/goal.service.ts` injected into local device storage.
7. **Hardcoded Profiles & Mentions:** `REFERENCE_PROFILES` in `src/services/profile.service.ts` and `getDefaultSuggestions()` in `src/services/mention.service.ts` injecting fake users (Arjun Rao, Sneha Kulkarni, Rohit Kumar, Priya Sharma, Kavya S, Rahul V P).
8. **Underlying Database RLS Blocker:** Overly restrictive row-level security policy on `public.profiles` (`auth.uid() = id`), which blocked authenticated users from fetching profiles of activity creators, participants, community members, and potential matches.

All mock sources have been completely purged from the codebase. The RLS policies have been corrected in Supabase, and the application now exclusively displays 100% genuine records from the backend. When no records exist for a section, honest and elegant FORAY empty states are presented.

---

## 2. DATABASE INTEGRITY VERIFICATION

### 2.1 Supabase Project Connection
- **Reference:** `cbhwklzzitphvmfykvea`
- **Host:** `https://cbhwklzzitphvmfykvea.supabase.co`
- **Environment:** Development & Testing (Confirmed)

### 2.2 Table Row Counts (Verified via Postgres Query)
```sql
SELECT 'profiles' as tbl, count(*) as count FROM public.profiles
UNION ALL SELECT 'activities', count(*) FROM public.activities
UNION ALL SELECT 'posts', count(*) FROM public.posts
UNION ALL SELECT 'communities', count(*) FROM public.communities
UNION ALL SELECT 'user_hobbies', count(*) FROM public.user_hobbies
UNION ALL SELECT 'activity_participants', count(*) FROM public.activity_participants;
```
| Table | Row Count | Status | Notes |
|---|---|---|---|
| `profiles` | 3 | Genuine | `pilot_foray_test`, `Rahul Gowda` (`rahulgowda609`), `brewster` |
| `activities` | 1 | Genuine | `Hv dxb` (Created by Rahul Gowda `8f951c10-2481-4d36-95fd-099466d87a6c`) |
| `posts` | 0 | Genuine | Empty (0 user-generated posts currently published) |
| `communities` | 1 | Genuine | `Batminton` (Created by Rahul Gowda `8f951c10-2481-4d36-95fd-099466d87a6c`) |
| `user_hobbies` | 11 | Genuine | Hobbies selected by active registered users |
| `activity_participants` | 1 | Genuine | Host participant row for activity `Hv dxb` |

### 2.3 RLS Policies Applied (`20261103000000_fix_profiles_and_participants_rls.sql`)
1. **`public.profiles` SELECT Policy:**
```sql
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Profiles viewable by authenticated users" ON public.profiles;

CREATE POLICY "Profiles viewable by authenticated users"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    onboarding_completed = true
    OR auth.uid() = id
  );
```
2. **`public.activity_participants` DELETE Policy:**
```sql
DROP POLICY IF EXISTS "Participants can leave activity" ON public.activity_participants;

CREATE POLICY "Participants can leave activity"
  ON public.activity_participants FOR DELETE
  TO authenticated
  USING (
    auth.uid() = user_id
  );
```

---

## 3. CODE MODIFICATIONS & MOCK DATA PURGE

### 3.1 `src/services/post.service.ts`
- **Removed:** 146 lines of hardcoded `REFERENCE_POSTS` (Arjun Rao basketball post with fake 128 likes, Sneha Kulkarni hiking post with 247 likes, Rohit Kumar football post with 184 likes).
- **Modified:** `getCircleFeed()` now orders and returns only genuine posts from Supabase. On empty feed or error, returns `[]`.

### 3.2 `src/screens/home/components/HomeFromYourCircleFeed.tsx`
- **Added:** High-fidelity FORAY empty state card when `posts.length === 0`:
  - Icon: `images-outline` (#CCFF00 inside #1E232F circular pill)
  - Title: "No posts in your circle yet"
  - Subtitle: "Moments shared by your connections and communities will appear here."

### 3.3 `src/services/friend-plan.service.ts`
- **Removed:** 149 lines of `getInitialSeedPlans()` (`seed-plan-1` Badminton, `seed-plan-2` Football, etc.).
- **Modified:** `getPlans()` returns `[]` by default and automatically purges any legacy seed plans previously saved to `AsyncStorage` (`@hobbicircle:friend_plans:*`).

### 3.4 `src/screens/home/components/HomePlanAndChallengesSection.tsx`
- **Removed:** Hardcoded participant avatars (`Arjun` and `Priya`, `extraParticipantsCount: 2`).
- **Modified:** Maps authentic participants from `act.participants` (`id: p.user_id`, `name: p.profile?.first_name`, `avatarUrl: p.profile?.avatar_url`).
- **Verified:** When user has no scheduled activities or friend plans, displays the clean empty state:
  - Icon: `calendar-outline` (#CCFF00)
  - Title: "No upcoming plans scheduled"
  - Subtitle: "Coordinate a badminton game, football match, or weekend hike with friends."
  - Action Button: "Create New Plan"

### 3.5 `src/utils/mapClustering.ts`
- **Removed:** 322 lines of hardcoded `BASELINE_EXPLORE_ACTIVITIES` (fake Kalyan Nagar Turf, Play Arena, Nandi Hills explore items).
- **Modified:** `BASELINE_EXPLORE_ACTIVITIES` is now `[]`.

### 3.6 `src/screens/home/components/HomeMapPreviewCard.tsx`
- **Removed:** Injection of `BASELINE_EXPLORE_ACTIVITIES` and hardcoded default count of 12.
- **Modified:** Displays real count of activities nearby: `${displayCount} ${displayCount === 1 ? 'activity' : 'activities'} nearby`, or "No activities nearby" when count is 0.

### 3.7 `src/screens/home/components/NearbyMapModal.tsx`
- **Removed:** `BASELINE_EXPLORE_ACTIVITIES` state fallback.
- **Modified:** Renders only authentic database activities matching filters.

### 3.8 `src/screens/home/components/HomeRecommendedSection.tsx`
- **Removed:** Fabricated counts array `fallbackCounts = [12, 8, 6, 7, 5]`.
- **Modified:** Computes honest matching counts from genuine database activities.

### 3.9 `src/screens/home/components/HomeSpotlightCarousel.tsx`
- **Removed:** `DEFAULT_SPOTLIGHT_BASE` ("UNIFYD Music Festival" curated by Shah Rukh Khan, "Weekend Badminton Showdown", etc.).
- **Modified:** Returns `null` when there are no spotlight activities to avoid rendering empty section headers. Renders genuine database activities when present (verified displaying `Hv dxb`).

### 3.10 `src/services/goal.service.ts`
- **Removed:** 107 lines of `SEED_GOALS` ("Run 50 km", "Gym 12 sessions", etc.).
- **Modified:** `getUserGoals()` returns `[]` by default and sanitizes legacy seed goals from `AsyncStorage`.

### 3.11 `src/services/profile.service.ts`
- **Removed:** `REFERENCE_PROFILES` (Arjun Rao, Priya Sharma, Rohit Kumar, Sneha Kulkarni).
- **Modified:** `getPublicProfile()` returns `null` if the user is not found in Supabase.

### 3.12 `src/services/mention.service.ts`
- **Removed:** `getDefaultSuggestions()` returning fake users.
- **Modified:** Queries real onboarded users directly from Supabase `profiles` table.

---

## 4. EMULATOR VERIFICATION & LIVE EVIDENCE

The release APK was built, signed, installed, and verified on `emulator-5554` (Pixel 10 Pro) running with logged-in user `pilot_foray_test`.

### 4.1 Live Screen Dumps & UI Hierarchy Verification
1. **Spotlight Section:**
   - **Displayed:** Real Supabase activity `Hv dxb` (created by Rahul Gowda).
   - **Verification:** UNIFYD Music Festival / Shah Rukh Khan mock cards are 100% absent.
2. **Your Plans Section:**
   - **Displayed:** Empty state with calendar icon:
     - "No upcoming plans scheduled"
     - "Coordinate a badminton game, football match, or weekend hike with friends."
     - Button: "Create New Plan"
   - **Verification:** Seed badminton/football cards and fake attendees (Arjun, Priya, Rohan) are 100% absent.
3. **People You Might Connect With:**
   - **Displayed:** Real Supabase user `Rahul Gowda` (`rahulgowda609`, hobbies: Badminton, Cycling, "18.7 km away") with working "Connect" button.
   - **Verification:** Real cross-user discovery functioning with fixed RLS.
4. **Communities Section:**
   - **Displayed:** Real Supabase community `Batminton` (created by Rahul Gowda, 1 member, All levels).
   - **Verification:** Real community discovery and membership functioning.
5. **Feed Section ("From your circle"):**
   - **Displayed:** Elegant empty state card:
     - "No posts in your circle yet"
     - "Moments shared by your connections and communities will appear here."
   - **Verification:** Basketball post by Arjun Rao, hiking post by Sneha Kulkarni, and football post by Rohit Kumar are 100% absent.

### 4.2 Captured Evidence Artifacts
- `home_screen_clean.png` (file:///Users/rahulgowda/.gemini/antigravity/brain/4f184295-b3d7-4ab7-ad0d-db413c43113b/home_screen_clean.png)
- `foray_home_top_clean.png` (file:///Users/rahulgowda/.gemini/antigravity/brain/4f184295-b3d7-4ab7-ad0d-db413c43113b/foray_home_top_clean.png)
- `foray_home_plans_clean.png` (file:///Users/rahulgowda/.gemini/antigravity/brain/4f184295-b3d7-4ab7-ad0d-db413c43113b/foray_home_plans_clean.png)
- `foray_home_people_communities_clean.png` (file:///Users/rahulgowda/.gemini/antigravity/brain/4f184295-b3d7-4ab7-ad0d-db413c43113b/foray_home_people_communities_clean.png)
- `foray_home_feed_clean.png` (file:///Users/rahulgowda/.gemini/antigravity/brain/4f184295-b3d7-4ab7-ad0d-db413c43113b/foray_home_feed_clean.png)

---

## 5. FINAL STATUS MATRIX

| Requirement | Implementation Detail | Status |
|---|---|---|
| **Remove Fake Social Posts** | Purged `REFERENCE_POSTS` (Arjun Rao, Sneha Kulkarni, Rohit Kumar) from `post.service.ts` | `FIXED AND VERIFIED` |
| **Remove Fake Activity Cards** | Purged `getInitialSeedPlans()` (`seed-plan-1` to `4`) from `friend-plan.service.ts` | `FIXED AND VERIFIED` |
| **Remove Hardcoded Participants** | Replaced hardcoded Arjun & Priya in `HomePlanAndChallengesSection.tsx` with authentic participant mapping | `FIXED AND VERIFIED` |
| **Remove Hardcoded Map Pins** | Purged `BASELINE_EXPLORE_ACTIVITIES` from `mapClustering.ts` and `HomeMapPreviewCard.tsx` | `FIXED AND VERIFIED` |
| **Remove Fabricated Counts** | Removed `fallbackCounts = [12, 8, 6, 7, 5]` from `HomeRecommendedSection.tsx` | `FIXED AND VERIFIED` |
| **Remove Hardcoded Spotlight** | Removed `DEFAULT_SPOTLIGHT_BASE` (UNIFYD / SRK) from `HomeSpotlightCarousel.tsx` | `FIXED AND VERIFIED` |
| **Remove Hardcoded Goals** | Purged `SEED_GOALS` from `goal.service.ts` and sanitized legacy `AsyncStorage` | `FIXED AND VERIFIED` |
| **Remove Fake Profiles & Mentions** | Purged `REFERENCE_PROFILES` and `getDefaultSuggestions()`; connected to real Supabase profiles | `FIXED AND VERIFIED` |
| **Fix Backend RLS for Discovery** | Applied `20261103000000_fix_profiles_and_participants_rls.sql` allowing view of onboarded profiles | `FIXED AND VERIFIED` |
| **Honest Empty States** | Added clean, branded empty states for Feed and Plans sections | `FIXED AND VERIFIED` |
| **Clean Emulator Verification** | Verified live on Pixel 10 Pro emulator running signed release build | `FIXED AND VERIFIED` |

