# FORAY — Global App Colour System & Dark Glass Redesign Audit

**Date:** 2026-11-04  
**Project:** FORAY (formerly HobbyCircle)  
**Status:** Audit Completed — Ready for Global Implementation  
**Author:** AI Pair Programmer (DeepMind Antigravity)

---

## 1. Existing Theme Architecture

The FORAY mobile application codebase currently utilizes a hybrid theme architecture:

1. **Central Theme Tokens (`src/theme/`)**:
   - `src/theme/colors.ts`: Defines `Colors` object with legacy Cult.fit-inspired athletic dark tokens (`#08090C`, `#05070A`), smoky glass card surfaces (`rgba(18, 20, 29, 0.78)`), legacy emerald green accents (`#10B981`), electric blue (`#0EA5E9`), neon lime (`#CCFF00`), and legacy purple aliases (`#0EA5E9`).
   - `src/theme/spacing.ts`: Defines 4px grid spacing (`Spacing`) and border radii (`Radii`).
   - `src/theme/typography.ts`: Defines Inter font families (`FontFamily`), sizes (`FontSize`), and typography presets (`Typography`).
   - `src/theme/index.ts`: Aggregates exports and defines shadow tokens (`Shadows`).

2. **Localized / Duplicate Theme Systems**:
   - `src/screens/home/theme/homeTheme.ts`: Implemented for the Home Screen with solid black (`#050505`) and Natural Olive (`#849B42`), but isolated to `src/screens/home/`.
   - `src/screens/explore/ExploreScreen.tsx`: Defines local `FORAY` color object with `#08090C`, `#12151D`, `#1E2330`, and neon yellow-green accent `#CCFF00`.
   - `src/screens/communities/CommunityDetailScreen.tsx`: Defines local constants (`BG_COLOR = '#08090C'`, `CARD_BG = '#12151D'`, `ACCENT_LIME = '#CCFF00'`).
   - `src/screens/profile/ProfileScreen.tsx`: Uses hardcoded `#08090C`, `#12151D`, `#CCFF00`, `#1E2330`.
   - `src/screens/tracker/`: Multiple tracker screens define category colors with purple (`#A78BFA`), neon lime (`#CCFF00`), and dark charcoal surfaces (`#08090C`).
   - `src/screens/chat/`: `ChatScreen.tsx` uses emerald green `#10B981` for outgoing message bubbles (`bubbleMe`).

3. **Background Inconsistencies**:
   - Several auth and onboarding screens previously referenced or imported `ForayBackground.tsx`, which rendered 4 large animated luminous orbs (emerald, blue, teal, lime).
   - Inactive/fallback navigation containers used `#08090C` or `#05070A`.

---

## 2. Target Locked Global Colour Palette

The application must standardize on the approved color palette and dark-glass design language across every screen and component:

### Main Backgrounds
- **Main app background**: `#050505`
- **Secondary background**: `#080A0D`
- **Elevated background**: `#0D1118`
- **Deep glass surface**: `#090D14`

### Dark Glass Surfaces
- **Primary glass card**: `#0C111A`
- **Secondary glass card**: `#101722`
- **Elevated glass card**: `#141C28`
- **Navigation surface**: `#0D121B`
- **Modal surface**: `#101722`

### Brand Olive Accent
- **Primary olive**: `#849B42` (secondary brand accents, borders, title icons)
- **Bright olive**: `#A6BB58` (important interactive CTAs, active tab icons/labels, spots left)
- **Highlight olive**: `#B6CF50` (selected states, focused borders)
- **Deep olive**: `#667C32` (pressed CTA states, outgoing bubble borders)

### Text Colours
- **Primary text**: `#FFFFFF` (headings, titles, active labels, high-contrast body)
- **Secondary text**: `#C0C5CC` (subtitles, descriptions, card details)
- **Muted text**: `#9299A3` (placeholders, metadata, timestamps)
- **Disabled text**: `#626A75` (disabled buttons, inactive indicators)

### Glass Edge Highlights & Borders
- **Subtle silver-blue edge highlights**: `rgba(255, 255, 255, 0.08)` / `rgba(180, 205, 235, 0.12)`
- **Restrained olive edge highlight**: `rgba(132, 155, 66, 0.32)` (for interactive tiles/cards)
- **No continuous neon outlines; no thick borders; no bright green borders around every card**.

---

## 3. Screen and Component Audit Matrix

