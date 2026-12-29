// ForayEmblem — Renders the approved Foray glowing emblem
// Separate from the wordmark so it can animate independently during launch.

import React from 'react';
import { Image, StyleSheet, type ImageStyle, type StyleProp } from 'react-native';

const EMBLEM_SOURCE = require('../../assets/images/foray_emblem.png');

interface ForayEmblemProps {
  size?: number;
  style?: StyleProp<ImageStyle>;
}

export function ForayEmblem({ size = 120, style }: ForayEmblemProps) {
  return (
    <Image
      source={EMBLEM_SOURCE}
      style={[
        styles.emblem,
        { width: size, height: size, borderRadius: Math.round(size * 0.22) },
        style,
      ]}
      resizeMode="contain"
      accessibilityLabel="Foray glowing logo emblem"
    />
  );
}

// Backward-compatible alias
export const HobbyCircleEmblem = ForayEmblem;

const styles = StyleSheet.create({
  emblem: {
    // Base styles — dimensions are set dynamically via props
  },
});
