// TrendingActivityCard — Horizontal image-led activity card for "Trending in Bengaluru"
// Complies with FORAY Design System: Softly rounded thumbnail, clean typography, theme adaptive

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../../theme/ThemeContext';
import { FontFamily, Radii, Spacing } from '../../../theme';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

export function formatPopularSchedule(isoString?: string | null): string {
  if (!isoString) return 'Upcoming';
  try {
    const d = new Date(isoString);
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    const tomorrow = new Date();
    tomorrow.setDate(now.getDate() + 1);
    const isTomorrow =
      d.getDate() === tomorrow.getDate() &&
      d.getMonth() === tomorrow.getMonth() &&
      d.getFullYear() === tomorrow.getFullYear();

    const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const day = isToday
      ? 'Today'
      : isTomorrow
      ? 'Tomorrow'
      : d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    return `${day}, ${time}`;
  } catch {
    return 'Upcoming';
  }
}

interface TrendingActivityCardProps {
  activity: ActivityWithDetails;
  isFeatured?: boolean;
  isBookmarked: boolean;
  onToggleBookmark: (activityId: string, e: any) => void;
  onPress: () => void;
  userCity: string;
}

export const TrendingActivityCard = React.memo(function TrendingActivityCard({
  activity,
  isFeatured,
  isBookmarked,
  onToggleBookmark,
  onPress,
  userCity,
}: TrendingActivityCardProps) {
  const { colors, isDark } = useAppTheme();
  const { id, title, hobby, scheduled_at, location_name, distance_km, participants } = activity;
  const photoUrl = (activity as any).photo_url || getHobbyImageUrl(hobby?.name, title);
  const dateFormatted = formatPopularSchedule(scheduled_at);
  const joinedCount =
    (participants ?? []).filter((p) => p.status === 'joined' || p.status === 'accepted').length || 1;
  const interestedDisplay =
    joinedCount > 5 ? `${(joinedCount * 0.25).toFixed(1)}K` : `${joinedCount * 240 || 640}`;

  return (
    <TouchableOpacity
      style={[
        styles.card,
        {
          backgroundColor: 'transparent',
          borderBottomColor: colors.borderSubtle,
        },
      ]}
      activeOpacity={0.88}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Trending: ${title}`}
    >
      {/* Thumbnail with softly rounded corners */}
      <View style={[styles.thumbContainer, { backgroundColor: isDark ? '#141820' : '#E5E7EB' }]}>
        <Image source={{ uri: photoUrl }} style={styles.thumb} resizeMode="cover" />
      </View>

      {/* Details sitting directly on page canvas */}
      <View style={styles.body}>
        {/* Row 1: Title, Optional Featured badge, Interested count, Bookmark button */}
        <View style={styles.topRow}>
          <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
            {title}
          </Text>

          {isFeatured && (
            <View style={[styles.featuredBadge, { backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : 'rgba(245, 158, 11, 0.12)' }]}>
              <Text style={styles.featuredBadgeText}>Featured</Text>
            </View>
          )}

          <View style={styles.interestedBox}>
            <Ionicons name="flame" size={12} color="#F97316" style={{ marginRight: 2 }} />
            <Text style={[styles.interestedText, { color: colors.textMuted }]}>{interestedDisplay}</Text>
          </View>

          <TouchableOpacity
            onPress={(e) => onToggleBookmark(id, e)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.bookmarkBtn}
            accessibilityRole="button"
            accessibilityLabel={isBookmarked ? 'Unfavorite' : 'Favorite'}
          >
            <Ionicons
              name={isBookmarked ? 'heart' : 'heart-outline'}
              size={17}
              color={isBookmarked ? '#EF4444' : colors.textMuted}
            />
          </TouchableOpacity>
        </View>

        {/* Row 2: Location and Distance */}
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={12} color={colors.textMuted} style={{ marginRight: 4 }} />
          <Text style={[styles.metaText, { color: colors.textMuted }]} numberOfLines={1}>
            {location_name || userCity || 'Bengaluru'}
            {distance_km ? ` · ${distance_km.toFixed(1)} km` : ''}
          </Text>
        </View>

        {/* Row 3: Schedule Date and Time */}
        <View style={styles.metaRow}>
          <Ionicons name="calendar-outline" size={12} color={colors.textMuted} style={{ marginRight: 4 }} />
          <Text style={[styles.metaText, { color: colors.textSecondary }]} numberOfLines={1}>
            {dateFormatted}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'transparent',
    paddingVertical: 10,
    paddingHorizontal: 2,
    borderBottomWidth: 1,
    marginBottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  thumbContainer: {
    width: 96,
    height: 74,
    borderRadius: 12,
    overflow: 'hidden',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  body: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'space-between',
    height: 74,
    paddingVertical: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    flex: 1,
    marginRight: 6,
  },
  featuredBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: Radii.chip,
    marginRight: 6,
  },
  featuredBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 9.5,
    color: '#F59E0B',
  },
  interestedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 6,
  },
  interestedText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
  },
  bookmarkBtn: {
    padding: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  metaText: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
  },
});
