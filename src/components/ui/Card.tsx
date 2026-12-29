import React from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  type ViewProps,
  type TouchableOpacityProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Colors, Radii, Shadows, Spacing } from '../../theme';

export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps extends ViewProps {
  children?: React.ReactNode;
  onPress?: () => void;
  padding?: CardPadding;
  bordered?: boolean;
  elevated?: boolean;
  style?: StyleProp<ViewStyle>;
  activeOpacity?: number;
}

export function Card({
  children,
  onPress,
  padding = 'md',
  bordered = true,
  elevated = false,
  style,
  activeOpacity = 0.85,
  ...rest
}: CardProps) {
  const containerStyles = [
    styles.base,
    styles[`padding_${padding}` as keyof typeof styles],
    bordered && styles.bordered,
    elevated ? Shadows.sm : Shadows.none,
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={activeOpacity}
        onPress={onPress}
        style={containerStyles}
        accessibilityRole="button"
        {...(rest as TouchableOpacityProps)}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <View style={containerStyles} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: Colors.glass.primaryCard, // #0C111A
    borderRadius: Radii.card,
    overflow: 'hidden',
  },
  bordered: {
    borderWidth: 1,
    borderColor: Colors.glass.edgeHighlight, // Silver-blue edge reflection
  },
  padding_none: {
    padding: 0,
  },
  padding_sm: {
    padding: Spacing[2.5],
  },
  padding_md: {
    padding: Spacing[4],
  },
  padding_lg: {
    padding: Spacing[5],
  },
});
