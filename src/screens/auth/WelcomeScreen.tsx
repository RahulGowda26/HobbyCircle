// WelcomeScreen — The first impression of HobbyCircle.
// Full-screen activity photograph, hero copy, and two clear CTAs.
// Animated entrance for premium feel.

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Animated,
  Dimensions,
  TouchableOpacity,
  StatusBar,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../types/navigation';
import { HobbyCircleEmblem } from '../../components/brand/HobbyCircleEmblem';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

// Local hero asset — swap this path with a licensed photograph when ready
const HERO_IMAGE = require('../../assets/images/welcome-hero.jpg');

export function WelcomeScreen({ navigation }: Props) {
  // Entrance animation values
  const imageOpacity = useRef(new Animated.Value(0)).current;
  const contentTranslate = useRef(new Animated.Value(30)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const buttonScale = useRef(new Animated.Value(0.96)).current;

  useEffect(() => {
    // Staggered entrance animation
    Animated.sequence([
      // 1. Fade in background image
      Animated.timing(imageOpacity, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      // 2. Rise + fade in content
      Animated.parallel([
        Animated.timing(contentTranslate, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(contentOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.spring(buttonScale, {
          toValue: 1,
          friction: 8,
          tension: 100,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [imageOpacity, contentTranslate, contentOpacity, buttonScale]);

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        translucent
        backgroundColor="transparent"
      />

      {/* Full-screen background photograph */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: imageOpacity }]}>
        <Image
          source={HERO_IMAGE}
          style={styles.heroImage}
          resizeMode="cover"
          accessibilityLabel="Friends playing badminton together outdoors"
        />
      </Animated.View>

      {/* Gradient overlay — enables readability without hiding the photo */}
      <LinearGradient
        colors={[
          'rgba(8,9,12,0.05)',
          'rgba(8,9,12,0.25)',
          'rgba(8,9,12,0.70)',
          'rgba(8,9,12,0.92)',
          '#08090C',
        ]}
        locations={[0, 0.2, 0.5, 0.78, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Safe area aware content */}
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        {/* Logo mark — top left */}
        <View style={styles.logoArea}>
          <HobbyCircleEmblem size={44} />
        </View>

        {/* Hero content — bottom */}
        <Animated.View
          style={[
            styles.heroContent,
            {
              opacity: contentOpacity,
              transform: [{ translateY: contentTranslate }],
            },
          ]}
        >
          {/* App name */}
          <Text style={styles.appName} accessibilityRole="header">
            Foray
          </Text>

          {/* Tagline */}
          <Text style={styles.tagline}>
            Find your people.{'\n'}Do what you love.
          </Text>

          {/* CTA area */}
          <Animated.View
            style={[styles.ctaArea, { transform: [{ scale: buttonScale }] }]}
          >
            {/* Primary CTA */}
            <TouchableOpacity
              id="welcome-get-started-btn"
              accessibilityRole="button"
              accessibilityLabel="Get Started"
              activeOpacity={0.9}
              onPress={() => navigation.navigate('SignUp')}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>Get Started</Text>
            </TouchableOpacity>

            {/* Secondary — Log In */}
            <TouchableOpacity
              id="welcome-login-link"
              accessibilityRole="button"
              accessibilityLabel="Already have an account? Log in"
              activeOpacity={0.7}
              onPress={() => navigation.navigate('Login')}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryText}>
                Already have an account?{' '}
                <Text style={styles.secondaryTextAccent}>Log in</Text>
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  heroImage: {
    width: '100%',
    height: SCREEN_HEIGHT,
  },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
  },
  logoArea: {
    paddingHorizontal: Spacing[6],
    paddingTop: Platform.OS === 'android' ? Spacing[8] : Spacing[4],
  },
  heroContent: {
    paddingHorizontal: Spacing[6],
    paddingBottom: Platform.OS === 'android' ? Spacing[8] : Spacing[6],
  },
  appName: {
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.display,
    color: Colors.neutral.white,
    letterSpacing: -0.5,
    marginBottom: Spacing[3],
  },
  tagline: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.lg,
    color: 'rgba(255,255,255,0.80)',
    lineHeight: FontSize.lg * 1.5,
    marginBottom: Spacing[8],
  },
  ctaArea: {
    gap: Spacing[3],
  },
  primaryButton: {
    height: 58,
    backgroundColor: Colors.brand.primary,
    borderRadius: Radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.brand.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 8,
  },
  primaryButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.button,
    color: '#08090C',
    letterSpacing: 0.3,
  },
  secondaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing[3],
  },
  secondaryText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: 'rgba(255,255,255,0.65)',
  },
  secondaryTextAccent: {
    fontFamily: FontFamily.semiBold,
    color: Colors.brand.primary,
  },
});
