import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Colors, Spacing } from '../../theme';

export interface DividerProps {
  spacing?: 'none' | 'sm' | 'md' | 'lg' | number;
  color?: string;
  inset?: number;
  style?: StyleProp<ViewStyle>;
}

export function Divider({
  spacing = 'sm',
  color = Colors.neutral.gray200,
  inset = 0,
  style,
}: DividerProps) {
  const getMargin = () => {
    if (typeof spacing === 'number') return spacing;
    switch (spacing) {
      case 'none':
        return 0;
      case 'sm':
        return Spacing[2]; // 8px
      case 'md':
        return Spacing[3]; // 12px
      case 'lg':
        return Spacing[4]; // 16px
      default:
        return Spacing[2];
    }
  };

  const marginVertical = getMargin();

  return (
    <View
      style={[
        styles.divider,
        {
          backgroundColor: color,
          marginVertical,
          marginLeft: inset,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  divider: {
    height: 1,
    width: '100%',
  },
});
