// HomeYourWeekSection — Section 4: YOUR WEEK
// Clean 7-day horizontal strip with today highlighted and activity indicators,
// paired with a compact next-activity preview card.

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import type { ActivityWithDetails } from '../../../types/database';
import type { HomeNextActivity } from '../../../types/home';
import { getHobbyImageUrl } from '../../../constants/images';

interface HomeYourWeekSectionProps {
  upcomingActivities: HomeNextActivity[];
  onPressActivity: (activity: ActivityWithDetails) => void;
  onPressSeeAll: () => void;
}

interface DayItem {
  key: string;
  dayName: string;
  dayNum: number;
  isToday: boolean;
  hasActivity: boolean;
  date: Date;
}

export const HomeYourWeekSection = React.memo(function HomeYourWeekSection({
  upcomingActivities,
  onPressActivity,
  onPressSeeAll,
}: HomeYourWeekSectionProps) {
  // Generate 7-day strip centered around current week (Mon - Sun)
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(
    () => `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`,
    [today]
  );
  const [selectedKey, setSelectedKey] = useState<string>(todayKey);

  const days: DayItem[] = useMemo(() => {
    const currentDayOfWeek = today.getDay(); // 0 is Sun, 1 is Mon
    const mondayOffset = currentDayOfWeek === 0 ? -6 : 1 - currentDayOfWeek;
    const monday = new Date(today);
    monday.setDate(today.getDate() + mondayOffset);

    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const result: DayItem[] = [];

    // Find dates where user has activities
    const activityDates = upcomingActivities.map((ua) => {
      const d = new Date(ua.activity.scheduled_at);
      return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    });

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);

      const isToday =
        d.getDate() === today.getDate() &&
        d.getMonth() === today.getMonth() &&
        d.getFullYear() === today.getFullYear();

      const dateKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const hasActivity = activityDates.includes(dateKey);

      result.push({
        key: dateKey,
        dayName: dayNames[i],
        dayNum: d.getDate(),
        isToday,
        hasActivity,
        date: d,
      });
    }

    return result;
  }, [upcomingActivities, today]);

  // Activity to display in preview:
  // First check if an activity exists on the selected date; otherwise show next upcoming activity
  const activeActivity = useMemo(() => {
    const onSelectedDay = upcomingActivities.find((ua) => {
      const d = new Date(ua.activity.scheduled_at);
      return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` === selectedKey;
    });
    if (onSelectedDay) return onSelectedDay.activity;
    return upcomingActivities[0]?.activity || null;
  }, [upcomingActivities, selectedKey]);

  const hobbyName = activeActivity?.hobby?.name || 'Badminton';
  const photoUrl = getHobbyImageUrl(hobbyName);

  const formattedDateTime = useMemo(() => {
    if (!activeActivity) return '';
    try {
      const d = new Date(activeActivity.scheduled_at);
      return `${d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })} · ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
    } catch {
      return 'Upcoming session';
    }
  }, [activeActivity]);

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Your Week</Text>
        <TouchableOpacity onPress={onPressSeeAll} activeOpacity={0.7}>
          <Text style={styles.seeAllText}>See all →</Text>
        </TouchableOpacity>
      </View>

      {/* Week Strip + Upcoming Card Container */}
      <View style={styles.weekCard}>
        {/* 7-Day Strip */}
        <View style={styles.daysRow}>
          {days.map((item) => {
            const isSelected = item.key === selectedKey;

            return (
              <TouchableOpacity
                key={item.key}
                style={styles.dayCol}
                onPress={() => setSelectedKey(item.key)}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.dayNameText,
                    item.isToday && styles.todayNameText,
                    isSelected && styles.selectedDayNameText,
                  ]}
                >
                  {item.dayName}
                </Text>
                <View
                  style={[
                    styles.dayNumCircle,
                    isSelected && styles.selectedNumCircle,
                    item.isToday && !isSelected && styles.todayNumCircle,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayNumText,
                      item.isToday && !isSelected && styles.todayNumText,
                      isSelected && styles.selectedNumText,
                    ]}
                  >
                    {item.dayNum}
                  </Text>
                </View>
                {item.hasActivity && (
                  <View
                    style={[
                      styles.activityDot,
                      isSelected && styles.selectedActivityDot,
                    ]}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Next Activity Preview Row */}
        {activeActivity ? (
          <TouchableOpacity
            style={styles.upcomingPreview}
            onPress={() => onPressActivity(activeActivity)}
            activeOpacity={0.85}
          >
            <Image source={{ uri: photoUrl }} style={styles.previewImage} />
            <View style={styles.previewInfo}>
              <Text style={styles.previewTitle} numberOfLines={1}>
                {activeActivity.title}
              </Text>
              <Text style={styles.previewTime}>{formattedDateTime}</Text>
              <View style={styles.locationRow}>
                <Ionicons name="location-sharp" size={11} color={HomeTheme.colors.primary} />
                <Text style={styles.previewLocation} numberOfLines={1}>
                  {activeActivity.location_name || 'Sports Arena'}
                </Text>
              </View>
            </View>
            <View style={styles.chevronCircle}>
              <Ionicons name="chevron-forward" size={14} color={HomeTheme.colors.primary} />
            </View>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.emptyWeekPreview}
            onPress={onPressSeeAll}
            activeOpacity={0.82}
          >
            <View style={styles.emptyIconCircle}>
              <Ionicons name="calendar-outline" size={15} color={HomeTheme.colors.primary} />
            </View>
            <View style={styles.emptyWeekInfo}>
              <Text style={styles.emptyWeekTitle}>No activities scheduled</Text>
              <Text style={styles.emptyWeekSub}>Tap to browse activities near you</Text>
            </View>
            <Text style={styles.emptyWeekAction}>Browse →</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[4],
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
    fontSize: 18,
    color: HomeTheme.colors.textPrimary,
    letterSpacing: -0.2,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: HomeTheme.colors.primary,
  },
  weekCard: {
    backgroundColor: HomeTheme.colors.card,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: HomeTheme.colors.cardBorder,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  dayCol: {
    alignItems: 'center',
    width: 38,
    minHeight: 52,
    justifyContent: 'flex-start',
  },
  dayNameText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: HomeTheme.colors.textMuted,
    marginBottom: 4,
  },
  todayNameText: {
    fontFamily: FontFamily.bold,
    color: HomeTheme.colors.primary,
  },
  selectedDayNameText: {
    fontFamily: FontFamily.bold,
    color: HomeTheme.colors.primary,
  },
  dayNumCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedNumCircle: {
    backgroundColor: HomeTheme.colors.primary,
    shadowColor: HomeTheme.colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  todayNumCircle: {
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    borderWidth: 1.5,
    borderColor: HomeTheme.colors.primary,
  },
  dayNumText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: HomeTheme.colors.textPrimary,
  },
  todayNumText: {
    color: HomeTheme.colors.primary,
    fontFamily: FontFamily.bold,
  },
  selectedNumText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },
  activityDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: HomeTheme.colors.primary,
    marginTop: 3,
  },
  selectedActivityDot: {
    backgroundColor: HomeTheme.colors.primary,
  },
  divider: {
    height: 1,
    backgroundColor: HomeTheme.colors.cardBorderLight,
    marginVertical: 10,
  },
  upcomingPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#18191B',
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  previewImage: {
    width: 44,
    height: 44,
    borderRadius: 9,
    backgroundColor: '#1E2330',
  },
  previewInfo: {
    flex: 1,
    marginLeft: 10,
    marginRight: 6,
  },
  previewTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: HomeTheme.colors.textPrimary,
    marginBottom: 2,
  },
  previewTime: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: HomeTheme.colors.textSecondary,
    marginBottom: 1,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  previewLocation: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: HomeTheme.colors.textMuted,
    marginLeft: 3,
  },
  chevronCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyWeekPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  emptyIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  emptyWeekInfo: {
    flex: 1,
  },
  emptyWeekTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: HomeTheme.colors.textPrimary,
  },
  emptyWeekSub: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: HomeTheme.colors.textMuted,
    marginTop: 1,
  },
  emptyWeekAction: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: HomeTheme.colors.primary,
  },
});
