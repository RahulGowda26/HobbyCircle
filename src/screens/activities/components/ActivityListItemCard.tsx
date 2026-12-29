// ActivityListItemCard — Standard activity card matching approved image-first presentation
// Displays realistic photography with softly rounded corners, metadata, attendee avatars, and quick action.
// STRICT: Text sits directly on page canvas without enclosing cards.

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../../theme/ThemeContext';
import { FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

interface ActivityListItemCardProps {
  activity: ActivityWithDetails;
  onPress: () => void;
  onBookmark?: () => void;
  isBookmarked?: boolean;
  onQuickJoin?: () => void;
  isJoining?: boolean;
}

export function ActivityListItemCard({
  activity,
  onPress,
  onBookmark,
  isBookmarked = false,
  onQuickJoin,
  isJoining = false,
}: ActivityListItemCardProps) {
  const { colors, isDark } = useAppTheme();
  const imageUrl =
    activity.photo_url ||
    getHobbyImageUrl(activity.hobby?.name, activity.title);

  const formattedDate = (() => {
    try {
      const d = new Date(activity.scheduled_at);
      const now = new Date();
      const isToday = d.toDateString() === now.toDateString();
      const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (isToday) return `Today, ${timeStr}`;
      const dayStr = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      return `${dayStr} • ${timeStr}`;
    } catch {
      return 'Upcoming';
    }
  })();

  const participantsCount =
    (activity.accepted_participants?.length || 0) + 1; // creator included
  const maxSpots = activity.max_participants || 8;
  const spotsLeft = Math.max(0, maxSpots - participantsCount);

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.88}
      accessibilityRole="button"
      accessibilityLabel={`Activity: ${activity.title}`}
    >
      {/* 1. Large Photo with softly rounded corners */}
      <View style={[styles.imageContainer, { backgroundColor: isDark ? '#141820' : '#E5E7EB' }]}>
        <Image source={{ uri: imageUrl }} style={styles.image} resizeMode="cover" />

        <View style={styles.imageTopRow}>
          <View style={styles.badgeLeft}>
            {activity.hobby?.name ? (
              <View style={styles.categoryBadge}>
                <Text style={styles.categoryBadgeText}>{activity.hobby.name}</Text>
              </View>
            ) : null}
            {spotsLeft <= 2 && spotsLeft > 0 ? (
              <View style={styles.urgencyBadge}>
                <Text style={styles.urgencyBadgeText}>Almost Full</Text>
              </View>
            ) : null}
          </View>

          {onBookmark ? (
            <TouchableOpacity
              style={styles.bookmarkBtn}
              onPress={(e) => {
                e.stopPropagation();
                onBookmark();
              }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                size={16}
                color={isBookmarked ? colors.accent : '#FFFFFF'}
              />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* 2. Body Information sitting directly on canvas */}
      <View style={styles.body}>
        <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
          {activity.title}
        </Text>

        <View style={styles.metadataGrid}>
          <View style={styles.metaRow}>
            <Ionicons name="calendar-outline" size={12} color={colors.textMuted} style={{ marginRight: 5 }} />
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>{formattedDate}</Text>
          </View>

          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={12} color={colors.textMuted} style={{ marginRight: 5 }} />
            <Text style={[styles.metaText, { color: colors.textMuted }]} numberOfLines={1}>
              {activity.location_name || 'Bengaluru'}
              {activity.distance_km ? ` • ${activity.distance_km.toFixed(1)} km` : ''}
            </Text>
          </View>
        </View>

        {/* Card Footer: Attendees & Action Button */}
        <View style={styles.cardFooter}>
          <View style={styles.attendeesCol}>
            <View style={styles.avatarStack}>
              <View style={[styles.avatarCircle, { backgroundColor: isDark ? '#1C222A' : '#E5E7EB', borderColor: colors.bg, zIndex: 3 }]}>
                <Text style={[styles.avatarInitial, { color: colors.textPrimary }]}>
                  {(activity.creator?.first_name || 'M').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={[styles.avatarCircle, { backgroundColor: isDark ? '#101722' : '#D1D5DB', borderColor: colors.bg, marginLeft: -7, zIndex: 2 }]}>
                <Ionicons name="person" size={10} color={colors.textMuted} />
              </View>
            </View>
            <Text style={[styles.attendeesText, { color: colors.textSecondary }]}>
              {participantsCount} going • {spotsLeft > 0 ? `${spotsLeft} spots left` : 'Full'}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.actionBtn,
              activity.is_user_joined
                ? { backgroundColor: isDark ? 'rgba(166, 187, 88, 0.18)' : 'rgba(132, 155, 66, 0.15)', borderColor: colors.accent }
                : { backgroundColor: colors.accent, borderColor: 'transparent' },
            ]}
            onPress={(e) => {
              if (onQuickJoin && !activity.is_user_joined) {
                e.stopPropagation();
                onQuickJoin();
              } else {
                onPress();
              }
            }}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.actionBtnText,
                { color: activity.is_user_joined ? colors.accent : isDark ? '#050505' : '#FFFFFF' },
              ]}
            >
              {activity.is_user_joined
                ? 'Joined'
                : activity.user_participant_status === 'requested'
                ? 'Requested'
                : 'Join'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'transparent',
    marginBottom: Spacing[4],
  },
  imageContainer: {
    width: '100%',
    height: 155,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageTopRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  categoryBadge: {
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  categoryBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10.5,
    color: '#FFFFFF',
    textTransform: 'uppercase',
  },
  urgencyBadge: {
    backgroundColor: 'rgba(239, 68, 68, 0.85)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  urgencyBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: '#FFFFFF',
  },
  bookmarkBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingTop: Spacing[2],
    paddingHorizontal: 2,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  metadataGrid: {
    gap: 3,
    marginBottom: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    flex: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
  },
  attendeesCol: {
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
  avatarCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  avatarInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 9.5,
  },
  attendeesText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    flex: 1,
  },
  actionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radii.chip,
    minWidth: 64,
    alignItems: 'center',
    borderWidth: 1,
  },
  actionBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
});
