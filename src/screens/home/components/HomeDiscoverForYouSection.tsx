// src/screens/home/components/HomeDiscoverForYouSection.tsx
// Section 6: Discover for You — Unified personalized picks & local activities
// Combines personalized activity recommendations and nearby activities into one cohesive section.
// Prioritizes nearby activities first, then personalized recommendations without duplicates.
// Features: Apple-inspired image-led cards, category chips, context badges (Nearby, Hobbies, Skill),
// attendee avatars, spots left, unified empty state with Host and Explore actions.

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Share,
  NativeSyntheticEvent,
  NativeScrollEvent,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, useAppTheme } from '../../../theme';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

export interface HomeDiscoverForYouSectionProps {
  title?: string;
  activities?: ActivityWithDetails[];
  onPressActivity: (activity: ActivityWithDetails) => void;
  onJoinActivity?: (activity: ActivityWithDetails) => void;
  onPressSeeAll?: () => void;
  onCreateActivity?: () => void;
  joiningId?: string | null;
}

const DEFAULT_COVER =
  'https://images.unsplash.com/photo-1517649763962-0c623266ddc0?auto=format&fit=crop&w=800&q=80';

const DEFAULT_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&q=80',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=120&q=80',
];

function formatDateTimeParts(isoDate?: string): { dateStr: string; timeStr: string } {
  if (!isoDate) {
    return { dateStr: 'Upcoming', timeStr: 'TBD' };
  }
  try {
    const d = new Date(isoDate);
    if (isNaN(d.getTime())) {
      return { dateStr: 'Upcoming', timeStr: 'TBD' };
    }
    const dateStr = d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    const timeStr = d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return { dateStr, timeStr };
  } catch {
    return { dateStr: 'Upcoming', timeStr: 'TBD' };
  }
}

interface ContextBadgeInfo {
  label: string;
  color: string;
  bgColor: string;
}

function getContextBadge(act: ActivityWithDetails): ContextBadgeInfo {
  if (act.distance_km != null && act.distance_km <= 5) {
    return {
      label: `NEARBY • ${Math.round(act.distance_km)} KM`,
      color: '#34D399', // Mint
      bgColor: 'rgba(52, 211, 153, 0.15)',
    };
  }
  if (act.skill_level && act.skill_level !== 'beginner') {
    return {
      label: `${String(act.skill_level).toUpperCase()} LEVEL`,
      color: '#38BDF8', // Sky Blue
      bgColor: 'rgba(56, 189, 248, 0.15)',
    };
  }
  return {
    label: 'FOR YOUR HOBBIES',
    color: '#FBBF24', // Warm Amber
    bgColor: 'rgba(245, 158, 11, 0.15)',
  };
}

