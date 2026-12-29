// HomeYourWeekCard — "Your Week" Active Personal Hub Module
// 1. Clean 7-day horizontal strip with today highlighted & activity indicators
// 2. Large photography-led activity card or active discovery card for users with no plan yet

import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import type { HomeNextActivity } from '../../../types/home';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl, getAvatarImageUrl, ACTIVITY_BANNERS } from '../../../constants/images';

interface HomeYourWeekCardProps {
  upcomingActivities: HomeNextActivity[];
  openActivitiesCount?: number;
  onPressActivity: (activity: ActivityWithDetails) => void;
  onPressExplore: () => void;
  onPressSeeAll?: () => void;
}

function formatDayTag(scheduledDate: Date, todayDate: Date): string {
  const isSameDay = (d1: Date, d2: Date) =>
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate();

  if (isSameDay(scheduledDate, todayDate)) {
    return 'TODAY';
  }

  const tomorrow = new Date(todayDate);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (isSameDay(scheduledDate, tomorrow)) {
    return 'TOMORROW';
  }

  return scheduledDate.toLocaleDateString([], { weekday: 'short' }).toUpperCase();
}

function formatTimeRange(startIso: string, endIso?: string): string {
  try {
    const start = new Date(startIso);
    const startStr = start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (!endIso) return startStr;
    const end = new Date(endIso);
    const endStr = end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return `${startStr} – ${endStr}`;
  } catch {
    return 'Upcoming';
  }
}

