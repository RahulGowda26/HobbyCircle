// src/screens/home/components/HomeClosingBanner.tsx
// Closing Clubhouse Banner — Actual visual ending of the Home Screen
// Reuses exact existing asset (foray_home_closing_poster.jpg: 768 x 1024)
// Edge-to-edge full width horizontally, no surrounding card/borders, exact aspect ratio.

import React from 'react';
import { View, StyleSheet, Image, useWindowDimensions } from 'react-native';

const FORAY_POSTER = require('../../../assets/images/foray_home_closing_poster.jpg');
const POSTER_ASPECT_RATIO = 768 / 1024; // 0.75 (3:4 ratio)

export const HomeClosingBanner = React.memo(function HomeClosingBanner() {
  const { width } = useWindowDimensions();
  const bannerWidth = width;
  const bannerHeight = Math.round(bannerWidth / POSTER_ASPECT_RATIO);

  return (
    <View style={styles.container}>
      <Image
        source={FORAY_POSTER}
        style={{ width: bannerWidth, height: bannerHeight }}
        resizeMode="cover"
        accessibilityRole="image"
        accessibilityLabel="FORAY - More Than Hobbies, Real Connections"
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 0,
    paddingHorizontal: 0,
    backgroundColor: 'transparent',
  },
});
