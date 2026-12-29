// HobbyCircle Design System — Typography Scale
// Font: Inter (loaded via expo-font / @expo-google-fonts/inter)

export const FontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extraBold: 'Inter_800ExtraBold',
} as const;

export const FontSize = {
  // 5 Primary Levels
  display: 28,          // Display hero
  section: 20,          // Section headers
  card: 16,             // Card & row headers
  row: 16,              // Row titles
  body: 14,             // Main body
  metadata: 12,         // Captions, timestamps, badges

  // Stepped-down secondary display
  displaySm: 24,

  // Compatibility Headings (mapped to clean scale)
  h1: 28,               // Aligned with display 28
  h2: 22,               // Stepped down from 26
  h3: 20,               // Standardized section 20
  h4: 18,               // Stepped down from 20

  // Compatibility Body
  xxl: 24,
  xl: 20,
  lg: 18,
  md: 16,               // Card / row 16
  base: 14,             // Standardized body 14
  sm: 14,               // Body 14

  // Compatibility Caption / micro
  xs: 12,               // Metadata 12
  xxs: 12,              // Metadata 12

  // Compatibility Button
  button: 15,           // Standard clean button text
  buttonSm: 14,
} as const;

export const LineHeight = {
  // Primary Level Line Heights
  display: 34,
  section: 26,
  card: 22,
  row: 22,
  body: 20,
  metadata: 16,

  // Compatibility proportional ratios
  tight: 1.15,
  snug: 1.25,
  normal: 1.4,
  relaxed: 1.6,
} as const;

export const LetterSpacing = {
  tight: -0.5,
  normal: 0,
  wide: 0.5,
  wider: 1,
  widest: 2,
} as const;

// 5 Primary Typography Presets for fast, consistent styling
export const Typography = {
  display: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.display,
    lineHeight: LineHeight.display,
    letterSpacing: -0.5,
  },
  section: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.section,
    lineHeight: LineHeight.section,
    letterSpacing: -0.2,
  },
  card: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.card,
    lineHeight: LineHeight.card,
  },
  row: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.row,
    lineHeight: LineHeight.row,
  },
  body: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.body,
    lineHeight: LineHeight.body,
  },
  bodyMedium: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.body,
    lineHeight: LineHeight.body,
  },
  metadata: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.metadata,
    lineHeight: LineHeight.metadata,
  },
  metadataMedium: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.metadata,
    lineHeight: LineHeight.metadata,
  },
} as const;
