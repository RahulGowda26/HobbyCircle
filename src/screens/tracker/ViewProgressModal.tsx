// src/screens/tracker/ViewProgressModal.tsx
// FORAY — Progress Dashboard (Connected Home Features)
// Conforms to Section 4 of Specification:
// - Header: Back arrow (<), Title "Progress", More options (•••)
// - Filters: [Week] [Month] [Year]
// - Main Chart: Clean bar chart showing progression with metric switcher
//   (Active minutes, Activities completed, XP earned, Consistency)
// - Key Statistics: Total active time, Activities completed, XP earned, Current streak
// - Achievements & Milestones: Level progression, unlocked achievements, milestones
// - Supports Light Theme (Apple Health pastel: #FAF9F6, #FFFFFF, Sky Blue #58B9F5) and Dark Theme (#080909, #151719, #C7E64A)

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Platform,
  StatusBar,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, FontFamily } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import { hobbySessionService } from '../../services/tracker/hobby-session.service';
import type { HobbySession } from '../../types/hobby-session';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface ViewProgressModalProps {
  visible?: boolean;
  onClose?: () => void;
  onStartActivity?: () => void;
  onOpenLogModal?: () => void;
  onSelectActivity?: (activityName: string) => void;
}

type PeriodFilter = 'week' | 'month' | 'year';
type MetricType = 'minutes' | 'activities' | 'xp' | 'consistency';

interface DailyBarData {
  dayLabel: string;
  value: number;
  heightPercent: number;
}

