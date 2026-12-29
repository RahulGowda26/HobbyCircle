// HomeTheme — Dedicated visual design tokens for the Foray Home Screen experience
// Synchronized with Global Color System & Dark Glass Specification:
// Canvas Background: #050505
// Glass Surfaces: #0C111A (primary), #101722 (secondary), #141C28 (elevated), #0D121B (nav)
// Brand Olive: #849B42 (primary), #A6BB58 (bright), #B6CF50 (highlight), #667C32 (deep)
// Text: #FFFFFF (primary), #C0C5CC (secondary), #9299A3 (muted), #626A75 (disabled)
// Reflections: Silver-blue edge highlight rgba(180, 205, 235, 0.12)

import { Colors } from '../../../theme/colors';

export const HomeTheme = {
  colors: {
    // ─── Backgrounds & Surfaces (Solid Black & Premium Dark Glass) ────────────
    bg: Colors.backgrounds.app,                 // #050505
    surfacePrimary: Colors.glass.primaryCard,   // #0C111A
    surfaceSecondary: Colors.glass.secondaryCard,// #101722
    surfaceInteractive: Colors.glass.elevatedCard,// #141C28
    bgElevated: Colors.backgrounds.elevated,     // #0D1118
    card: Colors.glass.primaryCard,             // #0C111A
    cardHover: Colors.glass.elevatedCard,       // #141C28
    cardElevated: Colors.glass.secondaryCard,   // #101722
    cardBorder: Colors.glass.edgeHighlightSubtle, // rgba(255, 255, 255, 0.08)
    cardBorderLight: 'rgba(255, 255, 255, 0.05)',
    cardBorderStrong: Colors.glass.edgeHighlight, // rgba(180, 205, 235, 0.12)
    cardBorderOlive: Colors.glass.edgeHighlightOlive, // rgba(132, 155, 66, 0.32)

    // ─── Primary Action Visual Identity ──────────────────────────────────────
    primary: Colors.olive.bright,               // #A6BB58
    primaryDark: Colors.olive.deep,             // #667C32
    primaryLight: Colors.glass.secondaryCard,   // #101722
    primaryBorder: Colors.glass.edgeHighlight,
    primaryText: '#050505',                     // Dark text on bright olive button
    accentSecondary: Colors.text.secondary,     // #C0C5CC

    // ─── Approved Natural Olive Accent Palette ───────────────────────────────
    olive: Colors.olive.primary,                // #849B42
    oliveBright: Colors.olive.bright,           // #A6BB58
    mint: Colors.olive.primary,
    mintDark: Colors.olive.deep,
    mintLight: Colors.olive.tint,
    mintBorder: Colors.olive.primary,
    mintText: Colors.olive.primary,

    // ─── Secondary Accents ───────────────────────────────────────────────────
    accentSoft: Colors.glass.secondaryCard,
    amber: Colors.semantic.warning,
    amberLight: 'rgba(245, 158, 11, 0.12)',
    amberBorder: 'rgba(245, 158, 11, 0.25)',
    amberText: '#FBBF24',
    blueLight: 'rgba(56, 189, 248, 0.12)',
    blueBorder: Colors.glass.edgeHighlight,
    blueText: '#38BDF8',

    // ─── Typography & Neutrals ───────────────────────────────────────────────
    textPrimary: Colors.text.primary,           // #FFFFFF
    textSecondary: Colors.text.secondary,       // #C0C5CC
    textMuted: Colors.text.muted,               // #9299A3
    textSubtle: Colors.text.disabled,           // #626A75
    textInverse: Colors.text.inverse,           // #050505

    // ─── Semantic & Badges ───────────────────────────────────────────────────
    error: Colors.semantic.error,
    errorLight: Colors.semantic.errorLight,
    success: Colors.semantic.success,
    badgeBg: Colors.olive.primary,

    // ─── Navigation & Accents ────────────────────────────────────────────────
    navBg: Colors.glass.navSurface,             // #0D121B
    navBorder: Colors.glass.edgeHighlight,
    navActive: Colors.olive.bright,             // #A6BB58
    navInactive: '#8E8E93',
  },
  radii: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    full: 9999,
  },
  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    full: 9999,
  },
  shadow: {
    card: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.35,
      shadowRadius: 6,
      elevation: 2,
    },
    hero: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 10,
      elevation: 3,
    },
  },
} as const;
