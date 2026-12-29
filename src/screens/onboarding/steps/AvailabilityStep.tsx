// AvailabilityStep (Step 5) — "When are you usually free?"
// FORAY dark design: Compact day cards, non-overlapping bottom action,
// toggle-all for days, select all / clear all shortcuts, live slot counter badge.

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import { OnboardingBottomAction } from '../../../components/ui/OnboardingBottomAction';
import { InlineErrorState } from '../../../components/ui/InlineErrorState';
import {
  DAYS_OF_WEEK,
  TIME_PERIODS,
  AVAILABILITY_PRESETS,
} from '../../../types/onboarding';
import type { TimePeriod } from '../../../types/database';

interface AvailabilityStepProps {
  initialSlots: { day_of_week: number; time_period: TimePeriod }[];
  onSave: (slots: { day_of_week: number; time_period: TimePeriod }[]) => Promise<void>;
  onSkip?: () => Promise<void>;
  isLoading: boolean;
}

export function AvailabilityStep({
  initialSlots,
  onSave,
  onSkip,
  isLoading,
}: AvailabilityStepProps) {
  // Set of keys formatted as `${dayIndex}_${period}`
  const [selectedSlots, setSelectedSlots] = useState<Set<string>>(() => {
    const set = new Set<string>();
    initialSlots.forEach((s) => set.add(`${s.day_of_week}_${s.time_period}`));
    return set;
  });

  const [error, setError] = useState<string | null>(null);

  const toggleSlot = (dayIndex: number, period: TimePeriod) => {
    setError(null);
    const key = `${dayIndex}_${period}`;
    setSelectedSlots((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const selectEntireDay = (dayIndex: number) => {
    setError(null);
    const keys = TIME_PERIODS.map((p) => `${dayIndex}_${p.id}`);
    const allSelected = keys.every((k) => selectedSlots.has(k));

    setSelectedSlots((prev) => {
      const next = new Set(prev);
      keys.forEach((k) => {
        if (allSelected) {
          next.delete(k);
        } else {
          next.add(k);
        }
      });
      return next;
    });
  };

  const handleSelectAll = () => {
    setError(null);
    const next = new Set<string>();
    DAYS_OF_WEEK.forEach((day) => {
      TIME_PERIODS.forEach((period) => {
        next.add(`${day.dayIndex}_${period.id}`);
      });
    });
    setSelectedSlots(next);
  };

  const handleClearAll = () => {
    setError(null);
    setSelectedSlots(new Set<string>());
  };

  const applyPreset = (presetSlots: { day_of_week: number; time_period: TimePeriod }[]) => {
    setError(null);
    const set = new Set<string>();
    presetSlots.forEach((s) => set.add(`${s.day_of_week}_${s.time_period}`));
    setSelectedSlots(set);
  };

  // Summary statistics
  const summaryText = useMemo(() => {
    if (selectedSlots.size === 0) return 'No slots selected (Flexible)';
    const uniqueDays = new Set(Array.from(selectedSlots).map((s) => s.split('_')[0]));
    return `${selectedSlots.size} active slot${selectedSlots.size === 1 ? '' : 's'} across ${uniqueDays.size} day${uniqueDays.size === 1 ? '' : 's'}`;
  }, [selectedSlots]);

  const handleContinue = async () => {
    const slots: { day_of_week: number; time_period: TimePeriod }[] = [];
    selectedSlots.forEach((key) => {
      const [dayStr, period] = key.split('_');
      slots.push({
        day_of_week: parseInt(dayStr, 10),
        time_period: period as TimePeriod,
      });
    });

    try {
      await onSave(slots);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save availability. Please try again.');
    }
  };

  const handleSkipAction = async () => {
    if (onSkip) {
      await onSkip();
    } else {
      await onSave([]);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerArea}>
          <Text style={styles.title} accessibilityRole="header">
            When are you usually free?
          </Text>
          <Text style={styles.subtitle}>
            Choose the times when you'd be available for activities.
          </Text>
        </View>

        <InlineErrorState error={error} onRetry={handleContinue} />

        {/* Global Controls & Summary Bar */}
        <View style={styles.statusBar}>
          <View style={styles.summaryBadge}>
            <Ionicons name="calendar-outline" size={14} color="#FFFFFF" />
            <Text style={styles.summaryBadgeText}>{summaryText}</Text>
          </View>

          <View style={styles.globalActionsRow}>
            <TouchableOpacity onPress={handleSelectAll} style={styles.actionLink} activeOpacity={0.7}>
              <Text style={styles.actionLinkText}>Select All</Text>
            </TouchableOpacity>
            <Text style={styles.actionDivider}>•</Text>
            <TouchableOpacity onPress={handleClearAll} style={styles.actionLink} activeOpacity={0.7}>
              <Text style={styles.actionLinkText}>Clear All</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Presets */}
        <View style={styles.presetsSection}>
          <Text style={styles.sectionHeading}>QUICK PRESETS</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.presetsScroll}
          >
            {AVAILABILITY_PRESETS.map((preset) => (
              <TouchableOpacity
                key={preset.id}
                style={styles.presetCard}
                onPress={() => applyPreset(preset.generateSlots())}
                activeOpacity={0.7}
              >
                <Text style={styles.presetIcon}>{preset.icon}</Text>
                <Text style={styles.presetLabel}>{preset.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* 7 Days Matrix */}
        <View style={styles.daysMatrix}>
          <Text style={styles.sectionHeading}>WEEKLY SCHEDULE</Text>

          {DAYS_OF_WEEK.map((day) => {
            const keys = TIME_PERIODS.map((p) => `${day.dayIndex}_${p.id}`);
            const daySelectedCount = keys.filter((k) => selectedSlots.has(k)).length;
            const isAllDaySelected = daySelectedCount === 3;

            return (
              <View key={day.dayIndex} style={styles.dayCard}>
                <View style={styles.dayHeader}>
                  <View style={styles.dayNameGroup}>
                    <Text style={styles.dayNameText}>{day.name}</Text>
                    {day.isWeekend && <Text style={styles.weekendTag}>Weekend</Text>}
                  </View>

                  <TouchableOpacity
                    onPress={() => selectEntireDay(day.dayIndex)}
                    style={styles.toggleDayBtn}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.toggleDayText, isAllDaySelected && styles.toggleDayTextActive]}>
                      {isAllDaySelected ? 'Clear day' : 'Select day'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* 3 Periods: Morning, Afternoon, Evening */}
                <View style={styles.periodsRow}>
                  {TIME_PERIODS.map((period) => {
                    const key = `${day.dayIndex}_${period.id}`;
                    const isSelected = selectedSlots.has(key);

                    return (
                      <TouchableOpacity
                        key={period.id}
                        style={[styles.periodPill, isSelected && styles.periodPillActive]}
                        onPress={() => toggleSlot(day.dayIndex, period.id)}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={
                            period.id === 'morning'
                              ? 'sunny-outline'
                              : period.id === 'afternoon'
                              ? 'partly-sunny-outline'
                              : 'moon-outline'
                          }
                          size={14}
                          color={isSelected ? '#000000' : '#94A3B8'}
                        />
                        <Text style={[styles.periodLabel, isSelected && styles.periodLabelActive]}>
                          {period.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Shared Bottom Action Area (Never overlapping the last item!) */}
      <OnboardingBottomAction
        primaryTitle="Continue"
        onPrimaryPress={handleContinue}
        skipTitle="Skip for now"
        onSkipPress={handleSkipAction}
        isLoading={isLoading}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  scrollContent: {
    paddingHorizontal: Spacing[6],
    paddingTop: Spacing[4],
    paddingBottom: Spacing[8],
  },
  headerArea: {
    marginBottom: Spacing[4],
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xxl,
    color: '#FFFFFF',
    letterSpacing: -0.4,
    marginBottom: Spacing[1],
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#94A3B8',
    lineHeight: 20,
  },
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: Radii.md,
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[2],
    borderWidth: 1,
    borderColor: '#1E2330',
    marginBottom: Spacing[4],
  },
  summaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  summaryBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#CBD5E1',
  },
  globalActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionLink: {
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  actionLinkText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  actionDivider: {
    color: '#475569',
    fontSize: 10,
  },
  presetsSection: {
    marginBottom: Spacing[4],
  },
  sectionHeading: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#CBD5E1',
    letterSpacing: 0.6,
    marginBottom: Spacing[2],
  },
  presetsScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  presetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#262933',
    borderRadius: Radii.full,
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 6,
  },
  presetIcon: {
    fontSize: 14,
  },
  presetLabel: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#CBD5E1',
  },
  daysMatrix: {
    gap: 8,
    marginBottom: Spacing[4],
  },
  dayCard: {
    backgroundColor: '#12141C',
    borderRadius: Radii.lg,
    padding: Spacing[3],
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[2],
  },
  dayNameGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dayNameText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
  },
  weekendTag: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#94A3B8',
    backgroundColor: '#1C1F2B',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
  },
  toggleDayBtn: {
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  toggleDayText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#64748B',
  },
  toggleDayTextActive: {
    color: '#FFFFFF',
  },
  periodsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  periodPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#262933',
    borderRadius: Radii.md,
    paddingVertical: 10,
    gap: 5,
  },
  periodPillActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  periodLabel: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#CBD5E1',
  },
  periodLabelActive: {
    fontFamily: FontFamily.bold,
    color: '#000000',
  },
});
