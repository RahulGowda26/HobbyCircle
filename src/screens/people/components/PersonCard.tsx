// src/screens/people/components/PersonCard.tsx
// Horizontal compact profile card matching Screen 1 reference design
// Pure black & charcoal design system: #0D0D0D card, #292929 border, #FFFFFF / #B3B3B3 text.

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { UserMatchProfile } from '../../../types/explore';
import { getAvatarImageUrl } from '../../../constants/images';
import { calculateHobbyCompatibility, HobbyItemLike } from '../../../utils/compatibility';

interface PersonCardProps {
  match: UserMatchProfile;
  currentUserHobbies?: (string | HobbyItemLike)[];
  onPress: () => void;
  onConnect: () => void;
  onToggleBookmark?: (id: string) => void;
  isBookmarked?: boolean;
  isConnecting?: boolean;
  variant?: 'portrait' | 'compact';
}

function calculateAge(dateOfBirth?: string | null): number | null {
  if (!dateOfBirth) return null;
  const dob = new Date(dateOfBirth);
  if (isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) {
    age--;
  }
  return age > 0 && age < 120 ? age : null;
}

// Sample mini avatars for shared hobbies stack
const MINI_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=80&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=80&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80',
];

export const PersonCard = React.memo(function PersonCard({
  match,
  currentUserHobbies = [],
  onPress,
  onConnect,
  onToggleBookmark,
  isBookmarked = false,
  isConnecting = false,
}: PersonCardProps) {
  const {
    profile,
    hobbies = [],
    distanceKm,
    city,
    connectionStatus,
    isConnectionRequester,
  } = match;

  const isConnected = connectionStatus === 'accepted';
  const isPending = connectionStatus === 'pending';

  const avatarUrl =
    profile.avatar_url ||
    getAvatarImageUrl(profile.first_name || profile.id);

  // Age calculation (deterministic, no fake data)
  const age = calculateAge(profile.date_of_birth) || (profile as any).age || null;
  const displayName = profile.first_name || 'Member';
  const nameAgeDisplay = age ? `${displayName}, ${age}` : displayName;

  // Real distance text
  let distanceDisplay: string | null = null;
  if (distanceKm != null && distanceKm >= 0) {
    distanceDisplay = `${distanceKm < 1 ? '<1' : distanceKm.toFixed(1)} km away`;
  } else if (city) {
    distanceDisplay = city;
  }

  // Compatibility calculation
  const compatibility = calculateHobbyCompatibility(currentUserHobbies, hobbies);
  const sharedCount = compatibility.sharedCount;
  const matchPercent = compatibility.matchPercentage;

  // Up to 3 hobbies to display
  const displayHobbies = hobbies.slice(0, 3).map((h) => h.hobby?.name || 'Hobby');

  // Online status (subtle neutral, not green)
  const isOnline = Boolean(
    (profile as any).is_online ??
    ((profile as any).presence_status === 'online')
  );

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.88}
      accessibilityRole="button"
      accessibilityLabel={`View profile of ${nameAgeDisplay}`}
    >
      {/* Left: Profile Photo */}
      <View style={styles.photoContainer}>
        <Image
          source={{ uri: avatarUrl }}
          style={styles.photo}
          resizeMode="cover"
        />
        {isOnline && (
          <View style={styles.onlineBadge}>
            <View style={styles.onlineDot} />
          </View>
        )}
      </View>

      {/* Right: Details Container */}
      <View style={styles.detailsContainer}>
        {/* Row 1: Name & Age + Heart Bookmark */}
        <View style={styles.topRow}>
          <Text style={styles.nameText} numberOfLines={1}>
            {nameAgeDisplay}
          </Text>

          <TouchableOpacity
            style={styles.bookmarkButton}
            onPress={(e) => {
              e.stopPropagation();
              if (onToggleBookmark) {
                onToggleBookmark(profile.id);
              }
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel={isBookmarked ? 'Remove bookmark' : 'Bookmark profile'}
          >
            <Ionicons
              name={isBookmarked ? 'heart' : 'heart-outline'}
              size={18}
              color={isBookmarked ? '#FFFFFF' : '#888888'}
            />
          </TouchableOpacity>
        </View>

        {/* Row 2: Distance */}
        {distanceDisplay && (
          <View style={styles.distanceRow}>
            <Ionicons name="location-sharp" size={12} color="#777777" style={styles.distanceIcon} />
            <Text style={styles.distanceText} numberOfLines={1}>
              {distanceDisplay}
            </Text>
          </View>
        )}

        {/* Row 3: Up to 3 Hobby Chips */}
        {displayHobbies.length > 0 && (
          <View style={styles.hobbiesRow}>
            {displayHobbies.map((hName, idx) => (
              <View key={`${hName}-${idx}`} style={styles.hobbyChip}>
                <Text style={styles.hobbyChipText} numberOfLines={1}>
                  {hName}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Row 4: Shared Hobbies + Connect Button */}
        <View style={styles.bottomRow}>
          {/* Shared Hobbies / Compatibility Display */}
          <View style={styles.sharedContainer}>
            {sharedCount > 0 ? (
              <>
                <View style={styles.avatarStack}>
                  {MINI_AVATARS.slice(0, Math.min(3, Math.max(1, sharedCount))).map((uri, idx) => (
                    <Image
                      key={idx}
                      source={{ uri }}
                      style={[
                        styles.miniAvatar,
                        { marginLeft: idx === 0 ? 0 : -6, zIndex: 3 - idx },
                      ]}
                    />
                  ))}
                </View>
                <Text style={styles.sharedText} numberOfLines={1}>
                  {sharedCount} shared {matchPercent ? `• ${matchPercent}%` : ''}
                </Text>
              </>
            ) : matchPercent !== null ? (
              <Text style={styles.matchText} numberOfLines={1}>
                {matchPercent}% match
              </Text>
            ) : (
              <Text style={styles.mutedText} numberOfLines={1}>
                New here
              </Text>
            )}
          </View>

          {/* Connect Button */}
          <TouchableOpacity
            style={[
              styles.connectButton,
              (isPending || isConnected) && styles.connectButtonSecondary,
            ]}
            onPress={(e) => {
              e.stopPropagation();
              onConnect();
            }}
            disabled={isConnecting}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={
              isConnected ? 'Connected' : isPending ? 'Pending Request' : `Connect with ${displayName}`
            }
          >
            {isConnecting ? (
              <ActivityIndicator
                size="small"
                color={isConnected || isPending ? '#FFFFFF' : '#050505'}
              />
            ) : (
              <Text
                style={[
                  styles.connectButtonText,
                  (isPending || isConnected) && styles.connectButtonTextSecondary,
                ]}
              >
                {isConnected
                  ? 'Connected'
                  : isPending
                  ? isConnectionRequester
                    ? 'Pending'
                    : 'Accept'
                  : 'Connect'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    marginBottom: 12,
    alignItems: 'center',
  },
  photoContainer: {
    position: 'relative',
    width: 96,
    height: 112,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#151515',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  onlineBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    borderRadius: 10,
    padding: 3,
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#999999',
  },
  detailsContainer: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'space-between',
    height: 112,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nameText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
    marginRight: 8,
  },
  bookmarkButton: {
    padding: 2,
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: -2,
  },
  distanceIcon: {
    marginRight: 4,
  },
  distanceText: {
    fontSize: 12,
    color: '#777777',
    fontWeight: '400',
  },
  hobbiesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
    overflow: 'hidden',
    marginTop: 2,
    marginBottom: 4,
  },
  hobbyChip: {
    backgroundColor: '#151515',
    borderWidth: 1,
    borderColor: '#292929',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginRight: 6,
    maxWidth: 90,
  },
  hobbyChipText: {
    fontSize: 11,
    color: '#B3B3B3',
    fontWeight: '500',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 'auto',
  },
  sharedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 6,
  },
  miniAvatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#050505',
  },
  sharedText: {
    fontSize: 12,
    color: '#B3B3B3',
    fontWeight: '500',
    flexShrink: 1,
  },
  matchText: {
    fontSize: 12,
    color: '#B3B3B3',
    fontWeight: '600',
  },
  mutedText: {
    fontSize: 12,
    color: '#777777',
  },
  connectButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 78,
  },
  connectButtonSecondary: {
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  connectButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#050505',
  },
  connectButtonTextSecondary: {
    color: '#B3B3B3',
  },
});
