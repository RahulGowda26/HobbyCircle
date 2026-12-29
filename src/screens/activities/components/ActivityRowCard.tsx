// ActivityRowCard — Horizontal activity card: rounded thumbnail, text on canvas, theme-aware
// FORAY Design System: image-first, transparent bg, no card borders/panels

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import { useAppTheme } from '../../../theme/ThemeContext';

export interface ActivityRowCardData {
  id: string;
  title: string;
  imageUrl: string;
  tags: string[];
  dateText: string;
  venueText: string;
  attendeesText: string;
  avatars?: string[];
  isJoined?: boolean;
  isBookmarked?: boolean;
  isPast?: boolean;
}

interface ActivityRowCardProps {
  data: ActivityRowCardData;
  onPress: () => void;
  onBookmark?: () => void;
  onJoin?: () => void;
}

export const ActivityRowCard = React.memo(function ActivityRowCard({
  data,
  onPress,
  onBookmark,
  onJoin,
}: ActivityRowCardProps) {
  const { colors, isDark } = useAppTheme();
  const {
    title,
    imageUrl,
    tags,
    dateText,
    venueText,
    attendeesText,
    avatars = [],
    isJoined = false,
    isBookmarked = false,
    isPast = false,
  } = data;

  const tagBg = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)';
  const avatarBorderColor = isDark ? '#050505' : '#F5F5F0';
  const avatarBg = isDark ? '#0C111A' : '#E8E8E0';
  const joinedBtnBg = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';

  return (
    <TouchableOpacity
      style={[styles.container, { borderBottomColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)' }]}
      onPress={onPress}
      activeOpacity={0.88}
      accessibilityRole="button"
      accessibilityLabel={`Activity: ${title}`}
    >
      {/* Left Thumbnail */}
      <View style={styles.thumbWrapper}>
        <Image source={{ uri: imageUrl }} style={styles.thumbnail} resizeMode="cover" />
      </View>

      {/* Right Content */}
      <View style={styles.contentCol}>
        {/* Top: Title + Favorite Heart */}
        <View style={styles.topRow}>
          <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
            {title}
          </Text>
          {onBookmark && (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                onBookmark();
              }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.heartBtn}
              accessibilityRole="button"
              accessibilityLabel={isBookmarked ? 'Unfavorite' : 'Favorite'}
            >
              <Ionicons
                name={isBookmarked ? 'heart' : 'heart-outline'}
                size={16}
                color={isBookmarked ? colors.accent : colors.textMuted}
              />
            </TouchableOpacity>
          )}
        </View>

        {/* Tags Row */}
        <View style={styles.tagsRow}>
          {tags.map((tag, idx) => (
            <View key={idx} style={[styles.tagPill, { backgroundColor: tagBg }]}>
              <Text style={[styles.tagText, { color: colors.textSecondary }]}>{tag}</Text>
            </View>
          ))}
        </View>

        {/* Schedule */}
        <View style={styles.metaRow}>
          <Ionicons name="calendar-outline" size={11} color={colors.textMuted} style={{ marginRight: 4 }} />
          <Text style={[styles.metaText, { color: colors.textMuted }]} numberOfLines={1}>
            {dateText}
          </Text>
        </View>

        {/* Location */}
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={11} color={colors.textMuted} style={{ marginRight: 4 }} />
          <Text style={[styles.metaText, { color: colors.textMuted }]} numberOfLines={1}>
            {venueText}
          </Text>
        </View>

        {/* Footer: Attendees on left, Action pill on right */}
        <View style={[styles.footerRow, { borderTopColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' }]}>
          <View style={styles.attendeesCol}>
            <View style={styles.avatarStack}>
              {avatars.slice(0, 3).map((uri, idx) => (
                <Image
                  key={idx}
                  source={{ uri }}
                  style={[styles.smallAvatar, {
                    marginLeft: idx > 0 ? -5 : 0,
                    zIndex: 10 - idx,
                    borderColor: avatarBorderColor,
                    backgroundColor: avatarBg,
                  }]}
                />
              ))}
            </View>
            <Text style={[styles.attendeesText, { color: colors.textMuted }]}>{attendeesText}</Text>
          </View>

          {isPast ? (
            <View style={[styles.pastBadge, { backgroundColor: tagBg }]}>
              <Text style={[styles.pastBadgeText, { color: colors.textMuted }]}>Completed</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={[
                styles.joinBtn,
                isJoined
                  ? { backgroundColor: joinedBtnBg }
                  : { backgroundColor: '#FFFFFF' },
              ]}
              onPress={(e) => {
                e.stopPropagation();
                onJoin?.();
              }}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={isJoined ? 'Joined' : 'Join'}
            >
              <Text style={[styles.joinBtnText, isJoined ? { color: colors.textSecondary } : { color: '#050505' }]}>
                {isJoined ? 'Joined' : 'Join'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 0,
    marginBottom: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  thumbWrapper: {
    width: 82,
    height: 82,
    borderRadius: 12,
    overflow: 'hidden',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  contentCol: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    letterSpacing: -0.2,
    flex: 1,
    marginRight: 6,
  },
  heartBtn: {
    padding: 2,
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginVertical: 3,
  },
  tagPill: {
    borderRadius: 5,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  tagText: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  metaText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 5,
    paddingTop: 5,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  attendeesCol: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 5,
  },
  smallAvatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.2,
  },
  attendeesText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  joinBtn: {
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 4.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  pastBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4.5,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pastBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
});
