<div align="center">
  <img src="docs/images/app-icon.png" alt="FORAY app icon" width="96" />
  <h1>FORAY (HobbyCircle)</h1>
  <p>Find nearby pickup games, weekend rides, reading circles, and hobby clubs. Built with Expo, React Native, TypeScript, and Supabase.</p>
  <p>
    <a href="#features">Features</a> &nbsp;|&nbsp;
    <a href="#screenshots">Screenshots</a> &nbsp;|&nbsp;
    <a href="#web-redesign-preview">Web Preview</a> &nbsp;|&nbsp;
    <a href="#getting-started">Setup</a> &nbsp;|&nbsp;
    <a href="#scripts-and-tests">Tests</a>
  </p>
</div>

---

FORAY connects people around real-world sessions, clubs, and shared interests across iOS, Android, and Web. The repository includes the mobile app (`src/`), Supabase migrations and Edge Functions (`supabase/`), a unified 79+ question-type registration form system, and a responsive editorial web redesign preview (`redesign-preview/`).

## Screenshots

### Mobile App (iOS & Android)

| Welcome & Auth | Home | Discover |
| --- | --- | --- |
| ![FORAY Welcome and Sign-In screen](docs/images/app-welcome.jpg) | ![FORAY Home dashboard with activity shortcuts](docs/images/app-home.jpg) | ![FORAY Discover cards for Activities, Communities, and People](docs/images/app-discover.jpg) |

| Communities | Community Detail | Track Activity | Log Activity |
| --- | --- | --- | --- |
| ![FORAY Communities directory](docs/images/app-communities.jpg) | ![FORAY Community detail feed and tabs](docs/images/app-community-detail.jpg) | ![FORAY live GPS Track Activity picker](docs/images/app-track-activity.jpg) | ![FORAY Log Activity picker](docs/images/app-log-activity.jpg) |

### Web App (Expo Web, Desktop)

![FORAY running on web in Chrome](docs/images/app-web-desktop.jpg)

### Discover Editorial Photography

| Activities | Communities | People |
| --- | --- | --- |
| ![Pickup badminton in urban park](docs/images/card-activities.jpg) | ![Evening garden table gathering](docs/images/card-communities.jpg) | ![Morning walk with camera and coffee](docs/images/card-people.jpg) |

## Features

- **Discovery**: Browse local Activities, Communities, and People with category/date filters, automatic radius expansion, and universal search.
- **Activities and RSVP**: Host or join sessions with capacity tracking, waitlists, restrictions, and Razorpay checkout support via Supabase Edge Functions.
- **Communities**: Create and join interest clubs with member rosters, updates, and custom membership forms.
- **Unified Dynamic Form System**:
  - `src/utils/formEngine.ts`: 79+ question types, multi-section conditional logic (AND/OR), circular dependency detection, typed validation (`consent`, `phone`, `email`, `url`, `date`, `time`, `month_year`, `number_range`, `date_range`, `matrix`, `repeatable_group`, `allow_other`), progress tracking, and DB-safe type mapping.
  - `src/components/forms/DynamicFormBuilder.tsx`: Template starter packs, chip-based option and matrix editors, visual multi-clause logic builder, section reordering, custom template persistence, and live preview modal.
  - `src/components/forms/DynamicFormRenderer.tsx`: Multi-section stepper, draft autosave and restore, searchable dropdowns, star and linear rating scales, ranking controls, structured contact/education/address groups, typed signature preview, private image uploads via `expo-image-picker`, and read-only summary view.
  - `src/screens/professional/ApplyToEventScreen.tsx`: Event application flow with team/group registration, unified validation, draft cleanup on submit, and status cards for every state (`accepted`, `submitted`, `under_review`, `waitlisted`, `rejected`, `withdrawn`).
- **GPS Route Tracking**: Live session tracking, background location tasks (native only), route replay, and MapLibre map views on mobile with a clean web fallback shim.
- **Chat and Notifications**: Direct and group chat with media cards, Expo audio playback, and push notification registration via Supabase Edge Functions.
- **Cross-Platform Web Build**: Configured for Expo SDK 57 web export (`react-native-web`, `react-dom`, `@expo/metro-runtime`) with Metro shims for `@maplibre/maplibre-react-native` and `react-native-razorpay`.

## Web Redesign Preview

The standalone preview in `redesign-preview/` applies archival color combinations from Sanzo Wada's *A Dictionary of Color Combinations* (switchable between Mineral Paper & Pine, Indigo Night & Ochre, and Sage Linen & Carmine). It runs with zero framework overhead and includes:

