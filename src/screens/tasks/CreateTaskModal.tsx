// CreateTaskModal — Streamlined creation modal for Personal Habits & Peer Challenges

import React, { useState, useEffect } from 'react';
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
import type { HobbyRow, ProfileRow } from '../../types/database';

import type { TaskTrackingType, TaskRecurrenceType, CreateTaskInput } from '../../types/task';
import { TaskService } from '../../services/task.service';
import { ConnectionService } from '../../services/connection.service';

interface CreateTaskModalProps {
  visible: boolean;
  hobbies: HobbyRow[];
  currentUserId: string;
  onClose: () => void;
  onCreated: () => void;
}

const TRACKING_MODES: { type: TaskTrackingType; label: string; icon: keyof typeof Ionicons.glyphMap; desc: string }[] = [
  { type: 'boolean', label: 'Checkbox', icon: 'checkmark-circle-outline', desc: 'Simple Yes / No' },
  { type: 'numeric', label: 'Counter', icon: 'calculator-outline', desc: 'Reps, sets, or pages' },
  { type: 'duration', label: 'Timer', icon: 'stopwatch-outline', desc: 'Minutes spent' },
];

const RECURRENCE_OPTIONS: { type: TaskRecurrenceType; label: string; subtitle: string }[] = [
  { type: 'daily', label: 'Every Day', subtitle: 'Build daily consistency' },
  { type: 'frequency_per_week', label: '3x / Week', subtitle: 'Flexible days' },
  { type: 'weekly_days', label: 'Weekdays', subtitle: 'Monday to Friday' },
  { type: 'one_off', label: 'Target Goal', subtitle: 'One-off milestone' },
];

const QUICK_SUGGESTIONS = [
  'Practice 30 minutes',
  'Complete 50 reps',
  'Daily 20 min session',
  'Read 10 pages',
  'Drill fundamentals',
];

