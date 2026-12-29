// Foray Design System — Global Color Tokens & Dark Glass Design Language
// Locked Theme Specification:
// Main Backgrounds:
//   Main app background: #050505
//   Secondary background: #080A0D
//   Elevated background: #0D1118
//   Deep glass surface: #090D14
// Dark Glass Surfaces:
//   Primary glass card: #0C111A
//   Secondary glass card: #101722
//   Elevated glass card: #141C28
//   Navigation surface: #0D121B
//   Modal surface: #101722
// Brand Olive Accent:
//   Primary olive: #849B42
//   Bright olive: #A6BB58
//   Highlight olive: #B6CF50
//   Deep olive: #667C32
// Text Colours:
//   Primary text: #FFFFFF
//   Secondary text: #C0C5CC
//   Muted text: #9299A3
//   Disabled text: #626A75
// Edge Reflections & Glass Highlights:
//   Silver-blue edge highlight: rgba(180, 205, 235, 0.12)
//   Subtle white border: rgba(255, 255, 255, 0.08)
//   Restrained olive border: rgba(132, 155, 66, 0.32)

export const EditorialPalette = {
  background: '#000000',
  primarySurface: '#111216',
  secondarySurface: '#191B20',
  champagne: '#E5C49A',
  warmIvory: '#E9E4DC',
  deepNavy: '#263D52',
  burgundy: '#873F37',
  burnishedCopper: '#B87948',
  textPrimary: '#E9E4DC',
  textSecondary: '#9E9A93',
  textMuted: '#78756E',
  textDisabled: '#57544E',
  hairline: 'rgba(233, 228, 220, 0.09)',
  border: 'rgba(233, 228, 220, 0.14)',
  champagneTint: 'rgba(229, 196, 154, 0.12)',
  navyTint: 'rgba(38, 61, 82, 0.26)',
  burgundyTint: 'rgba(135, 63, 55, 0.22)',
  copperTint: 'rgba(184, 121, 72, 0.18)',
} as const;

