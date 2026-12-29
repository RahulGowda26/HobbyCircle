// src/screens/home/components/HomeRecommendedSection.tsx
// Section 5: Recommended for You — Upgraded to premium, large image-led card design language
// matching the approved Community Highlights visual standard (media_1793812166856_bb6af79c.jpg).
// Features: Large 310dp card, realistic cover image, hobby chip, recommendation context badge
// ("Matches your hobbies", "Nearby activity", "Suitable for your skill level"), bookmark action,
// date/time/venue row, attendee avatars + spots left, olive pill action, pagination dots.

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing } from '../../../theme';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

export interface HomeRecommendedSectionProps {
  title?: string;
  activities?: ActivityWithDetails[];
  onPressActivity: (activity: ActivityWithDetails) => void;
  onPressSeeAll?: () => void;
  onExploreActivities?: () => void;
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

function getRecommendationBadge(act: ActivityWithDetails): string {
  if (act.distance_km != null && act.distance_km <= 5) {
    return 'NEARBY ACTIVITY';
  }
  if (act.skill_level && act.skill_level !== 'beginner') {
    return `${String(act.skill_level).toUpperCase()} LEVEL`;
  }
  return 'MATCHES YOUR HOBBIES';
}

export const HomeRecommendedSection = React.memo(
  function HomeRecommendedSection({
    title = 'Recommended for You',
    activities = [],
    onPressActivity,
    onPressSeeAll,
    onExploreActivities,
  }: HomeRecommendedSectionProps) {
    const [bookmarkedIds, setBookmarkedIds] = useState<Record<string, boolean>>({});
    const [activeIndex, setActiveIndex] = useState(0);

    const toggleBookmark = useCallback((actId: string, e: any) => {
      e.stopPropagation();
      setBookmarkedIds((prev) => ({
        ...prev,
        [actId]: !prev[actId],
      }));
    }, []);

    const displayActivities = activities.slice(0, 8);
    const hasActivities = displayActivities.length > 0;

    const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = event.nativeEvent.contentOffset.x;
      const cardWidth = 322; // 310 card width + 12 gap
      const index = Math.round(offsetX / cardWidth);
      setActiveIndex(Math.max(0, Math.min(index, displayActivities.length - 1)));
    };

    return (
      <View style={styles.container}>
        {/* Section Header: Icon + Title + Subtitle + See All */}
        <View style={styles.headerRow}>
          <View style={styles.headerTitleCol}>
            <View style={styles.titleWithIcon}>
              <Ionicons name="sparkles" size={19} color="#849B42" />
              <Text style={styles.sectionTitle}>{title}</Text>
            </View>
            <Text style={styles.sectionSubtitle}>
              Hand-picked sessions matched to your hobbies and activity level
            </Text>
          </View>
          {onPressSeeAll && (
            <TouchableOpacity
              onPress={onPressSeeAll}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="See all recommended activities"
              style={styles.seeAllBtn}
            >
              <Text style={styles.seeAllText}>See All</Text>
              <Ionicons name="chevron-forward" size={14} color="#849B42" />
            </TouchableOpacity>
          )}
        </View>

        {/* Content: Large Image Cards or Clean Empty State */}
        {hasActivities ? (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
              onScroll={handleScroll}
              scrollEventThrottle={16}
            >
              {displayActivities.map((act) => {
                const isBookmarked = !!bookmarkedIds[act.id];
                const imgUrl =
                  (act as any).image_url ||
                  act.photo_url ||
                  getHobbyImageUrl(act.hobby?.name || act.title) ||
                  DEFAULT_COVER;
                const { dateStr, timeStr } = formatDateTimeParts(act.scheduled_at);
                const recBadge = getRecommendationBadge(act);
                const hobbyName = act.hobby?.name || 'Activity';

                // Participants and spots
                const joinedCount =
                  (act.participants ?? []).filter((p) => p.status === 'joined').length || 1;
                const spotsLeft =
                  act.max_participants != null
                    ? Math.max(0, act.max_participants - joinedCount)
                    : null;
                const venueName =
                  act.distance_km != null
                    ? `${act.distance_km} km away`
                    : act.location_name || 'Bengaluru';

                // Participant avatars
                const participantAvatars = (act.participants ?? [])
                  .map((p) => p.profile?.avatar_url)
                  .filter(Boolean) as string[];
                const avatars =
                  participantAvatars.length > 0 ? participantAvatars : DEFAULT_AVATARS;

                return (
                  <TouchableOpacity
                    key={act.id}
                    style={styles.card}
                    onPress={() => onPressActivity(act)}
                    activeOpacity={0.92}
                    accessibilityRole="button"
                    accessibilityLabel={`Activity: ${act.title}`}
                  >
                    {/* Top Cover Image with Badges */}
                    <View style={styles.imageWrapper}>
                      <Image source={{ uri: imgUrl }} style={styles.cardImage} />
                      <View style={styles.imageOverlay} />

                      {/* Top Badges Row */}
                      <View style={styles.topBadgesRow}>
                        <View style={styles.leftChipsRow}>
                          {/* Hobby / Category Chip */}
                          <View style={styles.hobbyChip}>
                            <Ionicons name="fitness-outline" size={13} color="#FFFFFF" />
                            <Text style={styles.hobbyChipText} numberOfLines={1}>
                              {hobbyName}
                            </Text>
                          </View>

                          {/* Recommendation Context Badge */}
                          <View style={styles.recBadge}>
                            <Text style={styles.recBadgeText}>{recBadge}</Text>
                          </View>
                        </View>

                        {/* Bookmark Button */}
                        <TouchableOpacity
                          style={styles.bookmarkBtn}
                          onPress={(e) => toggleBookmark(act.id, e)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          activeOpacity={0.8}
                          accessibilityLabel={
                            isBookmarked ? 'Remove bookmark' : 'Bookmark activity'
                          }
                        >
                          <Ionicons
                            name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                            size={18}
                            color={isBookmarked ? '#849B42' : '#FFFFFF'}
                          />
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Card Body */}
                    <View style={styles.cardBody}>
                      {/* Activity Title */}
                      <Text style={styles.cardTitle} numberOfLines={1}>
                        {act.title}
                      </Text>

                      {/* Short Description */}
                      <Text style={styles.cardDesc} numberOfLines={1}>
                        {act.description ||
                          `Join fellow enthusiasts for an engaging ${hobbyName} session.`}
                      </Text>

                      {/* Metadata Row: Date | Time | Venue/Distance */}
                      <View style={styles.metaRow}>
                        <View style={styles.metaItem}>
                          <Ionicons name="calendar-outline" size={13} color="#B0B0B0" />
                          <Text style={styles.metaText}>{dateStr}</Text>
                        </View>
                        <Text style={styles.metaDivider}>|</Text>
                        <View style={styles.metaItem}>
                          <Ionicons name="time-outline" size={13} color="#B0B0B0" />
                          <Text style={styles.metaText}>{timeStr}</Text>
                        </View>
                        <Text style={styles.metaDivider}>|</Text>
                        <View style={styles.metaItem}>
                          <Ionicons name="location-outline" size={13} color="#B0B0B0" />
                          <Text style={styles.metaText} numberOfLines={1}>
                            {venueName}
                          </Text>
                        </View>
                      </View>

                      {/* Footer: Attendees + Spots Left + Primary Action Pill */}
                      <View style={styles.footerRow}>
                        {/* Attendee Info */}
                        <View style={styles.attendeeContainer}>
                          <View style={styles.avatarStack}>
                            {avatars.slice(0, 3).map((uri, idx) => (
                              <Image
                                key={idx}
                                source={{ uri }}
                                style={[
                                  styles.stackAvatar,
                                  idx > 0 && { marginLeft: -6 },
                                ]}
                              />
                            ))}
                          </View>
                          <Text style={styles.attendeeText}>
                            {joinedCount} going
                            {spotsLeft !== null ? (
                              <>
                                {'  •  '}
                                <Text style={styles.spotsLeftText}>
                                  {spotsLeft} spot{spotsLeft === 1 ? '' : 's'} left
                                </Text>
                              </>
                            ) : null}
                          </Text>
                        </View>

                        {/* Action Pill: Join Activity -> */}
                        <TouchableOpacity
                          style={styles.actionPill}
                          onPress={() => onPressActivity(act)}
                          activeOpacity={0.82}
                          accessibilityRole="button"
                          accessibilityLabel={`Join ${act.title}`}
                        >
                          <Text style={styles.actionPillText}>Join Activity</Text>
                          <Ionicons name="arrow-forward" size={13} color="#050505" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Pagination Dots */}
            {displayActivities.length > 1 && (
              <View style={styles.paginationRow}>
                {displayActivities.slice(0, 5).map((_, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.dot,
                      idx === activeIndex ? styles.dotActive : styles.dotInactive,
                    ]}
                  />
                ))}
              </View>
            )}
          </>
        ) : (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="sparkles-outline" size={24} color="#849B42" />
              </View>
              <Text style={styles.emptyTitle}>No recommended activities yet</Text>
              <Text style={styles.emptySubtitle}>
                Add your favourite hobbies to receive personalized recommendations and game invites.
              </Text>
              {onExploreActivities && (
                <TouchableOpacity
                  style={styles.emptyButton}
                  onPress={onExploreActivities}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Explore Activities"
                >
                  <Text style={styles.emptyButtonText}>Explore Activities</Text>
                </TouchableOpacity>
              )}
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
    backgroundColor: '#050505',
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
    gap: 8,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#B0B0B0',
    marginTop: 3,
    letterSpacing: -0.1,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 2,
  },
  seeAllText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: '#849B42',
  },
  scrollContent: {
    paddingHorizontal: Spacing[4],
    gap: 12,
    paddingVertical: 4,
  },
  card: {
    width: 310,
    backgroundColor: '#121212',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  imageWrapper: {
    width: '100%',
    height: 145,
    position: 'relative',
    backgroundColor: '#151515',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  imageOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  topBadgesRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  hobbyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    maxWidth: 130,
  },
  hobbyChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  recBadge: {
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    borderWidth: 1,
    borderColor: '#849B42',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  recBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 9.5,
    color: '#A6BB58',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  bookmarkBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBody: {
    padding: 14,
  },
  cardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  cardDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#B0B0B0',
    lineHeight: 17,
    marginBottom: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 110,
  },
  metaDivider: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.15)',
  },
  metaText: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#B0B0B0',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  attendeeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stackAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#121212',
  },
  attendeeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#B0B0B0',
    flex: 1,
  },
  spotsLeftText: {
    color: '#849B42',
    fontFamily: FontFamily.semiBold,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#849B42',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 18,
  },
  actionPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#050505',
    letterSpacing: -0.1,
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
  },
  dot: {
    height: 5,
    borderRadius: 2.5,
  },
  dotActive: {
    width: 16,
    backgroundColor: '#849B42',
  },
  dotInactive: {
    width: 5,
    backgroundColor: '#333333',
  },
  emptyContainer: {
    paddingHorizontal: Spacing[4],
    marginTop: 4,
  },
  emptyCard: {
    backgroundColor: '#121212',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: Spacing[4],
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#151515',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 4,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#B0B0B0',
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: 12,
    paddingHorizontal: 8,
  },
  emptyButton: {
    backgroundColor: '#849B42',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  emptyButtonText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#050505',
  },
});
