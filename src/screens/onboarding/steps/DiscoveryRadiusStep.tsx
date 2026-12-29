// DiscoveryRadiusStep — Interactive distance selector (2km, 5km, 10km, 25km, 50km, 100km)

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Colors, FontFamily, FontSize, Spacing } from '../../../theme';
import { PrimaryButton } from '../../../components/ui/PrimaryButton';
import { ErrorMessage } from '../../../components/ui/ErrorMessage';
import { DISCOVERY_RADIUS_OPTIONS, type DiscoveryRadius } from '../../../types/onboarding';

interface DiscoveryRadiusStepProps {
  initialRadius: number;
  onSave: (radiusKm: number) => Promise<void>;
  isLoading: boolean;
}

export function DiscoveryRadiusStep({
  initialRadius,
  onSave,
  isLoading,
}: DiscoveryRadiusStepProps) {
  const [selectedRadius, setSelectedRadius] = useState<number>(
    initialRadius && DISCOVERY_RADIUS_OPTIONS.includes(initialRadius as DiscoveryRadius)
      ? initialRadius
      : 10
  );
  const [error, setError] = useState<string | null>(null);

  const handleContinue = async () => {
    setError(null);
    try {
      await onSave(selectedRadius);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save radius preference.');
    }
  };

  const getRadiusContext = (km: number) => {
    switch (km) {
      case 2:
        return 'Your immediate neighborhood. Great for walking distance.';
      case 5:
        return 'A short bike or drive. Your local community.';
      case 10:
        return 'Standard metro area radius. The sweet spot for most users.';
      case 25:
        return 'Broader city coverage. Expands your activity options.';
      case 50:
        return 'Cross-city / regional. Ideal for weekend trips and specialized sports.';
      case 100:
        return 'Maximum range. Perfect for outdoor enthusiasts and niche hobbies.';
      default:
        return '';
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>How far are you willing to go?</Text>
      <Text style={styles.supportingText}>
        We'll prioritize people and activities within this distance.
      </Text>

      {error ? <ErrorMessage message={error} /> : null}

      {/* Large visual badge */}
      <View style={styles.badgeContainer}>
        <View style={styles.badgeCircle}>
          <Text style={styles.badgeNumber}>{selectedRadius}</Text>
          <Text style={styles.badgeUnit}>km</Text>
        </View>
        <Text style={styles.contextText}>{getRadiusContext(selectedRadius)}</Text>
      </View>

      {/* Discrete Step Cards */}
      <View style={styles.stepsGrid}>
        {DISCOVERY_RADIUS_OPTIONS.map((km) => {
          const isSelected = selectedRadius === km;

          return (
            <TouchableOpacity
              key={km}
              style={[styles.stepCard, isSelected && styles.stepCardSelected]}
              onPress={() => setSelectedRadius(km)}
              activeOpacity={0.7}
            >
              <Text style={[styles.stepKmText, isSelected && styles.stepKmTextSelected]}>
                {km} km
              </Text>
              {km === 10 ? (
                <Text style={[styles.stepTag, isSelected && styles.stepTagSelected]}>
                  Popular
                </Text>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.bottomBar}>
        <PrimaryButton
          title="Continue"
          onPress={handleContinue}
          isLoading={isLoading}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.neutral.offWhite,
    paddingHorizontal: Spacing[6],
    paddingTop: Spacing[4],
    paddingBottom: Spacing[8],
  },
  title: {
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.displaySm,
    color: Colors.neutral.charcoal,
    marginBottom: Spacing[2],
  },
  supportingText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: Colors.neutral.gray600,
    lineHeight: 22,
    marginBottom: Spacing[6],
  },
  badgeContainer: {
    alignItems: 'center',
    marginVertical: Spacing[4],
  },
  badgeCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.surface.card,
    borderWidth: 2,
    borderColor: '#303A49',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#08090C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  badgeNumber: {
    fontFamily: FontFamily.extraBold,
    fontSize: 42,
    color: Colors.neutral.white,
    lineHeight: 46,
  },
  badgeUnit: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray500,
    textTransform: 'uppercase',
  },
  contextText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray500,
    textAlign: 'center',
    marginTop: Spacing[4],
    paddingHorizontal: Spacing[4],
  },
  stepsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing[3],
    marginTop: Spacing[4],
  },
  stepCard: {
    flex: 1,
    minWidth: '28%',
    alignItems: 'center',
    paddingVertical: Spacing[3],
    backgroundColor: Colors.surface.card,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    borderRadius: 14,
  },
  stepCardSelected: {
    borderColor: '#303A49',
    backgroundColor: '#252A33',
  },
  stepKmText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: Colors.neutral.charcoal,
  },
  stepKmTextSelected: {
    color: Colors.neutral.white,
  },
  stepTag: {
    fontFamily: FontFamily.semiBold,
    fontSize: 9,
    color: Colors.neutral.gray400,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  stepTagSelected: {
    color: '#94A3B8',
  },
  bottomBar: {
    marginTop: 'auto',
    paddingTop: Spacing[4],
  },
});
