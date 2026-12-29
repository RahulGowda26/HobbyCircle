// PeopleGridCard — 2-column discovery card matching approved profile-first layout
// Features portrait photography with softly rounded corners, Name + Age, approximate distance, hobby pill, and connect action.
// STRICT: Text sits directly on page canvas. No conventional card background/borders.

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../../theme/ThemeContext';
import { FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import type { UserMatchProfile } from '../../../types/explore';
import { getAvatarImageUrl } from '../../../constants/images';

interface PeopleGridCardProps {
  match: UserMatchProfile;
  onPress: (match: UserMatchProfile) => void;
}

function calculateAge(dateOfBirth?: string): number | null {
  if (!dateOfBirth) return null;
  const dob = new Date(dateOfBirth);
  if (isNaN(dob.getTime())) return null;
  const diffMs = Date.now() - dob.getTime();
  const ageDate = new Date(diffMs);
  return Math.abs(ageDate.getUTCFullYear() - 1970);
}

export const PeopleGridCard = React.memo(function PeopleGridCard({ match, onPress }: PeopleGridCardProps) {
  const { colors, isDark } = useAppTheme();
  const { profile, sharedHobbyName, distanceKm, city, connectionStatus, isConnectionRequester } = match;

  const age = profile.age ?? calculateAge(profile.date_of_birth);
  const displayName = profile.first_name || 'Member';
  const nameAgeText = age ? `${displayName}, ${age}` : displayName;

  const distanceText = distanceKm != null
    ? `${distanceKm} km away`
    : city || 'Nearby';

  const avatarUrl = profile.avatar_url || getAvatarImageUrl(profile.first_name || profile.id);
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [profile.id, profile.avatar_url]);
  const mainHobby = sharedHobbyName || (match.hobbies && match.hobbies[0]?.hobby?.name) || 'Hobbyist';

  const isConnected = connectionStatus === 'accepted';
  const isRequested = connectionStatus === 'pending' && isConnectionRequester;

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.9}
      onPress={() => onPress(match)}
      accessibilityRole="button"
      accessibilityLabel={`Person: ${displayName}`}
    >
      {/* 1. Portrait Photo with softly rounded corners */}
      <View style={[styles.imageContainer, { backgroundColor: isDark ? '#141820' : '#E5E7EB' }]}>
        {!imgFailed ? (
          <Image
            source={{ uri: avatarUrl }}
            style={styles.image}
            resizeMode="cover"
            resizeMethod="resize"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <View style={[styles.image, styles.fallbackContainer, { backgroundColor: isDark ? '#141820' : '#E5E7EB' }]}>
            <Text style={[styles.fallbackInitial, { color: colors.textPrimary }]}>
              {(profile.first_name || 'U').charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
      </View>

      {/* 2. Details Area sitting directly on canvas */}
      <View style={styles.infoContainer}>
        <Text style={[styles.nameText, { color: colors.textPrimary }]} numberOfLines={1}>
          {nameAgeText}
        </Text>

        <View style={styles.distanceRow}>
          <Ionicons name="location-outline" size={11} color={colors.textMuted} />
          <Text style={[styles.distanceText, { color: colors.textMuted }]} numberOfLines={1}>
            {distanceText}
          </Text>
        </View>

        {/* 3. Bottom Row: Hobby Pill & Connect Icon */}
        <View style={styles.bottomRow}>
          <View style={[styles.hobbyPill, { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E5E7EB' }]}>
            <Text style={[styles.hobbyPillText, { color: colors.textSecondary }]} numberOfLines={1}>
              {mainHobby}
            </Text>
          </View>

          <View
            style={[
              styles.actionIconContainer,
              {
                backgroundColor: isConnected
                  ? (isDark ? 'rgba(166, 187, 88, 0.18)' : 'rgba(132, 155, 66, 0.15)')
                  : isRequested
                  ? (isDark ? 'rgba(245, 158, 11, 0.15)' : 'rgba(245, 158, 11, 0.12)')
                  : (isDark ? 'rgba(255, 255, 255, 0.08)' : '#E5E7EB'),
              },
            ]}
          >
            <Ionicons
              name={
                isConnected
                  ? 'checkmark'
                  : isRequested
                  ? 'time-outline'
                  : 'person-add-outline'
              }
              size={14}
              color={
                isConnected
                  ? colors.accent
                  : isRequested
                  ? colors.amber
                  : colors.textSecondary
              }
            />
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: 'transparent',
    marginBottom: Spacing[3.5],
    marginHorizontal: Spacing[1.5],
  },
  imageContainer: {
    width: '100%',
    height: 165,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  infoContainer: {
    paddingTop: Spacing[2],
    paddingHorizontal: 2,
  },
  fallbackContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  fallbackInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 32,
  },
  nameText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.2,
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
    marginBottom: Spacing[1.5],
  },
  distanceText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hobbyPill: {
    paddingHorizontal: Spacing[2],
    paddingVertical: 3,
    borderRadius: Radii.chip,
    maxWidth: '75%',
  },
  hobbyPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  actionIconContainer: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
