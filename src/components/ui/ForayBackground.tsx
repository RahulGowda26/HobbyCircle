// ForayBackground — Solid Black (#050505) Application Canvas
// Approved Specification: Pure solid black background, no large background gradients,
// no decorative colored glows. Glass reflections remain inside component styling.

import React from 'react';
import {
  View,
  StyleSheet,
  type ViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export interface ForayBackgroundProps extends ViewProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  disableAmbient?: boolean;
}

export function ForayBackground({
  children,
  style,
  ...props
}: ForayBackgroundProps) {
  return (
    <View style={[styles.container, style]} {...props}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000', // Pure black editorial canvas
  },
});
