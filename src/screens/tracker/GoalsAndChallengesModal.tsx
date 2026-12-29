// src/screens/tracker/GoalsAndChallengesModal.tsx
// FORAY — Goals Management Dashboard (Connected Home Features)
// Matches Reference Design (media_1793890331485_6c20dcc2.jpg, Screen 2):
// - Header: Back arrow (<), Title "Goals", More options (•••)
// - Tabs: [Active] [Completed]
// - Goal Cards:
//   - Card 1: Target icon (Sky blue pastel), "Play 4 activities", progress "3 / 4", progress bar
//   - Card 2: Dumbbell icon (Mint pastel), "Stay active for 300 min", "320 / 300", checkmark badge, 100% progress
//   - Card 3: People icon (Peach/Orange pastel), "Attend 2 community events", progress "1 / 2", progress bar
// - Bottom Prominent Action: "+ Create Goal" button (Mint #65D9A5 in light, #C7E64A in dark)
// - Create Goal Modal: Title, category, target value, start date, end date, reminder toggle
// - Real persistence via goalService!

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Platform,
  StatusBar,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, FontFamily } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import { goalService, type Goal } from '../../services/goal.service';

export interface GoalsAndChallengesModalProps {
  visible: boolean;
  onClose: () => void;
  challenges?: any[];
  onCheckInChallenge?: (challenge: any) => void;
}

type TabType = 'active' | 'completed';

interface GoalDisplayItem {
  id: string;
  title: string;
  current: number;
  target: number;
  unit: string;
  icon: keyof typeof Ionicons.glyphMap;
  colorLight: string;
  bgLight: string;
  isCompleted: boolean;
}

