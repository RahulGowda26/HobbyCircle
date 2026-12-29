// src/theme/ThemeContext.tsx
// FORAY — Theme System supporting Dark, Light, & System Themes
// Persisted across app restarts via AsyncStorage.
// Locked Apple-Inspired Design Tokens with mature pastels.

import React, {
  createContext,
  useContext,
  useState,
  useMemo,
  useCallback,
  useEffect,
} from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type AppThemeMode = 'dark' | 'light';
export type ThemePreference = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = '@foray_theme_preference';

export interface AppThemeColors {
  bg: string;
  surface: string;
  elevated: string;
  border: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentMuted: string;
  accentDark: string;
  accentLight: string;
  danger: string;
  cardOverlay: string;
  inputBg: string;
  divider: string;
  // Unified Apple Accent Palette
  mint: string;
  skyBlue: string;
  coral: string;
  lavender: string;
  amber: string;
  peach: string;
  softYellow: string;
  olive: string;
  oliveBright: string;
}

export const DarkThemeColors: AppThemeColors = {
  bg: '#000000',
  surface: '#111216',
  elevated: '#191B20',
  border: 'rgba(233, 228, 220, 0.11)',
  borderSubtle: 'rgba(233, 228, 220, 0.07)',
  textPrimary: '#E9E4DC',
  textSecondary: '#9E9A93',
  textMuted: '#78756E',
  accent: '#E5C49A',
  accentMuted: '#B87948',
  accentDark: '#191B20',
  accentLight: 'rgba(229, 196, 154, 0.14)',
  danger: '#873F37',
  cardOverlay: 'rgba(17, 18, 22, 0.90)',
  inputBg: '#111216',
  divider: 'rgba(233, 228, 220, 0.09)',
  // Editorial Lifestyle Accent Palette
  mint: '#E5C49A',
  skyBlue: '#263D52',
  coral: '#873F37',
  lavender: '#B87948',
  amber: '#E5C49A',
  peach: '#B87948',
  softYellow: '#E9E4DC',
  olive: '#B87948',
  oliveBright: '#E5C49A',
};

export const LightThemeColors: AppThemeColors = {
  bg: '#F5F5F7',
  surface: '#FFFFFF',
  elevated: '#FAFAFC',
  border: '#E5E5EA',
  borderSubtle: '#ECECEF',
  textPrimary: '#111827',
  textSecondary: '#6B7280',
  textMuted: '#9CA3AF',
  accent: '#849B42',
  accentMuted: '#667C32',
  accentDark: '#F2F6E8',
  accentLight: 'rgba(132, 155, 66, 0.15)',
  danger: '#EF4444',
  cardOverlay: 'rgba(255, 255, 255, 0.85)',
  inputBg: '#FFFFFF',
  divider: '#E5E5EA',
  // Refined Apple Accent Palette
  mint: '#63B99A',
  skyBlue: '#38BDF8',
  coral: '#E58B83',
  lavender: '#A78BFA',
  amber: '#FBBF24',
  peach: '#E5A17F',
  softYellow: '#D8AD63',
  olive: '#849B42',
  oliveBright: '#A6BB58',
};

interface ThemeContextType {
  preference: ThemePreference;
  theme: AppThemeMode;
  isDark: boolean;
  colors: AppThemeColors;
  setPreference: (pref: ThemePreference) => Promise<void>;
  toggleTheme: () => void;
  setTheme: (mode: AppThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  preference: 'system',
  theme: 'dark',
  isDark: true,
  colors: DarkThemeColors,
  setPreference: async () => {},
  toggleTheme: () => {},
  setTheme: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preference, setPreferenceState] = useState<ThemePreference>('dark');
  const [, setIsLoaded] = useState(false);

  // Enforce dark-only theme: migrate any legacy preference to 'dark'
  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved && saved !== 'dark') {
          AsyncStorage.setItem(THEME_STORAGE_KEY, 'dark').catch(() => {});
        }
        setPreferenceState('dark');
      })
      .catch((err) => {
        console.warn('[ThemeContext] Failed to load theme preference:', err);
      })
      .finally(() => {
        setIsLoaded(true);
      });
  }, []);

  // FORAY is Dark-Only: theme is permanently locked to dark
  const resolvedTheme: AppThemeMode = 'dark';
  const isDark = true;
  const colors = DarkThemeColors;

  const setPreference = useCallback(async (_newPref: ThemePreference) => {
    setPreferenceState('dark');
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, 'dark');
    } catch (err) {
      console.warn('[ThemeContext] Failed to persist theme preference:', err);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    // Permanent Dark-Only: no-op to prevent light mode leakage
    setPreference('dark');
  }, [setPreference]);

  const setTheme = useCallback(
    (_mode: AppThemeMode) => {
      setPreference('dark');
    },
    [setPreference]
  );

  const value = useMemo(
    () => ({
      preference,
      theme: resolvedTheme,
      isDark,
      colors,
      setPreference,
      toggleTheme,
      setTheme,
    }),
    [preference, resolvedTheme, isDark, colors, setPreference, toggleTheme, setTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useAppTheme(): ThemeContextType {
  return useContext(ThemeContext);
}
