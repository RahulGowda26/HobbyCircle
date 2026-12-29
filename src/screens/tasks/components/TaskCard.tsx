// TaskCard — Interactive Habit & Challenge Card for Home & Tasks List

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

interface TaskCardProps {
  task: TaskWithDetails;
  onPress: () => void;
  onCheckIn: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  isLogging?: boolean;
}

export function TaskCard({
  task,
  onPress,
  onCheckIn,
  onAccept,
  onDecline,
  isLogging = false,
}: TaskCardProps) {
  const isPending = task.status === 'pending_acceptance';
  const isCompletedToday = !!task.todayLog?.is_completed;
  const isPartner = task.isPartnerTask;

  // Format cadence label
  const getCadenceLabel = () => {
    switch (task.recurrence_type) {
      case 'daily':
        return 'Daily';
      case 'weekly_days':
        return task.recurrence_days?.length
          ? task.recurrence_days.map((d) => d.toUpperCase()).join(' · ')
          : 'Weekly';
      case 'frequency_per_week':
        return `${task.frequency_target || 3}x / week`;
      case 'one_off':
        return 'Target Goal';
      default:
        return 'Daily';
    }
  };

  // Format target label
  const getTargetLabel = () => {
    if (task.tracking_type === 'boolean') {
      return getCadenceLabel();
    }
    const unit = task.unit || (task.tracking_type === 'duration' ? 'mins' : 'units');
    return `${task.target_value} ${unit} · ${getCadenceLabel()}`;
  };

  return (
    <TouchableOpacity
      style={[
        styles.card,
        isCompletedToday && styles.cardCompleted,
        isPending && styles.cardPending,
      ]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={styles.topRow}>
        {/* Hobby Badge */}
        <View style={styles.hobbyBadge}>
          <Text style={styles.hobbyBadgeText}>
            {task.hobby?.name?.toUpperCase() || 'HABIT'}
          </Text>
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

      {/* Title & Target */}
      <Text style={[styles.title, isCompletedToday && styles.titleCompleted]} numberOfLines={2}>
        {task.title}
      </Text>

      <Text style={styles.targetSubtext} numberOfLines={1}>
        {getTargetLabel()}
      </Text>

      {/* Partner Accountability Header */}
      {isPartner && (
        <View style={styles.partnerRow}>
          <Ionicons name="people-outline" size={13} color="#F5F7FA" />
          <Text style={styles.partnerText} numberOfLines={1}>
            Challenged by {task.creator?.first_name || 'Hobbymate'}
          </Text>
        </View>
      )}

      {/* Footer: Pending Invitation OR Check-in Button */}
      {isPending ? (
        <View style={styles.pendingActionRow}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.declineBtn]}
            onPress={(e) => {
              e.stopPropagation();
              onDecline?.();
            }}
          >
            <Text style={styles.declineBtnText}>Decline</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.acceptBtn]}
            onPress={(e) => {
              e.stopPropagation();
              onAccept?.();
            }}
          >
            <Text style={styles.acceptBtnText}>Accept Challenge</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.bottomRow}>
          <View style={styles.progressHint}>
            <Text style={styles.progressHintText}>
              {isCompletedToday ? 'Completed today! 🎉' : 'Tap to check in'}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.checkCircle,
              isCompletedToday && styles.checkCircleCompleted,
            ]}
            onPress={(e) => {
              e.stopPropagation();
              if (!isLogging) {
                onCheckIn();
              }
            }}
            disabled={isLogging}
          >
            {isLogging ? (
              <ActivityIndicator size="small" color={isCompletedToday ? Colors.neutral.white : '#F5F7FA'} />
            ) : (
              <Ionicons
                name={isCompletedToday ? 'checkmark' : 'ellipse-outline'}
                size={20}
                color={isCompletedToday ? Colors.neutral.white : Colors.neutral.gray400}
              />
            )}
          </TouchableOpacity>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 260,
    backgroundColor: '#12141C',
    borderRadius: Radii.xl,
    padding: Spacing[4],
    marginRight: Spacing[3],
    borderWidth: 1,
    borderColor: '#1E2330',
    justifyContent: 'space-between',
    minHeight: 160,
    ...Shadows.sm,
  },
  cardCompleted: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  cardPending: {
    borderColor: '#303A49',
    backgroundColor: '#252A33',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing[2],
  },
  hobbyBadge: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: Spacing[2.5],
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  hobbyBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 9.5,
    color: '#F5F7FA',
    letterSpacing: 0.5,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 107, 0, 0.12)',
    paddingHorizontal: Spacing[2],
    paddingVertical: 2.5,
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
  title: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: Colors.neutral.charcoal,
    lineHeight: 20,
    marginBottom: 4,
  },
  titleCompleted: {
    color: Colors.neutral.gray600,
    textDecorationLine: 'line-through',
  },
  targetSubtext: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Colors.neutral.gray500,
    marginBottom: Spacing[2],
  },
  partnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing[2.5],
    gap: 4,
  },
  partnerText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#94A3B8',
    flex: 1,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 'auto',
    paddingTop: Spacing[2],
    borderTopWidth: 1,
    borderTopColor: Colors.neutral.gray100,
  },
  progressHint: {
    flex: 1,
  },
  progressHintText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Colors.neutral.gray500,
  },
  checkCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.neutral.gray100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleCompleted: {
    backgroundColor: Colors.brand.green,
  },
  pendingActionRow: {
    flexDirection: 'row',
    gap: Spacing[2],
    marginTop: 'auto',
    paddingTop: Spacing[2],
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineBtn: {
    backgroundColor: Colors.neutral.gray200,
  },
  declineBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Colors.neutral.gray700,
  },
  acceptBtn: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
  },
  acceptBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#F5F7FA',
  },
});