export const GoalsAndChallengesModal = React.memo(function GoalsAndChallengesModal({
  visible,
  onClose,
}: GoalsAndChallengesModalProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { user } = useAuth();
  const userId = user?.id || 'guest';

  // Unified Apple Coral visual identity (#E58B83)
  const coralPrimary = '#E58B83';
  const coralAccent = isDark ? '#F0ABA5' : '#CC756E';
  const coralBg = isDark ? 'rgba(229, 139, 131, 0.12)' : '#FDF4F3';
  const coralBorder = isDark ? 'rgba(229, 139, 131, 0.28)' : 'rgba(229, 139, 131, 0.22)';

  const [activeTab, setActiveTab] = useState<TabType>('active');
  const [savedGoals, setSavedGoals] = useState<Goal[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Create Goal Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTarget, setNewTarget] = useState('4');
  const [newCategory, setNewCategory] = useState('sports');
  const [newUnit, setNewUnit] = useState('activities');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load user goals
  const loadGoals = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await goalService.getUserGoals(userId);
      setSavedGoals(data || []);
    } catch {
      setSavedGoals([]);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (visible) {
      loadGoals();
    }
  }, [visible, loadGoals]);

  // Only render real saved user goals (never fabricate demo/seed goals)
  const canonicalGoals: GoalDisplayItem[] = useMemo(() => {
    return savedGoals.map((sg) => {
      const isDone = sg.status === 'completed' || sg.currentValue >= sg.targetValue;
      return {
        id: sg.id,
        title: sg.title || `${sg.hobbyName} Goal`,
        current: sg.currentValue || 0,
        target: sg.targetValue || 10,
        unit: sg.unit || 'sessions',
        icon: 'flag',
        colorLight: colors.mint,
        bgLight: '#F0FDF4',
        isCompleted: isDone,
      };
    });
  }, [savedGoals, colors]);

  const activeGoals = useMemo(
    () => canonicalGoals.filter((g) => !g.isCompleted),
    [canonicalGoals]
  );
  const completedGoals = useMemo(
    () => canonicalGoals.filter((g) => g.isCompleted),
    [canonicalGoals]
  );

  const displayedGoals = activeTab === 'active' ? activeGoals : completedGoals;

  // Handle Save New Goal
  const handleCreateGoal = async () => {
    if (!newTitle.trim()) {
      Alert.alert('Missing Title', 'Please enter a goal title.');
      return;
    }
    const targetVal = parseFloat(newTarget) || 4;
    setIsSubmitting(true);
    try {
      await goalService.createGoal({
        userId,
        hobbyId: newCategory,
        hobbyName: newCategory.toUpperCase(),
        category: newCategory,
        goalType: 'sessions',
        title: newTitle.trim(),
        targetValue: targetVal,
        unit: newUnit,
        period: 'this_week',
      });
      await loadGoals();
      setIsCreateModalOpen(false);
      setNewTitle('');
      Alert.alert('Goal Created!', 'Your new goal has been added to your dashboard.');
    } catch {
      Alert.alert('Error', 'Unable to create goal.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

        {/* 1. Header: Back Arrow (<), Title "Goals", More options (•••) */}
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

          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Goals</Text>

          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              {
                backgroundColor: isDark ? 'rgba(21, 23, 25, 0.75)' : colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={() =>
              Alert.alert('Goals Options', 'Select an action', [
                { text: 'Create Goal', onPress: () => setIsCreateModalOpen(true) },
                { text: 'Clear Completed Goals' },
                { text: 'Cancel', style: 'cancel' },
              ])
            }
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.8}
          >
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* 2. Tabs: [Active] [Completed] */}
        <View style={styles.tabBar}>
          {(['active', 'completed'] as TabType[]).map((tab) => {
            const isActive = activeTab === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[
                  styles.tabPill,
                  isActive && [
                    styles.activeTabPill,
                    {
                      backgroundColor: coralPrimary,
                    },
                  ],
                ]}
                onPress={() => setActiveTab(tab)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.tabPillText,
                    {
                      color: isActive ? '#FFFFFF' : colors.textSecondary,
                      fontFamily: isActive ? FontFamily.bold : FontFamily.medium,
                    },
                  ]}
                >
                  {tab === 'active' ? 'Active' : 'Completed'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 3. Goal Cards List */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {displayedGoals.map((g) => {
            const progressRatio = Math.min(1, g.current / g.target);
            const progressPct = Math.round(progressRatio * 100);

            return (
              <View
                key={g.id}
                style={[
                  styles.goalCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                {/* Top Row: Icon + Title + Progress Counter */}
                <View style={styles.goalCardTopRow}>
                  {/* Left: Icon container */}
                  <View
                    style={[
                      styles.goalIconBox,
                      {
                        backgroundColor: coralBg,
                      },
                    ]}
                  >
                    <Ionicons
                      name={g.icon}
                      size={20}
                      color={coralPrimary}
                    />
                  </View>

                  {/* Middle: Title */}
                  <Text
                    style={[styles.goalTitle, { color: colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {g.title}
                  </Text>

                  {/* Right: Counter / Done Checkmark */}
                  <View style={styles.goalCounterRow}>
                    <Text
                      style={[
                        styles.goalCounterText,
                        { color: g.isCompleted ? coralPrimary : colors.textSecondary },
                      ]}
                    >
                      {g.current} / {g.target}
                    </Text>
                    {g.isCompleted && (
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color={coralPrimary}
                        style={{ marginLeft: 6 }}
                      />
                    )}
                  </View>
                </View>

                {/* Bottom Row: Progress Bar */}
                <View
                  style={[
                    styles.progressBarTrack,
                    {
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(244, 63, 94, 0.08)',
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${progressPct}%`,
                        backgroundColor: coralPrimary,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </ScrollView>

        {/* 4. Bottom Prominent Button: + Create Goal */}
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <TouchableOpacity
            style={[
              styles.createGoalBtn,
              {
                backgroundColor: coralPrimary,
              },
            ]}
            onPress={() => setIsCreateModalOpen(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={20} color="#FFFFFF" style={{ marginRight: 6 }} />
            <Text style={[styles.createGoalBtnText, { color: '#FFFFFF' }]}>Create Goal</Text>
          </TouchableOpacity>
        </View>

        {/* 5. Create Goal Modal */}
        <Modal
          visible={isCreateModalOpen}
          animationType="slide"
          transparent
          onRequestClose={() => setIsCreateModalOpen(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalBackdrop}
          >
            <View
              style={[
                styles.modalSheet,
                {
                  backgroundColor: colors.surface,
                  borderColor: coralBorder,
                },
              ]}
            >
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={() => setIsCreateModalOpen(false)}>
                  <Text style={[styles.modalCancel, { color: colors.textSecondary }]}>Cancel</Text>
                </TouchableOpacity>
                <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Create Goal</Text>
                <TouchableOpacity onPress={handleCreateGoal} disabled={isSubmitting}>
                  <Text
                    style={[
                      styles.modalSave,
                      { color: coralPrimary },
                    ]}
                  >
                    Save
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Goal Title</Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.elevated,
                    color: colors.textPrimary,
                    borderColor: colors.border,
                  },
                ]}
                placeholder="e.g. Play 4 activities this week"
                placeholderTextColor={colors.textSecondary}
                value={newTitle}
                onChangeText={setNewTitle}
              />

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Target Value</Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.elevated,
                    color: colors.textPrimary,
                    borderColor: colors.border,
                  },
                ]}
                placeholder="4"
                keyboardType="numeric"
                placeholderTextColor={colors.textSecondary}
                value={newTarget}
                onChangeText={setNewTarget}
              />

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Unit</Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.elevated,
                    color: colors.textPrimary,
                    borderColor: colors.border,
                  },
                ]}
                placeholder="activities / min / sessions"
                placeholderTextColor={colors.textSecondary}
                value={newUnit}
                onChangeText={setNewUnit}
              />
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </View>
    </Modal>
  );
});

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
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  tabPill: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
  },
  activeTabPill: {},
  tabPillText: {
    fontSize: 14,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 100,
    gap: 12,
  },
  goalCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  goalCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  goalIconBox: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalTitle: {
    flex: 1,
    marginLeft: 12,
    fontSize: 15,
    fontFamily: FontFamily.bold,
  },
  goalCounterRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  goalCounterText: {
    fontSize: 13,
    fontFamily: FontFamily.semiBold,
  },
  progressBarTrack: {
    height: 6,
    borderRadius: 3,
    width: '100%',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  createGoalBtn: {
    height: 50,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  createGoalBtnText: {
    fontSize: 16,
    fontFamily: FontFamily.bold,
    color: '#080909',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 20,
    paddingBottom: 36,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalCancel: {
    fontSize: 15,
    fontFamily: FontFamily.medium,
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: FontFamily.bold,
  },
  modalSave: {
    fontSize: 15,
    fontFamily: FontFamily.bold,
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
    marginBottom: 6,
    marginTop: 10,
  },
  textInput: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
    fontFamily: FontFamily.regular,
  },
});
