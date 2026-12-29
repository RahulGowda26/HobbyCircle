// HomeActivityCard — Displays a nearby community session with realistic sport photo, venue, spots left, and Join CTA

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, BorderRadius, Shadows } from '../../../theme';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

interface HomeActivityCardProps {
  activity: ActivityWithDetails;
  onPress: (activity: ActivityWithDetails) => void;
  onJoin: (activity: ActivityWithDetails) => void;
  isJoining?: boolean;
}

// Format ISO date string
function formatActivitySchedule(isoString: string): string {
  try {
    const d = new Date(isoString);
    const day = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return `${day} · ${time}`;
  } catch {
    return 'Upcoming';
  }
}

export const HomeActivityCard = React.memo(function HomeActivityCard({
  activity,
  onPress,
  onJoin,
  isJoining,
}: HomeActivityCardProps) {
  const {
    title,
    location_name,
    scheduled_at,
    max_participants,
    participants,
    creator,
    hobby,
    is_user_joined,
    distance_km,
  } = activity;

  const joinedCount = (participants ?? []).filter((p) => p.status === 'joined').length;
  const spotsLeft = Math.max(0, (max_participants ?? 10) - joinedCount);
  const isFull = (max_participants != null) ? spotsLeft === 0 : false;
  const dateFormatted = formatActivitySchedule(scheduled_at);
  const photoUrl = getHobbyImageUrl(hobby?.name);

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress(activity)}
      activeOpacity={0.88}
    >
      <View style={styles.topContainer}>
        {/* Realistic Activity Thumbnail */}
        <Image source={{ uri: photoUrl }} style={styles.thumbnail} resizeMethod="resize" />

        <View style={styles.headerCol}>
          <View style={styles.topRow}>
            <View style={styles.hobbyPill}>
              <Text style={styles.hobbyPillText}>
                {hobby?.name ? hobby.name.toUpperCase() : 'ACTIVITY'}
              </Text>
            </View>

            {distance_km != null && (
              <View style={styles.distanceBadge}>
                <Ionicons name="location" size={12} color={Colors.brand.green} />
                <Text style={styles.distanceText}>{distance_km} km</Text>
              </View>
            )}
          </View>

          {/* Activity Title */}
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
        </View>
      </View>

      {/* Date, Location, Spots */}
      <View style={styles.metaCol}>
        <View style={styles.metaRow}>
          <Ionicons name="calendar-outline" size={14} color={Colors.neutral.gray500} />
          <Text style={styles.metaText}>{dateFormatted}</Text>
        </View>

        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={14} color={Colors.neutral.gray500} />
          <Text style={styles.metaText} numberOfLines={1}>
            {location_name}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Ionicons name="people-outline" size={14} color={Colors.neutral.gray500} />
          <Text style={[styles.metaText, isFull && styles.fullText]}>
            {isFull ? 'Full session' : `${spotsLeft} spots left`} · Hosted by {creator?.first_name || 'Member'}
          </Text>
        </View>
      </View>

      {/* Footer CTA */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            is_user_joined
              ? styles.joinedButton
              : isFull
              ? styles.fullButton
              : styles.joinButton,
            isJoining && styles.disabledButton,
          ]}
          disabled={is_user_joined || isFull || isJoining}
          onPress={() => onJoin(activity)}
          activeOpacity={0.85}
        >
          <Text
            style={
              is_user_joined
                ? styles.joinedButtonText
                : isFull
                ? styles.fullButtonText
                : styles.joinButtonText
            }
          >
            {is_user_joined ? 'Joined ✓' : isFull ? 'Session Full' : 'Join Activity'}
          </Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#12141C',
    borderRadius: 20,
    padding: Spacing[4],
    marginBottom: Spacing[3],
    borderWidth: 1,
    borderColor: '#1E2330',
    ...Shadows.card,
  },
  topContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing[3],
    gap: Spacing[3],
  },
  thumbnail: {
    width: 60,
    height: 60,
    borderRadius: 12,
    resizeMode: 'cover',
    backgroundColor: '#1E2330',
  },
  headerCol: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  hobbyPill: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  hobbyPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#F5F7FA',
    letterSpacing: 0.5,
  },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  distanceText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: '#FFFFFF',
    lineHeight: 22,
  },
  metaCol: {
    gap: 6,
    marginBottom: Spacing[3],
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#94A3B8',
    flex: 1,
  },
  fullText: {
    color: Colors.semantic.error,
    fontFamily: FontFamily.medium,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: '#1E2330',
    paddingTop: Spacing[2],
  },
  joinButton: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing[2] + 2,
    alignItems: 'center',
  },
  joinButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: '#F5F7FA',
  },
  joinedButton: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing[2] + 2,
    alignItems: 'center',
  },
  joinedButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: '#10B981',
  },
  fullButton: {
    backgroundColor: '#1E2330',
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing[2] + 2,
    alignItems: 'center',
  },
  fullButtonText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: '#94A3B8',
  },
  disabledButton: {
    opacity: 0.6,
  },
});
