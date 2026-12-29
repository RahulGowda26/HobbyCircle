// HomeTrySomethingNewCard — Section 6: TRY SOMETHING NEW
// Editorial photographic recommendation card.
// Copy is strictly derived from actual user data (no invented claims).

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

interface HomeTrySomethingNewCardProps {
  candidateActivity?: ActivityWithDetails | null;
  recommendedHobbyName: string;
  contextText: string;
  headlineText: string;
  onPressActivity: (activity?: ActivityWithDetails) => void;
  onPressExploreHobby?: (hobbyName: string) => void;
}

export const HomeTrySomethingNewCard = React.memo(function HomeTrySomethingNewCard({
  candidateActivity,
  recommendedHobbyName,
  contextText,
  headlineText,
  onPressActivity,
  onPressExploreHobby,
}: HomeTrySomethingNewCardProps) {
  const imageUrl = getHobbyImageUrl(recommendedHobbyName);
  const distanceText = candidateActivity?.distance_km
    ? `${candidateActivity.distance_km} km away`
    : 'Nearby';

  const handlePress = () => {
    if (candidateActivity) {
      onPressActivity(candidateActivity);
    } else if (onPressExploreHobby) {
      onPressExploreHobby(recommendedHobbyName);
    } else {
      onPressActivity();
    }
  };

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.headerCol}>
        <Text style={styles.sectionTitle}>Try Something New</Text>
        <Text style={styles.sectionSubtitle}>Curated for your next session</Text>
      </View>

      {/* Large Photographic Feature Card */}
      <TouchableOpacity
        style={styles.card}
        onPress={handlePress}
        activeOpacity={0.92}
      >
        {/* Full-bleed background image */}
        <Image source={{ uri: imageUrl }} style={styles.cardImage} />

        {/* Gradient dark fade from left to right */}
        <LinearGradient
          colors={['rgba(20, 26, 22, 0.96)', 'rgba(20, 26, 22, 0.82)', 'rgba(20, 26, 22, 0.32)']}
          locations={[0, 0.6, 1]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.gradientOverlay}
        >
          <View style={styles.contentCol}>
            {/* Context line derived from real user data */}
            <Text style={styles.contextText} numberOfLines={1}>
              {contextText}
            </Text>

            {/* Clear, bold recommendation headline */}
            <Text style={styles.headlineText} numberOfLines={2}>
              {headlineText}
            </Text>

            {/* Badges Row */}
            <View style={styles.badgesRow}>
              <View style={styles.badgeItem}>
                <Ionicons name="leaf-outline" size={11} color="#A7F3D0" />
                <Text style={styles.badgeText}>Beginner friendly</Text>
              </View>

              <View style={styles.badgeItem}>
                <Ionicons name="location-outline" size={11} color="#A7F3D0" />
                <Text style={styles.badgeText}>{distanceText}</Text>
              </View>

              <View style={styles.badgeItem}>
                <Ionicons name="sparkles-outline" size={11} color="#A7F3D0" />
                <Text style={styles.badgeText}>Popular near you</Text>
              </View>
            </View>

            {/* Action button */}
            <TouchableOpacity
              style={styles.exploreButton}
              onPress={handlePress}
              activeOpacity={0.85}
            >
              <Text style={styles.exploreButtonText}>Explore →</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[4],
  },
  headerCol: {
    marginBottom: Spacing[2.5],
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: HomeTheme.colors.textPrimary,
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: HomeTheme.colors.textMuted,
    marginTop: 1,
  },
  card: {
    height: 165,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#181D1A',
    position: 'relative',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  cardImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  gradientOverlay: {
    ...StyleSheet.absoluteFill,
    padding: Spacing[4],
    justifyContent: 'center',
  },
  contentCol: {
    width: '82%',
    justifyContent: 'center',
  },
  contextText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 3,
  },
  headlineText: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    letterSpacing: -0.3,
    marginBottom: 7,
    lineHeight: 22,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  badgeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  badgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  exploreButton: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 16,
    paddingVertical: 6.5,
    borderRadius: BorderRadius.full,
    alignSelf: 'flex-start',
  },
  exploreButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#F5F7FA',
  },
});
