export type GlassLevel = 'primary' | 'secondary' | 'control';

export interface GlassPaletteTokens {
  isDark: boolean;
  canvasBg: string;
  orbTopColor: string;
  orbMidColor: string;
  surfaceBg: Record<GlassLevel, string>;
  sheenColors: Record<GlassLevel, [string, string, string]>;
  specularColors: [string, string, string];
  borderColor: Record<GlassLevel, string>;
  innerEdgeColor: string;
  shadowColor: string;
  shadowOpacity: Record<GlassLevel, number>;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  divider: string;
  controlActiveBg: string;
  controlActiveText: string;
  controlInactiveText: string;
  pillTint: string;
  pillBorder: string;
  mediaPlaceholderBg: string;
  skeletonBone: string;
  skeletonBorder: string;
  statusBarStyle: 'light-content' | 'dark-content';
}

export const DARK_GLASS_TOKENS: GlassPaletteTokens = {
  isDark: true,
  canvasBg: '#000000',
  orbTopColor: 'rgba(233, 228, 220, 0.03)',
  orbMidColor: 'rgba(229, 196, 154, 0.025)',
  surfaceBg: {
    primary: 'rgba(17, 18, 22, 0.94)',
    secondary: 'rgba(25, 27, 32, 0.78)',
    control: 'rgba(25, 27, 32, 0.88)',
  },
  sheenColors: {
    primary: [
      'rgba(233, 228, 220, 0.04)',
      'rgba(233, 228, 220, 0.01)',
      'rgba(233, 228, 220, 0.02)',
    ],
    secondary: [
      'rgba(233, 228, 220, 0.03)',
      'rgba(233, 228, 220, 0.008)',
      'rgba(233, 228, 220, 0.015)',
    ],
    control: [
      'rgba(233, 228, 220, 0.045)',
      'rgba(233, 228, 220, 0.01)',
      'rgba(233, 228, 220, 0.02)',
    ],
  },
  specularColors: [
    'rgba(233, 228, 220, 0.14)',
    'rgba(233, 228, 220, 0.03)',
    'transparent',
  ],
  borderColor: {
    primary: 'rgba(233, 228, 220, 0.11)',
    secondary: 'rgba(233, 228, 220, 0.08)',
    control: 'rgba(233, 228, 220, 0.12)',
  },
  innerEdgeColor: 'rgba(233, 228, 220, 0.06)',
  shadowColor: '#000000',
  shadowOpacity: {
    primary: 0.38,
    secondary: 0.22,
    control: 0.18,
  },
  textPrimary: '#FFFFFF',
  textSecondary: 'rgba(233, 228, 220, 0.72)',
  textMuted: 'rgba(233, 228, 220, 0.48)',
  divider: 'rgba(233, 228, 220, 0.09)',
  controlActiveBg: '#E9E4DC',
  controlActiveText: '#000000',
  controlInactiveText: 'rgba(233, 228, 220, 0.68)',
  pillTint: 'rgba(233, 228, 220, 0.07)',
  pillBorder: 'rgba(233, 228, 220, 0.12)',
  mediaPlaceholderBg: 'rgba(25, 27, 32, 0.90)',
  skeletonBone: 'rgba(233, 228, 220, 0.10)',
  skeletonBorder: 'rgba(233, 228, 220, 0.06)',
  statusBarStyle: 'light-content',
};

export const LIGHT_GLASS_TOKENS: GlassPaletteTokens = {
  isDark: false,
  canvasBg: '#F1F3F7',
  orbTopColor: 'rgba(255, 255, 255, 0.92)',
  orbMidColor: 'rgba(203, 213, 225, 0.36)',
  surfaceBg: {
    primary: 'rgba(255, 255, 255, 0.66)',
    secondary: 'rgba(255, 255, 255, 0.48)',
    control: 'rgba(255, 255, 255, 0.56)',
  },
  sheenColors: {
    primary: [
      'rgba(255, 255, 255, 0.88)',
      'rgba(255, 255, 255, 0.46)',
      'rgba(241, 245, 249, 0.60)',
    ],
    secondary: [
      'rgba(255, 255, 255, 0.74)',
      'rgba(255, 255, 255, 0.32)',
      'rgba(248, 250, 252, 0.44)',
    ],
    control: [
      'rgba(255, 255, 255, 0.84)',
      'rgba(255, 255, 255, 0.40)',
      'rgba(241, 245, 249, 0.52)',
    ],
  },
  specularColors: [
    'rgba(255, 255, 255, 0.96)',
    'rgba(255, 255, 255, 0.35)',
    'transparent',
  ],
  borderColor: {
    primary: 'rgba(15, 23, 42, 0.09)',
    secondary: 'rgba(15, 23, 42, 0.07)',
    control: 'rgba(15, 23, 42, 0.10)',
  },
  innerEdgeColor: 'rgba(255, 255, 255, 0.85)',
  shadowColor: '#0F172A',
  shadowOpacity: {
    primary: 0.07,
    secondary: 0.04,
    control: 0.04,
  },
  textPrimary: '#0F172A',
  textSecondary: 'rgba(15, 23, 42, 0.68)',
  textMuted: 'rgba(15, 23, 42, 0.48)',
  divider: 'rgba(15, 23, 42, 0.08)',
  controlActiveBg: '#0F172A',
  controlActiveText: '#FFFFFF',
  controlInactiveText: 'rgba(15, 23, 42, 0.68)',
  pillTint: 'rgba(15, 23, 42, 0.055)',
  pillBorder: 'rgba(15, 23, 42, 0.10)',
  mediaPlaceholderBg: 'rgba(15, 23, 42, 0.06)',
  skeletonBone: 'rgba(15, 23, 42, 0.09)',
  skeletonBorder: 'rgba(15, 23, 42, 0.05)',
  statusBarStyle: 'dark-content',
};

export function getGlassTokens(isDark: boolean): GlassPaletteTokens {
  return isDark ? DARK_GLASS_TOKENS : LIGHT_GLASS_TOKENS;
}
