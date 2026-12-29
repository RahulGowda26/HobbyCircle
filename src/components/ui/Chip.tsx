import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../theme';

export type ChipVariant = 'neutral' | 'primary' | 'success' | 'outline';
export type ChipSize = 'sm' | 'md';

export interface ChipProps {
  label: string;
  icon?: React.ReactNode;
  selected?: boolean;
  pill?: boolean;
  variant?: ChipVariant;
  size?: ChipSize;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function Chip({
  label,
  icon,
  selected = false,
  pill = false,
  variant = 'neutral',
  size = 'md',
  onPress,
  style,
  textStyle,
}: ChipProps) {
  const isInteractive = !!onPress;

  const containerStyles = [
    styles.base,
    styles[size],
    pill ? styles.pillRadius : styles.standardRadius,
    selected ? styles.selected : styles[variant],
    style,
  ];

  const labelStyles = [
    styles.label,
    styles[`${size}Label` as keyof typeof styles],
    selected ? styles.selectedLabel : styles[`${variant}Label` as keyof typeof styles],
    textStyle,
  ];

  const content = (
    <>
      {icon ? <View style={styles.iconWrapper}>{icon}</View> : null}
      <Text style={labelStyles} numberOfLines={1}>
        {label}
      </Text>
    </>
  );

  if (isInteractive) {
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.7}
        style={containerStyles}
        accessibilityRole="button"
        accessibilityState={{ selected }}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={containerStyles}>{content}</View>;
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  standardRadius: {
    borderRadius: Radii.chip,
  },
  pillRadius: {
    borderRadius: Radii.full,
  },

  // Sizes
  sm: {
    height: 28,
    paddingHorizontal: Spacing[2.5],
  },
  md: {
    height: 32,
    paddingHorizontal: Spacing[3],
  },

  iconWrapper: {
    marginRight: Spacing[1],
  },

  // Variants
  neutral: {
    backgroundColor: Colors.glass.secondaryCard, // #101722
    borderWidth: 1,
    borderColor: Colors.glass.edgeHighlight, // Silver-blue edge reflection
  },
  primary: {
    backgroundColor: Colors.glass.elevatedCard, // #141C28
    borderWidth: 1,
    borderColor: Colors.glass.edgeHighlight,
  },
  success: {
    backgroundColor: Colors.olive.tint,
    borderWidth: 1,
    borderColor: Colors.olive.primary,
  },
  outline: {
    backgroundColor: Colors.transparent,
    borderWidth: 1,
    borderColor: Colors.glass.edgeHighlight,
  },

  // Selected State — Bright Olive accent
  selected: {
    backgroundColor: Colors.olive.tint,
    borderWidth: 1.5,
    borderColor: Colors.olive.primary, // #849B42
  },

  // Labels
  label: {
    fontFamily: FontFamily.medium,
  },
  smLabel: {
    fontSize: 11,
    lineHeight: 14,
  },
  mdLabel: {
    fontSize: FontSize.metadata,
    lineHeight: 16,
  },

  neutralLabel: {
    color: Colors.text.secondary, // #C0C5CC
  },
  primaryLabel: {
    color: Colors.text.primary, // #FFFFFF
  },
  successLabel: {
    color: Colors.olive.bright,
  },
  outlineLabel: {
    color: Colors.text.secondary,
  },
  selectedLabel: {
    color: '#FFFFFF',
    fontFamily: FontFamily.semiBold,
  },
});
