// PersonRecommendedCard — Rich match card for Recommended People screen
// Displays avatar, name, age, distance, overall compatibility percentage,
// shared hobbies highlighted with individual match percentages, availability, and Connect action.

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
import { FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import type { UserMatchProfile, SharedHobbyMatch } from '../../../types/explore';
import { getAvatarImageUrl } from '../../../constants/images';

interface PersonRecommendedCardProps {
  match: UserMatchProfile;
  onPress: () => void;
  onConnect: () => void;
  isConnecting?: boolean;
}

/**
 * Accurately calculate age from date_of_birth (YYYY-MM-DD)
 */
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

export function PersonRecommendedCard({
  match,
  onPress,
  onConnect,
  isConnecting = false,
}: PersonRecommendedCardProps) {
  const {
    profile,
    hobbies = [],
    distanceKm,
    city,
    matchScore,
    sharedHobbiesList,
    sharedHobbyName,
    sharedSkillLevel,
    availabilitySummary,
    connectionStatus,
    isConnectionRequester,
  } = match;

  const isConnected = connectionStatus === 'accepted';
  const isRequested = connectionStatus === 'pending' && isConnectionRequester === true;
  const isPendingForMe = connectionStatus === 'pending' && isConnectionRequester === false;

  const avatarUrl =
    profile.avatar_url ||
    getAvatarImageUrl(profile.first_name || profile.id);

  // 1. Calculate Age
  const age = calculateAge(profile.date_of_birth) || (profile as any).age || null;
  const nameDisplay = profile.first_name || 'Member';
  const nameAgeText = age ? `${nameDisplay}, ${age}` : nameDisplay;

  // 2. Distance Text
  let distanceText: string | null = null;
  if (distanceKm != null) {
    distanceText = `${distanceKm < 1 ? '<1' : distanceKm.toFixed(1)} km away`;
  } else if (city) {
    distanceText = city;
  }

  // 3. Online status: ONLY when real data is available (never fake)
  const isOnline = Boolean(
    (profile as any).is_online ??
    (match as any).isOnline ??
    ((profile as any).presence_status === 'online' ? true : false)
  );

  // 4. Map Shared Hobbies & Individual Compatibility Percentages
  const sharedMap = new Map<string, SharedHobbyMatch>();
  if (sharedHobbiesList && sharedHobbiesList.length > 0) {
    sharedHobbiesList.forEach((s) => {
      sharedMap.set(s.hobbyId, s);
      if (s.hobbyName) {
        sharedMap.set(s.hobbyName.toLowerCase(), s);
      }
    });
  }

  // Sort candidate hobbies so shared hobbies appear first
  const sortedHobbies = [...hobbies].sort((a, b) => {
    const aShared =
      sharedMap.has(a.hobby_id) ||
      (a.hobby?.name && sharedMap.has(a.hobby.name.toLowerCase())) ||
      (sharedHobbyName && a.hobby?.name?.toLowerCase() === sharedHobbyName.toLowerCase());
    const bShared =
      sharedMap.has(b.hobby_id) ||
      (b.hobby?.name && sharedMap.has(b.hobby.name.toLowerCase())) ||
      (sharedHobbyName && b.hobby?.name?.toLowerCase() === sharedHobbyName.toLowerCase());
    if (aShared && !bShared) return -1;
    if (!aShared && bShared) return 1;
    return 0;
  });

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.88}
      accessibilityRole="button"
      accessibilityLabel={`Match with ${nameAgeText}`}
    >
      {/* Header Row: Avatar + Info + Match % Pill */}
      <View style={styles.headerRow}>
        <View style={styles.avatarWrapper}>
          <Image source={{ uri: avatarUrl }} style={styles.avatar} />
          {isOnline && <View style={styles.onlineDot} />}
        </View>

        <View style={styles.headerInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.nameText} numberOfLines={1}>
              {nameAgeText}
            </Text>
          </View>
          <Text style={styles.collegeText} numberOfLines={1}>
            {(profile as any).college || profile.bio || `${city || 'Bengaluru'} Member`}
          </Text>
          {distanceText && (
            <View style={styles.distanceRow}>
              <Ionicons name="location-outline" size={12} color="#A4AFBF" style={{ marginRight: 3 }} />
              <Text style={styles.distanceText}>{distanceText}</Text>
            </View>
          )}
        </View>

        {/* Overall Match Percentage Badge */}
        {matchScore != null && matchScore > 0 && (
          <View style={styles.matchScoreBadge}>
            <Ionicons name="sparkles" size={12} color="#34D399" style={{ marginRight: 4 }} />
            <Text style={styles.matchScoreText}>{matchScore}%</Text>
          </View>
        )}
      </View>

      {/* Shared Hobbies & Other Hobbies Badges */}
      <View style={styles.hobbiesSection}>
        {sortedHobbies.map((h) => {
          const hName = h.hobby?.name || 'Hobby';
          const sharedMatch =
            sharedMap.get(h.hobby_id) ||
            sharedMap.get(hName.toLowerCase()) ||
            (sharedHobbyName && hName.toLowerCase() === sharedHobbyName.toLowerCase()
              ? { hobbyId: h.hobby_id, hobbyName: hName }
              : null);

          const isShared = Boolean(sharedMatch);
          const matchPct = sharedMatch?.matchPercentage;

          return (
            <View
              key={h.id || h.hobby_id}
              style={[
                styles.hobbyPill,
                isShared && styles.hobbyPillShared,
              ]}
            >
              {isShared && (
                <Ionicons name="sparkles" size={10} color="#34D399" style={{ marginRight: 3 }} />
              )}
              <Text
                style={[
                  styles.hobbyPillText,
                  isShared && styles.hobbyPillTextShared,
                ]}
              >
                {matchPct ? `${hName} ${matchPct}%` : hName}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Overall Compatibility Summary */}
      {matchScore != null && matchScore > 0 && (
        <View style={styles.compatibilityRow}>
          <Text style={styles.compatibilityLabel}>
            Overall match: <Text style={styles.compatibilityVal}>{matchScore}%</Text>
          </Text>
        </View>
      )}

      {/* Availability / Activity Preview */}
      {Boolean(availabilitySummary) && (
        <View style={styles.metaRow}>
          <Ionicons name="time-outline" size={13} color="#A4AFBF" style={{ marginRight: 5 }} />
          <Text style={styles.metaText} numberOfLines={1}>
            {availabilitySummary}
          </Text>
        </View>
      )}

      {/* Connect Button */}
      <TouchableOpacity
        style={[
          styles.actionBtn,
          isConnected && styles.connectedBtn,
          isRequested && styles.requestedBtn,
          isPendingForMe && styles.acceptBtn,
        ]}
        onPress={(e) => {
          e.stopPropagation?.();
          onConnect();
        }}
        disabled={isConnecting}
        activeOpacity={0.85}
      >
        {isConnecting ? (
          <ActivityIndicator size="small" color="#F5F7FA" />
        ) : isConnected ? (
          <View style={styles.btnRow}>
            <Ionicons name="checkmark-circle" size={14} color="#22C55E" style={{ marginRight: 6 }} />
            <Text style={styles.btnText}>Connected</Text>
          </View>
        ) : isRequested ? (
          <View style={styles.btnRow}>
            <Ionicons name="time-outline" size={14} color="#F59E0B" style={{ marginRight: 6 }} />
            <Text style={styles.btnText}>Requested</Text>
          </View>
        ) : isPendingForMe ? (
          <View style={styles.btnRow}>
            <Ionicons name="checkmark" size={14} color="#F5F7FA" style={{ marginRight: 6 }} />
            <Text style={styles.btnText}>Accept Request</Text>
          </View>
        ) : (
          <View style={styles.btnRow}>
            <Ionicons name="person-add" size={13} color="#F5F7FA" style={{ marginRight: 6 }} />
            <Text style={styles.btnText}>Connect</Text>
          </View>
        )}
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#12141C',
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: '#1E2330',
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: Spacing.sm,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: Radii.full,
    backgroundColor: '#1C2430',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#22C55E',
    borderWidth: 2,
    borderColor: '#12141C',
  },
  headerInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nameText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: '#F5F7FA',
    letterSpacing: -0.2,
  },
  collegeText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#A4AFBF',
    marginTop: 1,
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  distanceText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#A4AFBF',
  },
  matchScoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C2430',
    borderWidth: 1,
    borderColor: '#2D3748',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  matchScoreText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: '#F5F7FA',
  },
  hobbiesSection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginVertical: 6,
  },
  hobbyPill: {
    backgroundColor: '#161F2C',
    borderWidth: 1,
    borderColor: '#263040',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.xs,
    flexDirection: 'row',
    alignItems: 'center',
  },
  hobbyPillShared: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderColor: '#10B981',
  },
  hobbyPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#94A3B8',
  },
  hobbyPillTextShared: {
    fontFamily: FontFamily.bold,
    color: '#ECFDF5',
  },
  compatibilityRow: {
    marginTop: 2,
    marginBottom: 4,
  },
  compatibilityLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#A4AFBF',
  },
  compatibilityVal: {
    fontFamily: FontFamily.bold,
    color: '#34D399',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: Spacing.sm,
  },
  metaText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#A4AFBF',
    flex: 1,
  },
  actionBtn: {
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: Radii.md,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connectedBtn: {
    backgroundColor: '#162231',
    borderColor: '#22C55E',
  },
  requestedBtn: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderColor: '#F59E0B',
  },
  acceptBtn: {
    backgroundColor: '#22C55E',
    borderColor: '#22C55E',
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: '#F5F7FA',
  },
});