export const HomeDiscoverForYouSection = React.memo(
  function HomeDiscoverForYouSection({
    title = 'Discover for You',
    activities = [],
    onPressActivity,
    onJoinActivity,
    onPressSeeAll,
    onCreateActivity,
    joiningId,
  }: HomeDiscoverForYouSectionProps) {
    const { colors, isDark } = useAppTheme();
    const { width: windowWidth } = useWindowDimensions();
    const cardWidth = Math.min(360, Math.max(300, Math.round(windowWidth * 0.86)));
    const snapInterval = cardWidth + 14;

    const [bookmarkedIds, setBookmarkedIds] = useState<Record<string, boolean>>({});
    const [activeIndex, setActiveIndex] = useState(0);

    const toggleBookmark = useCallback((actId: string, e: any) => {
      e.stopPropagation();
      setBookmarkedIds((prev) => ({
        ...prev,
        [actId]: !prev[actId],
      }));
    }, []);

    const handleShare = useCallback(async (act: ActivityWithDetails, e: any) => {
      e.stopPropagation();
      try {
        await Share.share({
          title: act.title,
          message: `Check out "${act.title}" on FORAY!`,
        });
      } catch {}
    }, []);

    const displayActivities = activities.slice(0, 10);
    const hasActivities = displayActivities.length > 0;

    const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = event.nativeEvent.contentOffset.x;
      const index = Math.round(offsetX / snapInterval);
      setActiveIndex(Math.max(0, Math.min(index, displayActivities.length - 1)));
    };

    return (
      <View style={styles.container}>
        {/* Section Header: Compass Icon + Title + Compact Subtitle + Actions */}
        <View style={styles.headerRow}>
          <View style={styles.headerTitleCol}>
            <View style={styles.titleWithIcon}>
              <Ionicons name="compass" size={19} color={colors.accent} />
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]} numberOfLines={1} ellipsizeMode="tail">
                {title}
              </Text>
            </View>
            <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]} numberOfLines={1} ellipsizeMode="tail">
              Picks tailored for your hobbies & area
            </Text>
          </View>

          <View style={styles.headerActionsCol}>
            {onCreateActivity && (
              <TouchableOpacity
                onPress={onCreateActivity}
                activeOpacity={0.7}
                style={[
                  styles.hostHeaderBtn,
                  {
                    backgroundColor: isDark ? 'rgba(166, 187, 88, 0.15)' : 'rgba(132, 155, 66, 0.12)',
                    borderColor: colors.borderSubtle,
                  },
                ]}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <Text style={[styles.hostHeaderBtnText, { color: colors.accent }]}>+ Host</Text>
              </TouchableOpacity>
            )}
            {onPressSeeAll && (
              <TouchableOpacity
                onPress={onPressSeeAll}
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="See all discovered activities"
                style={styles.seeAllBtn}
              >
                <Text style={[styles.seeAllText, { color: colors.accent }]}>See all</Text>
                <Ionicons name="chevron-forward" size={14} color={colors.accent} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {hasActivities ? (
          <>
            {/* Horizontal Activity Carousel */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
              snapToInterval={snapInterval}
              decelerationRate="fast"
              onScroll={handleScroll}
              scrollEventThrottle={16}
            >
              {displayActivities.map((act) => {
                const isBookmarked = Boolean(bookmarkedIds[act.id]);
                const isJoining = joiningId === act.id;
                const { dateStr, timeStr } = formatDateTimeParts(act.scheduled_at);
                const hobbyName = act.hobby?.name || 'Activity';
                const photoUrl = getHobbyImageUrl(hobbyName, act.title) || DEFAULT_COVER;
                const badgeInfo = getContextBadge(act);
                const participantCount = act.participants?.length || 1;
                const maxParticipants = act.max_participants || 10;
                const spotsLeft = Math.max(0, maxParticipants - participantCount);

                return (
                  <TouchableOpacity
                    key={act.id}
                    style={[styles.card, { width: cardWidth }]}
                    onPress={() => onPressActivity(act)}
                    activeOpacity={0.92}
                  >
                    {/* 1. Large Cover Photo with Context Badges */}
                    <View style={styles.imageContainer}>
                      <Image source={{ uri: photoUrl }} style={styles.cardImage} />

                      {/* Top Badges Row */}
                      <View style={styles.badgesRow}>
                        <View style={styles.hobbyChip}>
                          <Text style={styles.hobbyChipText}>{hobbyName}</Text>
                        </View>

                        {Boolean(
                          act.user_application_status === 'submitted' ||
                          act.user_application_status === 'under_review' ||
                          act.user_participant_status === 'requested'
                        ) ? (
                          <View
                            style={[
                              styles.contextBadge,
                              { backgroundColor: 'rgba(56, 189, 248, 0.2)' },
                            ]}
                          >
                            <Text style={[styles.contextBadgeText, { color: '#38BDF8' }]}>
                              {act.registration_mode === 'application' ? 'APPLICATION PENDING' : 'REQUEST PENDING'}
                            </Text>
                          </View>
                        ) : (
                          <View
                            style={[
                              styles.contextBadge,
                              { backgroundColor: badgeInfo.bgColor },
                            ]}
                          >
                            <Text style={[styles.contextBadgeText, { color: badgeInfo.color }]}>
                              {badgeInfo.label}
                            </Text>
                          </View>
                        )}
                      </View>

                      {/* Top Right Action Buttons: Share & Bookmark */}
                      <View style={styles.topActionsRow}>
                        <TouchableOpacity
                          style={styles.iconCircleBtn}
                          onPress={(e) => handleShare(act, e)}
                          activeOpacity={0.7}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          accessibilityLabel="Share activity"
                        >
                          <Ionicons name="share-outline" size={16} color="#FFFFFF" />
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.iconCircleBtn}
                          onPress={(e) => toggleBookmark(act.id, e)}
                          activeOpacity={0.7}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          accessibilityLabel="Save activity"
                        >
                          <Ionicons
                            name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                            size={16}
                            color={isBookmarked ? '#FBBF24' : '#FFFFFF'}
                          />
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* 2. Card Content Body */}
                    <View style={styles.cardBody}>
                      <Text style={[styles.cardTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                        {act.title}
                      </Text>

                      {act.description ? (
                        <Text style={[styles.cardDescription, { color: colors.textSecondary }]} numberOfLines={1}>
                          {act.description}
                        </Text>
                      ) : null}

                      {/* Date, Location & Going metadata row */}
                      <View style={styles.metaRow}>
                        <View style={styles.metaItem}>
                          <Ionicons name="calendar-outline" size={13} color={colors.textMuted} />
                          <Text style={[styles.metaText, { color: colors.textMuted }]}>
                            {dateStr} • {timeStr}
                          </Text>
                        </View>

                        <View style={styles.metaItem}>
                          <Ionicons name="location-outline" size={13} color={colors.textMuted} />
                          <Text style={[styles.metaText, { color: colors.textMuted }]} numberOfLines={1}>
                            {act.location_name ? act.location_name.split(',')[0] : 'Bengaluru'}
                          </Text>
                        </View>

                        <View style={styles.metaItem}>
                          <Ionicons name="people-outline" size={13} color={colors.textMuted} />
                          <Text style={[styles.metaText, { color: colors.textMuted }]}>
                            {participantCount} going
                          </Text>
                        </View>
                      </View>

                      {/* Footer Row: Attendees & Action Button */}
                      <View style={styles.cardFooter}>
                        <View style={styles.attendeesContainer}>
                          <View style={styles.avatarStack}>
                            {DEFAULT_AVATARS.map((av, idx) => (
                              <Image
                                key={idx}
                                source={{ uri: av }}
                                style={[
                                  styles.avatar,
                                  {
                                    marginLeft: idx > 0 ? -7 : 0,
                                    borderColor: colors.bg,
                                  },
                                ]}
                              />
                            ))}
                            {participantCount > 3 && (
                              <View
                                style={[
                                  styles.avatarExtraBadge,
                                  {
                                    borderColor: colors.bg,
                                    backgroundColor: isDark ? '#26292E' : '#E5E7EB',
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.avatarExtraText,
                                    { color: colors.textPrimary },
                                  ]}
                                >
                                  +{participantCount - 3}
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text style={[styles.spotsText, { color: colors.textSecondary }]}>
                            {spotsLeft > 0 ? `${spotsLeft} spots left` : 'Full'}
                          </Text>
                        </View>

                        {(() => {
                          const isApplication = act.registration_mode === 'application';
                          const isAppPending =
                            act.user_application_status === 'submitted' ||
                            act.user_application_status === 'under_review';
                          const isRequestPending = act.user_participant_status === 'requested';
                          const isPending = isAppPending || isRequestPending;
                          const isJoined =
                            act.is_user_joined ||
                            act.user_participant_status === 'accepted' ||
                            act.user_participant_status === 'joined';

                          let label = 'Join Session';
                          let icon: any = 'arrow-forward';
                          if (isJoining) {
                            label = 'Joining...';
                          } else if (isJoined) {
                            label = 'Joined';
                            icon = 'checkmark';
                          } else if (isAppPending) {
                            label = 'Pending';
                            icon = 'time-outline';
                          } else if (isRequestPending) {
                            label = 'Requested';
                            icon = 'time-outline';
                          } else if (isApplication) {
                            label = 'Apply';
                            icon = 'document-text-outline';
                          }

                          return (
                            <TouchableOpacity
                              style={[
                                styles.actionBtn,
                                {
                                  backgroundColor: isJoined
                                    ? (isDark ? 'rgba(166, 187, 88, 0.18)' : 'rgba(132, 155, 66, 0.15)')
                                    : isPending
                                    ? (isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(56, 189, 248, 0.12)')
                                    : colors.accent,
                                  borderColor: isJoined
                                    ? colors.accent
                                    : isPending
                                    ? colors.skyBlue
                                    : 'transparent',
                                },
                              ]}
                              onPress={() => {
                                if (isApplication || isPending || isJoined || !onJoinActivity) {
                                  onPressActivity(act);
                                } else {
                                  onJoinActivity(act);
                                }
                              }}
                              activeOpacity={0.8}
                              disabled={isJoining}
                            >
                              <Text
                                style={[
                                  styles.actionBtnText,
                                  {
                                    color: isJoined
                                      ? colors.accent
                                      : isPending
                                      ? colors.skyBlue
                                      : (isDark ? '#050505' : '#FFFFFF'),
                                  },
                                ]}
                              >
                                {label}
                              </Text>
                              <Ionicons
                                name={icon}
                                size={12}
                                color={
                                  isJoined
                                    ? colors.accent
                                    : isPending
                                    ? colors.skyBlue
                                    : (isDark ? '#050505' : '#FFFFFF')
                                }
                              />
                            </TouchableOpacity>
                          );
                        })()}
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Pagination Indicator Dots */}
            {displayActivities.length > 1 && (
              <View style={styles.paginationRow}>
                {displayActivities.map((_, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.pageDot,
                      idx === activeIndex
                        ? [styles.pageDotActive, { backgroundColor: colors.accent }]
                        : {
                            backgroundColor: isDark
                              ? 'rgba(255, 255, 255, 0.2)'
                              : 'rgba(0, 0, 0, 0.15)',
                          },
                    ]}
                  />
                ))}
              </View>
            )}
          </>
        ) : (
          /* Unified Empty State: Single clean card with Host and Explore actions */
          <View style={styles.emptyContainer}>
            <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <View style={[styles.emptyIconCircle, { backgroundColor: isDark ? 'rgba(166, 187, 88, 0.15)' : 'rgba(132, 155, 66, 0.12)' }]}>
                <Ionicons name="compass-outline" size={26} color={colors.accent} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No matching activities nearby yet</Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                Be the first to host a game or meetup in your area, or browse open sessions across all categories.
              </Text>
              <View style={styles.emptyButtonsRow}>
                {onCreateActivity && (
                  <TouchableOpacity
                    style={[styles.emptyPrimaryBtn, { backgroundColor: colors.accent }]}
                    onPress={onCreateActivity}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="add" size={16} color={isDark ? '#050505' : '#FFFFFF'} style={{ marginRight: 4 }} />
                    <Text style={[styles.emptyPrimaryBtnText, { color: isDark ? '#050505' : '#FFFFFF' }]}>Host an Activity</Text>
                  </TouchableOpacity>
                )}
                {onPressSeeAll && (
                  <TouchableOpacity
                    style={[
                      styles.emptySecondaryBtn,
                      {
                        backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.04)',
                        borderColor: colors.borderSubtle,
                      },
                    ]}
                    onPress={onPressSeeAll}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.emptySecondaryBtnText, { color: colors.textPrimary }]}>Explore All</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        )}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    marginVertical: Spacing[3],
    backgroundColor: 'transparent',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[2],
  },
  headerTitleCol: {
    flex: 1,
    paddingRight: Spacing[2],
  },
  titleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16.5,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
    lineHeight: 16,
  },
  headerActionsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
    flexShrink: 0,
  },
  hostHeaderBtn: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
  },
  hostHeaderBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
    color: '#34D399',
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#10B981',
  },
  scrollContent: {
    paddingHorizontal: Spacing[4],
    paddingBottom: Spacing[1],
    gap: 12,
  },
  card: {
    backgroundColor: 'transparent',
    borderRadius: 0,
    borderWidth: 0,
    overflow: 'visible',
  },
  imageContainer: {
    width: '100%',
    height: 195,
    backgroundColor: '#141618',
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    borderRadius: 18,
    resizeMode: 'cover',
  },
  badgesRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 220,
  },
  hobbyChip: {
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  hobbyChipText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  contextBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
  },
  contextBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 9,
    letterSpacing: 0.3,
  },
  topActionsRow: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    paddingTop: 10,
    paddingHorizontal: 2,
    paddingBottom: 4,
  },
  cardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    lineHeight: 22,
    color: '#FFFFFF',
    marginBottom: 4,
    letterSpacing: -0.2,
  },
  cardDescription: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 17,
    color: '#9CA3AF',
    marginBottom: 7,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 6,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#9CA3AF',
  },
  cardFooter: {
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
    gap: 8,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#1C1F21',
  },
  avatarExtraBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    marginLeft: -7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarExtraText: {
    fontFamily: FontFamily.bold,
    fontSize: 8.5,
  },
  spotsText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#9CA3AF',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#63B99A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
  },
  actionBtnPending: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  actionBtnTextPending: {
    color: '#38BDF8',
  },
  actionBtnJoined: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  actionBtnTextJoined: {
    color: '#10B981',
  },
  actionBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#050505',
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    gap: 5,
  },
  pageDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#2D3136',
  },
  pageDotActive: {
    width: 14,
    backgroundColor: '#10B981',
    borderRadius: 3,
  },
  emptyContainer: {
    paddingHorizontal: Spacing[4],
    marginTop: 4,
  },
  emptyCard: {
    backgroundColor: '#1C1F21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 24,
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 18,
    maxWidth: 290,
  },
  emptyButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emptyPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#C7E64A',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
  },
  emptyPrimaryBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#050505',
  },
  emptySecondaryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: '#272A30',
  },
  emptySecondaryBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#FFFFFF',
  },
});

