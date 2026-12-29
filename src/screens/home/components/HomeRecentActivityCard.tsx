// HomeRecentActivityCard — "Your Recent Activity" Personalized Module
// Appears if user has participated in previous activities:
// Displays last activity, members met, and quick action to plan the next session

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';

interface HomeRecentActivityCardProps {
  lastActivityTitle?: string;
  lastActivityDate?: string;
  peopleMetCount?: number;
  onPressPlanNext: () => void;
}

export const HomeRecentActivityCard = React.memo(function HomeRecentActivityCard({
  lastActivityTitle,
  lastActivityDate = 'Recently',
  peopleMetCount = 4,
  onPressPlanNext,
}: HomeRecentActivityCardProps) {
  if (!lastActivityTitle) {
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>YOUR RECENT ACTIVITY</Text>
      </View>

      <TouchableOpacity
        style={styles.card}
        onPress={onPressPlanNext}
        activeOpacity={0.88}
      >
        <View style={styles.iconCircle}>
          <Ionicons name="checkmark-done" size={18} color={HomeTheme.colors.primary} />
        </View>

        <View style={styles.contentCol}>
          <Text style={styles.title} numberOfLines={1}>
            {lastActivityTitle}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {lastActivityDate} · Met {peopleMetCount} members
          </Text>
        </View>

        <TouchableOpacity
          style={styles.planButton}
          onPress={onPressPlanNext}
          activeOpacity={0.85}
        >
          <Text style={styles.planButtonText}>Plan next →</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[5],
    marginBottom: Spacing[4],
  },
  headerRow: {
    marginBottom: Spacing[2],
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: HomeTheme.colors.textSecondary,
    letterSpacing: 0.8,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: HomeTheme.colors.card,
    borderRadius: HomeTheme.radius.xl,
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[3.5],
    borderWidth: 1,
    borderColor: HomeTheme.colors.cardBorder,
    ...HomeTheme.shadow.card,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: HomeTheme.colors.mintLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing[3],
  },
  contentCol: {
    flex: 1,
    marginRight: Spacing[2],
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: HomeTheme.colors.textPrimary,
    marginBottom: 2,
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: HomeTheme.colors.textMuted,
  },
  planButton: {
    paddingVertical: 4,
    paddingLeft: 4,
  },
  planButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xs,
    color: HomeTheme.colors.primary,
  },
});
