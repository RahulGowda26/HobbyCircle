// ForayWordmark — Renders the sleek "Foray" wordmark
// Designed for the Cult.fit-inspired dark aesthetic.

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FontFamily, Colors } from '../../theme';

interface ForayWordmarkProps {
  fontSize?: number;
  color?: 'brand' | 'white';
}

export function ForayWordmark({ fontSize = 26, color = 'white' }: ForayWordmarkProps) {
  const textColor = color === 'brand' ? Colors.neutral.white : '#FFFFFF';

  return (
    <View style={styles.container}>
      <Text
        style={[styles.text, { fontSize, color: textColor }]}
        numberOfLines={1}
        accessibilityRole="header"
      >
        FORAY
        <Text style={styles.dot}>.</Text>
      </Text>
    </View>
  );
}

// Backward-compatible alias
export const HobbyCircleWordmark = ForayWordmark;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  text: {
    fontFamily: FontFamily.extraBold,
    letterSpacing: 1.5,
    fontWeight: '900',
  },
  dot: {
    color: '#10B981',
    fontWeight: '900',
  },
});
