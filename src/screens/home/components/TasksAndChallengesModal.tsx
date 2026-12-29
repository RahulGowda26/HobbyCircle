// TasksAndChallengesModal — Dedicated Window for Daily Habits & Partner Challenges
// Provides the complete interactive checklist, filter tabs, check-ins, and buddy nudges

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import { Divider, Button } from '../../../components/ui';
import type { TaskWithDetails } from '../../../types/task';

interface TasksAndChallengesModalProps {
  visible: boolean;
  myTasks: TaskWithDetails[];
  partnerTasks: TaskWithDetails[];
  onClose: () => void;
  onPressTask: (task: TaskWithDetails) => void;
  onCheckIn: (task: TaskWithDetails) => void;
  onAccept: (task: TaskWithDetails) => void;
  onDecline: (task: TaskWithDetails) => void;
  onNudge: (task: TaskWithDetails) => void;
  onPressCreate: () => void;
  loggingTaskId?: string | null;
  nudgingTaskId?: string | null;
}

export function TasksAndChallengesModal({
  visible,
  myTasks = [],
  partnerTasks = [],
  onClose,
  onPressTask,
  onCheckIn,
  onAccept,
  onDecline,
  onNudge,
  onPressCreate,
  loggingTaskId,
  nudgingTaskId,
}: TasksAndChallengesModalProps) {
  const hasMy = (myTasks || []).length > 0;
  const [activeTab, setActiveTab] = useState<'mine' | 'partner'>(hasMy ? 'mine' : 'partner');

  const currentList = activeTab === 'mine' ? myTasks : partnerTasks;

  // Stats calculation
  const totalMyTasks = myTasks.length;
  const completedMyTasks = myTasks.filter((t) => !!t.todayLog?.is_completed).length;
  const maxStreak = Math.max(0, ...myTasks.map((t) => t.current_streak || 0));
  const completionPercent =
    totalMyTasks > 0 ? Math.round((completedMyTasks / totalMyTasks) * 100) : 0;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        {/* Modal Header */}
        <View style={styles.header}>
          <View style={styles.headerTitleCol}>
            <Text style={styles.headerTitle}>Tasks & Challenges</Text>
            <Text style={styles.headerSubtitle}>
              Daily habits & partner accountability
            </Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.addHabitBtn}
              onPress={onPressCreate}
              activeOpacity={0.8}
            >
              <Ionicons name="add" size={16} color={Colors.brand.primary} />
              <Text style={styles.addHabitBtnText}>Habit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              activeOpacity={0.8}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={20} color={Colors.neutral.charcoal} />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Summary Progress Banner */}
          {totalMyTasks > 0 && (
            <View style={styles.summaryBanner}>
              <View style={styles.summaryTopRow}>
                <View style={styles.summaryBadgeIcon}>
                  <Ionicons
                    name={completionPercent === 100 ? 'checkmark-circle' : 'flame'}
                    size={22}
                    color={completionPercent === 100 ? Colors.brand.green : '#D97706'}
                  />
                </View>
                <View style={styles.summaryTextCol}>
                  <Text style={styles.summaryTitle}>
                    {completionPercent === 100
                      ? 'All caught up for today! 🎉'
                      : `${completedMyTasks} of ${totalMyTasks} habits completed`}
                  </Text>
                  <Text style={styles.summaryDesc}>
                    {completionPercent === 100
                      ? 'Amazing consistency. Your streaks are protected!'
                      : `${totalMyTasks - completedMyTasks} pending · Keep the momentum going`}
                  </Text>
                </View>
                {maxStreak > 0 && (
                  <View style={styles.streakPill}>
                    <Text style={styles.streakPillText}>🔥 {maxStreak}d</Text>
                  </View>
                )}
              </View>

              {/* Progress Bar */}
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${completionPercent}%`,
                      backgroundColor:
                        completionPercent === 100
                          ? Colors.brand.green
                          : Colors.brand.primary,
                    },
                  ]}
                />
              </View>
            </View>
          )}

          {/* Filter Tabs */}
          <View style={styles.tabsRow}>
            <TouchableOpacity
              style={[styles.subtleTab, activeTab === 'mine' && styles.subtleTabActive]}
              onPress={() => setActiveTab('mine')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.subtleTabText,
                  activeTab === 'mine' && styles.subtleTabTextActive,
                ]}
              >
                My Focus ({myTasks.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.subtleTab, activeTab === 'partner' && styles.subtleTabActive]}
              onPress={() => setActiveTab('partner')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.subtleTabText,
                  activeTab === 'partner' && styles.subtleTabTextActive,
                ]}
              >
                Partner Challenges ({partnerTasks.length})
              </Text>
            </TouchableOpacity>
          </View>

          {/* Daily List Container */}
          <View style={styles.listContainer}>
            {currentList.length > 0 ? (
              currentList.map((task, index) => {
                const isCompleted = !!task.todayLog?.is_completed;
                const isLogging = loggingTaskId === task.id;
                const isNudging = nudgingTaskId === task.id;
                const isPending = task.status === 'pending_acceptance';
                const streak = task.current_streak || 0;
                const hobbyName = task.hobby?.name || 'Habit';
                const cadenceLabel =
                  task.recurrence_type === 'daily'
                    ? 'Daily'
                    : task.recurrence_type === 'weekly_days'
                    ? 'Weekly'
                    : task.recurrence_type === 'frequency_per_week'
                    ? `${task.frequency_target || 3}x/wk`
                    : 'Goal';

                return (
                  <React.Fragment key={task.id}>
                    {index > 0 && (
                      <Divider
                        spacing="none"
                        color={Colors.neutral.gray200}
                        inset={52}
                      />
                    )}
                    <TouchableOpacity
                      style={[
                        styles.taskRow,
                        isCompleted && styles.taskRowCompleted,
                      ]}
                      onPress={() => onPressTask(task)}
                      activeOpacity={0.75}
                    >
                      {/* Checkbox / Status */}
                      {activeTab === 'mine' ? (
                        <TouchableOpacity
                          style={[
                            styles.checkbox,
                            isCompleted && styles.checkboxCompleted,
                          ]}
                          onPress={(e) => {
                            e.stopPropagation();
                            onCheckIn(task);
                          }}
                          disabled={isLogging}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          {isLogging ? (
                            <ActivityIndicator
                              size="small"
                              color={
                                isCompleted
                                  ? Colors.neutral.white
                                  : Colors.brand.primary
                              }
                            />
                          ) : isCompleted ? (
                            <Ionicons
                              name="checkmark"
                              size={14}
                              color={Colors.neutral.white}
                            />
                          ) : null}
                        </TouchableOpacity>
                      ) : (
                        <View style={styles.partnerIconCircle}>
                          <Ionicons
                            name={
                              isCompleted
                                ? 'checkmark-circle'
                                : 'time-outline'
                            }
                            size={20}
                            color={
                              isCompleted
                                ? Colors.brand.green
                                : Colors.neutral.gray400
                            }
                          />
                        </View>
                      )}

                      {/* Title & Info */}
                      <View style={styles.contentCol}>
                        <Text
                          style={[
                            styles.taskTitle,
                            isCompleted && styles.taskTitleCompleted,
                          ]}
                          numberOfLines={1}
                        >
                          {task.title}
                        </Text>
                        <View style={styles.metaRow}>
                          <Text style={styles.metaText}>
                            {hobbyName} · {cadenceLabel}
                          </Text>
                          {streak > 0 && (
                            <Text style={styles.streakText}>
                              {' '}
                              · 🔥 {streak}d
                            </Text>
                          )}
                        </View>
                      </View>

                      {/* Trailing Action */}
                      {activeTab === 'partner' ? (
                        <View style={styles.trailingActions}>
                          {isPending ? (
                            <View style={styles.pendingRow}>
                              <TouchableOpacity
                                onPress={(e) => {
                                  e.stopPropagation();
                                  onAccept(task);
                                }}
                                style={styles.acceptBtn}
                              >
                                <Text style={styles.acceptBtnText}>Accept</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                onPress={(e) => {
                                  e.stopPropagation();
                                  onDecline(task);
                                }}
                                style={styles.declineBtn}
                              >
                                <Ionicons
                                  name="close"
                                  size={14}
                                  color={Colors.neutral.gray500}
                                />
                              </TouchableOpacity>
                            </View>
                          ) : (
                            <TouchableOpacity
                              style={styles.nudgeBtn}
                              onPress={(e) => {
                                e.stopPropagation();
                                onNudge(task);
                              }}
                              disabled={isNudging}
                            >
                              <Text style={styles.nudgeBtnText}>
                                {isNudging
                                  ? 'Sending...'
                                  : isCompleted
                                  ? 'Cheer 🙌'
                                  : 'Nudge ⚡'}
                              </Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      ) : (
                        <Ionicons
                          name="chevron-forward"
                          size={16}
                          color={Colors.neutral.gray400}
                        />
                      )}
                    </TouchableOpacity>
                  </React.Fragment>
                );
              })
            ) : (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyTitle}>
                  {activeTab === 'mine'
                    ? 'No active habits yet'
                    : 'No partner challenges active'}
                </Text>
                <Text style={styles.emptySubtitle}>
                  {activeTab === 'mine'
                    ? 'Set a daily practice goal for your hobbies to start building streaks!'
                    : 'Challenge a friend to practice together and keep each other accountable.'}
                </Text>
                <Button
                  title={
                    activeTab === 'mine'
                      ? '+ Set Daily Habit'
                      : '+ Challenge a Buddy'
                  }
                  variant="primary"
                  size="sm"
                  onPress={onPressCreate}
                  style={{ marginTop: Spacing[2] }}
                />
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#12141C',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing[4],
    paddingTop: Spacing[3],
    paddingBottom: Spacing[3],
    backgroundColor: '#12141C',
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
  },
  headerTitleCol: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 19,
    color: '#FFFFFF',
    lineHeight: 24,
  },
  headerSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#94A3B8',
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[2],
  },
  addHabitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
    gap: 3,
  },
  addHabitBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#F5F7FA',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingVertical: Spacing[4],
  },
  summaryBanner: {
    marginHorizontal: Spacing[4],
    marginBottom: Spacing[3.5],
    backgroundColor: '#12141C',
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: '#1E2330',
    padding: Spacing[3.5],
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryBadgeIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing[3],
  },
  summaryTextCol: {
    flex: 1,
  },
  summaryTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  summaryDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 1,
  },
  streakPill: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  streakPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#FBBF24',
  },
  progressTrack: {
    height: 5,
    backgroundColor: '#12141C',
    borderRadius: 3,
    marginTop: Spacing[3],
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing[4],
    gap: Spacing[2],
    marginBottom: Spacing[3],
  },
  subtleTab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  subtleTabActive: {
    backgroundColor: '#252A33',
    borderColor: '#303A49',
  },
  subtleTabText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#94A3B8',
  },
  subtleTabTextActive: {
    fontFamily: FontFamily.bold,
    color: '#F5F7FA',
  },
  listContainer: {
    marginHorizontal: Spacing[4],
    backgroundColor: '#12141C',
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: '#1E2330',
    overflow: 'hidden',
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[3.5],
    paddingHorizontal: Spacing[3.5],
  },
  taskRowCompleted: {
    opacity: 0.6,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#3E4047',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing[3],
  },
  checkboxCompleted: {
    backgroundColor: '#252A33',
    borderColor: '#303A49',
  },
  partnerIconCircle: {
    marginRight: Spacing[3],
  },
  contentCol: {
    flex: 1,
    justifyContent: 'center',
  },
  taskTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    lineHeight: 20,
    color: '#FFFFFF',
  },
  taskTitleCompleted: {
    color: '#64748B',
    textDecorationLine: 'line-through',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  metaText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#94A3B8',
  },
  streakText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#FBBF24',
  },
  trailingActions: {
    marginLeft: Spacing[2],
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  acceptBtn: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.xs,
  },
  acceptBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#F5F7FA',
  },
  declineBtn: {
    padding: 4,
  },
  nudgeBtn: {
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.xs,
  },
  nudgeBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#94A3B8',
  },
  emptyContainer: {
    padding: Spacing[5],
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 2,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.metadata,
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: Spacing[2],
  },
});
