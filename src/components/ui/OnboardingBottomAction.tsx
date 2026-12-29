// OnboardingBottomAction — Shared FORAY bottom action container
// Provides standard high-contrast Neon-Lime CTA and optional Skip action.

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily, FontSize, Spacing, Radii } from '../../theme';

interface OnboardingBottomActionProps {
  primaryTitle?: string;
  onPrimaryPress: () => void | Promise<void>;
  isLoading?: boolean;
  disabled?: boolean;
  skipTitle?: string;
  onSkipPress?: () => void | Promise<void>;
  testID?: string;
}

export function OnboardingBottomAction({
  primaryTitle = 'Continue',
  onPrimaryPress,
  isLoading = false,
  disabled = false,
  skipTitle,
  onSkipPress,
  testID = 'onboarding-continue-btn',
}: OnboardingBottomActionProps) {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, Platform.OS === 'android' ? 16 : 12);

  const isButtonDisabled = disabled || isLoading;

  return (
    <View style={[styles.container, { paddingBottom: bottomPadding }]}>
      <TouchableOpacity
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={primaryTitle}
        accessibilityState={{ disabled: isButtonDisabled, busy: isLoading }}
        activeOpacity={0.85}
        disabled={isButtonDisabled}
        style={[
          styles.primaryButton,
          isButtonDisabled && styles.primaryButtonDisabled,
        ]}
        onPress={onPrimaryPress}
      >
        {isLoading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color="#000000" />
            <Text style={[styles.primaryButtonText, { marginLeft: 8 }]}>
              Please wait...
            </Text>
          </View>
        ) : (
          <Text
            style={[
              styles.primaryButtonText,
              isButtonDisabled && styles.primaryButtonTextDisabled,
            ]}
          >
            {primaryTitle}
          </Text>
        )}
      </TouchableOpacity>

      {skipTitle && onSkipPress ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={skipTitle}
          style={styles.skipButton}
          onPress={onSkipPress}
          activeOpacity={0.7}
          disabled={isLoading}
        >
          <Text style={styles.skipButtonText}>{skipTitle}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[6],
    paddingTop: Spacing[3],
    backgroundColor: '#08090C',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
  },
  primaryButton: {
    height: 54,
    borderRadius: Radii.lg,
    backgroundColor: '#FFFFFF', // High-contrast neutral white
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  primaryButtonDisabled: {
    backgroundColor: '#1E2026',
    shadowOpacity: 0,
    elevation: 0,
  },
  primaryButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: '#000000', // Pure black text on white
    letterSpacing: 0.3,
  },
  primaryButtonTextDisabled: {
    color: '#6B7280',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipButton: {
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  skipButtonText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: '#94A3B8',
  },
});

