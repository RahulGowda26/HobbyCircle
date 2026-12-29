// HomeMyGoalsSection — Section 2 of redesigned FORAY Home Screen
// Minimal Goal Journal: clean editorial list of active & recently completed goals,
// thin monochrome progress bars, real GoalService data, Add Goal & View All actions.

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import type { Goal } from '../../../services/goal.service';

export interface HomeMyGoalsSectionProps {
  goals: Goal[];
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onPressGoal: (goal: Goal) => void;
  onPressAddGoal: () => void;
  onPressViewAll: () => void;
}

export const HomeMyGoalsSection = React.memo(function HomeMyGoalsSection({
  goals,
  isLoading = false,
  error = null,
  onRetry,
  onPressGoal,
  onPressAddGoal,
  onPressViewAll,
}: HomeMyGoalsSectionProps) {
  const nowMs = Date.now();
  // Exclude expired active goals; keep active (unexpired) and completed goals
  const visibleGoals = goals.filter((g) => {
    if (g.status === 'completed') return true;
    if (g.status !== 'active') return false;
    if (!g.endDate) return true;
    const endMs = new Date(g.endDate).getTime();
    return isNaN(endMs) || endMs >= nowMs - 24 * 60 * 60 * 1000;
  });

  const displayGoals = visibleGoals.slice(0, 3);

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>Goals</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={onPressAddGoal}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.actionLink}>+ Add goal</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onPressViewAll}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.seeAll}>View all →</Text>
          </TouchableOpacity>
        </View>
      </View>

      {isLoading && goals.length === 0 ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="small" color="#A1A8B3" />
        </View>
      ) : error ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>{error}</Text>
          {onRetry && (
            <TouchableOpacity style={styles.emptyBtn} onPress={onRetry}>
              <Text style={styles.emptyBtnText}>Retry</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : displayGoals.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Set a personal target for your sessions, distance, or time.
          </Text>
          <TouchableOpacity style={styles.emptyBtn} onPress={onPressAddGoal}>
            <Text style={styles.emptyBtnText}>Create Goal</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.list}>
          {displayGoals.map((goal, idx) => {
            const pct =
              goal.targetValue > 0
                ? Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100))
                : 0;
            const isCompleted = goal.status === 'completed';
            const endStr = goal.endDate
              ? new Date(goal.endDate).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                })
              : null;

            return (
              <TouchableOpacity
                key={goal.id}
                style={[styles.goalRow, idx < displayGoals.length - 1 && styles.goalRowBorder]}
                onPress={() => onPressGoal(goal)}
                activeOpacity={0.78}
              >
                <View style={styles.goalTop}>
                  <View style={styles.goalTitleWrap}>
                    <Text style={styles.goalTitle} numberOfLines={1}>
                      {goal.title}
                    </Text>
                    <Text style={styles.goalMeta} numberOfLines={1}>
                      {goal.hobbyName}
                      {isCompleted
                        ? ' · Completed'
                        : endStr
                        ? ` · Due ${endStr}`
                        : ''}
                    </Text>
                  </View>
                  <View style={styles.goalProgressRight}>
                    {isCompleted && (
                      <Ionicons name="checkmark-circle" size={14} color="#FFFFFF" />
                    )}
                    <Text style={styles.goalValue}>
                      {goal.currentValue} / {goal.targetValue} {goal.unit}
                    </Text>
                  </View>
                </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${pct}%`,
                        backgroundColor: isCompleted ? '#FFFFFF' : '#D4D4D8',
                      },
                    ]}
                  />
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: 16,
    paddingTop: 22,
    paddingBottom: 6,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  heading: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  actionLink: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  seeAll: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#A1A8B3',
  },
  loaderBox: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyBox: {
    paddingVertical: 16,
    paddingHorizontal: 14,
    backgroundColor: '#0C111A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  emptyText: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#A1A8B3',
    lineHeight: 18,
  },
  emptyBtn: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
  },
  emptyBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#050505',
  },
  list: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  goalRow: {
    paddingVertical: 13,
    gap: 8,
  },
  goalRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  goalTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  goalTitleWrap: {
    flex: 1,
    gap: 2,
  },
  goalTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  goalMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#71717A',
  },
  goalProgressRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  goalValue: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#E5E7EB',
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
});
