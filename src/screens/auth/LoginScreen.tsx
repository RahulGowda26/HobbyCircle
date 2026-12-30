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
  useWindowDimensions,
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

const LOGO_IMAGE = require('../../assets/images/foray_emblem.png');
const CARD_EXPLORE = require('../../assets/images/card_explore.jpg');
const CARD_PLAY = require('../../assets/images/card_play.jpg');
const CARD_CONNECT = require('../../assets/images/card_connect.jpg');

export function LoginScreen({ navigation }: Props) {
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && width >= 900;
  const isWideDesktop = Platform.OS === 'web' && width >= 1180;

  // Dynamic card sizing so cards never clip on narrow viewports or stretch on desktop
  const mobileRowWidth = Math.min(width, 480);
  const mobileCardWidth = Math.floor((mobileRowWidth - 48 - 24) / 3);
  const desktopCardHeight = isWideDesktop ? 360 : 310;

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

  const renderCards = (desktop: boolean) => (
    <View style={[styles.cardsContainer, desktop && styles.cardsContainerDesktop]}>
      {/* Decorative subtle accent sparkles */}
      <View style={[styles.sparkleTopLeft, desktop && styles.sparkleTopLeftDesktop]}>
        <Text style={styles.sparkleChar}>✦</Text>
      </View>
      <View style={[styles.sparkleBottomRight, desktop && styles.sparkleBottomRightDesktop]}>
        <Text style={styles.sparkleChar}>✦</Text>
      </View>

      <View style={[styles.cardsRow, desktop && styles.cardsRowDesktop]}>
        {/* Card 1: Explore */}
        <View
          style={[
            styles.photoCard,
            styles.cardTilt1,
            desktop
              ? [styles.photoCardDesktop, { height: desktopCardHeight }]
              : { width: mobileCardWidth },
          ]}
        >
          <Image source={CARD_EXPLORE} style={styles.cardImage} resizeMode="cover" />
          <LinearGradient
            colors={['transparent', 'rgba(10, 15, 20, 0.78)']}
            style={styles.cardGradient}
          />
          <View style={[styles.pillBadge, desktop && styles.pillBadgeDesktop]}>
            <Text style={[styles.pillText, desktop && styles.pillTextDesktop]}>🌲 Explore</Text>
          </View>
        </View>

        {/* Card 2: Play */}
        <View
          style={[
            styles.photoCard,
            styles.cardTilt2,
            desktop
              ? [styles.photoCardDesktop, styles.photoCardDesktopCenter, { height: desktopCardHeight + 18 }]
              : { width: mobileCardWidth },
          ]}
        >
          <Image source={CARD_PLAY} style={styles.cardImage} resizeMode="cover" />
          <LinearGradient
            colors={['transparent', 'rgba(10, 15, 20, 0.78)']}
            style={styles.cardGradient}
          />
          <View style={[styles.pillBadge, desktop && styles.pillBadgeDesktop]}>
            <Text style={[styles.pillText, desktop && styles.pillTextDesktop]}>🎾 Play</Text>
          </View>
        </View>

        {/* Card 3: Connect */}
        <View
          style={[
            styles.photoCard,
            styles.cardTilt3,
            desktop
              ? [styles.photoCardDesktop, { height: desktopCardHeight }]
              : { width: mobileCardWidth },
          ]}
        >
          <Image source={CARD_CONNECT} style={styles.cardImage} resizeMode="cover" />
          <LinearGradient
            colors={['transparent', 'rgba(10, 15, 20, 0.78)']}
            style={styles.cardGradient}
          />
          <View style={[styles.pillBadge, desktop && styles.pillBadgeDesktop]}>
            <Text style={[styles.pillText, desktop && styles.pillTextDesktop]}>👥 Connect</Text>
          </View>
        </View>
      </View>
    </View>
  );

  const renderAuthButtons = (desktop: boolean) => (
    <>
      {/* Error message if any */}
      {formError && (
        <View style={styles.errorWrapper}>
          <ErrorMessage message={formError} />
        </View>
      )}

      {/* Auth Buttons — always show the 3 provider options */}
      <View style={[styles.authButtonsArea, desktop && styles.authButtonsAreaDesktop]}>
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
    </>
  );

  const renderTerms = (desktop: boolean) => (
    <View style={[styles.termsContainer, desktop && styles.termsContainerDesktop]}>
      <Text style={[styles.termsText, desktop && styles.termsTextDesktop]}>
        By continuing, you agree to our{desktop ? ' ' : '\n'}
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
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isDesktopWeb && styles.scrollContentDesktop,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {isDesktopWeb ? (
          <View style={styles.desktopShell}>
            {/* Top Header */}
            <View style={[styles.header, styles.headerDesktop]}>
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
                activeOpacity={0.75}
                onPress={() => (navigation as any).navigate('SignIn')}
                style={[styles.skipButton, styles.skipButtonDesktop]}
              >
                <Text style={styles.skipText}>Sign in</Text>
              </TouchableOpacity>
            </View>

            {/* Balanced 2-column hero */}
            <View style={styles.desktopHero}>
              <View style={styles.desktopLeft}>
                <View style={styles.headlineAreaDesktop}>
                  <Text
                    style={[
                      styles.headlineDesktop,
                      !isWideDesktop && styles.headlineLaptop,
                    ]}
                    accessibilityRole="header"
                  >
                    Turn your hobbies{'\n'}into real connections
                  </Text>
                  <Text style={styles.subheadlineDesktop}>
                    Meet people. Join local activities. Explore communities and track what you love together.
                  </Text>
                </View>

                {renderAuthButtons(true)}
                {renderTerms(true)}
              </View>

              <View style={styles.desktopRight}>{renderCards(true)}</View>
            </View>

            {/* Subtle footer */}
            <View style={styles.desktopFooter}>
              <Text style={styles.desktopFooterText}>© 2026 FORAY</Text>
              <Text style={styles.desktopFooterText}>iOS · Android · Web</Text>
            </View>
          </View>
        ) : (
          <>
            {/* Top & Middle Section (Mobile / Compact Web) */}
            <View style={[styles.topSection, Platform.OS === 'web' && styles.mobileWebConstrain]}>
              {/* Top Header with Logo & Sign in */}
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

              {renderCards(false)}
              {renderAuthButtons(false)}
            </View>

            {renderTerms(false)}
          </>
        )}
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
  scrollContentDesktop: {
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingTop: 28,
    paddingBottom: 28,
  },
  desktopShell: {
    flex: 1,
    width: '100%',
    maxWidth: 1120,
    justifyContent: 'space-between',
  },
  desktopHero: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 56,
    paddingVertical: 32,
  },
  desktopLeft: {
    flex: 1,
    maxWidth: 440,
  },
  desktopRight: {
    flex: 1.15,
    maxWidth: 560,
    alignItems: 'center',
    justifyContent: 'center',
  },
  desktopFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  desktopFooterText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#64748B',
    letterSpacing: 0.2,
  },
  mobileWebConstrain: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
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
  headerDesktop: {
    marginBottom: 0,
    paddingBottom: 16,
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
  skipButtonDesktop: {
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  skipText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#D1D5DB', // Neutral white/grey instead of green
  },
  headlineArea: {
    marginBottom: Spacing[4],
  },
  headlineAreaDesktop: {
    marginBottom: 32,
  },
  headline: {
    fontFamily: FontFamily.extraBold,
    fontSize: 27,
    lineHeight: 33,
    color: '#FFFFFF',
    letterSpacing: -0.6,
    marginBottom: 6,
  },
  headlineDesktop: {
    fontFamily: FontFamily.extraBold,
    fontSize: 44,
    lineHeight: 50,
    color: '#FFFFFF',
    letterSpacing: -1.1,
    marginBottom: 14,
  },
  headlineLaptop: {
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.9,
  },
  subheadline: {
    fontFamily: FontFamily.medium,
    fontSize: 14.5,
    color: '#94A3B8',
    lineHeight: 21,
  },
  subheadlineDesktop: {
    fontFamily: FontFamily.regular,
    fontSize: 16.5,
    color: '#94A3B8',
    lineHeight: 25,
  },
  cardsContainer: {
    position: 'relative',
    marginVertical: Spacing[3],
    paddingVertical: Spacing[1],
  },
  cardsContainerDesktop: {
    width: '100%',
    marginVertical: 0,
    paddingVertical: 16,
  },
  sparkleTopLeft: {
    position: 'absolute',
    top: -10,
    left: 2,
    zIndex: 10,
  },
  sparkleTopLeftDesktop: {
    top: -2,
    left: 6,
  },
  sparkleBottomRight: {
    position: 'absolute',
    bottom: -10,
    right: 4,
    zIndex: 10,
  },
  sparkleBottomRightDesktop: {
    bottom: -2,
    right: 8,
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
    gap: 12,
  },
  cardsRowDesktop: {
    gap: 16,
    alignItems: 'center',
  },
  photoCard: {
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
  photoCardDesktop: {
    flex: 1,
    borderRadius: 24,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    ...Platform.select({
      web: {
        boxShadow: '0 22px 48px rgba(0, 0, 0, 0.6)',
      } as any,
    }),
  },
  photoCardDesktopCenter: {
    zIndex: 2,
    marginTop: -12,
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
  pillBadgeDesktop: {
    bottom: 16,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      } as any,
    }),
  },
  pillText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  pillTextDesktop: {
    fontSize: 13,
  },
  errorWrapper: {
    marginTop: Spacing[3],
  },
  authButtonsArea: {
    // Moved downwards with generous breathing room below the larger photography cards
    marginTop: Spacing[10],
    gap: 14,
  },
  authButtonsAreaDesktop: {
    marginTop: 0,
    gap: 12,
    maxWidth: 420,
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
  termsContainerDesktop: {
    alignItems: 'flex-start',
    paddingHorizontal: 0,
    paddingTop: 20,
    paddingBottom: 0,
    marginTop: 0,
    maxWidth: 420,
  },
  termsText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
  termsTextDesktop: {
    textAlign: 'left',
    fontSize: 12.5,
  },
  termsLink: {
    fontFamily: FontFamily.semiBold,
    color: '#F5F7FA',
    textDecorationLine: 'underline',
  },
});
