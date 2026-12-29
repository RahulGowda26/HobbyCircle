// OnboardingHeader — Premium FORAY shared step header
// Displays step title, step counter (e.g. "Step 2 of 7"), animated progress track, and back action.

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing } from '../../theme';

interface OnboardingHeaderProps {
  currentStep: number;
  totalSteps?: number;
  stepTitle?: string;
  onBack?: () => void;
  canGoBack?: boolean;
}

export function OnboardingHeader({
  currentStep,
  totalSteps = 7,
  stepTitle,
  onBack,
  canGoBack = true,
}: OnboardingHeaderProps) {
  const progressPercent = Math.min(100, Math.max(0, (currentStep / totalSteps) * 100));

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.actionCol}>
          {canGoBack && onBack ? (
            <TouchableOpacity
              style={styles.backButton}
              onPress={onBack}
              activeOpacity={0.7}
              hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
              accessibilityRole="button"
              accessibilityLabel="Go back to previous step"
            >
              <Ionicons name="arrow-back" size={20} color={Colors.neutral.white} />
              <Text style={styles.backText}>Back</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.centerCol}>
          {stepTitle ? (
            <Text style={styles.stepTitle} numberOfLines={1}>
              {stepTitle}
            </Text>
          ) : null}
          <Text style={styles.stepCounter}>
            Step {currentStep} of {totalSteps}
          </Text>
        </View>

        <View style={styles.actionCol} />
      </View>

      {/* Progress Track */}
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progressPercent}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#08090C',
    paddingHorizontal: Spacing[6],
    paddingTop: Platform.OS === 'android' ? Spacing[3] : Spacing[2],
    paddingBottom: Spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing[3],
    minHeight: 36,
  },
  actionCol: {
    width: 72,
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
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: Colors.neutral.white,
    marginLeft: 4,
  },
  centerCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: Colors.neutral.white,
    letterSpacing: 0.2,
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
    backgroundColor: '#FFFFFF', // High-contrast neutral white accent
    borderRadius: 2,
  },
});