- Shrinking floating pill tab bar on scroll, expandable `+` quick menu, animated SVG icons, and 420ms press-and-hold tab shortcuts.
- Side drawer that pushes the canvas over, big `Instrument Serif` title shrinking into the sticky bar, horizontal swipe between tabs, and swipe-back detail panels.
- `Cmd+K` / `Ctrl+K` command menu, thumb-zone search, Amazon safe-triangle hover submenu on desktop, swipe-to-dismiss bottom sheets, and 6-digit OTP autofill.
- Stale-while-revalidate status indicator, replayable skeleton loaders, optimistic RSVP/Join/Follow/Save with Undo toasts, error rollback simulation, `Idempotency-Key` display, inline LQIP blur placeholders, compressed WebP images, and View Transitions.
- Complete metadata (SVG favicon, dynamic `<title>` and meta descriptions, Open Graph tags, clickable `tel:` and `mailto:` links on every page, custom 404 route, and `© 2026`).

To view it locally:

```bash
python3 -m http.server 4173 --directory redesign-preview
```

Then open `http://localhost:4173`.

## Tech Stack

| Layer | Tools |
| --- | --- |
| Mobile and Web App | Expo SDK 57 (`~57.0.19`), React 19, React Native 0.86, `react-native-web`, TypeScript |
| Navigation | React Navigation 7 (native stack and bottom tabs) |
| Backend | Supabase (Auth, Postgres, Storage, Realtime, Edge Functions) |
| Maps | `@maplibre/maplibre-react-native` (native) with web fallback shim |
| Payments | `react-native-razorpay` and Supabase Edge Functions |
| State and Storage | `@react-native-async-storage/async-storage`, client SWR cache |

## Project Structure

```text
.
├── App.tsx                       # App entry and providers
├── app.json                      # Expo iOS, Android, and Web config
├── metro.config.js               # Metro resolver with staging env & web shims
├── assets/                       # App icons, splash, and local Discover photos
├── docs/images/                  # Optimized screenshots used in this README
├── redesign-preview/             # Standalone Sanzo Wada responsive web preview
├── scripts/                      # Node test suites and security/build scripts
├── src/
│   ├── components/forms/         # DynamicFormBuilder and DynamicFormRenderer
│   ├── components/navigation/    # Floating bottom tab bar
│   ├── components/ui/            # Reusable primitives & KeyboardAwareContainer
│   ├── constants/                # Registration templates, hobbies, venues
│   ├── screens/                  # Auth, onboarding, home, discover, chat, pro
│   ├── services/                 # Supabase, chat, notifications, payments, GPS
│   ├── theme/                    # Colors, typography, glass tokens, ThemeContext
│   ├── utils/                    # Form engine, GPS math, activity discovery
│   └── web/shims/                # Web shims for MapLibre and Razorpay
└── supabase/                     # SQL migrations and Edge Functions
```

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example` and add your Supabase project values:

   ```bash
   cp .env.example .env.local
   ```

   Required variables:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
   - `EXPO_PUBLIC_RAZORPAY_KEY_ID` (optional public key ID for payments)

3. If you build Android with Firebase Cloud Messaging, place your own `google-services.json` at the repo root and `android/app/google-services.json`. Those files are gitignored.

4. Start the app:

   ```bash
   # Development client (Android / iOS)
   npm start

   # Run directly on Android or iOS
   npm run android
   npm run ios

   # Run in the browser
   npm run web
   ```

5. Export the static web bundle:

   ```bash
   npx expo export --platform web --output-dir dist-web
   ```

6. **Web OAuth Setup (Google / Apple):**
   - On web, `AuthService` uses `window.location.origin` as the redirect URL and Supabase enables `detectSessionInUrl: Platform.OS === 'web'`.
   - In **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**, add your web origin (for example `http://localhost:4174` and `http://localhost:4174/**`) while keeping the mobile deep link `Site URL` unchanged.
   - When serving `dist-web/` statically, enable SPA fallback to `index.html` so direct refreshes on client routes (such as `/Login`) do not return `404`.

## Scripts and Tests

```bash
# TypeScript typecheck
npx tsc --noEmit

# Dynamic form engine regression tests
node --test scripts/test-dynamic-form-builder.mjs

# Discover filtering and ranking tests
node --experimental-strip-types --test scripts/test-discover-redesign.mjs

# Security checks
npm run foray:security
```

## License

Source repository maintained by Rahul Gowda (`RahulGowda26`). Contact [hello@foray.club](mailto:hello@foray.club) for questions.
