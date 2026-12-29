// HomeErrorState — Adaptive monochrome glass error view with actionable retry

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing } from '../../../theme';
import { GlassSurface, useGlassTokens } from '../../../components/ui';

interface HomeErrorStateProps {
  onRetry: () => void;
  errorMessage?: string;
}

export function HomeErrorState({ onRetry, errorMessage }: HomeErrorStateProps) {
  const glass = useGlassTokens();

  return (
    <View style={styles.container}>
      <GlassSurface level="primary" borderRadius={20} contentStyle={styles.cardInner}>
        <View style={[styles.iconCircle, { backgroundColor: glass.pillTint }]}>
          <Ionicons name="cloud-offline-outline" size={30} color={glass.textPrimary} />
        </View>
        <Text style={[styles.title, { color: glass.textPrimary }]}>
          Couldn't load your Home
        </Text>
        <Text style={[styles.subtitle, { color: glass.textSecondary }]}>
          {errorMessage || 'Something went wrong while loading your activity feed.'}
        </Text>

        <TouchableOpacity
          style={[styles.retryButton, { backgroundColor: glass.controlActiveBg }]}
          onPress={onRetry}
          activeOpacity={0.85}
        >
          <Ionicons
            name="refresh-outline"
            size={17}
            color={glass.controlActiveText}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.retryButtonText, { color: glass.controlActiveText }]}>
            Try again
          </Text>
        </TouchableOpacity>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: Spacing[5],
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 400,
  },
  cardInner: {
    paddingHorizontal: Spacing[6],
    paddingVertical: Spacing[6],
    alignItems: 'center',
    maxWidth: 320,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing[4],
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    marginBottom: Spacing[2],
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Spacing[5],
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing[5],
    paddingVertical: Spacing[3],
    borderRadius: 999,
  },
  retryButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
  },
});

export default HomeErrorState;
