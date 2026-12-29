# FORAY — Complete Home Screen Redesign Documentation

**Date:** 2026-11-04  
**Project:** FORAY (formerly HobbyCircle)  
**Status:** Approved & Locked 10-Section Design Implemented & Verified  
**Author:** AI Pair Programmer (DeepMind Antigravity)  
**Target Device Tested:** Android Emulator (`Pixel_10_Pro` / `emulator-5554`)

---

## 1. Locked Design System & Visual Hierarchy

The FORAY Home Screen implements the locked design system and visual language derived from the approved references (`media_1793812166856_bb6af79c.jpg` and `media_1793812176563_06b7f3aa.jpg`):

- **Background**: Solid black (`#050505`). No background gradients, no neon green aura, and no colored background glow.
- **Surfaces & Cards**:
  - Primary Card Surface: `#101010` / `#121212`
  - Secondary Surface: `#151515`
  - Interactive Surface: `#181818` / `#1B1B1B`
  - Borders: 1px subtle neutral border (`rgba(255, 255, 255, 0.08)`) with subtle olive border accent where specified (`rgba(132, 155, 66, 0.32)` on Quick Access tiles).
  - No frosted-glass or smoky-glass styling.
- **Brand Accent**:
  - Primary Olive: `#849B42`
  - Bright Olive / Lime: `#A6BB58`
  - Used selectively for icons, status indicators, badges, and primary action buttons.
- **Typography & Text**:
  - Primary Text: `#FFFFFF` (headings, titles, active labels)
  - Secondary Text: `#B0B0B0` (subtitles, descriptions, metadata)
  - Subtle Muted Text: `#666666` (tertiary labels, subtle dividers)

---

## 2. Complete 10-Section Structure

The screen enforces the strict 10-section layout, followed by the edge-to-edge Clubhouse closing poster and fixed floating bottom navigation bar:

```
┌────────────────────────────────────────────────────────┐
│ 1. HEADER (Logo, Location Dropdown, Search, Bell, Ava) │
├────────────────────────────────────────────────────────┤
│ 2. QUICK ACCESS — 3 × 2 GRID                           │
│    [ Track ]      [ Plans ]       [ People ]           │
│    [ Activities ] [ Communities ] [ More ]             │
├────────────────────────────────────────────────────────┤
│ 3. SPOTLIGHT (Curated Carousel with Olive Dots)        │
├────────────────────────────────────────────────────────┤
│ 4. YOUR NEXT PLAN (Next Active Plan or Discovery Card) │
├────────────────────────────────────────────────────────┤
│ 5. RECOMMENDED FOR YOU (Large 310dp Image-Led Cards)   │
├────────────────────────────────────────────────────────┤
│ 6. COMMUNITY HIGHLIGHTS (Tournaments & Meetups)        │
├────────────────────────────────────────────────────────┤
│ 7. PEOPLE YOU MAY CONNECT WITH (Profile Cards + Online)│
├────────────────────────────────────────────────────────┤
│ 8. YOUR COMMUNITIES (Cover Cards + [✓ Member] Badge)   │
├────────────────────────────────────────────────────────┤
│ 9. AROUND THE CIRCLE (Instagram-Style Vertical Feed)   │
├────────────────────────────────────────────────────────┤
│ 10. CLOSING CLUBHOUSE BANNER (Edge-to-Edge 3:4 Poster) │
└────────────────────────────────────────────────────────┘
 [ FIXED FLOATING BOTTOM BAR: Home, Disc, Create, Chat, Profile ]
```

### Clean Deprecations & Consolidations
- **`search_bar`**: Consolidated into the dedicated Search button in `HomeHeader` which triggers `GlobalSearchModal`.
- **`map_preview`**: Omitted from Home screen body; interactive maps remain accessible via `NearbyMapModal` and Activity Tracking.
- **`custom_banner`**: Promotional banners omitted from Home screen body.

---

## 3. Detailed Component Implementations

### Section 1: Header, Greeting & Location (`HomeHeader.tsx`)
- **Brand Mark**: Authentic `foray_emblem.png` via `HobbimateLogo` with "FORAY." wordmark.
- **Header Actions**:
  - Search button (`Ionicons: search-outline`) triggering `GlobalSearchModal`.
  - Notification Bell (`Ionicons: notifications-outline`) with green unread dot triggering `NotificationModal`.
  - Circular profile avatar navigating to `ProfileTab`.
- **Greeting**: Dynamic personalized greeting ("Good morning / afternoon / evening, {name}").
- **Location Selector**: "📍 Bengaluru ∨" pill opening `LocationModal`.