export function CreateTaskModal({
  visible,
  hobbies,
  currentUserId,
  onClose,
  onCreated,
}: CreateTaskModalProps) {
  const [isChallengeMode, setIsChallengeMode] = useState(false);
  const [selectedBuddy, setSelectedBuddy] = useState<ProfileRow | null>(null);
  const [connectedBuddies, setConnectedBuddies] = useState<ProfileRow[]>([]);
  const [loadingBuddies, setLoadingBuddies] = useState(false);

  const [selectedHobbyId, setSelectedHobbyId] = useState<string | null>(
    hobbies.length > 0 ? hobbies[0].id : null
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [trackingType, setTrackingType] = useState<TaskTrackingType>('boolean');
  const [targetValue, setTargetValue] = useState('1');
  const [unit, setUnit] = useState('');
  const [recurrenceType, setRecurrenceType] = useState<TaskRecurrenceType>('daily');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load connected buddies when challenge mode is toggled
  useEffect(() => {
    if (visible && isChallengeMode && currentUserId) {
      setLoadingBuddies(true);
      ConnectionService.getAcceptedConnections(currentUserId)
        .then((buddies) => {
          setConnectedBuddies(buddies);
          if (buddies.length > 0 && !selectedBuddy) {
            setSelectedBuddy(buddies[0]);
          }
        })
        .catch((err) => console.warn('[CreateTaskModal] getAcceptedConnections error:', err))
        .finally(() => setLoadingBuddies(false));
    }
  }, [visible, isChallengeMode, currentUserId]);

  const handleCreate = async () => {
    if (!title.trim()) {
      AppDialog.warning('Missing Title', 'Please enter a name or goal for this task.');
      return;
    }

    if (isChallengeMode && !selectedBuddy) {
      AppDialog.warning('Choose a Buddy', 'Please select a connected friend to challenge.');
      return;
    }

    setIsSubmitting(true);

    try {
      const numTarget = parseFloat(targetValue) || 1;
      const input: CreateTaskInput = {
        title: title.trim(),
        description: description.trim() || undefined,
        hobby_id: selectedHobbyId,
        tracking_type: trackingType,
        target_value: trackingType === 'boolean' ? 1 : numTarget,
        unit: trackingType === 'duration' ? 'mins' : trackingType === 'numeric' ? unit || 'units' : undefined,
        recurrence_type: recurrenceType,
        recurrence_days: recurrenceType === 'weekly_days' ? ['mon', 'tue', 'wed', 'thu', 'fri'] : undefined,
        frequency_target: recurrenceType === 'frequency_per_week' ? 3 : undefined,
        assignee_id: isChallengeMode && selectedBuddy ? selectedBuddy.id : currentUserId,
      };

      await TaskService.createTask(currentUserId, input);

      AppDialog.success(
        isChallengeMode ? 'Challenge Sent! 🎯' : 'Habit Created! 🔥',
        isChallengeMode
          ? `We sent the challenge to ${selectedBuddy?.first_name || 'your buddy'}.`
          : 'Your daily habit is now active. Time to build your streak!'
      );

      // Reset form
      setTitle('');
      setDescription('');
      setIsChallengeMode(false);
      onCreated();
      onClose();
    } catch (err: any) {
      console.warn('[CreateTaskModal] Create error:', err);
      AppDialog.error('Could Not Create Task', err?.message || 'Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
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
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {isChallengeMode ? 'Challenge a Buddy' : 'Set a Habit'}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Mode Switcher */}
          <View style={styles.modeSwitcherContainer}>
            <TouchableOpacity
              style={[styles.modeBtn, !isChallengeMode && styles.modeBtnActive]}
              onPress={() => setIsChallengeMode(false)}
              activeOpacity={0.8}
            >
              <Ionicons
                name="person-outline"
                size={16}
                color={!isChallengeMode ? '#F5F7FA' : '#94A3B8'}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.modeBtnText, !isChallengeMode && styles.modeBtnTextActive]}>
                For Myself
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modeBtn, isChallengeMode && styles.modeBtnActive]}
              onPress={() => setIsChallengeMode(true)}
              activeOpacity={0.8}
            >
              <Ionicons
                name="people-outline"
                size={16}
                color={isChallengeMode ? '#F5F7FA' : '#94A3B8'}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.modeBtnText, isChallengeMode && styles.modeBtnTextActive]}>
                Challenge a Buddy
              </Text>
            </TouchableOpacity>
          </View>

          {/* Buddy Picker (if Challenge Mode) */}
          {isChallengeMode && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>CHOOSE ACCOUNTABILITY PARTNER</Text>
              {loadingBuddies ? (
                <ActivityIndicator size="small" color="#F5F7FA" style={{ marginVertical: 12 }} />
              ) : connectedBuddies.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.buddyScroll}>
                  {connectedBuddies.map((buddy) => {
                    const isSelected = selectedBuddy?.id === buddy.id;
                    return (
                      <TouchableOpacity
                        key={buddy.id}
                        style={[styles.buddyCard, isSelected && styles.buddyCardSelected]}
                        onPress={() => setSelectedBuddy(buddy)}
                        activeOpacity={0.8}
                      >
                        <View style={[styles.buddyAvatar, isSelected && styles.buddyAvatarSelected]}>
                          <Text style={[styles.buddyInitial, isSelected && styles.buddyInitialSelected]}>
                            {buddy.first_name ? buddy.first_name[0].toUpperCase() : 'U'}
                          </Text>
                        </View>
                        <Text style={[styles.buddyName, isSelected && styles.buddyNameSelected]} numberOfLines={1}>
                          {buddy.first_name || 'Friend'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              ) : (
                <View style={styles.emptyBuddiesBox}>
                  <Ionicons name="people-outline" size={24} color="#64748B" />
                  <Text style={styles.emptyBuddiesText}>
                    You can challenge friends once you connect with them on HobbiCircle!
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Hobby Chips */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>SELECT HOBBY</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hobbyScroll}>
              {hobbies.map((h) => {
                const isSelected = selectedHobbyId === h.id;
                return (
                  <TouchableOpacity
                    key={h.id}
                    style={[styles.hobbyChip, isSelected && styles.hobbyChipSelected]}
                    onPress={() => setSelectedHobbyId(h.id)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.hobbyChipText, isSelected && styles.hobbyChipTextSelected]}>
                      {h.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Title & Quick Suggestions */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>TASK TITLE / GOAL</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. 30 min tennis footwork drills"
              placeholderTextColor="#64748B"
              value={title}
              onChangeText={setTitle}
            />

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.suggestionScroll}>
              {QUICK_SUGGESTIONS.map((sug, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.suggestionChip}
                  onPress={() => setTitle(sug)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.suggestionChipText}>+ {sug}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Tracking Mode */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>HOW TO TRACK</Text>
            <View style={styles.trackingRow}>
              {TRACKING_MODES.map((m) => {
                const isSelected = trackingType === m.type;
                return (
                  <TouchableOpacity
                    key={m.type}
                    style={[styles.trackingCard, isSelected && styles.trackingCardSelected]}
                    onPress={() => {
                      setTrackingType(m.type);
                      if (m.type === 'duration') {
                        setTargetValue('30');
                        setUnit('mins');
                      } else if (m.type === 'numeric') {
                        setTargetValue('50');
                        setUnit('reps');
                      } else {
                        setTargetValue('1');
                        setUnit('');
                      }
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={m.icon}
                      size={22}
                      color={isSelected ? '#F5F7FA' : '#94A3B8'}
                    />
                    <Text style={[styles.trackingLabel, isSelected && styles.trackingLabelSelected]}>
                      {m.label}
                    </Text>
                    <Text style={styles.trackingDesc}>{m.desc}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Target Value Input (If Numeric or Duration) */}
          {trackingType !== 'boolean' && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>
                {trackingType === 'duration' ? 'MINUTES PER SESSION' : 'DAILY TARGET COUNT'}
              </Text>
              <View style={styles.targetRow}>
                <TextInput
                  style={[styles.textInput, { flex: 1, marginRight: Spacing[2] }]}
                  keyboardType="numeric"
                  value={targetValue}
                  onChangeText={setTargetValue}
                  placeholder="e.g. 30"
                  placeholderTextColor="#64748B"
                />
                <TextInput
                  style={[styles.textInput, { width: 100 }]}
                  value={unit}
                  onChangeText={setUnit}
                  placeholder="units"
                  placeholderTextColor="#64748B"
                />
              </View>
            </View>
          )}

          {/* Recurrence Cadence */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>CADENCE & SCHEDULE</Text>
            <View style={styles.recurrenceGrid}>
              {RECURRENCE_OPTIONS.map((rec) => {
                const isSelected = recurrenceType === rec.type;
                return (
                  <TouchableOpacity
                    key={rec.type}
                    style={[styles.recurrenceCard, isSelected && styles.recurrenceCardSelected]}
                    onPress={() => setRecurrenceType(rec.type)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.recurrenceLabel, isSelected && styles.recurrenceLabelSelected]}>
                      {rec.label}
                    </Text>
                    <Text style={styles.recurrenceSubtitle}>{rec.subtitle}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>

        {/* Bottom CTA */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.submitBtn, isSubmitting && styles.submitBtnDisabled]}
            onPress={handleCreate}
            disabled={isSubmitting}
            activeOpacity={0.85}
          >
            {isSubmitting ? (
              <ActivityIndicator color={Colors.neutral.white} />
            ) : (
              <Text style={styles.submitBtnText}>
                {isChallengeMode ? 'Send Challenge' : 'Create Daily Habit'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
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
    color: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing[4],
    paddingBottom: Spacing[10],
  },
  modeSwitcherContainer: {
    flexDirection: 'row',
    backgroundColor: '#12141C',
    borderRadius: Radii.full,
    padding: 3,
    marginBottom: Spacing[4],
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: Radii.full,
  },
  modeBtnActive: {
    backgroundColor: '#1E2330',
    ...Shadows.sm,
  },
  modeBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: '#94A3B8',
  },
  modeBtnTextActive: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },
  section: {
    marginBottom: Spacing[5],
  },
  sectionLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#94A3B8',
    letterSpacing: 0.8,
    marginBottom: Spacing[2],
  },
  hobbyScroll: {
    flexDirection: 'row',
  },
  hobbyChip: {
    paddingHorizontal: Spacing[3.5],
    paddingVertical: Spacing[2],
    borderRadius: Radii.full,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    marginRight: Spacing[2],
  },
  hobbyChipSelected: {
    backgroundColor: '#252A33',
    borderColor: '#303A49',
  },
  hobbyChipText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: '#94A3B8',
  },
  hobbyChipTextSelected: {
    color: '#F5F7FA',
    fontFamily: FontFamily.bold,
  },
  textInput: {
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing[3.5],
    paddingVertical: 12,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.md,
    color: '#FFFFFF',
  },
  suggestionScroll: {
    marginTop: Spacing[2],
  },
  suggestionChip: {
    backgroundColor: '#12141C',
    paddingHorizontal: Spacing[3],
    paddingVertical: 6,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: '#1E2330',
    marginRight: Spacing[2],
  },
  suggestionChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#F5F7FA',
  },
  trackingRow: {
    flexDirection: 'row',
    gap: Spacing[2],
  },
  trackingCard: {
    flex: 1,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: Radii.lg,
    padding: Spacing[3],
    alignItems: 'center',
  },
  trackingCardSelected: {
    borderColor: '#303A49',
    backgroundColor: '#252A33',
  },
  trackingLabel: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
    marginTop: 6,
  },
  trackingLabelSelected: {
    color: '#F5F7FA',
  },
  trackingDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
    textAlign: 'center',
  },
  targetRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recurrenceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing[2],
  },
  recurrenceCard: {
    width: '48%',
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: Radii.lg,
    padding: Spacing[3],
  },
  recurrenceCardSelected: {
    borderColor: '#303A49',
    backgroundColor: '#252A33',
  },
  recurrenceLabel: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
  },
  recurrenceLabelSelected: {
    color: '#F5F7FA',
  },
  recurrenceSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 10.5,
    color: '#94A3B8',
    marginTop: 2,
  },
  buddyScroll: {
    flexDirection: 'row',
    paddingVertical: 4,
  },
  buddyCard: {
    alignItems: 'center',
    marginRight: Spacing[3],
    padding: Spacing[2],
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: 'transparent',
    width: 76,
  },
  buddyCardSelected: {
    borderColor: '#303A49',
    backgroundColor: '#252A33',
  },
  buddyAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  buddyAvatarSelected: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
  },
  buddyInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  buddyInitialSelected: {
    color: '#FFFFFF',
  },
  buddyName: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
  },
  buddyNameSelected: {
    color: '#F5F7FA',
    fontFamily: FontFamily.bold,
  },
  emptyBuddiesBox: {
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: Radii.lg,
    padding: Spacing[4],
    alignItems: 'center',
  },
  emptyBuddiesText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 6,
  },
  footer: {
    padding: Spacing[4],
    backgroundColor: '#12141C',
    borderTopWidth: 1,
    borderTopColor: '#1E2330',
  },
  submitBtn: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    borderRadius: Radii.lg,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.sm,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: '#F5F7FA',
  },
});
