// src/screens/tracker/components/WeeklyConsistencyRings.tsx
// Screen 1: Weekly Progress consistency indicators (Mon - Sun) with neon lime rings

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FontFamily } from '../../../theme';
import type { WeeklyDayProgress } from '../../../types/activity-tracker';

interface WeeklyConsistencyRingsProps {
  days: WeeklyDayProgress[];
}

export const WeeklyConsistencyRings = React.memo(function WeeklyConsistencyRings({
  days,
}: WeeklyConsistencyRingsProps) {
  return (
    <View style={styles.container}>
      {days.map((item) => {
        const hasSession = item.completedCount > 0;
        return (
          <View key={item.dayName} style={styles.dayColumn}>
            <Text style={[styles.dayLabel, item.isToday && styles.todayLabel]}>
              {item.dayName}
            </Text>
            <View
              style={[
                styles.ringOuter,
                hasSession && styles.ringActive,
                item.isToday && !hasSession && styles.ringTodayEmpty,
              ]}
            >
              {hasSession ? (
                <View style={styles.ringInnerFilled} />
              ) : (
                <View style={styles.ringInnerEmpty} />
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    backgroundColor: '#12141C',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  dayColumn: {
    alignItems: 'center',
    flex: 1,
  },
  dayLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#64748B',
    marginBottom: 8,
  },
  todayLabel: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },
  ringOuter: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: '#252A36',
    justifyContent: 'center',
    alignItems: 'center',
  },
  ringActive: {
    borderColor: '#63B99A',
    backgroundColor: 'rgba(99, 185, 154, 0.15)',
  },
  ringTodayEmpty: {
    borderColor: '#94A3B8',
  },
  ringInnerFilled: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#63B99A',
  },
  ringInnerEmpty: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'transparent',
  },
});

