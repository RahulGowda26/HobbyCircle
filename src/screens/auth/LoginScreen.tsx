// LoginScreen — Brand unified, clean authentication matching the reference mockup
// White/cream background, HobbyCircle logo, 3 large prominent realistic hobby photography cards (Explore, Play, Connect),
// Google / Apple / Email authentication positioned downwards, terms & conditions pinned to the bottom.
// Email auth now opens a keyboard-safe bottom sheet instead of an inline form.

import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../types/navigation';
import { AuthService } from '../../services/auth.service';
import { ErrorMessage } from '../../components/ui/ErrorMessage';
import { EmailAuthBottomSheet } from '../../components/modals/EmailAuthBottomSheet';
import { Colors, FontFamily, FontSize, Spacing } from '../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const LOGO_IMAGE = require('../../assets/images/foray_emblem.png');
const CARD_EXPLORE = require('../../assets/images/card_explore.jpg');
const CARD_PLAY = require('../../assets/images/card_play.jpg');
const CARD_CONNECT = require('../../assets/images/card_connect.jpg');

export function LoginScreen({ navigation }: Props) {
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingProvider, setLoadingProvider] = useState<'google' | 'apple' | null>(null);
  const [emailSheetVisible, setEmailSheetVisible] = useState(false);

  async function handleGoogleSignIn() {
    setFormError(null);
    setIsLoading(true);
    setLoadingProvider('google');
    try {
      await AuthService.signInWithGoogle();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Google sign-in failed. Please try again.';
      setFormError(message);
    } finally {
      setIsLoading(false);
      setLoadingProvider(null);
    }
  }

  async function handleAppleSignIn() {
    setFormError(null);
    setIsLoading(true);
    setLoadingProvider('apple');
    try {
      await AuthService.signInWithApple();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Apple sign-in failed. Please try again.';
      setFormError(message);
    } finally {
      setIsLoading(false);
      setLoadingProvider(null);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Top & Middle Section */}
        <View style={styles.topSection}>
          {/* Top Header with Logo & Skip */}
          <View style={styles.header}>
            <View style={styles.headerBrandRow}>
              <Image
                source={LOGO_IMAGE}
                style={styles.headerLogo}
                resizeMode="contain"
              />
              <Text style={styles.headerBrandText}>Foray</Text>
            </View>

            <TouchableOpacity
              id="login-skip-btn"
              accessibilityRole="button"
              accessibilityLabel="Sign in"
              activeOpacity={0.7}
              onPress={() => (navigation as any).navigate('SignIn')}
              style={styles.skipButton}
            >
              <Text style={styles.skipText}>Sign in</Text>
            </TouchableOpacity>
          </View>

          {/* Strong Headline & Subtitle */}
          <View style={styles.headlineArea}>
            <Text style={styles.headline} accessibilityRole="header">
              Turn your hobbies{'\n'}into real connections
            </Text>
            <Text style={styles.subheadline}>
              Meet people. Join activities. Explore together.
            </Text>
          </View>

          {/* 3 Prominent Large Real Photography Cards (Explore, Play, Connect) */}
          <View style={styles.cardsContainer}>
            {/* Decorative subtle accent sparkles */}
            <View style={styles.sparkleTopLeft}>
              <Text style={styles.sparkleChar}>✦</Text>
            </View>
            <View style={styles.sparkleBottomRight}>
              <Text style={styles.sparkleChar}>✦</Text>
            </View>

            <View style={styles.cardsRow}>
              {/* Card 1: Explore */}
              <View style={[styles.photoCard, styles.cardTilt1]}>
                <Image source={CARD_EXPLORE} style={styles.cardImage} resizeMode="cover" />
                <LinearGradient
                  colors={['transparent', 'rgba(10, 15, 20, 0.78)']}
                  style={styles.cardGradient}
                />
                <View style={styles.pillBadge}>
                  <Text style={styles.pillText}>🌲 Explore</Text>
                </View>
              </View>

              {/* Card 2: Play */}
              <View style={[styles.photoCard, styles.cardTilt2]}>
                <Image source={CARD_PLAY} style={styles.cardImage} resizeMode="cover" />
                <LinearGradient
                  colors={['transparent', 'rgba(10, 15, 20, 0.78)']}
                  style={styles.cardGradient}
                />
                <View style={styles.pillBadge}>
                  <Text style={styles.pillText}>🎾 Play</Text>
                </View>
              </View>

              {/* Card 3: Connect */}
              <View style={[styles.photoCard, styles.cardTilt3]}>
                <Image source={CARD_CONNECT} style={styles.cardImage} resizeMode="cover" />
                <LinearGradient
                  colors={['transparent', 'rgba(10, 15, 20, 0.78)']}
                  style={styles.cardGradient}
                />
                <View style={styles.pillBadge}>
                  <Text style={styles.pillText}>👥 Connect</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Error message if any */}
          {formError && (
            <View style={styles.errorWrapper}>
              <ErrorMessage message={formError} />
            </View>
          )}

          {/* Auth Buttons — always show the 3 provider options */}
          <View style={styles.authButtonsArea}>
            {/* 1. Continue with Google */}
            <TouchableOpacity
              id="login-google-btn"
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
              activeOpacity={0.88}
              onPress={handleGoogleSignIn}
              disabled={isLoading}
              style={styles.googleButton}
            >
              <View style={styles.googleIconCircle}>
                <Text style={styles.googleGText}>G</Text>
              </View>
              {loadingProvider === 'google' ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.googleButtonText}>Continue with Google</Text>
              )}
            </TouchableOpacity>

            {/* 2. Continue with Apple */}
            <TouchableOpacity
              id="login-apple-btn"
              accessibilityRole="button"
              accessibilityLabel="Continue with Apple"
              activeOpacity={0.88}
              onPress={handleAppleSignIn}
              disabled={isLoading}
              style={styles.whiteAuthButton}
            >
              <Ionicons name="logo-apple" size={21} color="#FFFFFF" style={styles.authButtonIcon} />
              {loadingProvider === 'apple' ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.whiteAuthButtonText}>Continue with Apple</Text>
              )}
            </TouchableOpacity>

            {/* 3. Continue with Email — opens registration or sign in */}
            <TouchableOpacity
              id="login-email-btn"
              accessibilityRole="button"
              accessibilityLabel="Continue with Email"
              activeOpacity={0.88}
              onPress={() => (navigation as any).navigate('PersonalDetails')}
              disabled={isLoading}
              style={styles.whiteAuthButton}
            >
              <Ionicons name="mail-outline" size={20} color="#FFFFFF" style={styles.authButtonIcon} />
              <Text style={styles.whiteAuthButtonText}>Continue with Email</Text>
            </TouchableOpacity>
          </View>

        </View>

        {/* Terms + Privacy pinned to the bottom */}
        <View style={styles.termsContainer}>
          <Text style={styles.termsText}>
            By continuing, you agree to our{'\n'}
            <Text
              style={styles.termsLink}
              onPress={() => navigation.navigate('SignUp')}
            >
              Terms of Service
            </Text>
            {' and '}
            <Text
              style={styles.termsLink}
              onPress={() => navigation.navigate('SignUp')}
            >
              Privacy Policy
            </Text>
            .
          </Text>
        </View>
      </ScrollView>

      {/* Email Auth Bottom Sheet */}
      <EmailAuthBottomSheet
        visible={emailSheetVisible}
        onClose={() => setEmailSheetVisible(false)}
        onNavigateToSignUp={() => {
          setEmailSheetVisible(false);
          navigation.navigate('SignUp');
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing[6],
    paddingTop: Platform.OS === 'android' ? Spacing[3] : Spacing[2],
    paddingBottom: Platform.OS === 'android' ? Spacing[6] : Spacing[4],
  },
  topSection: {
    flexShrink: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing[2],
    marginBottom: Spacing[4],
  },
  headerBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  headerLogo: {
    width: 36,
    height: 36,
    borderRadius: 9,
  },
  headerBrandText: {
    fontFamily: FontFamily.bold,
    fontSize: 21,
    color: '#FFFFFF',
    letterSpacing: -0.4,
  },
  skipButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  skipText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#D1D5DB', // Neutral white/grey instead of green
  },
  headlineArea: {
    marginBottom: Spacing[4],
  },
  headline: {
    fontFamily: FontFamily.extraBold,
    fontSize: 27,
    lineHeight: 33,
    color: '#FFFFFF',
    letterSpacing: -0.6,
    marginBottom: 6,
  },
  subheadline: {
    fontFamily: FontFamily.medium,
    fontSize: 14.5,
    color: '#94A3B8',
    lineHeight: 21,
  },
  cardsContainer: {
    position: 'relative',
    marginVertical: Spacing[3],
    paddingVertical: Spacing[1],
  },
  sparkleTopLeft: {
    position: 'absolute',
    top: -10,
    left: 2,
    zIndex: 10,
  },
  sparkleBottomRight: {
    position: 'absolute',
    bottom: -10,
    right: 4,
    zIndex: 10,
  },
  sparkleChar: {
    fontSize: 22,
    color: 'rgba(255, 255, 255, 0.4)', // Monochromatic white/grey instead of green
    opacity: 0.7,
  },
  cardsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 0,
  },
  photoCard: {
    // 3 prominent cards: each card gets 1/3 of the available width with 12px gap
    width: (SCREEN_WIDTH - 48 - 24) / 3,
    height: 225, // Significantly taller and larger images as requested!
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  cardTilt1: {
    transform: [{ rotate: '-3deg' }],
  },
  cardTilt2: {
    transform: [{ rotate: '0deg' }],
  },
  cardTilt3: {
    transform: [{ rotate: '3deg' }],
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  cardGradient: {
    ...StyleSheet.absoluteFill,
  },
  pillBadge: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.68)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  pillText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  errorWrapper: {
    marginTop: Spacing[3],
  },
  authButtonsArea: {
    // Moved downwards with generous breathing room below the larger photography cards
    marginTop: Spacing[10],
    gap: 14,
  },
  googleButton: {
    height: 54,
    backgroundColor: '#252A33',
    borderRadius: 27,
    borderWidth: 1,
    borderColor: '#303A49',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing[4],
  },
  googleIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    left: 16,
  },
  googleGText: {
    fontFamily: FontFamily.extraBold,
    fontSize: 15,
    color: '#4285F4',
  },
  googleButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    color: '#F5F7FA',
    letterSpacing: 0.1,
  },
  whiteAuthButton: {
    height: 54,
    backgroundColor: '#12141C',
    borderRadius: 27,
    borderWidth: 1,
    borderColor: '#1E2330',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing[4],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  authButtonIcon: {
    position: 'absolute',
    left: 20,
  },
  whiteAuthButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15.5,
    color: '#FFFFFF',
    letterSpacing: 0.1,
  },
  termsContainer: {
    alignItems: 'center',
    paddingHorizontal: Spacing[4],
    paddingTop: Spacing[4],
    paddingBottom: Platform.OS === 'android' ? Spacing[2] : Spacing[4],
    marginTop: 'auto', // Pinned to the very bottom
  },
  termsText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
  termsLink: {
    fontFamily: FontFamily.semiBold,
    color: '#F5F7FA',
    textDecorationLine: 'underline',
  },
});
