// LoadingSplashScreen — Scrapbook collage loading screen for HobbyCircle
// Displays the brand-approved scrapbook artwork with polaroid photos,
// handwritten typography, mascot icon, and an animated loading progress bar.

import React from 'react';
import {
  View,
  Image,
  StyleSheet,
  Dimensions,
  StatusBar,
} from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const LOADING_BG = require('../../assets/images/loading_screen_bg.jpg');

interface LoadingSplashScreenProps {
  onAnimationComplete?: () => void;
  caption?: string;
}

export function LoadingSplashScreen({
  onAnimationComplete,
}: LoadingSplashScreenProps) {
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Full-screen Scrapbook Artwork */}
      <View style={StyleSheet.absoluteFill}>
        <Image
          source={LOADING_BG}
          style={styles.backgroundImage}
          resizeMode="cover"
          accessibilityLabel="FORAY loading screen"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#12141C',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backgroundImage: {
    width: '100%',
    height: '100%',
  },
});

