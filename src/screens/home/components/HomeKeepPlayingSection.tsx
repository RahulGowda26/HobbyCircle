// HomeKeepPlayingSection — Section 17: KEEP PLAYING
// Personal continuity module based on the user's real activity history.
// Connects user's past real hobbies with new nearby sessions.
// Only renders when actual activity history exists. Zero fake gamification/streaks.

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import { getHobbyImageUrl } from '../../../constants/images';

interface HomeKeepPlayingSectionProps {
  lastPlayedHobby: string | null;
  nearbySessionsCount: number;
  onPressExplore: (hobbyName: string) => void;
}

export const HomeKeepPlayingSection = React.memo(
  function HomeKeepPlayingSection({
    lastPlayedHobby,
    nearbySessionsCount,
    onPressExplore,
  }: HomeKeepPlayingSectionProps) {
    if (!lastPlayedHobby) return null;

    const photoUrl = getHobbyImageUrl(lastPlayedHobby);
    const subtitle =
      nearbySessionsCount > 0
        ? `${nearbySessionsCount} ${lastPlayedHobby.toLowerCase()} ${
            nearbySessionsCount === 1 ? 'session' : 'sessions'
          } nearby this week`
        : `Discover upcoming ${lastPlayedHobby.toLowerCase()} meetups nearby`;

    return (
      <View style={styles.container}>
        <View style={styles.card}>
          {/* Header row */}
          <View style={styles.badgeRow}>
            <Ionicons name="repeat" size={13} color={HomeTheme.colors.primary} />
            <Text style={styles.badgeText}>KEEP PLAYING</Text>
          </View>

          {/* Content Row */}
          <View style={styles.contentRow}>
            <Image source={{ uri: photoUrl }} style={styles.hobbyImage} />

            <View style={styles.infoCol}>
              <Text style={styles.lastPlayedLabel}>
                Last played:{' '}
                <Text style={styles.hobbyNameHighlight}>{lastPlayedHobby}</Text>
              </Text>

              <Text style={styles.subtitleText} numberOfLines={2}>
                {subtitle}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.exploreButton}
              onPress={() => onPressExplore(lastPlayedHobby)}
              activeOpacity={0.8}
            >
              <Text style={styles.exploreButtonText}>
                Explore {lastPlayedHobby} →
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[4],
  },
  card: {
    backgroundColor: '#12141C',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: '#1E2330',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 8,
  },
  badgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10.5,
    color: '#F5F7FA',
    letterSpacing: 0.7,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  hobbyImage: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: '#1E2330',
    marginRight: 10,
  },
  infoCol: {
    flex: 1,
    marginRight: 10,
    gap: 2,
  },
  lastPlayedLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: HomeTheme.colors.textSecondary,
  },
  hobbyNameHighlight: {
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  subtitleText: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#94A3B8',
    lineHeight: 15,
  },
  exploreButton: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
  },
  exploreButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#F5F7FA',
  },
});
