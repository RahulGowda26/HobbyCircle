// OnboardingProgressBar — FORAY Dark Step Tracker & Progress Indicator

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing } from '../../theme';

interface OnboardingProgressBarProps {
  currentStep: number;
  totalSteps?: number;
  stepTitle?: string;
  onBack?: () => void;
  canGoBack?: boolean;
}

export function OnboardingProgressBar({
  currentStep,
  totalSteps = 7,
  stepTitle,
  onBack,
  canGoBack = true,
}: OnboardingProgressBarProps) {
  const progressPercent = Math.min(100, Math.max(0, (currentStep / totalSteps) * 100));

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.actionCol}>
          {canGoBack && onBack ? (
            <TouchableOpacity
              style={styles.backButton}
              onPress={onBack}
              activeOpacity={0.7}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Back to previous step"
            >
              <Ionicons name="arrow-back" size={18} color={Colors.neutral.white} />
              <Text style={styles.backText}>Back</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.titleCol}>
          {stepTitle ? <Text style={styles.stepTitle}>{stepTitle}</Text> : null}
          <Text style={styles.stepCounter}>
            Step {currentStep} of {totalSteps}
          </Text>
        </View>

        <View style={styles.actionCol} />
      </View>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progressPercent}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[6],
    paddingTop: Platform.OS === 'android' ? Spacing[3] : Spacing[2],
    paddingBottom: Spacing[3],
    backgroundColor: '#08090C',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing[3],
    minHeight: 36,
  },
  actionCol: {
    width: 68,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#161820',
    borderWidth: 1,
    borderColor: '#262933',
  },
  backText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: Colors.neutral.white,
    marginLeft: 4,
  },
  titleCol: {
    alignItems: 'center',
    flex: 1,
  },
  stepTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  stepCounter: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#94A3B8',
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#1C1F2B',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: '#FFFFFF', // High-contrast neutral white indicator
    borderRadius: 2,
  },
});