| Category | Component / Screen | Existing Colors / Styling | Target Redesign |
| :--- | :--- | :--- | :--- |
| **Theme System** | `src/theme/colors.ts` | `#08090C`, `#05070A`, `rgba(18, 20, 29, 0.78)` (smoky), `#10B981`, `#CCFF00` | Update canonical semantic tokens to locked palette (`#050505`, `#0C111A`, `#101722`, `#849B42`, `#A6BB58`, `#C0C5CC`, `#9299A3`) |
| **Theme System** | `src/screens/home/theme/homeTheme.ts` | Dual theme system | Synchronize with `src/theme/colors.ts` tokens for 100% cohesion |
| **Navigation** | `GlassmorphicTabBar.tsx` | `#120E14` / `#181C26` gradient, muted grey `#8E8E93` | Deep dark-glass navigation surface `#0D121B`, silver-blue edge highlight, white inactive icons, bright olive `#A6BB58` active icon & label, Create capsule aligned |
| **Navigation** | `CreateOverlayModal.tsx` | `#0F121A`, `#1E2330`, `#CCFF00` icons | Modal surface `#101722`, silver-blue edge highlight, bright olive `#A6BB58` interactive icons, white typography |
| **Navigation** | `RootNavigator.tsx` | Fallback `#08090C`, nav theme `#10B981` | `#050505` fallback, primary olive `#849B42` |
| **Navigation** | `MainTabNavigator.tsx` | Scene style `#05070A`, active dot `#10B981` | Scene style `#050505`, active olive `#849B42` |
| **UI Components** | `PrimaryButton.tsx` | White `#FFFFFF` with black text | Bright olive `#A6BB58` background, `#050505` dark bold text, `#667C32` pressed |
| **UI Components** | `Button.tsx` | White primary, `#161922` secondary | Primary: Bright olive `#A6BB58` + dark text; Secondary: Dark glass `#101722` + white text; Destructive: controlled `#EF4444` |
| **UI Components** | `Card.tsx` | Smoky glass `rgba(18, 20, 29, 0.78)` | Primary glass card `#0C111A`, silver-blue border `rgba(180, 205, 235, 0.12)` |
| **UI Components** | `Chip.tsx` | Emerald `#10B981`, `#12141C` | Unselected: `#101722` + `#C0C5CC`; Selected: `#849B42` background/border + `#FFFFFF` text |
| **UI Components** | `FormTextInput.tsx` / `PasswordInput.tsx` | `#12141C` with `#303A49` focus | Dark glass `#0C111A`, silver-blue border, olive `#849B42` focus border, `#FFFFFF` text, `#9299A3` placeholder |
| **UI Components** | `AppDialog.tsx` | Near-black with white buttons | Modal surface `#101722`, bright olive `#A6BB58` confirm button, secondary dark glass cancel, silver-blue border |
| **UI Components** | `ForayBackground.tsx` | Animated colored orbs | Pure solid black background `#050505` |
| **Explore / Discovery** | `ExploreScreen.tsx` | Local `FORAY` with `#CCFF00`, `#08090C`, `#12151D` | Canvas `#050505`, primary glass `#0C111A`, secondary glass `#101722`, bright olive `#A6BB58` filter pills |
| **Explore / Discovery** | `ActivityCard.tsx` / `PeopleCard.tsx` | Smoky dark surfaces, neon accents | Deep dark glass `#0C111A`, subtle silver-blue reflection, olive action pills |
| **Explore / Discovery** | `DiscoverFilterModal.tsx` | `#12151D`, `#CCFF00` | Modal surface `#101722`, olive selection pills, `#FFFFFF` text |
| **Communities** | `CommunityDetailScreen.tsx` | Local `BG_COLOR`, `ACCENT_LIME = '#CCFF00'` | Canvas `#050505`, glass surfaces `#0C111A` / `#101722`, bright olive `#A6BB58` membership CTA |
| **Communities** | `CreateCommunityModal.tsx` | Dark grey with green accents | Modal surface `#101722`, olive inputs and CTAs |
| **Activities** | `ActivityDetailModal.tsx` | `#12141C`, `#1E2330` | Modal surface `#101722`, dark glass cards `#0C111A`, bright olive `#A6BB58` Join action |
| **Activities** | `CreateActivityModal.tsx` | `#12141C`, `#CCFF00` | Modal surface `#101722`, olive input highlights |
| **Chat** | `ChatListScreen.tsx` | `Colors.background`, `#161922` | Canvas `#050505`, dark glass cards `#0C111A`, olive unread badges |
| **Chat** | `ChatScreen.tsx` | Emerald `#10B981` outgoing bubbles | Canvas `#050505`, outgoing bubbles in olive `#849B42` with white text, incoming in secondary glass `#101722` |
| **Profile** | `ProfileScreen.tsx` | `#08090C`, `#12151D`, `#CCFF00` edit pill | Canvas `#050505`, stat cards in `#0C111A`, edit profile in bright olive `#A6BB58` outline |
| **Profile** | `EditProfileModal.tsx` / `MyBookingsModal.tsx` | Mixed grey cards | Modal surface `#101722`, glass cards `#0C111A` |
| **Tracker** | `TrackerHomeScreen.tsx` | Purple `#A78BFA`, neon lime `#CCFF00` | Canvas `#050505`, olive `#849B42` / `#A6BB58` metrics and action cards |
| **Tracker** | `HobbyTrackingHubModal.tsx` | Multi-colored tiles, purple `#A78BFA` | Modal surface `#101722`, category tiles in `#0C111A` with olive accents, purple removed |
| **Tracker** | `UniversalLiveSessionScreen.tsx` | Neon green/purple timers | Canvas `#050505`, olive tracking controls, high-contrast white metrics |
| **Auth** | `LoginScreen.tsx` / `SignUpScreen.tsx` / `WelcomeScreen.tsx` | `#08090C`, `#12141C`, white primary button | Canvas `#050505`, glass cards `#0C111A`, bright olive `#A6BB58` primary CTA |
| **Onboarding** | `OnboardingCoordinatorScreen.tsx` & steps | `#CCFF00` progress bar & buttons | Canvas `#050505`, bright olive `#A6BB58` progress & buttons |

