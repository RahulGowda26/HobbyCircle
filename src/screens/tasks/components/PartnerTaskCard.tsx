// PartnerTaskCard — Accountability Card for viewing progress of friends you challenged

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, Radii, Shadows } from '../../../theme';
import type { TaskWithDetails } from '../../../types/task';

interface PartnerTaskCardProps {
  task: TaskWithDetails;
  onPress: () => void;
  onNudge: () => void;
  isNudging?: boolean;
}

export function PartnerTaskCard({
  task,
  onPress,
  onNudge,
  isNudging = false,
}: PartnerTaskCardProps) {
  const isCompletedToday = !!task.todayLog?.is_completed;
  const canNudge = task.canNudgeToday && task.status === 'active';

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={styles.topRow}>
        <View style={styles.partnerInfo}>
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.avatarInitial}>
              {task.assignee?.first_name ? task.assignee.first_name[0].toUpperCase() : 'U'}
            </Text>
          </View>
          <View style={styles.nameGroup}>
            <Text style={styles.partnerName} numberOfLines={1}>
              {task.assignee?.first_name || 'Partner'}
            </Text>
            <Text style={styles.statusSubtext}>
              {task.status === 'pending_acceptance'
                ? 'Pending acceptance'
                : isCompletedToday
                ? 'Done today! 🎉'
                : 'Not checked in yet'}
            </Text>
          </View>
        </View>

        {/* Streak Flame */}
        <View style={styles.streakBadge}>
          <Ionicons
            name="flame"
            size={14}
            color={task.current_streak > 0 ? '#FF6B00' : Colors.neutral.gray400}
          />
          <Text
            style={[
              styles.streakText,
              task.current_streak > 0 && styles.streakTextActive,
            ]}
          >
            {task.current_streak}
          </Text>
        </View>
      </View>

      {/* Task Details */}
      <Text style={styles.taskTitle} numberOfLines={1}>
        {task.title}
      </Text>

      {/* Bottom Row: Nudge / High Five button */}
      <View style={styles.bottomRow}>
        <View style={styles.completionsInfo}>
          <Ionicons name="trophy-outline" size={13} color={Colors.neutral.gray500} />
          <Text style={styles.completionsText}>
            {task.total_completions} total completions
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.nudgeBtn,
            isCompletedToday ? styles.highFiveBtn : styles.cheerBtn,
            (!canNudge || isNudging) && styles.nudgeBtnDisabled,
          ]}
          onPress={(e) => {
            e.stopPropagation();
            if (canNudge && !isNudging) {
              onNudge();
            }
          }}
          disabled={!canNudge || isNudging}
        >
          {isNudging ? (
            <ActivityIndicator size="small" color={Colors.neutral.white} />
          ) : (
            <>
              <Ionicons
                name={isCompletedToday ? 'hand-right' : 'flash'}
                size={12}
                color={Colors.neutral.white}
                style={{ marginRight: 4 }}
              />
              <Text style={styles.nudgeBtnText}>
                {!task.canNudgeToday
                  ? 'Nudged'
                  : isCompletedToday
                  ? 'High Five!'
                  : 'Nudge'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 280,
    backgroundColor: Colors.neutral.white,
    borderRadius: Radii.xl,
    padding: Spacing[4],
    marginRight: Spacing[3],
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    justifyContent: 'space-between',
    minHeight: 140,
    ...Shadows.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing[2],
  },
  partnerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: Spacing[2],
  },
  avatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.brand.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing[2],
  },
  avatarInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: Colors.brand.primary,
  },
  nameGroup: {
    flex: 1,
  },
  partnerName: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: Colors.neutral.charcoal,
  },
  statusSubtext: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Colors.neutral.gray500,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF4EB',
    paddingHorizontal: Spacing[2],
    paddingVertical: 2,
    borderRadius: Radii.full,
  },
  streakText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: Colors.neutral.gray500,
    marginLeft: 3,
  },
  streakTextActive: {
    color: '#FF6B00',
    fontFamily: FontFamily.bold,
  },
  taskTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: Colors.neutral.gray800,
    marginBottom: Spacing[2.5],
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing[2],
    borderTopWidth: 1,
    borderTopColor: Colors.neutral.gray100,
  },
  completionsInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  completionsText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Colors.neutral.gray500,
  },
  nudgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing[3],
    paddingVertical: 6,
    borderRadius: Radii.full,
  },
  cheerBtn: {
    backgroundColor: '#FF7A00',
  },
  highFiveBtn: {
    backgroundColor: Colors.brand.primary,
  },
  nudgeBtnDisabled: {
    backgroundColor: Colors.neutral.gray300,
  },
  nudgeBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: Colors.neutral.white,
  },
});
