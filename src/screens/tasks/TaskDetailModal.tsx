// TaskDetailModal — Detailed view for streak stats, check-in history, proof, and partner accountability

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, Radii, Shadows } from '../../theme';
import { AppDialog } from '../../components/ui';
import type { TaskWithDetails } from '../../types/task';

import { TaskService } from '../../services/task.service';

interface TaskDetailModalProps {
  visible: boolean;
  task: TaskWithDetails | null;
  currentUserId: string;
  onClose: () => void;
  onLogged: () => void;
  onNudged?: () => void;
}

export function TaskDetailModal({
  visible,
  task,
  currentUserId,
  onClose,
  onLogged,
  onNudged,
}: TaskDetailModalProps) {
  const [notes, setNotes] = useState('');
  const [customValue, setCustomValue] = useState(
    task ? String(task.target_value) : '1'
  );
  const [isLogging, setIsLogging] = useState(false);
  const [isNudging, setIsNudging] = useState(false);

  if (!task) return null;

  const isAssignee = task.assignee_id === currentUserId;
  const isCompletedToday = !!task.todayLog?.is_completed;
  const unit = task.unit || (task.tracking_type === 'duration' ? 'mins' : 'units');

  const handleCheckIn = async () => {
    if (!isAssignee) return;
    setIsLogging(true);

    try {
      const val =
        task.tracking_type === 'boolean'
          ? 1
          : parseFloat(customValue) || task.target_value;

      await TaskService.logDailyTask(currentUserId, {
        task_id: task.id,
        completed_value: val,
        is_completed: true,
        notes: notes.trim() || undefined,
      });

      AppDialog.success('Streak Saved! 🔥', "Awesome job completing today's target!");
      setNotes('');
      onLogged();
    } catch (err: any) {
      console.warn('[TaskDetailModal] CheckIn error:', err);
      AppDialog.error('Check-in Failed', err?.message || 'Please try again.');
    } finally {
      setIsLogging(false);
    }
  };

  const handleSendNudge = async () => {
    if (!task.canNudgeToday || isNudging) return;
    setIsNudging(true);

    try {
      const type = isCompletedToday ? 'high_five' : 'nudge';
      const receiverId = isAssignee ? task.creator_id : task.assignee_id;
      await TaskService.sendNudge(task.id, currentUserId, receiverId, type);

      AppDialog.success(
        type === 'high_five' ? 'High Five Sent! 🙌' : 'Nudge Sent! ⚡',
        `We let ${task.assignee?.first_name || 'your buddy'} know you are cheering them on!`
      );
      onNudged?.();
    } catch (err: any) {
      AppDialog.error('Nudge Failed', err?.message || 'Could not send nudge.');
    } finally {
      setIsNudging(false);
    }
  };


  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
            <Ionicons name="close" size={24} color={Colors.neutral.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {task.title}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Top Badge & Streak Card */}
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.hobbyTag}>
                <Text style={styles.hobbyTagText}>
                  {task.hobby?.name?.toUpperCase() || 'HABIT'}
                </Text>
              </View>
              <View style={styles.graceTag}>
                <Ionicons name="shield-checkmark" size={13} color="#F5F7FA" />
                <Text style={styles.graceTagText}>
                  {task.grace_days_remaining} Grace Day Available
                </Text>
              </View>
            </View>

            <Text style={styles.heroTitle}>{task.title}</Text>
            {task.description && (
              <Text style={styles.heroDesc}>{task.description}</Text>
            )}

            {/* Streak Counter Stat Row */}
            <View style={styles.statGrid}>
              <View style={styles.statBox}>
                <View style={styles.flameCircle}>
                  <Ionicons name="flame" size={24} color="#FF6B00" />
                </View>
                <Text style={styles.statNumber}>{task.current_streak}</Text>
                <Text style={styles.statLabel}>Current Streak</Text>
              </View>

              <View style={styles.statBox}>
                <View style={[styles.flameCircle, { backgroundColor: 'rgba(0, 148, 255, 0.15)' }]}>
                  <Ionicons name="trophy" size={20} color="#0094FF" />
                </View>
                <Text style={styles.statNumber}>{task.best_streak}</Text>
                <Text style={styles.statLabel}>Best Streak</Text>
              </View>

              <View style={styles.statBox}>
                <View style={[styles.flameCircle, { backgroundColor: 'rgba(34, 197, 94, 0.15)' }]}>
                  <Ionicons name="checkmark-done" size={20} color={Colors.brand.green} />
                </View>
                <Text style={styles.statNumber}>{task.total_completions}</Text>
                <Text style={styles.statLabel}>Total Days</Text>
              </View>
            </View>
          </View>

          {/* Today's Check-in Card (Assignee only) */}
          {isAssignee && (
            <View style={styles.card}>
              <Text style={styles.sectionHeader}>TODAY'S CHECK-IN</Text>

              {isCompletedToday ? (
                <View style={styles.completedBox}>
                  <Ionicons name="checkmark-circle" size={36} color={Colors.brand.green} />
                  <Text style={styles.completedTitle}>Completed for Today!</Text>
                  <Text style={styles.completedSubtext}>
                    Great consistency! Keep the momentum alive tomorrow.
                  </Text>
                  {task.todayLog?.notes && (
                    <Text style={styles.loggedNotes}>
                      "{task.todayLog.notes}"
                    </Text>
                  )}
                </View>
              ) : (
                <View>
                  <Text style={styles.targetReminder}>
                    Target:{' '}
                    {task.tracking_type === 'boolean'
                      ? 'Complete today session'
                      : `${task.target_value} ${unit}`}
                  </Text>

                  {task.tracking_type !== 'boolean' && (
                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>Value completed today:</Text>
                      <TextInput
                        style={styles.textInput}
                        value={customValue}
                        onChangeText={setCustomValue}
                        keyboardType="numeric"
                        placeholder={String(task.target_value)}
                        placeholderTextColor={Colors.neutral.gray500}
                      />
                    </View>
                  )}

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Notes / Reflection (optional):</Text>
                    <TextInput
                      style={[styles.textInput, { height: 60, textAlignVertical: 'top' }]}
                      value={notes}
                      onChangeText={setNotes}
                      placeholder="e.g. Practiced scales and arpeggios, felt much smoother!"
                      placeholderTextColor={Colors.neutral.gray500}
                      multiline
                    />
                  </View>

                  <TouchableOpacity
                    style={[styles.checkInBtn, isLogging && styles.btnDisabled]}
                    onPress={handleCheckIn}
                    disabled={isLogging}
                    activeOpacity={0.85}
                  >
                    {isLogging ? (
                      <ActivityIndicator color={Colors.neutral.white} />
                    ) : (
                      <>
                        <Ionicons name="checkmark-sharp" size={20} color={Colors.neutral.white} style={{ marginRight: 6 }} />
                        <Text style={styles.checkInBtnText}>Log Check-in</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* Partner Accountability Section */}
          {task.isPartnerTask && (
            <View style={styles.card}>
              <Text style={styles.sectionHeader}>ACCOUNTABILITY PARTNER</Text>
              <View style={styles.partnerRow}>
                <View style={styles.partnerAvatar}>
                  <Text style={styles.partnerInitial}>
                    {isAssignee
                      ? task.creator?.first_name?.[0]?.toUpperCase() || 'C'
                      : task.assignee?.first_name?.[0]?.toUpperCase() || 'A'}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.partnerName}>
                    {isAssignee
                      ? `Challenged by ${task.creator?.first_name || 'Hobbymate'}`
                      : `Challenged ${task.assignee?.first_name || 'Hobbymate'}`}
                  </Text>
                  <Text style={styles.partnerSubtitle}>
                    {isAssignee
                      ? 'Stay consistent to make them proud!'
                      : 'You are helping them build their hobby consistency.'}
                  </Text>
                </View>
              </View>

              {!isAssignee && (
                <TouchableOpacity
                  style={[
                    styles.nudgeActionBtn,
                    isCompletedToday ? styles.highFiveBtn : styles.cheerBtn,
                    (!task.canNudgeToday || isNudging) && styles.btnDisabled,
                  ]}
                  onPress={handleSendNudge}
                  disabled={!task.canNudgeToday || isNudging}
                  activeOpacity={0.85}
                >
                  {isNudging ? (
                    <ActivityIndicator color={Colors.neutral.white} />
                  ) : (
                    <>
                      <Ionicons
                        name={isCompletedToday ? 'hand-right' : 'flash'}
                        size={16}
                        color={Colors.neutral.white}
                        style={{ marginRight: 6 }}
                      />
                      <Text style={styles.nudgeBtnText}>
                        {!task.canNudgeToday
                          ? 'Nudged Today'
                          : isCompletedToday
                          ? 'Send High Five! 🙌'
                          : 'Send Nudge ⚡'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Recent History */}
          <View style={styles.card}>
            <Text style={styles.sectionHeader}>RECENT CHECK-INS</Text>
            {task.recentLogs && task.recentLogs.length > 0 ? (
              task.recentLogs.map((log) => (
                <View key={log.id} style={styles.historyRow}>
                  <View style={styles.historyLeft}>
                    <Ionicons name="checkmark-circle" size={18} color={Colors.brand.green} />
                    <Text style={styles.historyDate}>{log.log_date}</Text>
                  </View>
                  <Text style={styles.historyValue}>
                    {task.tracking_type === 'boolean'
                      ? 'Completed'
                      : `${log.completed_value} ${unit}`}
                  </Text>
                </View>
              ))
            ) : (
              <View style={styles.emptyHistoryBox}>
                <Ionicons name="calendar-outline" size={24} color={Colors.neutral.gray400} />
                <Text style={styles.emptyHistoryText}>
                  No check-ins yet. Log today's progress to start your history!
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#12141C',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[3],
    backgroundColor: '#12141C',
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
  },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    color: Colors.neutral.white,
    maxWidth: '70%',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing[4],
    paddingBottom: Spacing[10],
  },
  heroCard: {
    backgroundColor: '#12141C',
    borderRadius: Radii.xl,
    padding: Spacing[4],
    marginBottom: Spacing[4],
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing[2],
  },
  hobbyTag: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: Spacing[2.5],
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  hobbyTagText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#F5F7FA',
  },
  graceTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: Spacing[2.5],
    paddingVertical: 3,
    borderRadius: Radii.full,
    gap: 4,
  },
  graceTagText: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: '#F5F7FA',
  },
  heroTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.h4,
    color: Colors.neutral.white,
    marginVertical: 4,
  },
  heroDesc: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray400,
    marginBottom: Spacing[3],
  },
  statGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing[3],
    paddingTop: Spacing[3],
    borderTopWidth: 1,
    borderTopColor: '#1E2330',
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  flameCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 107, 0, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  statNumber: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    color: Colors.neutral.white,
  },
  statLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Colors.neutral.gray400,
    marginTop: 2,
  },
  card: {
    backgroundColor: '#12141C',
    borderRadius: Radii.xl,
    padding: Spacing[4],
    marginBottom: Spacing[4],
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  sectionHeader: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: Colors.neutral.gray400,
    letterSpacing: 0.8,
    marginBottom: Spacing[3],
  },
  completedBox: {
    alignItems: 'center',
    paddingVertical: Spacing[3],
  },
  completedTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: Colors.brand.green,
    marginTop: 8,
  },
  completedSubtext: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray400,
    marginTop: 2,
    textAlign: 'center',
  },
  loggedNotes: {
    fontFamily: FontFamily.regular,
    fontStyle: 'italic',
    fontSize: FontSize.sm,
    color: Colors.neutral.gray300,
    marginTop: Spacing[2],
    textAlign: 'center',
  },
  targetReminder: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.md,
    color: Colors.neutral.white,
    marginBottom: Spacing[3],
  },
  inputGroup: {
    marginBottom: Spacing[3],
  },
  inputLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Colors.neutral.gray400,
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing[3],
    paddingVertical: 10,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.md,
    color: Colors.neutral.white,
  },
  checkInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    borderRadius: Radii.lg,
    paddingVertical: 12,
    marginTop: Spacing[2],
  },
  checkInBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: '#F5F7FA',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  partnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing[3],
  },
  partnerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing[3],
  },
  partnerInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#F5F7FA',
  },
  partnerName: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: Colors.neutral.white,
  },
  partnerSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: Colors.neutral.gray400,
    marginTop: 2,
  },
  nudgeActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: Radii.lg,
  },
  cheerBtn: {
    backgroundColor: '#FF7A00',
  },
  highFiveBtn: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
  },
  nudgeBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: Colors.neutral.white,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
  },
  historyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  historyDate: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: Colors.neutral.white,
  },
  historyValue: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray400,
  },
  emptyHistoryBox: {
    alignItems: 'center',
    paddingVertical: Spacing[3],
  },
  emptyHistoryText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: Colors.neutral.gray500,
    marginTop: 6,
    textAlign: 'center',
  },
});
