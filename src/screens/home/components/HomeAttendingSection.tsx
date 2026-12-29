/**
 * HomeAttendingSection — Section 03 / ATTENDING
 * FORAY redesign: Sophisticated cultural event calendar
 * Full-width editorial event cards, premium art/culture magazine aesthetic
 */

import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ImageBackground,
  Dimensions,
} from 'react-native';
import { useAppTheme } from '../../../theme';
import { getHobbyImageUrl } from '../../../constants/images';
import type { ActivityWithDetails } from '../../../types/database';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface HomeAttendingSectionProps {
  attendingActivities: ActivityWithDetails[];
  isLoading?: boolean;
  currentUserId?: string;
  onPressActivity: (activity: ActivityWithDetails) => void;
  onExploreActivities: () => void;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const SCREEN_WIDTH = Dimensions.get('window').width;
const MAX_DISPLAY = 5;

/** Rotating accent color blocks for activities without images */
const COLOR_PALETTE = [
  '#C9705A', // coral
  '#C8973A', // ochre
  '#5A8FAD', // sky blue
  '#B87E8E', // dusty pink
  '#7A9E7E', // sage
];

const MONTH_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function parseDateParts(isoString: string): {
  dayNum: string;
  monthShort: string;
  year: string;
  dayName: string;
  timeStr: string;
} {
  const d = new Date(isoString);
  const dayNum = String(d.getDate()).padStart(2, '0');
  const monthShort = MONTH_SHORT[d.getMonth()] ?? '???';
  const year = String(d.getFullYear());
  const dayName = DAY_NAMES[d.getDay()] ?? '---';
  const hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 || 12;
  const timeStr = `${h12}:${mins} ${ampm}`;
  return { dayNum, monthShort, year, dayName, timeStr };
}

// ─── Sub-components ───────────────────────────────────────────────────────────

interface EventCardProps {
  activity: ActivityWithDetails;
  index: number;
  isHost: boolean;
  onPress: () => void;
  isDark: boolean;
}

const EventCard = React.memo(function EventCard({
  activity,
  index,
  isHost,
  onPress,
  isDark,
}: EventCardProps) {
  const { dayNum, monthShort, year, dayName, timeStr } = parseDateParts(activity.scheduled_at);
  const accentColor = COLOR_PALETTE[index % COLOR_PALETTE.length] ?? '#C9705A';
  const imageUrl = getHobbyImageUrl(activity.hobby?.name, activity.title);
  const hasImage = Boolean(imageUrl);

  const cardContent = (
    <View style={styles.cardInner}>
      {/* Date block — left side */}
      <View style={styles.dateBlock}>
        <Text style={styles.dateDayName}>{dayName}</Text>
        <Text style={styles.dateDayNum}>{dayNum}</Text>
        <Text style={styles.dateMonth}>{monthShort}</Text>
        <Text style={styles.dateYear}>{year}</Text>
      </View>

      {/* Thin vertical divider */}
      <View style={[styles.verticalRule, hasImage ? styles.verticalRuleLight : { backgroundColor: isDark ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.15)' }]} />

      {/* Event info — right side */}
      <View style={styles.infoBlock}>
        {/* Category + badges row */}
        <View style={styles.badgeRow}>
          {activity.hobby?.category ? (
            <Text style={[styles.categoryLabel, hasImage && styles.textOnImage]}>
              {activity.hobby.category.toUpperCase()}
            </Text>
          ) : null}
          {isHost && (
            <View style={styles.hostBadge}>
              <Text style={styles.hostBadgeText}>HOST</Text>
            </View>
          )}
        </View>

        {/* Event title */}
        <Text
          style={[styles.eventTitle, hasImage && styles.textOnImage]}
          numberOfLines={2}
        >
          {activity.title}
        </Text>

        {/* Location */}
        {activity.location_name ? (
          <Text
            style={[styles.locationText, hasImage && styles.textOnImage]}
            numberOfLines={1}
          >
            {'📍 '}{activity.location_name}
          </Text>
        ) : null}

        {/* Time */}
        <Text style={[styles.timeText, hasImage && styles.textOnImage]}>
          {dayName} · {timeStr}
        </Text>
      </View>

      {/* Arrow indicator */}
      <View style={styles.arrowContainer}>
        <Text style={[styles.arrowText, hasImage && styles.textOnImage]}>→</Text>
      </View>
    </View>
  );

  if (hasImage) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.88} style={styles.cardWrapper}>
        <ImageBackground
          source={{ uri: imageUrl }}
          style={styles.cardBackground}
          imageStyle={styles.cardBackgroundImage}
          resizeMode="cover"
        >
          {/* Dark gradient overlay */}
          <View style={styles.imageOverlay} />
          {cardContent}
        </ImageBackground>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.88}
      style={[styles.cardWrapper, { backgroundColor: accentColor }]}
    >
      {/* Subtle geometric accent */}
      <View style={[styles.geometricCircle, { borderColor: 'rgba(255,255,255,0.12)' }]} />
      {cardContent}
    </TouchableOpacity>
  );
});