export const HomeYourWeekCard = React.memo(function HomeYourWeekCard({
  upcomingActivities,
  openActivitiesCount = 8,
  onPressActivity,
  onPressExplore,
  onPressSeeAll,
}: HomeYourWeekCardProps) {
  const today = useMemo(() => new Date(), []);

  // 1. Calculate Monday through Sunday for current week
  const weekDays = useMemo(() => {
    const now = new Date();
    const currentDay = now.getDay();
    const distanceToMonday = (currentDay + 6) % 7;
    const monday = new Date(now);
    monday.setDate(now.getDate() - distanceToMonday);
    monday.setHours(0, 0, 0, 0);

    const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return labels.map((name, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      const isToday =
        date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth() &&
        date.getDate() === now.getDate();

      const hasActivity = upcomingActivities.some((ua) => {
        try {
          const actDate = new Date(ua.activity.scheduled_at);
          return (
            actDate.getFullYear() === date.getFullYear() &&
            actDate.getMonth() === date.getMonth() &&
            actDate.getDate() === date.getDate()
          );
        } catch {
          return false;
        }
      });

      return {
        name,
        dateNumber: date.getDate(),
        isToday,
        hasActivity,
      };
    });
  }, [upcomingActivities]);

  const primarySession = upcomingActivities.length > 0 ? upcomingActivities[0] : null;

  const photoUrl = primarySession
    ? getHobbyImageUrl(primarySession.activity.hobby?.name || primarySession.activity.title)
    : ACTIVITY_BANNERS.friendlyMatch;

  const joinedParticipants = useMemo(() => {
    if (!primarySession) return [];
    return (primarySession.activity.participants ?? []).filter(
      (p) => p.status === 'accepted' || p.status === 'joined'
    );
  }, [primarySession]);

  const joinedCount = joinedParticipants.length;
  const maxParticipants = primarySession?.activity.max_participants;
  const goingLabel = maxParticipants ? `${joinedCount}/${maxParticipants} going` : `${joinedCount} going`;

  return (
    <View style={styles.container}>
      {/* 1. Header */}
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>YOUR WEEK</Text>
        {onPressSeeAll && (
          <TouchableOpacity onPress={onPressSeeAll} activeOpacity={0.7}>
            <Text style={styles.seeAllText}>See all →</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* 2. Horizontal 7-Day Strip */}
      <View style={styles.weekStrip}>
        {weekDays.map((d, index) => (
          <View key={index} style={styles.dayCol}>
            <Text style={[styles.dayName, d.isToday && styles.todayName]}>{d.name}</Text>
            <View
              style={[
                styles.dayCircle,
                d.isToday && styles.todayCircle,
                d.hasActivity && !d.isToday && styles.activityDayCircle,
              ]}
            >
              <Text
                style={[
                  styles.dateNumber,
                  d.isToday && styles.todayDateNumber,
                  d.hasActivity && !d.isToday && styles.activityDateNumber,
                ]}
              >
                {d.dateNumber}
              </Text>
            </View>
            <View style={styles.dotSlot}>
              {d.hasActivity && <View style={styles.activityIndicatorDot} />}
            </View>
          </View>
        ))}
      </View>

      {/* 3. Hero Card (Upcoming activity or Discovery Opportunity) */}
      {primarySession ? (
        <TouchableOpacity
          style={styles.heroCard}
          onPress={() => onPressActivity(primarySession.activity)}
          activeOpacity={0.92}
        >
          <Image source={{ uri: photoUrl }} style={styles.heroImage} resizeMode="cover" />

          <LinearGradient
            colors={['transparent', 'rgba(0, 0, 0, 0.4)', 'rgba(0, 0, 0, 0.9)']}
            locations={[0, 0.45, 1]}
            style={styles.gradientOverlay}
          />

          <View style={styles.topTagRow}>
            <View style={styles.dayTagPill}>
              <Text style={styles.dayTagPillText}>
                {formatDayTag(new Date(primarySession.activity.scheduled_at), today)}
              </Text>
            </View>
          </View>

          <View style={styles.heroContent}>
            <Text style={styles.activityTitle} numberOfLines={1}>
              {primarySession.activity.title}
            </Text>

            <View style={styles.metaRow}>
              <Ionicons name="time-outline" size={14} color="#FFFFFF" style={styles.metaIcon} />
              <Text style={styles.metaText} numberOfLines={1}>
                {formatTimeRange(primarySession.activity.scheduled_at, primarySession.activity.end_at)}
              </Text>
            </View>

            <View style={styles.metaRow}>
              <Ionicons name="location-sharp" size={14} color="#FFFFFF" style={styles.metaIcon} />
              <Text style={styles.metaText} numberOfLines={1}>
                {primarySession.activity.location_name || 'Bengaluru'}
              </Text>
            </View>

            <View style={styles.footerRow}>
              <View style={styles.attendeeGroup}>
                <View style={styles.avatarStack}>
                  {joinedParticipants.slice(0, 3).map((p, idx) => {
                    const avatar = getAvatarImageUrl(p.user_id);
                    return (
                      <Image
                        key={p.id || idx}
                        source={{ uri: avatar }}
                        style={[styles.stackAvatar, { marginLeft: idx > 0 ? -10 : 0 }]}
                      />
                    );
                  })}
                </View>
                <Text style={styles.goingText}>{goingLabel}</Text>
              </View>

              <View style={styles.actionPill}>
                <Text style={styles.actionPillText}>
                  {primarySession.role === 'host' ? 'Hosting' : "You're going"}
                </Text>
              </View>
            </View>
          </View>
        </TouchableOpacity>
      ) : (
        /* Discovery Opportunity Hero Card — Increases visual photography */
        <TouchableOpacity
          style={styles.heroCard}
          onPress={onPressExplore}
          activeOpacity={0.92}
        >
          <Image source={{ uri: photoUrl }} style={styles.heroImage} resizeMode="cover" />

          <LinearGradient
            colors={['transparent', 'rgba(0, 0, 0, 0.45)', 'rgba(0, 0, 0, 0.92)']}
            locations={[0, 0.4, 1]}
            style={styles.gradientOverlay}
          />

          <View style={styles.topTagRow}>
            <View style={styles.discoveryTagPill}>
              <Ionicons name="compass" size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
              <Text style={styles.dayTagPillText}>THIS WEEK</Text>
            </View>
          </View>

          <View style={styles.heroContent}>
            <Text style={styles.activityTitle}>Nothing planned yet</Text>
            <Text style={styles.discoverySubtitle}>
              There are {openActivitiesCount} activities happening near you this week.
            </Text>

            <View style={styles.discoveryFooterRow}>
              <TouchableOpacity
                style={styles.exploreCtaButton}
                onPress={onPressExplore}
                activeOpacity={0.85}
              >
                <Text style={styles.exploreCtaButtonText}>Explore activities →</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[5],
    marginBottom: Spacing[4],
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[2],
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: HomeTheme.colors.textSecondary,
    letterSpacing: 0.8,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xs,
    color: HomeTheme.colors.primary,
  },
  weekStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[3],
    paddingHorizontal: Spacing[1],
  },
  dayCol: {
    alignItems: 'center',
    width: 36,
  },
  dayName: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: HomeTheme.colors.textSubtle,
    marginBottom: 4,
  },
  todayName: {
    color: HomeTheme.colors.primary,
    fontFamily: FontFamily.bold,
  },
  dayCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  todayCircle: {
    backgroundColor: HomeTheme.colors.primary,
  },
  activityDayCircle: {
    backgroundColor: HomeTheme.colors.mintLight,
  },
  dateNumber: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: HomeTheme.colors.textSecondary,
  },
  todayDateNumber: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },
  activityDateNumber: {
    color: HomeTheme.colors.primary,
    fontFamily: FontFamily.bold,
  },
  dotSlot: {
    height: 6,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  activityIndicatorDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: HomeTheme.colors.primary,
  },
  heroCard: {
    width: '100%',
    height: 200,
    borderRadius: HomeTheme.radius.xl,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'space-between',
    ...HomeTheme.shadow.hero,
  },
  heroImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  gradientOverlay: {
    ...StyleSheet.absoluteFill,
  },
  topTagRow: {
    padding: Spacing[3.5],
    flexDirection: 'row',
  },
  dayTagPill: {
    backgroundColor: HomeTheme.colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  discoveryTagPill: {
    backgroundColor: 'rgba(21, 128, 61, 0.95)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  dayTagPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 10.5,
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  heroContent: {
    paddingHorizontal: Spacing[4],
    paddingBottom: Spacing[3.5],
  },
  activityTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  discoverySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: 18,
    marginBottom: Spacing[2.5],
  },
  discoveryFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  exploreCtaButton: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
  },
  exploreCtaButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#F5F7FA',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  metaIcon: {
    marginRight: 6,
    opacity: 0.9,
  },
  metaText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: 'rgba(255, 255, 255, 0.9)',
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing[2],
  },
  attendeeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  stackAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#12141C',
  },
  goingText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#FFFFFF',
  },
  actionPill: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  actionPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
    color: '#34D399',
  },
});
