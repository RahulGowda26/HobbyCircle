import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../theme';

export type BadgeVariant = 'neutral' | 'primary' | 'success' | 'warning' | 'error';

export interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  pill?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function Badge({
  label,
  variant = 'neutral',
  pill = false,
  style,
  textStyle,
}: BadgeProps) {
  return (
    <View
      style={[
        styles.base,
        pill ? styles.pillRadius : styles.standardRadius,
        styles[variant],
        style,
      ]}
    >
      <Text style={[styles.label, styles[`${variant}Label` as keyof typeof styles], textStyle]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 24,
    paddingHorizontal: Spacing[2],
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  standardRadius: {
    borderRadius: Radii.xs + 2, // 6px
  },
  pillRadius: {
    borderRadius: Radii.full,
  },
  label: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.metadata, // 12px
    lineHeight: 14,
  },

  // Variants
  neutral: {
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#232836',
  },
  primary: {
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(14, 165, 233, 0.3)',
  },
  success: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  warning: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  error: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },

  neutralLabel: {
    color: '#CBD5E1',
    fontWeight: '500',
  },
  primaryLabel: {
    color: '#38BDF8',
    fontWeight: '600',
  },
  successLabel: {
    color: '#10B981',
    fontWeight: '600',
  },
  warningLabel: {
    color: '#FBBF24',
    fontWeight: '600',
  },
  errorLabel: {
    color: '#F87171',
    fontWeight: '600',
  },
});
