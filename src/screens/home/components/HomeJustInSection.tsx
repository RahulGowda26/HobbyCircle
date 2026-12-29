// HomeJustInSection — Section 11: JUST IN (CONDITIONAL)
// Strictly rendered only if there is meaningful new activity (recently created or spots just opened).
// If nothing genuinely new, returns null.

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import type { ActivityWithDetails } from '../../../types/database';

interface HomeJustInSectionProps {
  activity: ActivityWithDetails | null;
  reasonText?: string;
  onPressActivity: (activity: ActivityWithDetails) => void;
}

export const HomeJustInSection = React.memo(function HomeJustInSection({
  activity,
  reasonText,
  onPressActivity,
}: HomeJustInSectionProps) {
  if (!activity) return null;

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.card}
        onPress={() => onPressActivity(activity)}
        activeOpacity={0.88}
      >
        <View style={styles.leftIconCircle}>
          <Ionicons name="flash" size={16} color={HomeTheme.colors.primary} />
        </View>

        <View style={styles.contentCol}>
          <View style={styles.badgeRow}>
            <Text style={styles.badgeText}>JUST IN</Text>
            {reasonText && <Text style={styles.reasonText}>· {reasonText}</Text>}
          </View>
          <Text style={styles.activityTitle} numberOfLines={1}>
            {activity.title}
          </Text>
        </View>

        <View style={styles.actionPill}>
          <Text style={styles.actionText}>View →</Text>
        </View>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[5],
  },
  card: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderRadius: 16,
    paddingHorizontal: Spacing[3.5],
    paddingVertical: Spacing[3],
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 1,
  },
  leftIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  contentCol: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  badgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10.5,
    color: HomeTheme.colors.primary,
    letterSpacing: 0.6,
  },
  reasonText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: HomeTheme.colors.textSecondary,
  },
  activityTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: HomeTheme.colors.textPrimary,
    marginTop: 2,
  },
  actionPill: {
    backgroundColor: HomeTheme.colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    marginLeft: 8,
  },
  actionText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
});
