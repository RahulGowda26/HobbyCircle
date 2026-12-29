// src/components/ui/AppleMonthlyCalendarView.tsx
// FORAY — Apple-inspired Visual Monthly Calendar
// Native month-by-month calendar with single-day and multi-day range selection,
// previous/next month navigation, today indicator, disabled past dates, and date summary.

import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../theme';

export interface AppleMonthlyCalendarViewProps {
  mode?: 'single' | 'range';
  selectedDate: Date | null;
  selectedEndDate?: Date | null;
  onSelectDate: (date: Date) => void;
  onSelectRange?: (startDate: Date, endDate: Date) => void;
  minDate?: Date; // Defaults to start of today
  accentColor?: string; // Sky blue (#38BDF8) for activities, Rose/Coral (#F43F5E) for events
  isDark?: boolean;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function AppleMonthlyCalendarView({
  mode = 'single',
  selectedDate,
  selectedEndDate,
  onSelectDate,
  onSelectRange,
  minDate,
  accentColor = '#38BDF8',
  isDark = true,
}: AppleMonthlyCalendarViewProps) {
  // Current view month & year
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const effectiveMinDate = useMemo(() => {
    if (minDate) {
      const d = new Date(minDate);
      d.setHours(0, 0, 0, 0);
      return d;
    }
    return today;
  }, [minDate, today]);

  const [viewYear, setViewYear] = useState<number>(() =>
    selectedDate ? selectedDate.getFullYear() : today.getFullYear()
  );
  const [viewMonth, setViewMonth] = useState<number>(() =>
    selectedDate ? selectedDate.getMonth() : today.getMonth()
  );

  // Month navigation
  const canGoPrev = useMemo(() => {
    const firstOfCurrentView = new Date(viewYear, viewMonth, 1);
    const minMonthFirst = new Date(effectiveMinDate.getFullYear(), effectiveMinDate.getMonth(), 1);
    return firstOfCurrentView > minMonthFirst;
  }, [viewYear, viewMonth, effectiveMinDate]);

  const handlePrevMonth = () => {
    if (!canGoPrev) return;
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    onSelectDate(today);
  };

  // Calendar cells matrix calculation
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{
      date: Date;
      dayNumber: number;
      isCurrentMonth: boolean;
      isPast: boolean;
      isToday: boolean;
    }> = [];

    // Leading days from previous month
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - 1, daysInPrevMonth - i);
      d.setHours(0, 0, 0, 0);
      cells.push({
        date: d,
        dayNumber: daysInPrevMonth - i,
        isCurrentMonth: false,
        isPast: d < effectiveMinDate,
        isToday: d.getTime() === today.getTime(),
      });
    }

    // Days in current month
    for (let dNum = 1; dNum <= daysInMonth; dNum++) {
      const d = new Date(viewYear, viewMonth, dNum);
      d.setHours(0, 0, 0, 0);
      cells.push({
        date: d,
        dayNumber: dNum,
        isCurrentMonth: true,
        isPast: d < effectiveMinDate,
        isToday: d.getTime() === today.getTime(),
      });
    }

    // Trailing days from next month to fill grid cleanly
    const totalCells = cells.length > 35 ? 42 : 35;
    const remaining = totalCells - cells.length;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(viewYear, viewMonth + 1, i);
      d.setHours(0, 0, 0, 0);
      cells.push({
        date: d,
        dayNumber: i,
        isCurrentMonth: false,
        isPast: d < effectiveMinDate,
        isToday: d.getTime() === today.getTime(),
      });
    }

    return cells;
  }, [viewYear, viewMonth, effectiveMinDate, today]);

  // Handle cell tap
  const handleDayPress = useCallback(
    (cellDate: Date, isPast: boolean) => {
      if (isPast) return;

      if (mode === 'single' || !onSelectRange) {
        onSelectDate(cellDate);
        return;
      }

      // Range selection
      if (!selectedDate || (selectedDate && selectedEndDate)) {
        // Start a new range
        onSelectDate(cellDate);
      } else {
        // We have start date, setting end date
        if (cellDate.getTime() < selectedDate.getTime()) {
          // If clicked before start, make this new start
          onSelectDate(cellDate);
        } else {
          onSelectRange(selectedDate, cellDate);
        }
      }
    },
    [mode, selectedDate, selectedEndDate, onSelectDate, onSelectRange]
  );

  // Helper check for date match
  const isSameDay = (d1: Date | null | undefined, d2: Date) => {
    if (!d1) return false;
    return (
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate()
    );
  };

  const isInRange = (date: Date) => {
    if (mode !== 'range' || !selectedDate || !selectedEndDate) return false;
    const t = date.getTime();
    return t > selectedDate.getTime() && t < selectedEndDate.getTime();
  };

  // Date summary text
  const summaryText = useMemo(() => {
    if (!selectedDate) return 'No date selected';
    const startStr = selectedDate.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    if (mode === 'range' && selectedEndDate) {
      const endStr = selectedEndDate.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
      const diffDays =
        Math.round((selectedEndDate.getTime() - selectedDate.getTime()) / (1000 * 3600 * 24)) + 1;
      return `${startStr} – ${endStr} (${diffDays} days)`;
    }
    return startStr;
  }, [selectedDate, selectedEndDate, mode]);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isDark ? '#11151F' : '#F8FAFC',
          borderColor: isDark ? '#1E2536' : '#E2E8F0',
        },
      ]}
    >
      {/* Month & Year Navigation Header */}
      <View style={styles.headerRow}>
        <View style={styles.monthTitleRow}>
          <Text style={[styles.monthTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
            {MONTH_NAMES[viewMonth]} {viewYear}
          </Text>
          {today.getMonth() !== viewMonth && (
            <TouchableOpacity onPress={handleJumpToToday} style={styles.todayPill} activeOpacity={0.7}>
              <Text style={[styles.todayPillText, { color: accentColor }]}>Today</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.navBtnsRow}>
          <TouchableOpacity
            style={[
              styles.navBtn,
              { backgroundColor: isDark ? '#1A2130' : '#E2E8F0' },
              !canGoPrev && { opacity: 0.3 },
            ]}
            onPress={handlePrevMonth}
            disabled={!canGoPrev}
            activeOpacity={0.7}
          >
            <Ionicons
              name="chevron-back"
              size={18}
              color={isDark ? '#F1F5F9' : '#0F172A'}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.navBtn,
              { backgroundColor: isDark ? '#1A2130' : '#E2E8F0' },
            ]}
            onPress={handleNextMonth}
            activeOpacity={0.7}
          >
            <Ionicons
              name="chevron-forward"
              size={18}
              color={isDark ? '#F1F5F9' : '#0F172A'}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Weekday Labels Header */}
      <View style={styles.weekdaysRow}>
        {WEEKDAYS.map((wd, idx) => (
          <View key={`${wd}-${idx}`} style={styles.weekdayCell}>
            <Text style={styles.weekdayText}>{wd}</Text>
          </View>
        ))}
      </View>

      {/* Day Cells Grid */}
      <View style={styles.daysGrid}>
        {calendarDays.map((cell, idx) => {
          const isSelectedStart = isSameDay(selectedDate, cell.date);
          const isSelectedEnd = isSameDay(selectedEndDate, cell.date);
          const inRange = isInRange(cell.date);
          const isSelected = isSelectedStart || isSelectedEnd;

          return (
            <TouchableOpacity
              key={`${cell.date.toISOString()}-${idx}`}
              style={[
                styles.dayCell,
                inRange && {
                  backgroundColor: isDark
                    ? 'rgba(56, 189, 248, 0.15)'
                    : 'rgba(56, 189, 248, 0.12)',
                },
                isSelectedStart && mode === 'range' && selectedEndDate && styles.rangeStartConnector,
                isSelectedEnd && mode === 'range' && styles.rangeEndConnector,
              ]}
              onPress={() => handleDayPress(cell.date, cell.isPast)}
              disabled={cell.isPast}
              activeOpacity={0.75}
            >
              <View
                style={[
                  styles.dayBadge,
                  isSelected && {
                    backgroundColor: accentColor,
                    shadowColor: accentColor,
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.35,
                    shadowRadius: 4,
                    elevation: 3,
                  },
                  cell.isToday && !isSelected && styles.todayBorder,
                ]}
              >
                <Text
                  style={[
                    styles.dayText,
                    {
                      color: !cell.isCurrentMonth
                        ? '#475569'
                        : cell.isPast
                        ? '#475569'
                        : isDark
                        ? '#F1F5F9'
                        : '#0F172A',
                    },
                    isSelected && {
                      color: '#08090C',
                      fontWeight: '800',
                    },
                  ]}
                >
                  {cell.dayNumber}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Summary Footer */}
      <View
        style={[
          styles.summaryFooter,
          {
            backgroundColor: isDark ? '#0A0D14' : '#F1F5F9',
            borderColor: isDark ? '#1C2333' : '#CBD5E1',
          },
        ]}
      >
        <View style={styles.summaryLeft}>
          <Ionicons name="calendar-outline" size={16} color={accentColor} style={{ marginRight: 6 }} />
          <Text style={[styles.summaryText, { color: isDark ? '#F1F5F9' : '#0F172A' }]}>
            {summaryText}
          </Text>
        </View>

        {mode === 'range' && (
          <Text style={styles.modeHintText}>
            {!selectedEndDate ? 'Tap end date' : 'Range selected'}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginVertical: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  monthTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  monthTitle: {
    fontSize: 16,
    fontFamily: FontFamily?.bold,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  todayPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
  },
  todayPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  navBtnsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdaysRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  weekdayText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: `${100 / 7}%`,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 1,
  },
  dayBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
  },
  todayBorder: {
    borderWidth: 1.5,
    borderColor: '#38BDF8',
  },
  rangeStartConnector: {
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
  },
  rangeEndConnector: {
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
  },
  summaryFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  summaryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  summaryText: {
    fontSize: 12,
    fontWeight: '600',
  },
  modeHintText: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
  },
});