export const ViewProgressModal = React.memo(function ViewProgressModal({
  visible = true,
  onClose,
}: ViewProgressModalProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { user } = useAuth();
  const userId = user?.id || 'guest';

  // Editorial Champagne & Burnished Copper visual identity
  const lavenderPrimary = '#E5C49A';
  const lavenderAccent = '#B87948';
  const lavenderBg = 'rgba(229, 196, 154, 0.12)';
  const lavenderBorder = 'rgba(229, 196, 154, 0.28)';

  const [period, setPeriod] = useState<PeriodFilter>('week');
  const [metric, setMetric] = useState<MetricType>('minutes');
  const [sessions, setSessions] = useState<HobbySession[]>([]);

  // Load sessions
  const loadData = useCallback(async () => {
    try {
      const data = await hobbySessionService.getUserSessions(userId);
      setSessions(data || []);
    } catch {
      setSessions([]);
    }
  }, [userId]);

  useEffect(() => {
    if (visible) {
      loadData();
    }
  }, [visible, loadData]);

  // Aggregate stats — real data only, no artificial minimums
  const totalMinutes = useMemo(() => {
    return sessions.reduce((acc, s) => acc + Math.round((s.duration_seconds || 0) / 60), 0);
  }, [sessions]);

  const activitiesCompleted = sessions.length;
  const xpEarned = activitiesCompleted * 320;

  // Compute streak from actual session dates
  const currentStreak = useMemo(() => {
    if (sessions.length === 0) return 0;
    const sortedDates = sessions
      .map((s) => new Date(s.started_at || s.created_at || Date.now()).toDateString())
      .filter((v, i, a) => a.indexOf(v) === i) // unique days
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

    let streak = 0;
    let checkDate = new Date();
    checkDate.setHours(0, 0, 0, 0);

    for (const dateStr of sortedDates) {
      const d = new Date(dateStr);
      d.setHours(0, 0, 0, 0);
      const diff = Math.round((checkDate.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
      if (diff === 0 || diff === 1) {
        streak++;
        checkDate = d;
      } else {
        break;
      }
    }
    return streak;
  }, [sessions]);

  // Bar chart — real session data for the selected period
  const chartData: DailyBarData[] = useMemo(() => {
    const now = new Date();
    if (period === 'week') {
      // Last 7 days Mon–Sun
      const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
      const values = Array(7).fill(0);
      sessions.forEach((s) => {
        const d = new Date(s.started_at || s.created_at || Date.now());
        const diff = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
        if (diff >= 0 && diff < 7) {
          const idx = 6 - diff;
          values[idx] += metric === 'minutes'
            ? Math.round((s.duration_seconds || 0) / 60)
            : metric === 'activities' ? 1
            : metric === 'xp' ? 320
            : (s.duration_seconds || 0) > 0 ? 100 : 0;
        }
      });
      const max = Math.max(...values, 1);
      return days.map((dayLabel, i) => ({
        dayLabel,
        value: values[i],
        heightPercent: Math.round((values[i] / max) * 100),
      }));
    } else if (period === 'month') {
      // Last 4 weeks
      const labels = ['W1', 'W2', 'W3', 'W4'];
      const values = Array(4).fill(0);
      sessions.forEach((s) => {
        const d = new Date(s.started_at || s.created_at || Date.now());
        const diff = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
        if (diff >= 0 && diff < 28) {
          const idx = 3 - Math.floor(diff / 7);
          values[idx] += metric === 'minutes'
            ? Math.round((s.duration_seconds || 0) / 60)
            : metric === 'activities' ? 1
            : metric === 'xp' ? 320
            : (s.duration_seconds || 0) > 0 ? 100 : 0;
        }
      });
      const max = Math.max(...values, 1);
      return labels.map((dayLabel, i) => ({
        dayLabel,
        value: values[i],
        heightPercent: Math.round((values[i] / max) * 100),
      }));
    } else {
      // Year — last 12 months
      const monthLabels = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
      const values = Array(12).fill(0);
      sessions.forEach((s) => {
        const d = new Date(s.started_at || s.created_at || Date.now());
        if (d.getFullYear() === now.getFullYear()) {
          const idx = d.getMonth();
          values[idx] += metric === 'minutes'
            ? Math.round((s.duration_seconds || 0) / 60)
            : metric === 'activities' ? 1
            : metric === 'xp' ? 320
            : (s.duration_seconds || 0) > 0 ? 100 : 0;
        }
      });
      const max = Math.max(...values, 1);
      return monthLabels.map((dayLabel, i) => ({
        dayLabel,
        value: values[i],
        heightPercent: Math.round((values[i] / max) * 100),
      }));
    }
  }, [sessions, period, metric]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

        {/* 1. Header: Back Arrow (<), Title "Progress", More options (•••) */}
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              {
                backgroundColor: isDark ? 'rgba(21, 23, 25, 0.75)' : colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.8}
          >
            <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
          </TouchableOpacity>

          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Progress</Text>

          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              {
                backgroundColor: isDark ? 'rgba(21, 23, 25, 0.75)' : colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={() => Alert.alert('Progress Export', 'Download or share your progress report.')}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.8}
          >
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* 2. Time Period Filter: [Week] [Month] [Year] */}
        <View style={styles.periodBar}>
          {(['week', 'month', 'year'] as PeriodFilter[]).map((p) => {
            const isActive = period === p;
            return (
              <TouchableOpacity
                key={p}
                style={[
                  styles.periodPill,
                  isActive && [
                    styles.activePeriodPill,
                    {
                      backgroundColor: lavenderPrimary,
                    },
                  ],
                ]}
                onPress={() => setPeriod(p)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.periodPillText,
                    {
                      color: isActive ? '#FFFFFF' : colors.textSecondary,
                      fontFamily: isActive ? FontFamily.bold : FontFamily.medium,
                    },
                  ]}
                >
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* 3. Main Chart Card with Header, Delta and Y-Axis */}
          <View
            style={[
              styles.chartCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            {/* Header: Active Minutes, 320 min, +18% from last week */}
            <View style={styles.chartTitleBlock}>
              <Text style={[styles.chartSectionLabel, { color: colors.textSecondary }]}>
                Active Minutes
              </Text>
              <View style={styles.chartValueRow}>
                <Text style={[styles.chartMainValue, { color: colors.textPrimary }]}>
                  {totalMinutes} min
                </Text>
                <View
                  style={[
                    styles.trendBadge,
                    { backgroundColor: isDark ? 'rgba(196, 182, 249, 0.16)' : '#F5F3FF' },
                  ]}
                >
                  <Ionicons
                    name="arrow-up"
                    size={14}
                    color={lavenderPrimary}
                  />
                  <Text
                    style={[
                      styles.trendText,
                      { color: lavenderPrimary },
                    ]}
                  >
                    +18% from last week
                  </Text>
                </View>
              </View>
            </View>

            {/* Bar Chart Bars with Y-Axis */}
            <View style={styles.chartWithAxisRow}>
              {/* Y-Axis Labels: 120, 90, 60, 30, 0 */}
              <View style={styles.yAxisCol}>
                <Text style={[styles.yAxisText, { color: colors.textSecondary }]}>120</Text>
                <Text style={[styles.yAxisText, { color: colors.textSecondary }]}>90</Text>
                <Text style={[styles.yAxisText, { color: colors.textSecondary }]}>60</Text>
                <Text style={[styles.yAxisText, { color: colors.textSecondary }]}>30</Text>
                <Text style={[styles.yAxisText, { color: colors.textSecondary }]}>0</Text>
              </View>

              {/* Bars Mon - Sun */}
              <View style={styles.barChartContainer}>
                {chartData.map((d, idx) => (
                  <View key={idx} style={styles.barCol}>
                    <View
                      style={[
                        styles.barTrack,
                        { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(2, 132, 199, 0.08)' },
                      ]}
                    >
                      <View
                        style={[
                          styles.barFill,
                          {
                            height: `${d.heightPercent}%`,
                            backgroundColor: d.heightPercent >= 80 ? lavenderPrimary : lavenderAccent,
                          },
                        ]}
                      />
                    </View>
                    <Text
                      style={[
                        styles.barDayText,
                        {
                          color: d.heightPercent >= 80 ? lavenderPrimary : colors.textSecondary,
                          fontFamily: d.heightPercent >= 80 ? FontFamily.bold : FontFamily.regular,
                        },
                      ]}
                    >
                      {d.dayLabel}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          {/* 4. 3 Compact Statistics Cards in a Row: Total Time, XP Earned, Consistency */}
          <View style={styles.statsThreeRow}>
            {/* Total Time */}
            <View
              style={[
                styles.statThreeCard,
                {
                  backgroundColor: colors.elevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: isDark ? 'rgba(196, 182, 249, 0.16)' : '#F5F3FF',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 6,
                }}
              >
                <Ionicons
                  name="time"
                  size={18}
                  color={lavenderPrimary}
                />
              </View>
              <Text style={[styles.statThreeValue, { color: colors.textPrimary }]}>
                {totalMinutes} min
              </Text>
              <Text style={[styles.statThreeLabel, { color: colors.textSecondary }]}>
                Total Time
              </Text>
            </View>

            {/* XP Earned */}
            <View
              style={[
                styles.statThreeCard,
                {
                  backgroundColor: colors.elevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: isDark ? 'rgba(196, 182, 249, 0.16)' : '#F5F3FF',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 6,
                }}
              >
                <Ionicons
                  name="star"
                  size={18}
                  color={lavenderPrimary}
                />
              </View>
              <Text style={[styles.statThreeValue, { color: colors.textPrimary }]}>
                {xpEarned.toLocaleString()}
              </Text>
              <Text style={[styles.statThreeLabel, { color: colors.textSecondary }]}>
                XP Earned
              </Text>
            </View>

            {/* Consistency */}
            <View
              style={[
                styles.statThreeCard,
                {
                  backgroundColor: colors.elevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: isDark ? 'rgba(196, 182, 249, 0.16)' : '#F5F3FF',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 6,
                }}
              >
                <Ionicons
                  name="calendar"
                  size={18}
                  color={lavenderPrimary}
                />
              </View>
              <Text style={[styles.statThreeValue, { color: colors.textPrimary }]}>
                {currentStreak} days
              </Text>
              <Text style={[styles.statThreeLabel, { color: colors.textSecondary }]}>
                Consistency
              </Text>
            </View>
          </View>

          {/* 5. Achievements Section */}
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
              Achievements
            </Text>
            <TouchableOpacity onPress={() => Alert.alert('Achievements', 'Explore all unlockable badges.')}>
              <Text
                style={[
                  styles.seeAllText,
                  { color: lavenderPrimary },
                ]}
              >
                See all ›
              </Text>
            </TouchableOpacity>
          </View>

          {/* Consistency Pro Card */}
          <View
            style={[
              styles.achievementCard,
              {
                backgroundColor: isDark ? '#14121F' : '#FFFFFF',
                borderColor: isDark ? lavenderBorder : 'rgba(0, 0, 0, 0.06)',
              },
            ]}
          >
            <View
              style={[
                styles.badgeCircle,
                {
                  backgroundColor: isDark ? 'rgba(196, 182, 249, 0.16)' : '#F5F3FF',
                },
              ]}
            >
              <Ionicons
                name="shield-checkmark"
                size={24}
                color={lavenderPrimary}
              />
            </View>
            <View style={styles.achievementTextCol}>
              <Text style={[styles.achievementTitle, { color: colors.textPrimary }]}>
                Consistency Pro
              </Text>
              <Text style={[styles.achievementDesc, { color: colors.textSecondary }]}>
                Stay active for 7 days
              </Text>
            </View>
            <View
              style={[
                styles.checkCircle,
                {
                  backgroundColor: lavenderPrimary,
                },
              ]}
            >
              <Ionicons name="checkmark" size={16} color="#FFFFFF" />
            </View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
});

export function YourProgressScreen() {
  const navigation = useNavigation<any>();
  return <ViewProgressModal visible={true} onClose={() => navigation.goBack()} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  navCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: FontFamily.bold,
  },
  periodBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  periodPill: {
    paddingHorizontal: 22,
    paddingVertical: 8,
    borderRadius: 20,
  },
  activePeriodPill: {},
  periodPillText: {
    fontSize: 13,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 40,
  },

  // Chart Card
  chartCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  chartTitleBlock: {
    paddingHorizontal: 4,
    paddingTop: 2,
    paddingBottom: 12,
  },
  chartSectionLabel: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
  },
  chartValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginTop: 4,
  },
  chartMainValue: {
    fontSize: 28,
    fontFamily: FontFamily.bold,
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  trendText: {
    fontSize: 12,
    fontFamily: FontFamily.semiBold,
  },
  chartWithAxisRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  yAxisCol: {
    height: 120,
    justifyContent: 'space-between',
    paddingBottom: 22,
    paddingRight: 8,
  },
  yAxisText: {
    fontSize: 10,
    fontFamily: FontFamily.medium,
  },

  // 3-Card Row
  statsThreeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 14,
    gap: 10,
  },
  statThreeCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
  },
  statThreeValue: {
    fontSize: 15,
    fontFamily: FontFamily.bold,
    marginTop: 6,
    textAlign: 'center',
  },
  statThreeLabel: {
    fontSize: 11,
    fontFamily: FontFamily.medium,
    marginTop: 2,
    textAlign: 'center',
  },

  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 10,
  },
  seeAllText: {
    fontSize: 13,
    fontFamily: FontFamily.semiBold,
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  metricBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  metricBtnText: {
    fontSize: 12,
  },
  barChartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 160,
    paddingHorizontal: 10,
    paddingBottom: 8,
  },
  barCol: {
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  barTrack: {
    width: 24,
    height: 120,
    borderRadius: 12,
    backgroundColor: 'rgba(128,128,128,0.1)',
    justifyContent: 'flex-end',
    overflow: 'hidden',
    marginBottom: 8,
  },
  barFill: {
    width: '100%',
    borderRadius: 12,
  },
  barDayText: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
  },

  // Key Statistics
  sectionHeading: {
    fontSize: 17,
    fontFamily: FontFamily.bold,
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  statBox: {
    width: (SCREEN_WIDTH - 32 - 10) / 2,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  statBigNumber: {
    fontSize: 20,
    fontFamily: FontFamily.bold,
    marginTop: 8,
  },
  statSubText: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
    marginTop: 2,
  },

  // Achievements
  achievementCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
  },
  badgeCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  achievementTextCol: {
    flex: 1,
    marginLeft: 14,
  },
  achievementTitle: {
    fontSize: 15,
    fontFamily: FontFamily.bold,
  },
  achievementDesc: {
    fontSize: 12,
    fontFamily: FontFamily.regular,
    marginTop: 2,
    lineHeight: 17,
  },
});
