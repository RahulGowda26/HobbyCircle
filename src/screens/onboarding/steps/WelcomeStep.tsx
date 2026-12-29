// WelcomeStep (Screen 3) — "Let’s make this yours."
// Minimal, premium introductory screen setting expectations for onboarding

import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { HobbyCircleEmblem } from '../../../components/brand/HobbyCircleEmblem';
import { PrimaryButton } from '../../../components/ui/PrimaryButton';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../../theme';

interface WelcomeStepProps {
  onStart: () => void;
  onSignOut?: () => void;
}

export function WelcomeStep({ onStart, onSignOut }: WelcomeStepProps) {
  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topBar}>
        <HobbyCircleEmblem size={52} />
      </View>

      <View style={styles.content}>
        <Text style={styles.heading} accessibilityRole="header">
          Let’s make this yours.
        </Text>

        <Text style={styles.subheading}>
          Tell us a little about yourself so we can help you find people and activities you’ll enjoy.
        </Text>

        {/* Minimal value pillars */}
        <View style={styles.pillarsContainer}>
          <View style={styles.pillarCard}>
            <View style={styles.pillarIcon}>
              <Text style={styles.emojiText}>🎯</Text>
            </View>
            <View style={styles.pillarTextCol}>
              <Text style={styles.pillarTitle}>Match by Skill & Vibe</Text>
              <Text style={styles.pillarDesc}>
                Connect with partners who play at your pace and frequency.
              </Text>
            </View>
          </View>

          <View style={styles.pillarCard}>
            <View style={styles.pillarIcon}>
              <Text style={styles.emojiText}>📍</Text>
            </View>
            <View style={styles.pillarTextCol}>
              <Text style={styles.pillarTitle}>Find Your Local Circle</Text>
              <Text style={styles.pillarDesc}>
                Discover activities around neighborhoods you can easily reach.
              </Text>
            </View>
          </View>

          <View style={styles.pillarCard}>
            <View style={styles.pillarIcon}>
              <Text style={styles.emojiText}>🗓️</Text>
            </View>
            <View style={styles.pillarTextCol}>
              <Text style={styles.pillarTitle}>Fit Your Schedule</Text>
              <Text style={styles.pillarDesc}>
                Set when you're free so organizing events feels effortless.
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.footer}>
        <PrimaryButton
          id="welcome-get-started-btn"
          title="Get started"
          onPress={onStart}
        />

        {onSignOut ? (
          <TouchableOpacity
            onPress={onSignOut}
            style={styles.signOutButton}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
          >
            <Text style={styles.signOutText}>Not you? Sign out</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing[6],
    paddingTop: Spacing[6],
    paddingBottom: Spacing[8],
    justifyContent: 'space-between',
    backgroundColor: Colors.neutral.offWhite,
  },
  topBar: {
    alignItems: 'center',
    marginBottom: Spacing[6],
  },
  content: {
    flex: 1,
  },
  heading: {
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.h1,
    color: Colors.neutral.charcoal,
    textAlign: 'center',
    marginBottom: Spacing[3],
    lineHeight: 36,
  },
  subheading: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: Colors.neutral.gray500,
    textAlign: 'center',
    lineHeight: FontSize.base * 1.5,
    marginBottom: Spacing[8],
    paddingHorizontal: Spacing[2],
  },
  pillarsContainer: {
    gap: Spacing[3],
    marginBottom: Spacing[6],
  },
  pillarCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface.card,
    borderRadius: Radii.lg,
    padding: Spacing[4],
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
  },
  pillarIcon: {
    width: 44,
    height: 44,
    borderRadius: Radii.full,
    backgroundColor: '#161820',
    borderWidth: 1,
    borderColor: '#262933',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing[4],
  },
  emojiText: {
    fontSize: 20,
  },
  pillarTextCol: {
    flex: 1,
  },
  pillarTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.base,
    color: Colors.neutral.charcoal,
    marginBottom: 2,
  },
  pillarDesc: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
    lineHeight: 18,
  },
  footer: {
    paddingTop: Spacing[4],
    gap: Spacing[3],
  },
  signOutButton: {
    alignItems: 'center',
    paddingVertical: Spacing[2],
  },
  signOutText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray400,
  },
});
