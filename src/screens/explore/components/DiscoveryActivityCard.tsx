// DiscoveryActivityCard — Photo-led, compact activity card for Discovery sections
// Matches reference design with 3 variants:
// 1. 'compact' — for horizontal carousels (Trending in Bengaluru, Happening Soon, This Weekend)
// 2. 'row' — for wide horizontal rows (Coming Up)
// 3. 'grid' — for 2-column grids (Suggested for You, Popular Near You)

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../../theme/ThemeContext';
import { FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import type { ActivityWithDetails, ActivityParticipantRow, ProfileRow } from '../../../types/database';
import { getHobbyImageUrl, getAvatarImageUrl } from '../../../constants/images';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_CARD_WIDTH = (SCREEN_WIDTH - 32 - 12) / 2;

export interface DiscoveryActivityCardProps {
  activity: ActivityWithDetails;
  variant?: 'compact' | 'row' | 'grid';
  isFeatured?: boolean;
  isBookmarked?: boolean;
  onToggleBookmark?: (activityId: string, e: any) => void;
  onPress: () => void;
  onJoin?: (activity: ActivityWithDetails, e: any) => void;
  isProcessing?: boolean;
  showDistance?: boolean;
}

/**
 * Formats date and time accurately in user's local timezone
 */
export function formatActivitySchedule(
  isoString?: string | null,
  options?: { includeTime?: boolean; shortDate?: boolean }
): string {
  if (!isoString) return 'Upcoming';
  try {
    const d = new Date(isoString);
    const now = new Date();

    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    const isTomorrow =
      d.getDate() === tomorrow.getDate() &&
      d.getMonth() === tomorrow.getMonth() &&
      d.getFullYear() === tomorrow.getFullYear();

    const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

    let datePrefix = '';
    if (isToday) {
      datePrefix = 'Today';
    } else if (isTomorrow) {
      datePrefix = 'Tomorrow';
    } else {
      datePrefix = d.toLocaleDateString([], {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
    }

    if (options?.includeTime === false) {
      return datePrefix;
    }
    return `${datePrefix}, ${timeStr}`;
  } catch {
    return 'Upcoming';
  }
}

export const DiscoveryActivityCard = React.memo(function DiscoveryActivityCard({
  activity,
  variant = 'compact',
  isFeatured = false,
  isBookmarked = false,
  onToggleBookmark,
  onPress,
  onJoin,
  isProcessing = false,
  showDistance = false,
}: DiscoveryActivityCardProps) {
  const { colors, isDark } = useAppTheme();
  const {
    id,
    title,
    hobby,
    scheduled_at,
    location_name,
    distance_km,
    participants = [],
    max_participants,
    is_joined,
  } = activity;

  const photoUrl = (activity as any).photo_url || getHobbyImageUrl(hobby?.name, title);

  // Participant details
  const activeParticipants = (participants ?? []).filter(
    (p) => p.status === 'joined' || p.status === 'accepted'
  );
  const goingCount = activeParticipants.length || 1;
  const isFull = max_participants != null && goingCount >= max_participants;

  // Participant avatars (up to 3)
  const avatarList = activeParticipants
    .slice(0, 3)
    .map((p) => p.profile?.avatar_url || getAvatarImageUrl(p.profile?.first_name || p.user_id));

  // If no participant avatars, show creator avatar
  if (avatarList.length === 0) {
    avatarList.push(
      activity.creator?.avatar_url || getAvatarImageUrl(activity.creator?.first_name || 'Host')
    );
  }

  // Distance string
  const distanceText =
    distance_km != null ? `${distance_km < 1 ? '<1' : distance_km.toFixed(1)} km` : null;

  // Schedule string
  const dateFormatted = formatActivitySchedule(scheduled_at, {
    includeTime: variant !== 'row',
  });

  // ─────────────────────────────────────────────────────────────────────────
  // 1. VARIANT: 'row' (Wide horizontal item for "Coming Up")
  // ─────────────────────────────────────────────────────────────────────────
  if (variant === 'row') {
    return (
      <TouchableOpacity
        style={[
          styles.rowCard,
          {
            backgroundColor: 'transparent',
            borderBottomColor: colors.borderSubtle,
          },
        ]}
        activeOpacity={0.88}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={title}
      >
        {/* Left Thumbnail */}
        <View style={[styles.rowThumbWrap, { backgroundColor: isDark ? '#141820' : '#E5E7EB' }]}>
          <Image source={{ uri: photoUrl }} style={styles.rowThumb} resizeMode="cover" />
        </View>

        {/* Right Details sitting directly on page canvas */}
        <View style={styles.rowBody}>
          {/* Top Row: Title + Bookmark Heart */}
          <View style={styles.rowHeader}>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {title}
            </Text>
            {onToggleBookmark && (
              <TouchableOpacity
                onPress={(e) => onToggleBookmark(id, e)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.heartBtn}
                accessibilityRole="button"
                accessibilityLabel={isBookmarked ? 'Unfavorite' : 'Favorite'}
              >
                <Ionicons
                  name={isBookmarked ? 'heart' : 'heart-outline'}
                  size={18}
                  color={isBookmarked ? '#EF4444' : colors.textMuted}
                />
              </TouchableOpacity>
            )}
          </View>

          {/* Schedule */}
          <View style={styles.rowMetaLine}>
            <Ionicons name="calendar-outline" size={12} color={colors.textMuted} style={{ marginRight: 4 }} />
            <Text style={[styles.rowMetaText, { color: colors.textSecondary }]} numberOfLines={1}>
              {dateFormatted}
            </Text>
          </View>

          {/* Location */}
          <View style={styles.rowMetaLine}>
            <Ionicons name="location-outline" size={12} color={colors.textMuted} style={{ marginRight: 4 }} />
            <Text style={[styles.rowMetaText, { color: colors.textMuted }]} numberOfLines={1}>
              {location_name || 'Bengaluru'}
              {distanceText ? ` • ${distanceText}` : ''}
            </Text>
          </View>

          {/* Bottom Footer: Avatars + Going count + Join Button */}
          <View style={styles.rowFooter}>
            <View style={styles.goingCol}>
              <View style={styles.avatarStack}>
                {avatarList.map((uri, idx) => (
                  <Image
                    key={idx}
                    source={{ uri }}
                    style={[
                      styles.smallAvatar,
                      {
                        marginLeft: idx > 0 ? -6 : 0,
                        borderColor: colors.bg,
                        zIndex: 10 - idx,
                      },
                    ]}
                  />
                ))}
              </View>
              <Text style={[styles.goingText, { color: colors.textSecondary }]}>{goingCount} going</Text>
            </View>

            {onJoin && (
              <TouchableOpacity
                style={[
                  styles.joinBtn,
                  {
                    backgroundColor: is_joined
                      ? (isDark ? 'rgba(166, 187, 88, 0.18)' : 'rgba(132, 155, 66, 0.15)')
                      : colors.accent,
                    borderColor: is_joined ? colors.accent : 'transparent',
                  },
                  isFull && !is_joined && { backgroundColor: isDark ? '#1C222A' : '#E5E7EB' },
                ]}
                onPress={(e) => onJoin(activity, e)}
                disabled={isProcessing || (isFull && !is_joined)}
                activeOpacity={0.8}
              >
                {isProcessing ? (
                  <ActivityIndicator size="small" color={is_joined ? colors.accent : '#050505'} />
                ) : is_joined ? (
                  <Text style={[styles.joinedBtnText, { color: colors.accent }]}>Joined</Text>
                ) : isFull ? (
                  <Text style={[styles.joinBtnText, { color: colors.textMuted }]}>Full</Text>
                ) : (
                  <Text style={[styles.joinBtnText, { color: isDark ? '#050505' : '#FFFFFF' }]}>Join</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 2. VARIANT: 'grid' (2-Column Image-First Grid for "Suggested for You")
  // ─────────────────────────────────────────────────────────────────────────
  if (variant === 'grid') {
    return (
      <TouchableOpacity
        style={styles.gridCard}
        activeOpacity={0.88}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={title}
      >
        {/* Photo Container */}
        <View style={[styles.gridPhotoWrap, { backgroundColor: isDark ? '#141820' : '#E5E7EB' }]}>
          <Image source={{ uri: photoUrl }} style={styles.gridPhoto} resizeMode="cover" />

          {/* Top Overlays */}
          <View style={styles.photoTopRow}>
            {showDistance && distanceText ? (
              <View style={styles.distanceBadge}>
                <Ionicons name="location-sharp" size={10} color="#FFFFFF" style={{ marginRight: 2 }} />
                <Text style={styles.distanceBadgeText}>{distanceText}</Text>
              </View>
            ) : isFeatured ? (
              <View style={styles.featuredBadge}>
                <Ionicons name="star" size={9} color="#F59E0B" style={{ marginRight: 3 }} />
                <Text style={styles.featuredBadgeText}>Featured</Text>
              </View>
            ) : (
              <View />
            )}

            {onToggleBookmark && (
              <TouchableOpacity
                onPress={(e) => onToggleBookmark(id, e)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.floatingHeartBtn}
                accessibilityRole="button"
              >
                <Ionicons
                  name={isBookmarked ? 'heart' : 'heart-outline'}
                  size={16}
                  color={isBookmarked ? '#EF4444' : '#FFFFFF'}
                />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Content Body sitting directly on page canvas */}
        <View style={styles.gridBody}>
          <Text style={[styles.gridTitle, { color: colors.textPrimary }]} numberOfLines={1}>
            {title}
          </Text>

          {/* Date & Start Time */}
          <View style={styles.cardMetaRow}>
            <Ionicons name="calendar-outline" size={11} color={colors.textMuted} style={{ marginRight: 3 }} />
            <Text style={[styles.cardMetaText, { color: colors.textMuted }]} numberOfLines={1}>
              {dateFormatted}
            </Text>
          </View>

          {/* Venue & Location */}
          <View style={styles.cardMetaRow}>
            <Ionicons name="location-outline" size={11} color={colors.textMuted} style={{ marginRight: 3 }} />
            <Text style={[styles.cardMetaText, { color: colors.textMuted }]} numberOfLines={1}>
              {location_name || 'Bengaluru'}
            </Text>
          </View>

          {/* Hobby Tag Pills */}
          {hobby?.name && (
            <View style={styles.tagsRow}>
              <View style={[styles.tagPill, { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E5E7EB', borderColor: 'transparent' }]}>
                <Text style={[styles.tagPillText, { color: colors.textSecondary }]} numberOfLines={1}>
                  {hobby.name}
                </Text>
              </View>
            </View>
          )}

          <View style={styles.flexSpacer} />

          {/* Bottom Footer: Avatars + Going count + Join Button */}
          <View style={styles.gridFooter}>
            <View style={styles.goingCol}>
              <View style={styles.avatarStack}>
                {avatarList.map((uri, idx) => (
                  <Image
                    key={idx}
                    source={{ uri }}
                    style={[
                      styles.smallAvatar,
                      {
                        marginLeft: idx > 0 ? -6 : 0,
                        borderColor: colors.bg,
                        zIndex: 10 - idx,
                      },
                    ]}
                  />
                ))}
              </View>
              <Text style={[styles.goingText, { color: colors.textSecondary }]}>{goingCount} going</Text>
            </View>

            {onJoin && (
              <TouchableOpacity
                style={[
                  styles.joinBtnSmall,
                  {
                    backgroundColor: is_joined
                      ? (isDark ? 'rgba(166, 187, 88, 0.18)' : 'rgba(132, 155, 66, 0.15)')
                      : colors.accent,
                    borderColor: is_joined ? colors.accent : 'transparent',
                  },
                  isFull && !is_joined && { backgroundColor: isDark ? '#1C222A' : '#E5E7EB' },
                ]}
                onPress={(e) => onJoin(activity, e)}
                disabled={isProcessing || (isFull && !is_joined)}
                activeOpacity={0.8}
              >
                {isProcessing ? (
                  <ActivityIndicator size="small" color={is_joined ? colors.accent : '#050505'} />
                ) : is_joined ? (
                  <Text style={[styles.joinedBtnText, { color: colors.accent }]}>Joined</Text>
                ) : isFull ? (
                  <Text style={[styles.joinBtnText, { color: colors.textMuted }]}>Full</Text>
                ) : (
                  <Text style={[styles.joinBtnText, { color: isDark ? '#050505' : '#FFFFFF' }]}>Join</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 3. VARIANT: 'compact' (Default Horizontal Carousel Item for Trending, Happening Soon)
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <TouchableOpacity
      style={styles.compactCard}
      activeOpacity={0.88}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      {/* Top Photo with softly rounded corners */}
      <View style={[styles.compactPhotoWrap, { backgroundColor: isDark ? '#141820' : '#E5E7EB' }]}>
        <Image source={{ uri: photoUrl }} style={styles.compactPhoto} resizeMode="cover" />

        {/* Floating Top Row: Distance/Featured + Heart */}
        <View style={styles.photoTopRow}>
          {isFeatured ? (
            <View style={styles.featuredBadge}>
              <Ionicons name="star" size={9} color="#F59E0B" style={{ marginRight: 3 }} />
              <Text style={styles.featuredBadgeText}>Featured</Text>
            </View>
          ) : showDistance && distanceText ? (
            <View style={styles.distanceBadge}>
              <Ionicons name="location-sharp" size={10} color="#FFFFFF" style={{ marginRight: 2 }} />
              <Text style={styles.distanceBadgeText}>{distanceText}</Text>
            </View>
          ) : (
            <View />
          )}

          {onToggleBookmark && (
            <TouchableOpacity
              onPress={(e) => onToggleBookmark(id, e)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.floatingHeartBtn}
              accessibilityRole="button"
            >
              <Ionicons
                name={isBookmarked ? 'heart' : 'heart-outline'}
                size={16}
                color={isBookmarked ? '#EF4444' : '#FFFFFF'}
              />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Card Content sitting directly on page canvas */}
      <View style={styles.compactBody}>
        <Text style={[styles.compactTitle, { color: colors.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>

        {/* Venue / Location */}
        <View style={styles.cardMetaRow}>
          <Ionicons name="location-outline" size={11} color={colors.textMuted} style={{ marginRight: 3 }} />
          <Text style={[styles.cardMetaText, { color: colors.textMuted }]} numberOfLines={1}>
            {location_name || 'Bengaluru'}
          </Text>
        </View>

        {/* Date & Start Time */}
        <View style={styles.cardMetaRow}>
          <Ionicons name="calendar-outline" size={11} color={colors.textMuted} style={{ marginRight: 3 }} />
          <Text style={[styles.cardMetaText, { color: colors.textMuted }]} numberOfLines={1}>
            {dateFormatted}
          </Text>
        </View>

        <View style={styles.flexSpacer} />

        {/* Bottom Footer: Avatars + Going count + Join Button */}
        <View style={styles.compactFooter}>
          <View style={styles.goingCol}>
            <View style={styles.avatarStack}>
              {avatarList.map((uri, idx) => (
                <Image
                  key={idx}
                  source={{ uri }}
                  style={[
                    styles.smallAvatar,
                    {
                      marginLeft: idx > 0 ? -6 : 0,
                      borderColor: colors.bg,
                      zIndex: 10 - idx,
                    },
                  ]}
                />
              ))}
            </View>
            <Text style={[styles.goingText, { color: colors.textSecondary }]}>{goingCount} going</Text>
          </View>

          {onJoin && (
            <TouchableOpacity
              style={[
                styles.joinBtnSmall,
                {
                  backgroundColor: is_joined
                    ? (isDark ? 'rgba(166, 187, 88, 0.18)' : 'rgba(132, 155, 66, 0.15)')
                    : colors.accent,
                  borderColor: is_joined ? colors.accent : 'transparent',
                },
                isFull && !is_joined && { backgroundColor: isDark ? '#1C222A' : '#E5E7EB' },
              ]}
              onPress={(e) => onJoin(activity, e)}
              disabled={isProcessing || (isFull && !is_joined)}
              activeOpacity={0.8}
            >
              {isProcessing ? (
                <ActivityIndicator size="small" color={is_joined ? colors.accent : '#050505'} />
              ) : is_joined ? (
                <Text style={[styles.joinedBtnText, { color: colors.accent }]}>Joined</Text>
              ) : isFull ? (
                <Text style={[styles.joinBtnText, { color: colors.textMuted }]}>Full</Text>
              ) : (
                <Text style={[styles.joinBtnText, { color: isDark ? '#050505' : '#FFFFFF' }]}>Join</Text>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  // ── Compact Carousel Card (Image-first, no enclosing card container) ──
  compactCard: {
    width: 210,
    backgroundColor: 'transparent',
    marginRight: 14,
  },
  compactPhotoWrap: {
    width: '100%',
    height: 128,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  compactPhoto: {
    width: '100%',
    height: '100%',
  },
  compactBody: {
    paddingTop: 8,
    paddingHorizontal: 2,
    backgroundColor: 'transparent',
  },
  compactTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  compactFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 4,
  },

  // ── Wide Row Item (Coming Up) ──
  rowCard: {
    flexDirection: 'row',
    backgroundColor: 'transparent',
    paddingVertical: 10,
    paddingHorizontal: 2,
    borderBottomWidth: 1,
    marginBottom: 4,
    alignItems: 'center',
  },
  rowThumbWrap: {
    width: 84,
    height: 84,
    borderRadius: 12,
    overflow: 'hidden',
    marginRight: 12,
  },
  rowThumb: {
    width: '100%',
    height: '100%',
  },
  rowBody: {
    flex: 1,
    justifyContent: 'space-between',
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    flex: 1,
    marginRight: 6,
  },
  heartBtn: {
    padding: 2,
  },
  rowMetaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  rowMetaText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    flex: 1,
  },
  rowFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },

  // ── Grid Item (Suggested for You) ──
  gridCard: {
    width: GRID_CARD_WIDTH,
    backgroundColor: 'transparent',
    marginBottom: 16,
  },
  gridPhotoWrap: {
    width: '100%',
    height: 120,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  gridPhoto: {
    width: '100%',
    height: '100%',
  },
  gridBody: {
    paddingTop: 8,
    paddingHorizontal: 2,
    backgroundColor: 'transparent',
  },
  gridTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  gridFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 4,
  },

  // ── Common Overlays & Elements ──
  photoTopRow: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  featuredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(8, 13, 20, 0.85)',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  featuredBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 9,
    color: '#F59E0B',
  },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(8, 13, 20, 0.85)',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  distanceBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 9,
    color: '#F5F7FA',
  },
  floatingHeartBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(8, 13, 20, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  cardMetaText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#A4AFBF',
    flex: 1,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 4,
  },
  tagPill: {
    backgroundColor: '#161F2C',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radii.xs,
    borderWidth: 1,
    borderColor: '#263040',
  },
  tagPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 9,
    color: '#94A3B8',
  },
  flexSpacer: {
    flex: 1,
    minHeight: 4,
  },
  goingCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 4,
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
    borderWidth: 1.5,
    borderColor: '#12141C',
    backgroundColor: '#1C2430',
  },
  goingText: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#A4AFBF',
  },
  joinBtn: {
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 50,
  },
  joinBtnSmall: {
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 46,
  },
  joinedBtn: {
    backgroundColor: '#162231',
    borderColor: '#22C55E',
  },
  fullBtn: {
    backgroundColor: '#161F2C',
    borderColor: '#263040',
  },
  joinBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#F5F7FA',
  },
  joinedBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#22C55E',
  },
});
