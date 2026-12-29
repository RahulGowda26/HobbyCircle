// HobbyCircle Design System — Unified Theme Export

export { Colors, EditorialPalette } from './colors';
export { Spacing, Radii, Radii as BorderRadius } from './spacing';
export { FontFamily, FontSize, LineHeight, LetterSpacing, Typography } from './typography';
export {
  ThemeProvider,
  useAppTheme,
  DarkThemeColors,
  LightThemeColors,
  type AppThemeMode,
  type ThemePreference,
  type AppThemeColors,
} from './ThemeContext';
export {
  getGlassTokens,
  DARK_GLASS_TOKENS,
  LIGHT_GLASS_TOKENS,
  type GlassLevel,
  type GlassPaletteTokens,
} from './glass';

export const Shadows = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  // Default cards have NO shadow; rely on 1px #E5E7EB border
  card: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
  },
  elevated: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  modal: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  // Neutralized glow fallback — no AI-looking purple glows
  glow: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
} as const;
