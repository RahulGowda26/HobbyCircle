// AuthHeader — Premium minimal header with back navigation, FORAY wordmark & progress indicator

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../theme';

interface AuthHeaderProps {
  onBack?: () => void;
  showBack?: boolean;
  step?: number;
  totalSteps?: number;
  title?: string;
}

export function AuthHeader({
  onBack,
  showBack = true,
  step,
  totalSteps,
}: AuthHeaderProps) {
  return (
    <View style={styles.header}>
      {/* Left: Back button or empty space */}
      <View style={styles.leftSlot}>
        {showBack && onBack ? (
          <TouchableOpacity
            onPress={onBack}
            activeOpacity={0.7}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Center: FORAY Wordmark */}
      <View style={styles.centerSlot}>
        <Text style={styles.wordmark}>FORAY</Text>
      </View>

      {/* Right: Progress indicator or empty spacer */}
      <View style={styles.rightSlot}>
        {typeof step === 'number' && typeof totalSteps === 'number' && totalSteps > 1 ? (
          <View style={styles.progressBadge}>
            <Text style={styles.progressText}>
              {step}/{totalSteps}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  leftSlot: {
    width: 44,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#141518',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#22242A',
  },
  centerSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    letterSpacing: 2.5,
    color: '#FFFFFF',
    textTransform: 'uppercase',
  },
  rightSlot: {
    width: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  progressBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: '#141518',
    borderWidth: 1,
    borderColor: '#22242A',
  },
  progressText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#9CA3AF',
  },
});