export const Colors = {
  // ─── Main Backgrounds ───────────────────────────────────────────────────────
  backgrounds: {
    app: '#000000',               // Main app canvas
    secondary: '#111216',         // Primary surface
    elevated: '#191B20',          // Secondary elevated surface
    deepGlass: '#0A0B0D',         // Deep obsidian surface
  },

  // ─── Apple-Inspired Editorial Tokens (Locked Profile & Community Redesign) ─
  editorial: {
    bg: '#080909',
    surface: '#151719',
    elevated: '#1C1F21',
    border: '#292D30',
    borderSubtle: '#222528',
    textPrimary: '#FFFFFF',
    textSecondary: '#A1A5A8',
    textMuted: '#6B7280',
    accent: '#C7E64A',            // Yellowish Olive/Lime
    accentMuted: '#9DAF43',       // Muted olive
    accentDark: '#1E2319',        // Dark olive surface
  },

  // ─── Dark Glass Surfaces ───────────────────────────────────────────────────
  glass: {
    primaryCard: '#0C111A',       // Primary glass card
    secondaryCard: '#101722',     // Secondary glass card
    elevatedCard: '#141C28',      // Elevated glass card
    navSurface: '#0D121B',        // Navigation bar surface
    modalSurface: '#101722',      // Modals & bottom sheets
    edgeHighlight: 'rgba(180, 205, 235, 0.12)', // Controlled silver-blue edge reflection
    edgeHighlightSubtle: 'rgba(255, 255, 255, 0.08)', // Thin neutral border
    edgeHighlightOlive: 'rgba(132, 155, 66, 0.32)',   // Restrained olive highlight
  },

  // ─── Brand Olive Accent ─────────────────────────────────────────────────────
  olive: {
    primary: '#849B42',           // Primary olive (secondary brand accents, borders)
    bright: '#A6BB58',            // Bright olive (primary interactive CTAs, active tab icons/labels)
    highlight: '#B6CF50',         // Highlight olive (selected states)
    deep: '#667C32',              // Deep olive (pressed states, outgoing message borders)
    tint: 'rgba(132, 155, 66, 0.12)', // Subtle olive background tint
  },

  // ─── Text Colours ───────────────────────────────────────────────────────────
  text: {
    primary: '#FFFFFF',           // Primary text: crisp white
    secondary: '#C0C5CC',         // Secondary text: clear readable slate
    muted: '#9299A3',             // Muted text: captions, timestamps, placeholders
    disabled: '#626A75',          // Disabled text: inactive buttons
    inverse: '#050505',           // Dark text on bright olive CTAs
  },

  // ─── Brand & Logo Accents (Backward-Compatible Object) ─────────────────────
  brand: {
    // Primary Action Visual Identity — Neutral White on Dark Glass
    primary: '#FFFFFF',           // Primary CTA surface (neutral high-contrast white)
    primaryDark: '#E5E7EB',       // Pressed state (light grey)
    primaryLight: '#141C28',      // Elevated dark glass surface
    selection: 'rgba(255, 255, 255, 0.12)', // Subtle neutral white tint for selections
    selectionBorder: '#FFFFFF',   // Neutral selection border
    primaryMuted: '#9299A3',      // Muted secondary text
    primaryBorder: 'rgba(180, 205, 235, 0.12)', // Silver-blue border
    primaryBorderSubtle: 'rgba(255, 255, 255, 0.08)',
    primaryText: '#000000',       // Text on white button (high contrast dark)

    // Secondary Action
    secondary: '#101722',         // Secondary glass card background
    navy: '#0C111A',

    // Olive Accents (replaces legacy emerald/lime/teal)
    emerald: '#849B42',           // Mapped to Primary Olive
    electricBlue: '#38BDF8',      // Soft sky blue for info only
    teal: '#849B42',              // Mapped to Primary Olive
    lime: '#A6BB58',              // Mapped to Bright Olive
    limeMuted: '#667C32',

    // Blue aliases
    blue: '#38BDF8',
    blueDark: '#0284C7',
    blueLight: 'rgba(56, 189, 248, 0.12)',

    // Purple mapped to dark glass / silver-blue (NO purple in theme)
    purple: '#A6BB58',            // Neutralized to bright olive
    purpleDark: '#667C32',
    purpleLight: 'rgba(132, 155, 66, 0.12)',

    // Green aliases mapped to Olive
    green: '#849B42',
    greenDark: '#667C32',
    greenLight: 'rgba(132, 155, 66, 0.12)',
    greenMuted: '#A6BB58',

    // Teal brand tokens mapped to Olive
    tealDark: '#667C32',
    tealLight: 'rgba(132, 155, 66, 0.12)',
    tealMuted: '#849B42',
  },

  // ─── Neutral Scale ──────────────────────────────────────────────────────────
  neutral: {
    white: '#FFFFFF',             // Primary text
    offWhite: '#050505',          // Main canvas
    gray50: '#0C111A',            // Primary glass
    gray100: '#101722',           // Secondary glass
    gray200: 'rgba(180, 205, 235, 0.12)', // Silver-blue edge highlight
    gray300: 'rgba(255, 255, 255, 0.08)', // Subtle border
    gray400: '#626A75',           // Disabled / inactive text
    gray500: '#9299A3',           // Muted text
    gray600: '#C0C5CC',           // Secondary body text
    gray700: '#E2E8F0',           // Light secondary
    gray800: '#F1F5F9',           // Near-white
    charcoal: '#FFFFFF',          // Headings
  },

  // ─── Semantic Status ────────────────────────────────────────────────────────
  semantic: {
    success: '#849B42',           // Primary olive success
    warning: '#F59E0B',           // Amber warning
    error: '#EF4444',             // Controlled red
    errorLight: 'rgba(239, 68, 68, 0.12)',
    errorBorder: 'rgba(239, 68, 68, 0.30)',
    info: '#38BDF8',              // Info sky blue
  },

  // ─── Overlays ───────────────────────────────────────────────────────────────
  overlay: {
    dark20: 'rgba(5, 5, 5, 0.20)',
    dark40: 'rgba(5, 5, 5, 0.40)',
    dark60: 'rgba(5, 5, 5, 0.60)',
    dark80: 'rgba(5, 5, 5, 0.85)',
    greenTint: 'rgba(132, 155, 66, 0.08)',
    atmospheric: 'rgba(132, 155, 66, 0.03)',
  },

  // ─── Surface (Editorial Charcoal) ───────────────────────────────────────────
  surface: {
    base: '#000000',              // Main app canvas: pure black
    card: '#111216',              // Primary charcoal surface
    cardHover: '#191B20',         // Secondary / pressed surface
    elevated: '#191B20',          // Modals, popovers, bottom sheets
    input: '#111216',             // Input field backgrounds
    inputBorder: 'rgba(233, 228, 220, 0.12)',
    inputBorderSubtle: 'rgba(233, 228, 220, 0.08)',
    inputFocused: '#E5C49A',      // Champagne focus outline
    secondaryButton: '#191B20',   // Secondary button surface
  },

  // ─── Transparent ────────────────────────────────────────────────────────────
  transparent: 'transparent',

  // ─── Standardized Semantic Shortcuts ─────────────────────────────────────────
  primary: '#E5C49A',           // Champagne primary CTA
  primaryPressed: '#B87948',    // Burnished copper pressed state
  status: '#E5C49A',
  background: '#000000',        // Pure black background
  cardSurface: '#111216',       // Primary surface
  primaryText: '#E9E4DC',       // Warm ivory primary text
  secondaryText: '#9E9A93',     // Muted neutral grey
  disabled: '#57544E',          // Disabled text
  metadataText: '#78756E',      // Metadata / timestamp
  border: 'rgba(233, 228, 220, 0.12)',
  borderSubtle: 'rgba(233, 228, 220, 0.08)',
  neutralFill: '#111216',
} as const;

export type ColorKey = typeof Colors;
