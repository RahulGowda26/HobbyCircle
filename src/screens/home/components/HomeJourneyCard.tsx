// HomeJourneyCard — Editorial Journey & Personal Progress Module
// Personal streak & level progress + quick contextual action beside it
// Strictly personal development (NO coins, NO XP, NO gamified bars)

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import type { RewardsSummary } from '../../../types/rewards';

interface HomeJourneyCardProps {
  summary: RewardsSummary | null;
  onPressViewJourney: () => void;
  onPressQuickAction?: () => void;
}

export const HomeJourneyCard = React.memo(function HomeJourneyCard({
  summary,
  onPressViewJourney,
  onPressQuickAction,
}: HomeJourneyCardProps) {
  if (!summary) return null;

  const streakWeeks = summary.streak?.current_streak_weeks ?? 0;
  const currentLevel = summary.level?.current_level ?? 1;
  const levelTitle = summary.level?.level_title || 'Explorer';

  const availableBenefits = (summary.benefits ?? []).filter(
    (b) =>
      b.status === 'available' &&
      b.partner &&
      b.partner.is_demo !== true &&
      b.partner.is_active !== false
  );
  const topBenefit = availableBenefits.length > 0 ? availableBenefits[0] : null;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>YOUR JOURNEY</Text>
        <TouchableOpacity onPress={onPressViewJourney} activeOpacity={0.7}>
          <Text style={styles.viewLinkText}>View Journey →</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.card}
        onPress={onPressViewJourney}
        activeOpacity={0.88}
      >
        <View style={styles.mainRow}>
          {/* Left: Level & Streak */}
          <View style={styles.leftCol}>
            <View style={styles.titleRow}>
              <View style={styles.levelBadge}>
                <Text style={styles.levelBadgeText}>LVL {currentLevel}</Text>
              </View>
              <Text style={styles.levelTitle}>{levelTitle}</Text>
            </View>

            <View style={styles.streakRow}>
              <Ionicons name="flame" size={15} color="#D97706" />
              <Text style={styles.streakText}>
                {streakWeeks > 0 ? `${streakWeeks} week hobby streak` : 'Start your weekly streak'}
              </Text>
            </View>
          </View>

          {/* Right: Quick action / perk chip */}
          {topBenefit ? (
            <TouchableOpacity
              style={styles.perkChip}
              onPress={onPressQuickAction || onPressViewJourney}
              activeOpacity={0.8}
            >
              <Ionicons name="ticket" size={13} color={HomeTheme.colors.primary} />
              <Text style={styles.perkChipText} numberOfLines={1}>
                {topBenefit.discount_percent}% off turf
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.perkChip}
              onPress={onPressQuickAction || onPressViewJourney}
              activeOpacity={0.8}
            >
              <Ionicons name="shield-checkmark" size={13} color={HomeTheme.colors.primary} />
              <Text style={styles.perkChipText} numberOfLines={1}>
                Perks active
              </Text>
            </TouchableOpacity>
          )}
        </View>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[2],
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: HomeTheme.colors.textSecondary,
    letterSpacing: 0.8,
  },
  viewLinkText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xs,
    color: HomeTheme.colors.primary,
  },
  card: {
    backgroundColor: HomeTheme.colors.card,
    borderRadius: HomeTheme.radius.xl,
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[3.5],
    borderWidth: 1,
    borderColor: HomeTheme.colors.cardBorder,
    ...HomeTheme.shadow.card,
  },
  mainRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  leftCol: {
    flex: 1,
    marginRight: Spacing[2],
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  levelBadge: {
    backgroundColor: HomeTheme.colors.mintLight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  levelBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: HomeTheme.colors.primary,
    letterSpacing: 0.5,
  },
  levelTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: HomeTheme.colors.textPrimary,
    letterSpacing: -0.2,
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  streakText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#B45309',
  },
  perkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: HomeTheme.colors.mintLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: HomeTheme.colors.mintBorder,
  },
  perkChipText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
    color: HomeTheme.colors.primary,
  },
});