### Section 2: Quick Access 3 × 2 Grid (`HomeQuickAccessSection.tsx`)
- **Exact match to Image 2 (`media_1793812176563_06b7f3aa.jpg`)**:
  - Row 1: `Track` (timer icon), `Plans` (calendar icon), `People` (people icon)
  - Row 2: `Activities` (sparkles icon), `Communities` (globe icon), `More` (grid icon)
  - Dark rounded pill tiles (`#121212`, `borderRadius: 18`)
  - 1px subtle olive border (`rgba(132, 155, 66, 0.32)`)
  - Vibrant lime-olive icons (`#A6BB58`, size 26)
  - Bold white labels (`#FFFFFF`, fontSize 13.5, `fontFamily: bold`)
  - All turquoise focus circles eliminated.

### Section 3: Spotlight Carousel (`HomeSpotlightCarousel.tsx`)
- Full-bleed horizontal card carousel.
- Date pill badge (`Thu, Nov 5`), bookmark button, realistic imagery.
- Title, short description, and olive `#849B42` pagination pill indicator.

### Section 4: Your Next Plan (`HomeYourNextPlanSection.tsx`)
- Calendar icon in olive + Section title "Your Next Plan" + "See all".
- Left date block ("NOV 5"), activity thumbnail, title, time ("5:30 PM • 0 people"), venue ("NES Sports Complex, Yelahanka"), and status pill ("Confirmed").
- Fallback empty discovery state with "Meet people" and "Join activities" buttons.

### Section 5: Recommended for You (`HomeRecommendedSection.tsx` — UPGRADED)
- **Upgraded from basic cards to the large image-led card design language**:
  - Large horizontal card (~310dp width, `#121212`, `borderRadius: 20`).
  - Realistic activity cover image (height 145dp) with subtle dark overlay.
  - Category chip in top-left (e.g. `[♡ Football]`).
  - Recommendation context pill with olive border (e.g. `[MATCHES YOUR HOBBIES]`, `[NEARBY ACTIVITY]`, or `[ADVANCED LEVEL]`).
  - Bookmark action button in top-right of image.
  - Bold white activity title and concise description.
  - Metadata row: Date | Time | Venue / Distance with subtle dividers.
  - Footer row: Attendee avatar stack + "X going • Y spots left" (with spots left highlighted in olive `#849B42`).
  - Primary action pill: `[Join Activity ->]` in solid olive `#849B42` with dark bold text.
  - Active pagination dots below the carousel.

### Section 6: Community Highlights (`HomeCommunityHighlightsSection.tsx`)
- **Exact match to Image 1 (`media_1793812166856_bb6af79c.jpg`)**:
  - Section header: Megaphone icon in olive + "Community Highlights" + subtitle "Tournaments, meetups and special events from your communities" + "See All >".
  - Large horizontal card (310dp width, `#121212`, `borderRadius: 20`).
  - Community chip: `[👥 Community Name]` with dark translucent pill.
  - Status badge: `[FEATURED EVENT]` with 1px olive border.
  - Bookmark action button.
  - Event title, short description, and date/time/venue row.
  - Footer: Attendee avatars stack + "24 going • 6 spots left" + `[Register ->]` pill in olive.
  - Pagination indicators below carousel.

### Section 7: People You May Connect With (`HomePeopleCardsSection.tsx`)
- **Exact match to Image 1 (`media_1793812166856_bb6af79c.jpg`)**:
  - Section header: People icon in olive + "People You May Connect With" + "See All >".
  - Horizontal cards (185dp width, `#121212`, `borderRadius: 20`).
  - Subtle top green tint overlay (`rgba(132, 155, 66, 0.06)`).
  - Circular avatar (68 × 68dp) with vibrant green online indicator dot at top-right.
  - Centered: Bold white name ("pilot_foray_test").
  - Centered: Hobby & Skill Level ("Tennis • Intermediate").
  - Centered: Distance row ("📍 0 km away").
  - Centered: Availability row ("📅 Usually weekends").
  - Centered: Outline Connect pill button (1px `#849B42` border, olive icon, white text "Connect" or "Requested").

### Section 8: Your Communities (`HomeJoinedCommunitiesSection.tsx`)
- **Exact match to Image 1 (`media_1793812166856_bb6af79c.jpg`)**:
  - Section header: Layers icon in olive + "Your Communities" + "See All >".
  - Horizontal cards (215dp width, `#121212`, `borderRadius: 20`).
  - Cover image (height 125dp) with `[✓ Member]` dark pill badge in top-left.
  - Bold white community title ("Bengaluru Strikers").
  - Subtitle: "Club • 1 member".
  - Footer row: `📅 1 upcoming event` in olive `#A6BB58` + circular `(➔)` action button in olive `#849B42`.

### Section 9: Around the Circle (`HomeFromYourCircleFeed.tsx`)
- Speech bubble icon in olive + "Around the Circle".
- Filter pills: `All` (active olive pill), `Connections`, `Communities`, and settings icon.
- Vertical feed cards or empty card with camera icon ("No moments shared yet").

### Section 10: Clubhouse Closing Banner (`HomeClosingBanner.tsx`)
- Authentic preserved poster asset: `src/assets/images/foray_home_closing_poster.jpg`.
- Rendered edge-to-edge horizontally (`width: SCREEN_WIDTH`), maintaining exact 3:4 aspect ratio.
- Features: "FORAY - More Than Hobbies, Real Connections. Find your circle through shared interests." with warm clubhouse illustration.
- Clean bottom padding to clear the floating bottom navigation bar.

