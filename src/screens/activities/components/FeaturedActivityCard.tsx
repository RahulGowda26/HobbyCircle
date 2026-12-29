// FeaturedActivityCard — High-impact hero card for Activities Home matching Screen 3
// Conforms to HobbyCircle neutral palette, realistic photography, and rounded card styling

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl, getAvatarImageUrl } from '../../../constants/images';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
export const FEATURED_CARD_WIDTH = SCREEN_WIDTH - 32;
export const FEATURED_CARD_HEIGHT = 210;

interface FeaturedActivityCardProps {
  activity: ActivityWithDetails;
  onPress: () => void;
  onBookmark?: () => void;
  isBookmarked?: boolean;
  onJoin?: () => void;
  isJoined?: boolean;
}

export function FeaturedActivityCard({
  activity,
  onPress,
  onBookmark,
  isBookmarked = false,
  onJoin,
  isJoined = false,
}: FeaturedActivityCardProps) {
  const imageUrl =
    activity.photo_url ||
    getHobbyImageUrl(activity.hobby?.name, activity.title);

  const formattedDate = (() => {
    try {
      const d = new Date(activity.scheduled_at);
      const dayStr = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      return `${dayStr} • ${timeStr}`;
    } catch {
      return 'Upcoming';
    }
  })();

  const participantsCount =
    (activity.accepted_participants?.length || 0) + (activity.participants?.length || 0);
  const maxSpots = activity.max_participants || 12;

  // Avatars list from actual participants only (no fabricated placeholders)
  const avatarList = (activity.participants ?? [])
    .slice(0, 3)
    .map((p) => p.profile?.avatar_url || getAvatarImageUrl(p.profile?.first_name || 'Member'));

  const hobbyName = activity.hobby?.name || 'Activity';

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={onPress}
      activeOpacity={0.94}
      accessibilityRole="button"
      accessibilityLabel={`Featured Activity: ${activity.title}`}
    >
      <Image source={{ uri: imageUrl }} style={styles.image} resizeMode="cover" />

      {/* Dark gradient for text legibility */}
      <LinearGradient
        colors={['rgba(0, 0, 0, 0.25)', 'rgba(0, 0, 0, 0.65)', 'rgba(0, 0, 0, 0.95)']}
        locations={[0, 0.45, 1]}
        style={styles.gradient}
      />

      {/* Top Badges */}
      <View style={styles.topRow}>
        <View style={styles.popularBadge}>
          <Ionicons name="sparkles" size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
          <Text style={styles.popularBadgeText}>Featured</Text>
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
              name={isBookmarked ? 'heart' : 'heart-outline'}
              size={18}
              color="#FFFFFF"
            />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Bottom Content */}
      <View style={styles.bottomContent}>
        <Text style={styles.title} numberOfLines={1}>
          {activity.title}
        </Text>

        {/* Chips row */}
        <View style={styles.tagsRow}>
          <View style={styles.tagPill}>
            <Text style={styles.tagPillText}>{hobbyName}</Text>
          </View>
          {activity.skill_level && (
            <View style={styles.tagPill}>
              <Text style={styles.tagPillText}>
                {activity.skill_level === 'all_levels'
                  ? 'All Levels'
                  : activity.skill_level.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
              </Text>
            </View>
          )}
        </View>

        {/* Meta rows matching reference order: Date then Venue */}
        <View style={styles.metaRow}>
          <Ionicons name="calendar-outline" size={12} color="#94A3B8" style={{ marginRight: 5 }} />
          <Text style={styles.metaText} numberOfLines={1}>
            {formattedDate}
          </Text>
        </View>

        {activity.location_name ? (
          <View style={styles.metaRow}>
            <Ionicons name="location-sharp" size={12} color="#94A3B8" style={{ marginRight: 5 }} />
            <Text style={styles.metaText} numberOfLines={1}>
              {activity.location_name}
            </Text>
          </View>
        ) : null}

        {/* Footer row: Attendee count & White Join Button */}
        <View style={styles.footerRow}>
          <View style={styles.attendeesContainer}>
            {avatarList.length > 0 && (
              <View style={styles.avatarStack}>
                {avatarList.map((uri, idx) => (
                  <Image
                    key={idx}
                    source={{ uri }}
                    style={[styles.smallAvatar, { marginLeft: idx > 0 ? -6 : 0, zIndex: 10 - idx }]}
                  />
                ))}
              </View>
            )}
            <Text style={styles.spotsText}>
              {participantsCount}/{maxSpots} going
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.joinBtn, isJoined && styles.joinedBtn]}
            onPress={(e) => {
              e.stopPropagation();
              onJoin?.();
            }}
            activeOpacity={0.8}
          >
            <Text style={[styles.joinBtnText, isJoined && styles.joinedBtnText]}>
              {isJoined ? 'Joined' : 'Join'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    width: FEATURED_CARD_WIDTH,
    height: 228,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#0C111A',
    position: 'relative',
    justifyContent: 'space-between',
  },
  image: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  gradient: {
    ...StyleSheet.absoluteFill,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  popularBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  popularBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  bookmarkBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomContent: {
    padding: 14,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#FFFFFF',
    marginBottom: 5,
    letterSpacing: -0.2,
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  tagPill: {
    backgroundColor: 'rgba(25, 25, 25, 0.85)',
    borderWidth: 1,
    borderColor: '#1E2330',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  tagPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: '#CBD5E1',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2.5,
  },
  metaText: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#94A3B8',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  attendeesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 6,
  },
  smallAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#050505',
    backgroundColor: '#0C111A',
  },
  spotsText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#E2E8F0',
  },
  joinBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 5.5,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinedBtn: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  joinBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
    color: '#050505',
  },
  joinedBtnText: {
    color: '#FFFFFF',
  },
});

