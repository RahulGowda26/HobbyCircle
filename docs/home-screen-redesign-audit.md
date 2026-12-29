# FORAY — Mobile Home Screen Redesign Audit (Locked Final Design)

**Date:** 2026-11-04  
**Project:** FORAY (formerly HobbyCircle)  
**Scope:** Complete Architecture, Locked Design System & Asset Conformance Audit  
**Author:** AI Pair Programmer (DeepMind Antigravity)  

---

## 1. Executive Summary

This audit establishes the concrete implementation plan for the **locked final Home Screen design** of FORAY, strictly adhering to the approved reference visuals:
1. **Quick Access 3 × 2 Grid Reference (`media_1793812176563_06b7f3aa.jpg`)**:
   - 3 columns × 2 rows with equal-sized rounded pill/card tiles.
   - Deep near-black surfaces (`#101010` / `#151515`) with subtle 1px olive-tinted specular borders (`rgba(132, 155, 66, 0.35)`).
   - Vibrant lime-olive `#A6BB58` / `#849B42` outline icons (size 26–28).
   - Crisp white `#FFFFFF` labels (size 13–14, semi-bold).
   - Unified, uniform styling across all 6 tiles. Complete elimination of any persistent focus rings, pointer lines, or green-filled tiles.
2. **Community Highlights, People You May Connect With & Your Communities Reference (`media_1793812166856_bb6af79c.jpg`)**:
   - **Community Highlights**: Megaphone section icon, subtitle, horizontal carousel of large image-led cards with community chip (`[👥 Community Name]`), status pill (`[FEATURED EVENT]`), bookmark icon, title, description, metadata row (`📅 Date | 🕒 Time | 📍 Venue`), attendee count + remaining spots in olive (`6 spots left`) + olive pill action button (`[Register ->]`), and olive pagination dots below.
   - **People You May Connect With**: People section icon, horizontal cards featuring circular avatar with online green status dot, name, `Hobby • Skill Level`, `📍 Distance away`, `📅 Availability`, and olive outline `[👤+ Connect]` action button.
   - **Your Communities**: Layers section icon, cover photo cards with `[✓ Member]` badge in top-left, title, `Category • Member count`, upcoming event indicator (`📅 X upcoming events`), and circular olive `(➔)` action button.
3. **Recommended for You Upgrade**:
   - Redesigned to use the identical high-fidelity, image-led card design language approved for Community Highlights.
   - Large image, recommendation reason badge (when supported by actual data, e.g. "Matches your hobbies", "Nearby activity"), title, date/time, distance, spots left, bookmark button, and contextual action button (`[Join Activity ->]` / `[View Details ->]`).

---

## 2. Locked Color Palette & Surface Tokens

| Token | Hex Value | Purpose |
| :--- | :--- | :--- |
| **Canvas Background** | `#050505` | Solid black, zero background gradients, zero glowing colored backdrops. |
| **Primary Card Surface** | `#101010` | Deep near-black solid surface for cards, feed items, and modals. |
| **Secondary Surface** | `#151515` | Inner cards, tile surfaces, and image containers. |
| **Interactive Surface** | `#1B1B1B` | Clickable buttons, hover/pressed states, and chips. |
| **Primary Olive** | `#849B42` | Primary brand accent for icons, active tabs, action buttons, and indicators. |
| **Brighter Olive** | `#A6BB58` | Highlights, badges, and high-visibility status indicators. |
| **Primary Text** | `#FFFFFF` | Headings, card titles, and button labels. |
| **Secondary Text** | `#B0B0B0` | Subtitles, metadata, timestamps, and secondary info. |
| **Neutral Border** | `rgba(255, 255, 255, 0.08)` | Subtle card separation borders. |
| **Tile Specular Border** | `rgba(132, 155, 66, 0.35)` | 1px subtle olive border for Quick Access tiles. |

---

## 3. Final Locked 10-Section Architecture & Component Mapping