// ─── Loading skeleton ─────────────────────────────────────────────────────────

function LoadingSkeleton({ isDark }: { isDark: boolean }) {
  const skeletonBg = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
  return (
    <View style={styles.skeletonContainer}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.skeletonCard, { backgroundColor: skeletonBg }]}>
          <View style={[styles.skeletonDate, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }]} />
          <View style={styles.skeletonLines}>
            <View style={[styles.skeletonLine, { width: '60%', backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }]} />
            <View style={[styles.skeletonLine, { width: '90%', backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }]} />
            <View style={[styles.skeletonLine, { width: '45%', backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyState({
  colors,
  isDark,
  onExplore,
}: {
  colors: ReturnType<typeof useAppTheme>['colors'];
  isDark: boolean;
  onExplore: () => void;
}) {
  return (
    <View style={[styles.emptyContainer, { borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }]}>
      {/* Typography-only composition */}
      <View style={styles.emptyComposition}>
        {/* Large decorative dash */}
        <View style={[styles.emptyRule, { backgroundColor: colors.coral }]} />

        <Text style={[styles.emptyHeadline, { color: colors.textPrimary }]}>
          NO UPCOMING
        </Text>
        <Text style={[styles.emptyHeadlineLarge, { color: colors.textPrimary }]}>
          EVENTS
        </Text>

        {/* Annotation marks */}
        <View style={styles.emptyAnnotation}>
          <View style={[styles.emptyAnnotationDot, { backgroundColor: colors.textMuted }]} />
          <Text style={[styles.emptyAnnotationText, { color: colors.textMuted }]}>
            YOUR CALENDAR IS CLEAR
          </Text>
        </View>

        <TouchableOpacity
          onPress={onExplore}
          style={[styles.emptyCtaButton, { borderColor: colors.textPrimary }]}
          activeOpacity={0.75}
        >
          <Text style={[styles.emptyCtaText, { color: colors.textPrimary }]}>
            EXPLORE ACTIVITIES →
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export const HomeAttendingSection = React.memo(function HomeAttendingSection({
  attendingActivities,
  isLoading = false,
  currentUserId,
  onPressActivity,
  onExploreActivities,
}: HomeAttendingSectionProps) {
  const { colors, isDark } = useAppTheme();

  const displayedActivities = useMemo(
    () => attendingActivities.slice(0, MAX_DISPLAY),
    [attendingActivities],
  );

  const hasMore = attendingActivities.length > MAX_DISPLAY;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* ── Section Header ── */}
      <View style={[styles.sectionHeader, { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }]}>
        <View style={styles.sectionHeaderLeft}>
          <Text style={[styles.sectionNumber, { color: colors.textMuted }]}>03</Text>
          <View style={[styles.sectionHeaderSlash, { backgroundColor: colors.textMuted }]} />
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>ATTENDING</Text>
        </View>
        {!isLoading && attendingActivities.length > 0 && (
          <Text style={[styles.sectionCount, { color: colors.textMuted }]}>
            {attendingActivities.length} EVENT{attendingActivities.length !== 1 ? 'S' : ''}
          </Text>
        )}
      </View>

      {/* ── Content ── */}
      {isLoading ? (
        <LoadingSkeleton isDark={isDark} />
      ) : displayedActivities.length === 0 ? (
        <EmptyState colors={colors} isDark={isDark} onExplore={onExploreActivities} />
      ) : (
        <View style={styles.cardList}>
          {displayedActivities.map((activity, index) => (
            <View key={activity.id}>
              <EventCard
                activity={activity}
                index={index}
                isHost={Boolean(currentUserId && activity.creator_id === currentUserId)}
                onPress={() => onPressActivity(activity)}
                isDark={isDark}
              />
              {/* Horizontal rule separator between cards */}
              {index < displayedActivities.length - 1 && (
                <View
                  style={[
                    styles.horizontalRule,
                    { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' },
                  ]}
                />
              )}
            </View>
          ))}

          {/* See All link */}
          {hasMore && (
            <TouchableOpacity
              onPress={onExploreActivities}
              style={[styles.seeAllRow, { borderTopColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }]}
              activeOpacity={0.7}
            >
              <Text style={[styles.seeAllText, { color: colors.textSecondary }]}>
                +{attendingActivities.length - MAX_DISPLAY} MORE EVENTS
              </Text>
              <Text style={[styles.seeAllArrow, { color: colors.textPrimary }]}>See All →</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
});

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    width: SCREEN_WIDTH,
  },

  // Section header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionNumber: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    letterSpacing: 2,
  },
  sectionHeaderSlash: {
    width: 1,
    height: 12,
    marginHorizontal: 2,
    opacity: 0.4,
  },
  sectionTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 11,
    letterSpacing: 3,
  },
  sectionCount: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    letterSpacing: 1.5,
  },

  // Cards list
  cardList: {
    paddingBottom: 8,
  },

  // Card wrapper
  cardWrapper: {
    width: SCREEN_WIDTH,
    minHeight: 160,
    overflow: 'hidden',
  },
  cardBackground: {
    width: '100%',
    minHeight: 160,
  },
  cardBackgroundImage: {
    resizeMode: 'cover',
  },
  imageOverlay: {
    ...(StyleSheet.absoluteFill as any),
    backgroundColor: 'rgba(5, 5, 10, 0.68)',
  },
  // Geometric accent for solid-color cards
  geometricCircle: {
    position: 'absolute',
    right: -40,
    top: -40,
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 1,
  },

  // Card inner layout
  cardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
    minHeight: 160,
  },

  // Date block
  dateBlock: {
    width: 68,
    alignItems: 'center',
    flexShrink: 0,
  },
  dateDayName: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    letterSpacing: 2,
    color: 'rgba(255,255,255,0.65)',
    marginBottom: 2,
  },
  dateDayNum: {
    fontFamily: 'Inter_800ExtraBold',
    fontSize: 52,
    lineHeight: 56,
    color: '#FFFFFF',
    letterSpacing: -2,
  },
  dateMonth: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10,
    letterSpacing: 2.5,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 2,
  },
  dateYear: {
    fontFamily: 'Inter_400Regular',
    fontSize: 9,
    letterSpacing: 1,
    color: 'rgba(255,255,255,0.45)',
    marginTop: 1,
  },

  // Vertical rule
  verticalRule: {
    width: 1,
    height: 80,
    marginHorizontal: 16,
    flexShrink: 0,
  },
  verticalRuleLight: {
    backgroundColor: 'rgba(255,255,255,0.25)',
  },

  // Info block
  infoBlock: {
    flex: 1,
    gap: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  categoryLabel: {
    fontFamily: 'Inter_500Medium',
    fontSize: 9,
    letterSpacing: 2.5,
    color: 'rgba(255,255,255,0.55)',
  },
  textOnImage: {
    color: '#FFFFFF',
  },
  hostBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 2,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  hostBadgeText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 8,
    letterSpacing: 1.5,
    color: '#FFFFFF',
  },
  eventTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.3,
    color: '#FFFFFF',
  },
  locationText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    letterSpacing: 0.2,
    color: 'rgba(255,255,255,0.65)',
    marginTop: 4,
  },
  timeText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    letterSpacing: 1.5,
    color: 'rgba(255,255,255,0.5)',
    marginTop: 2,
    textTransform: 'uppercase',
  },

  // Arrow
  arrowContainer: {
    paddingLeft: 12,
    flexShrink: 0,
  },
  arrowText: {
    fontFamily: 'Inter_300',
    fontSize: 20,
    color: 'rgba(255,255,255,0.6)',
  },

  // Horizontal rule between cards
  horizontalRule: {
    height: 1,
    marginHorizontal: 20,
  },

  // See All row
  seeAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
  },
  seeAllText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    letterSpacing: 2,
  },
  seeAllArrow: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
    letterSpacing: 0.5,
  },

  // Loading skeleton
  skeletonContainer: {
    gap: 1,
  },
  skeletonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
    minHeight: 160,
    gap: 16,
  },
  skeletonDate: {
    width: 68,
    height: 80,
    borderRadius: 4,
  },
  skeletonLines: {
    flex: 1,
    gap: 10,
  },
  skeletonLine: {
    height: 12,
    borderRadius: 4,
  },

  // Empty state
  emptyContainer: {
    marginHorizontal: 20,
    marginTop: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 2,
  },
  emptyComposition: {
    paddingHorizontal: 28,
    paddingVertical: 40,
    alignItems: 'flex-start',
  },
  emptyRule: {
    width: 32,
    height: 2,
    marginBottom: 20,
  },
  emptyHeadline: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    letterSpacing: 5,
  },
  emptyHeadlineLarge: {
    fontFamily: 'Inter_800ExtraBold',
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: -1,
    marginBottom: 20,
  },
  emptyAnnotation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 28,
  },
  emptyAnnotationDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  emptyAnnotationText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 9,
    letterSpacing: 2.5,
  },
  emptyCtaButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
  },
  emptyCtaText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
    letterSpacing: 2.5,
  },
});