---

## 4. Potential Compatibility Risks & Mitigations

1. **Remote Config & Visual Experience Builder**:
   - Remote Config returns sections for the Home Screen. The component renderers consume semantic tokens (`HomeTheme` / `Colors`).
   - *Mitigation*: Ensure `src/theme/colors.ts` and `src/screens/home/theme/homeTheme.ts` share the exact same palette values, preserving all existing section IDs and schema properties.
2. **Text Contrast & Readability**:
   - Moving from bright white primary buttons to bright olive (`#A6BB58`) requires dark readable text (`#050505`) to meet accessibility contrast ratios (> 4.5:1).
   - Secondary text (`#C0C5CC`) on `#0C111A` cards achieves a contrast ratio > 8:1.
3. **Map Tiles & GPS Controls**:
   - The user explicitly instructed: *"Do not force the global black background onto the actual map tiles. Style overlays, buttons and tracking controls using the new theme."*
   - *Mitigation*: Only apply the `#050505` canvas and `#101722` dark glass styling to map controls, headers, floating action buttons, and bottom sheets; leave the MapLibre / native map surface intact.
4. **Chat Usability**:
   - Outgoing messages in olive `#849B42` with `#FFFFFF` text must remain crisp, and incoming messages in `#101722` with `#FFFFFF` text must be clearly distinct.

---

## 5. Next Implementation Steps

1. **Update `src/theme/colors.ts`**: Set canonical tokens to the approved palette, add glass surfaces, edge highlights, text tokens, and olive palette.
2. **Synchronize `src/screens/home/theme/homeTheme.ts`**: Ensure 100% alignment with `colors.ts`.
3. **Update Shared UI Components (`src/components/ui/`)**:
   - `PrimaryButton.tsx`, `Button.tsx`: Bright olive `#A6BB58` with dark text `#050505`.
   - `Card.tsx`: Deep dark glass `#0C111A` with silver-blue border `rgba(180, 205, 235, 0.12)`.
   - `Chip.tsx`: Dark glass unselected, olive selected.
   - `FormTextInput.tsx`, `PasswordInput.tsx`, `OtpInput.tsx`: Dark glass `#0C111A`, silver-blue border, olive focus indicator.
   - `AppDialog.tsx`: Modal surface `#101722`, bright olive confirm button.
   - `Badge.tsx`: Semantic status colors.
   - `ForayBackground.tsx`: Solid black `#050505` canvas.
4. **Update Global Navigation**:
   - `GlassmorphicTabBar.tsx`: Deep dark-glass `#0D121B`, silver-blue edge highlight, bright olive `#A6BB58` active icon & text, aligned Create capsule.
   - `CreateOverlayModal.tsx`: Modal surface `#101722`, bright olive icons.
   - `MainTabNavigator.tsx`, `RootNavigator.tsx`: Solid black `#050505` backgrounds.
5. **Update Screens**:
   - `ExploreScreen.tsx` & explore components: replace `FORAY` local object with central palette, remove `#CCFF00`.
   - `CommunityDetailScreen.tsx` & community modals: replace local constants, remove `#CCFF00`.
   - `ProfileScreen.tsx` & profile modals: replace `#CCFF00` with bright olive, dark glass stat cards.
   - `ChatListScreen.tsx` & `ChatScreen.tsx`: dark glass surfaces, olive message bubbles, remove emerald.
   - `ActivityDetailModal.tsx` & activity modals: modal surface `#101722`, olive CTAs.
   - `TrackerHomeScreen.tsx`, `HobbyTrackingHubModal.tsx`, `UniversalLiveSessionScreen.tsx`: remove purple (`#A78BFA`) and `#CCFF00`, replace with olive tokens.
   - Auth & Onboarding screens: update backgrounds to `#050505`, primary button to bright olive, remove `#CCFF00`.
6. **Compile, Test, and Verify on Physical Emulator**:
   - Run `npx tsc --noEmit` and `cd admin && npx tsc --noEmit`.
   - Bundle Android dev bundle and assemble APK.
   - Deploy to `emulator-5554` and inspect across Home, Discovery, Chat, Profile, Tracker, and Modals.

