// TodayTasksSection — Focused Home Screen Summary Card for Habits & Challenges
// Displays daily progress and streak; tapping anywhere opens the dedicated Tasks & Challenges window.

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, Spacing, Radii } from '../../../theme';
import { SectionHeader } from '../../../components/ui';
import type { TaskWithDetails } from '../../../types/task';

interface TodayTasksSectionProps {
  myTasks: TaskWithDetails[];
  partnerTasks: TaskWithDetails[];
  onPressOpen: () => void;
  // Optional legacy props preserved for safety
  onPressTask?: (task: TaskWithDetails) => void;
  onCheckIn?: (task: TaskWithDetails) => void;
  onAccept?: (task: TaskWithDetails) => void;
  onDecline?: (task: TaskWithDetails) => void;
  onNudge?: (task: TaskWithDetails) => void;
  onPressCreate?: () => void;
  loggingTaskId?: string | null;
  nudgingTaskId?: string | null;
}

export const TodayTasksSection = React.memo(function TodayTasksSection({
  myTasks = [],
  partnerTasks = [],
  onPressOpen,
}: TodayTasksSectionProps) {
  const hasMy = (myTasks || []).length > 0;
  const hasPartner = (partnerTasks || []).length > 0;

  // Strictly hide entire section if user has no tasks or challenges
  if (!hasMy && !hasPartner) return null;

  // Stats calculation
  const totalTasks = myTasks.length;
  const completedTasks = myTasks.filter((t) => !!t.todayLog?.is_completed).length;
  const pendingTasks = totalTasks - completedTasks;
  const completionPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const isAllCompleted = totalTasks > 0 && completedTasks === totalTasks;
  const maxStreak = Math.max(0, ...myTasks.map((t) => t.current_streak || 0));
  const nextPendingTask = myTasks.find((t) => !t.todayLog?.is_completed);

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.headerContainer}>
        <SectionHeader
          title="Today's Tasks & Challenges"
          titleStyle={styles.sectionHeaderTitle}
          actionText="Open →"
          onAction={onPressOpen}
        />
      </View>

      {/* Summary Card */}
      <TouchableOpacity
        style={styles.card}
        onPress={onPressOpen}
        activeOpacity={0.8}
      >
        {/* Top Info Row */}
        <View style={styles.cardTopRow}>
          <View
            style={[
              styles.iconBox,
              isAllCompleted ? styles.iconBoxCompleted : styles.iconBoxPending,
            ]}
          >
            <Ionicons
              name={isAllCompleted ? 'checkmark-done-circle' : 'checkbox-outline'}
              size={22}
              color={isAllCompleted ? Colors.brand.green : Colors.brand.primary}
            />
          </View>

          <View style={styles.textCol}>
            <Text style={styles.primaryText} numberOfLines={1}>
              {isAllCompleted
                ? 'All habits completed! 🎉'
                : totalTasks > 0
                ? `${completedTasks} of ${totalTasks} habits completed`
                : `${partnerTasks.length} partner challenge${partnerTasks.length > 1 ? 's' : ''}`}
            </Text>
            <Text style={styles.secondaryText} numberOfLines={1}>
              {nextPendingTask
                ? `Next: ${nextPendingTask.title}`
                : isAllCompleted
                ? 'Great consistency! Your streaks are active.'
                : `${partnerTasks.length} buddy challenge${partnerTasks.length > 1 ? 's' : ''} to check`}
            </Text>
          </View>

          {maxStreak > 0 ? (
            <View style={styles.streakBadge}>
              <Text style={styles.streakBadgeText}>🔥 {maxStreak}d</Text>
            </View>
          ) : (
            <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
          )}
        </View>

        {/* Progress Bar Track */}
        {totalTasks > 0 && (
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${completionPercent}%`,
                  backgroundColor: isAllCompleted
                    ? Colors.brand.green
                    : Colors.neutral.white,
                },
              ]}
            />
          </View>
        )}

        {/* Card Footer Row */}
        <View style={styles.cardFooter}>
          <View style={styles.metaRow}>
            {totalTasks > 0 && (
              <Text style={styles.metaText} numberOfLines={1}>
                {pendingTasks === 0 ? '✓ Up to date' : `${pendingTasks} pending today`}
              </Text>
            )}
            {partnerTasks.length > 0 && (
              <Text style={styles.metaText} numberOfLines={1}>
                {totalTasks > 0 ? ' · ' : ''}👥 {partnerTasks.length} challenge{partnerTasks.length > 1 ? 's' : ''}
              </Text>
            )}
          </View>

          <View style={styles.ctaRow}>
            <Text style={styles.ctaText}>View all</Text>
            <Ionicons
              name="chevron-forward"
              size={13}
              color={Colors.neutral.white}
            />
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginVertical: Spacing[3],
  },
  headerContainer: {
    paddingHorizontal: Spacing[5],
  },
  sectionHeaderTitle: {
    fontSize: 18,
    lineHeight: 24,
  },
  card: {
    marginHorizontal: Spacing[5],
    backgroundColor: '#12141C',
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: '#1E2330',
    padding: Spacing[4],
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing[3],
  },
  iconBoxPending: {
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
  },
  iconBoxCompleted: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  textCol: {
    flex: 1,
    justifyContent: 'center',
    marginRight: Spacing[2],
  },
  primaryText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
    lineHeight: 20,
  },
  secondaryText: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#94A3B8',
    marginTop: 2,
  },
  streakBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    marginLeft: Spacing[2],
    flexShrink: 0,
  },
  streakBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#FBBF24',
  },
  progressTrack: {
    height: 5,
    backgroundColor: '#1E2330',
    borderRadius: 3,
    marginTop: Spacing[3],
    marginBottom: Spacing[2.5],
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing[1.5],
    gap: 8,
  },
  metaRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginRight: 6,
  },
  metaText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  ctaText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#F5F7FA',
  },
});
