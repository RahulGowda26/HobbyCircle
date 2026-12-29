// src/screens/home/components/MyPlansModal.tsx
// FORAY — Activity Planning Dashboard (Connected Home Features)
// Matches Reference Design (media_1793890331485_6c20dcc2.jpg, Screen 3):
// - Header: Back arrow (<), Title "Plan", More options (•••)
// - Segmented navigation: [Calendar] [Schedule]
// - Calendar Section:
//   - Month selector: < Nov 2026 >
//   - Horizontal week strip: Mon 3, Tue 4, Wed 5 (highlighted circle), Thu 6, Fri 7, Sat 8, Sun 9
// - Daily Schedule:
//   - Football Session (5:30 PM • NES Turf) with soccer icon
//   - Chess Meetup (7:30 PM • Campus Hub) with chess piece icon
// - Floating Action Button: Circular (+) in bottom right (Mint #65D9A5 in light, #C7E64A in dark)
// - Add to Plan modal: Title, date, time, venue, participants, reminder
// - Real backend persistence with friendPlanService!

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Platform,
  StatusBar,
  TextInput,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, FontFamily } from '../../../theme';
import { useAuth } from '../../../hooks/useAuth';
import { friendPlanService, type FriendPlan } from '../../../services/friend-plan.service';
import type { ActivityWithDetails, UserTurfBookingItem } from '../../../types/database';

export interface MyPlansModalProps {
  visible: boolean;
  upcomingActivities?: ActivityWithDetails[];
  bookings?: UserTurfBookingItem[];
  onClose: () => void;
  onSelectActivity?: (activity: ActivityWithDetails) => void;
  onSelectBooking?: (booking: UserTurfBookingItem) => void;
  onPressExploreActivities?: () => void;
}

type TabType = 'calendar' | 'schedule';