### Section 11: Fixed Bottom Navigation Bar (`GlassmorphicTabBar.tsx`)
- Floating navigation bar with tabs: `Home`, `Discovery`, `Create (+)`, `Chat`, `Profile`.
- Active indicator and create capsule border in Natural Olive (`#849B42`).

---

## 4. Preserved Brand Assets

1. **Brand Logo Emblem**:
   - Asset Path: `src/assets/images/foray_emblem.png`
   - Component: `src/components/brand/HobbimateLogo.tsx`
   - Proportions, artwork, and wordmark typography are 100% preserved.
2. **Clubhouse Closing Banner**:
   - Asset Path: `src/assets/images/foray_home_closing_poster.jpg`
   - Resolution: 768 × 1024 (3:4 ratio)
   - Rendered edge-to-edge horizontally as the true visual ending of the scrollable content with scroll padding to clear the floating bottom navigation.

---

## 5. Backend Integrations & Data Integrity

- **Supabase RPC / RLS**: All queries operate through existing authenticated Supabase clients and RPCs (`foray_get_active_app_config`, `HomeService.getHomeData`, `CommunityService.getMyCommunities`, `CommunityService.getFromYourCommunitiesFeed`, `PostService.getCircleFeed`).
- **No Destructive Operations**: No database tables, records, users, activities, or posts were deleted or truncated.
- **Connection Management**: Sending connection requests seamlessly calls `ConnectionService.sendRequest(targetUserId)`.
- **Bookmark Persistence**: Bookmarking activities and posts persists via `SavedService`.

---

## 6. Remote Config Compatibility

- Retains complete compatibility with the FORAY Control Phase 4 remote configuration engine.
- Sections load dynamically through `RemoteConfigService.getActiveConfig('home_screen', 'dev', user.id)`.
- Deprecated section keys (`search_bar`, `map_preview`, `custom_banner`) safely return `null` in `renderHomeSection`.
- Staging and Production remote configurations remain completely isolated and untouched.

---

## 7. Verification Summary & Test Evidence

| Check | Result | Evidence |
| :--- | :--- | :--- |
| Mobile TypeScript | **PASSED** | `npx tsc --noEmit` exited with 0 errors |
| Admin TypeScript | **PASSED** | `cd admin && npx tsc --noEmit` exited with 0 errors |
| Android Bundle | **PASSED** | `npm run bundle:android:dev` bundled 1,446 modules cleanly |
| Android Gradle Build | **PASSED** | `./gradlew assembleDebug` succeeded in 11s |
| Emulator Installation | **PASSED** | `adb install -r app-debug.apk` succeeded on `emulator-5554` |
| Section 1: Header & Greeting | **PASSED** | Verified with logo, dynamic greeting, location pill, and icons |
| Section 2: Quick Access 3 × 2 | **PASSED** | Verified exact match to Image 2 with olive borders and icons |
| Section 3: Spotlight Carousel | **PASSED** | Verified full-bleed cards, bookmark, olive dots |
| Section 4: Your Next Plan | **PASSED** | Verified date block, activity thumbnail, "Confirmed" status |
| Section 5: Recommended for You | **PASSED** | Verified upgraded 310dp cards, category chips, context badges, attendee avatars, spots left, bookmark, Join Activity button |
| Section 6: Community Highlights | **PASSED** | Verified exact match to Image 1 with megaphone icon, community chip, featured event badge, register button |
| Section 7: People You May Connect With | **PASSED** | Verified exact match to Image 1 with circular avatar, green online indicator dot, distance, availability, outline Connect button |
| Section 8: Your Communities | **PASSED** | Verified exact match to Image 1 with cover image, `[✓ Member]` badge, member count, upcoming event row, circular `(➔)` button |
| Section 9: Around the Circle | **PASSED** | Verified Instagram-style feed with filter chips |
| Section 10: Closing Poster | **PASSED** | Verified edge-to-edge horizontal rendering of authentic clubhouse poster |
| Quick Access: Track | **PASSED** | Opens Activity Tracking modal (Running, Walking, Cycling, etc.) |
| Quick Access: Plans | **PASSED** | Opens "My Plans & Schedule" modal |
| Quick Access: People | **PASSED** | Opens "Find People" modal |
| Quick Access: Activities | **PASSED** | Opens "All Activities" modal |
| Quick Access: Communities | **PASSED** | Opens "Explore Communities" modal |
| Quick Access: More | **PASSED** | Navigates to Discovery tab |
| Header: Search | **PASSED** | Opens Global Search modal |
| Header: Notifications | **PASSED** | Opens Notification modal with unread requests |
| Header: Location | **PASSED** | Opens Location & Radius selection modal |
| Activity Details Modal | **PASSED** | Tapping an activity opens full details modal |