| # | Section Name | Remote Config Key | Component | Approved Specifications |
| :- | :--- | :--- | :--- | :--- |
| **1** | Header | `header` | `HomeHeader` | Brand logo, search button, unread notification bell with count badge, profile avatar, dynamic personalized greeting, location dropdown (`Bengaluru`). Solid `#050505`. |
| **2** | Quick Access | `quick_access` | `HomeQuickAccessSection` | **3 × 2 Grid (Image 2)**: Row 1 (`Track`, `Plans`, `People`), Row 2 (`Activities`, `Communities`, `More`). `#121212` / `#151515` pill tiles, `18dp` radius, subtle olive border, olive icons (`#A6BB58`), white labels. Zero focus rings or connecting lines. |
| **3** | Spotlight | `spotlight_carousel` | `HomeSpotlightCarousel` | Curated activity card carousel with peeking previews, olive `#849B42` pagination dots, `#101010` surfaces, and "See all" header action. |
| **4** | Your Next Plan | `your_plans` | `HomeYourNextPlanSection` | Next booked upcoming activity card (date badge, thumbnail, time, participant count, "Confirmed" badge, See All) or photo discovery card when empty. |
| **5** | Recommended for You | `made_for_you` | `HomeRecommendedSection` | **Redesigned to High-Fidelity**: Large horizontal cards matching Community Highlights language: large image, bookmark button, recommendation reason pill, date/time, distance, spots left, and olive action button. |
| **6** | Community Highlights | `community_highlights` | `HomeCommunityHighlightsSection` | **Image 1 Layout**: Megaphone icon, subtitle, horizontal carousel: large image, `[👥 Community]` chip, `[FEATURED EVENT]` badge, bookmark, title, desc, `📅 Date | 🕒 Time | 📍 Venue`, participant avatars + `X going • Y spots left` (olive) + `[Register ->]` button, pagination dots. |
| **7** | People You May Connect With | `people_cards` | `HomePeopleCardsSection` | **Image 1 Layout**: People icon, horizontal cards: avatar with green online dot, name, `Hobby • Skill Level`, `📍 Distance away`, `📅 Availability`, and olive outline `[👤+ Connect]` button. |
| **8** | Your Communities | `joined_communities` | `HomeJoinedCommunitiesSection` | **Image 1 Layout**: Layers icon, cover image with `[✓ Member]` badge, community title, `Category • Members`, upcoming event indicator, and olive circle button `(➔)`. |
| **9** | Around the Circle | `social_feed` | `HomeFromYourCircleFeed` | Instagram-style vertical feed with author header, full-width media/map replay, caption, engagement bar (Like, Comment, Share, Bookmark), like count, and olive highlights. |
| **10** | Closing Banner | `closing_banner` | `HomeClosingBanner` | Edge-to-edge full width horizontally (`width: SCREEN_WIDTH`), original 3:4 ratio, authentic "MORE THAN HOBBIES, REAL CONNECTIONS." poster. True visual ending of scrollable content. |
| **11** | Bottom Navigation | *System* | `GlassmorphicTabBar` | Fixed floating 5-tab bar with restrained olive `#849B42` active indicator and create capsule border. Inactive icons white `#FFFFFF`. |

---

## 4. Preserved Brand Assets

1. **FORAY Brand Emblem Logo**:
   - Asset Path: `src/assets/images/foray_emblem.png`
   - Component: `src/components/brand/HobbimateLogo.tsx`
   - Preserved exactly without recreation, modification of proportions, or typography changes.
2. **Clubhouse Closing Banner**:
   - Asset Path: `src/assets/images/foray_home_closing_poster.jpg`
   - Dimensions: 768 × 1024 (3:4 ratio)
   - Component: `src/screens/home/components/HomeClosingBanner.tsx`
   - Rendered edge-to-edge horizontally (`width: SCREEN_WIDTH`, `height: Math.round(SCREEN_WIDTH * (1024 / 768))`).

---

## 5. Remote Config Compatibility (FORAY Control Phase 4)

- `RemoteConfigService` validates all 10 component types in `SUPPORTED_COMPONENT_TYPES`.
- `DEFAULT_HOME_CONFIG` defines all 10 sections in exact canonical order (orders 1 through 10).
- `validateAndSortSections` automatically synthesizes `community_highlights` if missing from remote payload, placing it directly below `made_for_you`.
- Changes are strictly isolated to DEV; STAGING and PRODUCTION are untouched.

---

## 6. Data Integrity & Verification Strategy

- No database tables or user records will be deleted or truncated.
- Real Supabase queries feed all sections (`HomeService.getHomeData`, `CommunityService.getMyCommunities`, `CommunityService.getFromYourCommunitiesFeed`, `PostService.getCircleFeed`).
- Verification executes TypeScript compilation on both mobile and admin (`npx tsc --noEmit`), builds the Android bundle and APK (`./gradlew assembleDebug`), and verifies every section and interaction live on `emulator-5554`.