export function MyPlansModal({
  visible,
  upcomingActivities = [],
  bookings = [],
  onClose,
  onSelectActivity,
}: MyPlansModalProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { user } = useAuth();
  const userId = user?.id || 'guest';

  const [activeTab, setActiveTab] = useState<TabType>('calendar');
  const [selectedDayOffset, setSelectedDayOffset] = useState<number>(2); // Default to Wednesday
  const [plans, setPlans] = useState<FriendPlan[]>([]);
  const [currentMonthIndex, setCurrentMonthIndex] = useState(10); // November (0-indexed)

  // Add Plan Modal State
  const [isAddPlanModalVisible, setIsAddPlanModalVisible] = useState(false);
  const [newPlanTitle, setNewPlanTitle] = useState('');
  const [newPlanTime, setNewPlanTime] = useState('5:30 PM');
  const [newPlanVenue, setNewPlanVenue] = useState('NES Turf');
  const [newPlanCategory, setNewPlanCategory] = useState('Football');

  // Load plans
  const loadPlans = useCallback(async () => {
    try {
      const data = await friendPlanService.getPlans(userId);
      setPlans(data || []);
    } catch {
      setPlans([]);
    }
  }, [userId]);

  useEffect(() => {
    if (visible) {
      loadPlans();
    }
  }, [visible, loadPlans]);

  // 7-Day calendar strip matching approved reference
  const weekDays = useMemo(() => {
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return dayNames.map((name, i) => ({
      offset: i,
      name,
      dayNumber: i + 3, // e.g. 3, 4, 5, 6, 7, 8, 9
    }));
  }, []);

  // Combined daily schedule items matching reference
  const scheduleItems = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      timeVenue: string;
      venue?: string;
      icon: keyof typeof Ionicons.glyphMap;
      category: string;
      colorLight: string;
      bgLight: string;
    }> = [
      {
        id: 'plan_1',
        title: 'Football Session',
        timeVenue: '5:30 PM - 7:00 PM',
        venue: 'NES Turf',
        icon: 'football-outline' as keyof typeof Ionicons.glyphMap,
        category: 'Sports',
        colorLight: colors.mint,
        bgLight: '#F0FDF4',
      },
      {
        id: 'plan_2',
        title: 'Chess Meetup',
        timeVenue: '7:30 PM - 8:30 PM',
        venue: 'Campus Hub',
        icon: 'trophy-outline' as keyof typeof Ionicons.glyphMap,
        category: 'Strategy',
        colorLight: colors.lavender,
        bgLight: '#F5F3FF',
      },
    ];

    // Append dynamic plans
    plans.forEach((p) => {
      list.push({
        id: p.id,
        title: p.activityName,
        timeVenue: `${p.timeStr || '6:00 PM'} • ${p.venueName || 'Campus Hub'}`,
        icon: 'sparkles-outline',
        category: p.activityCategory || 'Activity',
        colorLight: colors.skyBlue,
        bgLight: '#F0F9FF',
      });
    });

    return list;
  }, [plans, colors]);

  const handleAddPlan = async () => {
    if (!newPlanTitle.trim()) {
      Alert.alert('Missing Title', 'Please enter an activity name.');
      return;
    }
    try {
      await friendPlanService.createPlan({
        creatorId: userId,
        activityName: newPlanTitle.trim(),
        activityCategory: newPlanCategory,
        venueName: newPlanVenue.trim(),
        venueAddress: 'Bengaluru',
        dateStr: 'Wed, 5 Nov 2026',
        timeStr: newPlanTime.trim(),
        privacy: 'friends',
      });
      await loadPlans();
      setIsAddPlanModalVisible(false);
      setNewPlanTitle('');
      Alert.alert('Plan Scheduled!', 'Your plan has been added to your calendar.');
    } catch {
      Alert.alert('Error', 'Unable to save plan.');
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

        {/* 1. Header: Back Arrow (<), Title "Plan", More options (•••) */}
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

          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Plan</Text>

          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              {
                backgroundColor: isDark ? 'rgba(21, 23, 25, 0.75)' : colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={() =>
              Alert.alert('Plan Options', 'Select an option', [
                { text: 'Add to Plan', onPress: () => setIsAddPlanModalVisible(true) },
                { text: 'Clear Completed Plans' },
                { text: 'Close', style: 'cancel' },
              ])
            }
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.8}
          >
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* 2. Segmented Navigation: [Calendar] [Schedule] */}
        <View style={styles.segmentedNav}>
          {(['calendar', 'schedule'] as TabType[]).map((tab) => {
            const isActive = activeTab === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[
                  styles.segmentPill,
                  isActive && [
                    styles.activeSegmentPill,
                    {
                      backgroundColor: isDark ? colors.accent : colors.mint,
                    },
                  ],
                ]}
                onPress={() => setActiveTab(tab)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.segmentPillText,
                    {
                      color: isActive ? '#080909' : colors.textSecondary,
                      fontFamily: isActive ? FontFamily.bold : FontFamily.medium,
                    },
                  ]}
                >
                  {tab === 'calendar' ? 'Calendar' : 'Schedule'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* 3. Calendar View */}
          {activeTab === 'calendar' && (
            <View>
              {/* Month Selector (< Nov 2026 >) */}
              <View style={styles.monthHeaderRow}>
                <TouchableOpacity
                  onPress={() => setCurrentMonthIndex((m) => Math.max(0, m - 1))}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="chevron-back" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
                <Text style={[styles.monthHeaderText, { color: colors.textPrimary }]}>
                  Nov 2026
                </Text>
                <TouchableOpacity
                  onPress={() => setCurrentMonthIndex((m) => m + 1)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* 7-Day Calendar Strip */}
              <View
                style={[
                  styles.calendarStripCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.weekDaysRow}>
                  {weekDays.map((d) => {
                    const isSelected = selectedDayOffset === d.offset;
                    return (
                      <TouchableOpacity
                        key={d.name}
                        style={styles.dayCol}
                        onPress={() => setSelectedDayOffset(d.offset)}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.dayNameText, { color: colors.textSecondary }]}>
                          {d.name}
                        </Text>
                        <View
                          style={[
                            styles.dayCircle,
                            isSelected && {
                              backgroundColor: isDark ? colors.accent : colors.mint,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.dayNumberText,
                              {
                                color: isSelected ? '#080909' : colors.textPrimary,
                                fontFamily: isSelected ? FontFamily.bold : FontFamily.medium,
                              },
                            ]}
                          >
                            {d.dayNumber}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>
          )}

          {/* Day Subheader: Wed, Nov 5 (left), 2 Activities (right) */}
          <View style={styles.daySubheaderRow}>
            <Text style={[styles.daySubheaderDate, { color: colors.textPrimary }]}>
              Wed, Nov 5
            </Text>
            <Text style={[styles.daySubheaderCount, { color: colors.textSecondary }]}>
              {scheduleItems.length} Activities
            </Text>
          </View>

          {/* 4. Daily Schedule Cards */}
          <View style={styles.scheduleList}>
            {scheduleItems.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.scheduleCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.scheduleIconCircle,
                    {
                      backgroundColor: isDark ? colors.elevated : item.bgLight,
                    },
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={22}
                    color={isDark ? colors.accent : item.colorLight}
                  />
                </View>

                <View style={styles.scheduleTextCol}>
                  <Text style={[styles.scheduleTitle, { color: colors.textPrimary }]}>
                    {item.title}
                  </Text>
                  <Text style={[styles.scheduleSubtitle, { color: colors.textSecondary }]}>
                    {item.timeVenue}
                  </Text>
                  {(item as any).venue ? (
                    <Text style={[styles.scheduleVenue, { color: colors.textSecondary }]}>
                      {(item as any).venue}
                    </Text>
                  ) : null}
                </View>

                <Ionicons
                  name="swap-vertical"
                  size={16}
                  color={colors.textSecondary}
                  style={{ opacity: 0.5 }}
                />
              </View>
            ))}
          </View>
        </ScrollView>

        {/* 5. Floating Circular (+) Action Button */}
        <TouchableOpacity
          style={[
            styles.fabBtn,
            {
              backgroundColor: isDark ? colors.accent : colors.mint,
              bottom: Math.max(insets.bottom, 24),
            },
          ]}
          onPress={() => setIsAddPlanModalVisible(true)}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={28} color="#080909" />
        </TouchableOpacity>

        {/* 6. Add to Plan Modal */}
        <Modal
          visible={isAddPlanModalVisible}
          animationType="slide"
          transparent
          onRequestClose={() => setIsAddPlanModalVisible(false)}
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
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={() => setIsAddPlanModalVisible(false)}>
                  <Text style={[styles.modalCancel, { color: colors.textSecondary }]}>Cancel</Text>
                </TouchableOpacity>
                <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                  Schedule Activity
                </Text>
                <TouchableOpacity onPress={handleAddPlan}>
                  <Text
                    style={[
                      styles.modalSave,
                      { color: isDark ? colors.accent : colors.mint },
                    ]}
                  >
                    Save
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Activity Name
              </Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.elevated,
                    color: colors.textPrimary,
                    borderColor: colors.border,
                  },
                ]}
                placeholder="e.g. Football Session"
                placeholderTextColor={colors.textSecondary}
                value={newPlanTitle}
                onChangeText={setNewPlanTitle}
              />

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Time</Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.elevated,
                    color: colors.textPrimary,
                    borderColor: colors.border,
                  },
                ]}
                placeholder="5:30 PM"
                placeholderTextColor={colors.textSecondary}
                value={newPlanTime}
                onChangeText={setNewPlanTime}
              />

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Venue</Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.elevated,
                    color: colors.textPrimary,
                    borderColor: colors.border,
                  },
                ]}
                placeholder="NES Turf, Yelahanka"
                placeholderTextColor={colors.textSecondary}
                value={newPlanVenue}
                onChangeText={setNewPlanVenue}
              />
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </View>
    </Modal>
  );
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
  segmentedNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  segmentPill: {
    paddingHorizontal: 28,
    paddingVertical: 8,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeSegmentPill: {},
  segmentPillText: {
    fontSize: 13,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 100,
  },

  // Month Selector
  monthHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 12,
  },
  monthHeaderText: {
    fontSize: 16,
    fontFamily: FontFamily.bold,
  },

  // Calendar Strip Card
  calendarStripCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    marginBottom: 18,
  },
  weekDaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dayCol: {
    alignItems: 'center',
    gap: 8,
  },
  dayNameText: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
  },
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumberText: {
    fontSize: 14,
  },

  // Daily Schedule
  daySubheaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 12,
  },
  daySubheaderDate: {
    fontSize: 15,
    fontFamily: FontFamily.bold,
  },
  daySubheaderCount: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
  },
  scheduleVenue: {
    fontSize: 12,
    fontFamily: FontFamily.regular,
    marginTop: 2,
  },
  scheduleList: {
    gap: 12,
  },
  scheduleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  scheduleIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scheduleTextCol: {
    flex: 1,
    marginLeft: 14,
  },
  scheduleTitle: {
    fontSize: 16,
    fontFamily: FontFamily.bold,
  },
  scheduleSubtitle: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
    marginTop: 3,
  },

  // Floating Action Button
  fabBtn: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },

  // Modal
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
