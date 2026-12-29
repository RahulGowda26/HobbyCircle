// src/screens/people/components/DiscoverPersonCard.tsx
// Person card matching Screen 2 (Discover People directory) in locked design reference.
// Circular avatar with active dot, display name, location/distance, bio, hobby pills,
// [+ Follow] button with neon-lime border, and three-dots options icon.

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

interface DiscoverPersonCardProps {
  match: UserMatchProfile;
  onPress: () => void;
  onConnect: () => void;
  onOptionsPress?: () => void;
  isConnecting?: boolean;
}

export const DiscoverPersonCard = React.memo(function DiscoverPersonCard({
  match,
  onPress,
  onConnect,
  onOptionsPress,
  isConnecting = false,
}: DiscoverPersonCardProps) {
  const { profile, hobbies = [], distanceKm, city, connectionStatus, isConnectionRequester } = match;

  const isConnected = connectionStatus === 'accepted';
  const isRequested = connectionStatus === 'pending' && isConnectionRequester === true;
  const isPendingForMe = connectionStatus === 'pending' && isConnectionRequester === false;

  const avatarUrl =
    profile.avatar_url || getAvatarImageUrl(profile.first_name || profile.id);

  const fullName = (profile as any).full_name || `${profile.first_name || 'Member'} ${(profile as any).last_name || ''}`.trim();
  const bio = profile.bio || 'Active FORAY member passionate about connecting through shared hobbies.';

  // Location / distance
  let locationText = city || 'Bengaluru, IN';
  if (distanceKm != null && distanceKm >= 0) {
    locationText = `${locationText} • ${distanceKm < 1 ? '<1' : Math.round(distanceKm)} km away`;
  }

  // Display top 3 hobbies and +N badge
  const hobbyNames = hobbies.map((h) => h.hobby?.name || (h as any).name || 'Hobby');
  const visibleHobbies = hobbyNames.slice(0, 3);
  const remainingCount = hobbyNames.length - visibleHobbies.length;

  const getHobbyIcon = (name: string): keyof typeof Ionicons.glyphMap => {
    const lower = name.toLowerCase();
    if (lower.includes('hik') || lower.includes('trail')) return 'trail-sign-outline';
    if (lower.includes('photo')) return 'camera-outline';
    if (lower.includes('run')) return 'walk-outline';
    if (lower.includes('badminton')) return 'tennisball-outline';
    if (lower.includes('gym') || lower.includes('fitness')) return 'barbell-outline';
    if (lower.includes('cycl')) return 'bicycle-outline';
    if (lower.includes('foot') || lower.includes('soccer')) return 'football-outline';
    if (lower.includes('read') || lower.includes('book')) return 'book-outline';
    if (lower.includes('cook') || lower.includes('bake')) return 'restaurant-outline';
    if (lower.includes('yoga')) return 'body-outline';
    if (lower.includes('paint') || lower.includes('art')) return 'color-palette-outline';
    if (lower.includes('chess')) return 'grid-outline';
    return 'sparkles-outline';
  };

  return (
    <TouchableOpacity
      style={styles.container}
      activeOpacity={0.8}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`View profile of ${fullName}`}
    >
      <View style={styles.topRow}>
        {/* Left: Avatar with green active dot */}
        <View style={styles.avatarContainer}>
          <Image source={{ uri: avatarUrl }} style={styles.avatar} />
          <View style={styles.activeDot} />
        </View>

        {/* Center: Info */}
        <View style={styles.infoCol}>
          <View style={styles.nameRow}>
            <Text style={styles.nameText} numberOfLines={1}>
              {fullName}
            </Text>
            <View style={styles.inlineDot} />
          </View>

          <View style={styles.locationRow}>
            <Ionicons name="location-sharp" size={11} color="#8E8E93" style={styles.locIcon} />
            <Text style={styles.locationText} numberOfLines={1}>
              {locationText}
            </Text>
          </View>
        </View>

        {/* Right: Follow button & options */}
        <View style={styles.actionCol}>
          <TouchableOpacity
            style={[
              styles.followBtn,
              isConnected && styles.followBtnConnected,
              isRequested && styles.followBtnRequested,
            ]}
            onPress={(e) => {
              e.stopPropagation();
              onConnect();
            }}
            disabled={isConnecting}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            {isConnecting ? (
              <ActivityIndicator size="small" color="#A6BB58" />
            ) : isConnected ? (
              <View style={styles.btnInner}>
                <Ionicons name="checkmark-circle" size={13} color="#10B981" />
                <Text style={styles.connectedText}>Connected</Text>
              </View>
            ) : isRequested ? (
              <View style={styles.btnInner}>
                <Ionicons name="time-outline" size={13} color="#A6BB58" />
                <Text style={styles.followBtnText}>Requested</Text>
              </View>
            ) : isPendingForMe ? (
              <View style={styles.btnInner}>
                <Ionicons name="checkmark" size={13} color="#050505" />
                <Text style={[styles.followBtnText, { color: '#050505' }]}>Accept</Text>
              </View>
            ) : (
              <View style={styles.btnInner}>
                <Ionicons name="person-add-outline" size={13} color="#A6BB58" />
                <Text style={styles.followBtnText}>Follow</Text>
              </View>
            )}
          </TouchableOpacity>

          {onOptionsPress && (
            <TouchableOpacity
              style={styles.moreBtn}
              onPress={(e) => {
                e.stopPropagation();
                onOptionsPress();
              }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="ellipsis-vertical" size={18} color="#8E8E93" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Bio snippet */}
      <Text style={styles.bioText} numberOfLines={2}>
        {bio}
      </Text>

      {/* Hobby tags row */}
      <View style={styles.hobbiesRow}>
        {visibleHobbies.map((hName, idx) => (
          <View key={idx} style={styles.hobbyPill}>
            <Ionicons name={getHobbyIcon(hName)} size={11} color="#FFFFFF" style={styles.hobbyIcon} />
            <Text style={styles.hobbyText} numberOfLines={1}>
              {hName}
            </Text>
          </View>
        ))}
        {remainingCount > 0 && (
          <View style={[styles.hobbyPill, styles.extraPill]}>
            <Text style={styles.extraPillText}>+{remainingCount}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 14,
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#101722',
  },
  activeDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#10B981',
    borderWidth: 1.5,
    borderColor: '#0C111A',
  },
  infoCol: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  nameText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  inlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locIcon: {
    marginRight: 3,
  },
  locationText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  actionCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  followBtn: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#A6BB58',
    backgroundColor: 'rgba(166, 187, 88, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  followBtnRequested: {
    borderColor: 'rgba(166, 187, 88, 0.5)',
    backgroundColor: 'rgba(166, 187, 88, 0.12)',
  },
  followBtnConnected: {
    borderColor: '#10B981',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  followBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#A6BB58',
  },
  connectedText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#10B981',
  },
  moreBtn: {
    padding: 4,
  },
  bioText: {
    fontSize: 13,
    color: '#8E8E93',
    lineHeight: 18,
    marginBottom: 10,
  },
  hobbiesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  hobbyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  hobbyIcon: {
    marginRight: 4,
  },
  hobbyText: {
    fontSize: 11,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  extraPill: {
    paddingHorizontal: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  extraPillText: {
    fontSize: 11,
    color: '#8E8E93',
    fontWeight: '600',
  },
});
