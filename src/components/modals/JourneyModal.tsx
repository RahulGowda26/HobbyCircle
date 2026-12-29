// JourneyModal — Comprehensive view of user's rewards journey
// Displays Level, Weekly Activity Streak, 10 Badges with Detail View, and Turf Partner Benefits

import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, BorderRadius, Shadows } from '../../theme';
import { AppAlert, AppDialog } from '../ui';
import type { RewardsSummary, RewardBadge, UserBenefit } from '../../types/rewards';
import { RewardsService } from '../../services/rewards.service';

interface JourneyModalProps {
  visible: boolean;
  onClose: () => void;
  summary: RewardsSummary | null;
  isLoading?: boolean;
  onRefresh?: () => void;
}

export const JourneyModal: React.FC<JourneyModalProps> = ({
  visible,
  onClose,
  summary,
  isLoading = false,
  onRefresh,
}) => {
  const [selectedBadge, setSelectedBadge] = useState<RewardBadge | null>(null);
  const [redeemingBenefitId, setRedeemingBenefitId] = useState<string | null>(null);

  const levelInfo = summary?.level || { current_level: 1, level_title: 'Newcomer' };
  const streakInfo = summary?.streak || { current_streak_weeks: 0, longest_streak_weeks: 0 };
  const badges = summary?.badges || [];
  const benefits = (summary?.benefits || []).filter(
    (b) =>
      b.partner &&
      b.partner.is_demo !== true &&
      (b.partner.verification_status === undefined || b.partner.verification_status === 'verified') &&
      b.partner.is_active !== false
  );

  const handleRedeem = (benefit: UserBenefit) => {
    if (benefit.status === 'redeemed') {
      AppAlert.alert('Already Redeemed', 'This voucher has already been used.');
      return;
    }
    if (benefit.status === 'expired') {
      AppAlert.alert('Expired', 'This voucher is no longer valid.');
      return;
    }

    AppDialog.confirm({
      title: 'Redeem Turf Voucher',
      message: `Present code "${benefit.promo_code}" to the staff at ${benefit.partner.venue_name}.\n\nMark this offer as redeemed now? This cannot be undone.`,
      confirmLabel: 'Mark as Redeemed',
      cancelLabel: 'Cancel',
      onConfirm: async () => {
        try {
          setRedeemingBenefitId(benefit.id);
          const res = await RewardsService.redeemBenefit(benefit.id);
          if (res.success) {
            AppDialog.success({
              title: 'Redeemed!',
              message: `Your ${benefit.discount_percent}% discount has been applied.`,
            });
            if (onRefresh) onRefresh();
          } else {
            AppAlert.alert('Redemption Issue', res.error || 'Could not redeem voucher.');
          }
        } catch (err: any) {
          AppAlert.alert('Error', err?.message || 'Failed to process redemption.');
        } finally {
          setRedeemingBenefitId(null);
        }
      },
    });
  };

  const handleCopyCode = (code: string, venueName: string) => {
    AppAlert.alert(
      'Promo Code',
      `Your verification code for ${venueName} is:\n\n${code}\n\nShow this code when booking or arriving at the venue.`,
      [{ text: 'OK' }]
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['top']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="close" size={22} color={Colors.neutral.charcoal} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Your Journey</Text>
          <View style={styles.headerSpacer} />
        </View>

        {isLoading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#F5F7FA" />
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* 1. Level Card */}
            <View style={styles.levelCard}>
              <View style={styles.levelHeaderRow}>
                <View style={styles.levelBadgePill}>
                  <Text style={styles.levelBadgeText}>LEVEL {levelInfo.current_level}</Text>
                </View>
                <Text style={styles.levelTitle}>{levelInfo.level_title}</Text>
              </View>

              <Text style={styles.levelDescription}>
                {levelInfo.current_level === 1 && 'Welcome to FORAY! Begin participating in activities to grow your mastery journey.'}
                {levelInfo.current_level === 2 && 'Exploring activities and trying different hobbies with fellow members.'}
                {levelInfo.current_level === 3 && 'A regular participant maintaining consistent activity across favorite venues.'}
                {levelInfo.current_level === 4 && 'An active enthusiast building group camaraderie and lasting hobby bonds.'}
                {levelInfo.current_level === 5 && 'A community pillar guiding sessions, connecting members, and inspiring others.'}
              </Text>

              <View style={styles.levelFooterRow}>
                <Ionicons name="shield-checkmark" size={16} color="#087BFF" />
                <Text style={styles.levelFooterText}>
                  Progression is earned through real completed activities and community participation.
                </Text>
              </View>
            </View>

            {/* 2. Streak Card */}
            <View style={styles.streakCard}>
              <View style={styles.streakLeft}>
                <View style={styles.flameCircle}>
                  <Ionicons name="flame" size={26} color="#F97316" />
                </View>
                <View>
                  <Text style={styles.streakTitle}>
                    {streakInfo.current_streak_weeks} Week Streak
                  </Text>
                  <Text style={styles.streakSubtitle}>
                    Longest: {streakInfo.longest_streak_weeks} {streakInfo.longest_streak_weeks === 1 ? 'week' : 'weeks'}
                  </Text>
                </View>
              </View>
              <View style={styles.streakRight}>
                <Text style={styles.streakHelp}>
                  Complete 1 activity each calendar week to keep it alive
                </Text>
              </View>
            </View>

            {/* 3. Achievements Section (10 Badges) */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                ACHIEVEMENTS ({badges.filter((b) => b.is_unlocked).length}/{badges.length})
              </Text>
            </View>

            <View style={styles.badgesGrid}>
              {badges.map((badge) => {
                const isUnlocked = badge.is_unlocked;
                return (
                  <TouchableOpacity
                    key={badge.id}
                    style={[
                      styles.badgeCard,
                      isUnlocked ? styles.badgeCardUnlocked : styles.badgeCardLocked,
                    ]}
                    onPress={() => setSelectedBadge(badge)}
                    activeOpacity={0.75}
                  >
                    <View
                      style={[
                        styles.badgeIconCircle,
                        isUnlocked
                          ? { backgroundColor: '#252A33' }
                          : { backgroundColor: Colors.neutral.gray100 },
                      ]}
                    >
                      <Ionicons
                        name={isUnlocked ? (badge.icon_name as any) : 'lock-closed'}
                        size={22}
                        color={isUnlocked ? '#F5F7FA' : Colors.neutral.gray400}
                      />
                    </View>

                    <Text
                      style={[
                        styles.badgeName,
                        !isUnlocked && { color: Colors.neutral.gray500 },
                      ]}
                      numberOfLines={1}
                    >
                      {badge.name}
                    </Text>

                    <Text style={styles.badgeStatusText}>
                      {isUnlocked
                        ? badge.earned_at
                          ? new Date(badge.earned_at).toLocaleDateString([], {
                              month: 'short',
                              day: 'numeric',
                            })
                          : 'Unlocked'
                        : 'Locked'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 4. Turf Partner Benefits Section (Hidden when no valid production benefits exist) */}
            {benefits.length > 0 && (
              <>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>TURF PARTNER BENEFITS</Text>
                </View>

                <View style={styles.benefitsList}>
                  {benefits.map((benefit) => {
                    const isRedeemed = benefit.status === 'redeemed';
                    const isExpired = benefit.status === 'expired';
                    const isAvailable = benefit.status === 'available';

                    return (
                      <View
                        key={benefit.id}
                        style={[
                          styles.benefitCard,
                          isRedeemed && styles.benefitCardRedeemed,
                        ]}
                      >
                        {/* Top Row: Venue & Discount Badge */}
                        <View style={styles.benefitTopRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.benefitVenueName}>
                              {benefit.partner.venue_name}
                            </Text>
                            <Text style={styles.benefitAddress} numberOfLines={1}>
                              {benefit.partner.address}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.discountPill,
                              benefit.discount_percent === 10
                                ? { backgroundColor: '#252A33', borderWidth: 1, borderColor: '#303A49' }
                                : { backgroundColor: Colors.brand.greenLight },
                            ]}
                          >
                            <Text
                              style={[
                                styles.discountText,
                                benefit.discount_percent === 10
                                  ? { color: '#F5F7FA' }
                                  : { color: Colors.brand.greenDark },
                              ]}
                            >
                              {benefit.discount_percent}% OFF
                            </Text>
                          </View>
                        </View>

                        {/* Sports list */}
                        <View style={styles.sportsRow}>
                          {(benefit.partner.sports || []).map((sp, idx) => (
                            <View key={idx} style={styles.sportChip}>
                              <Text style={styles.sportChipText}>{sp}</Text>
                            </View>
                          ))}
                        </View>

                        {/* Promo Code Box */}
                        <View style={styles.promoCodeBox}>
                          <View>
                            <Text style={styles.promoCodeLabel}>VERIFICATION CODE</Text>
                            <Text style={styles.promoCodeValue}>{benefit.promo_code}</Text>
                          </View>
                          {isAvailable && (
                            <TouchableOpacity
                              style={styles.copyBtn}
                              onPress={() =>
                                handleCopyCode(
                                  benefit.promo_code,
                                  benefit.partner.venue_name
                                )
                              }
                              activeOpacity={0.7}
                            >
                              <Ionicons name="copy-outline" size={16} color="#F5F7FA" />
                              <Text style={styles.copyBtnText}>View</Text>
                            </TouchableOpacity>
                          )}
                        </View>

                        {/* Footer / Status */}
                        <View style={styles.benefitFooterRow}>
                          <Text style={styles.validityText}>
                            {isRedeemed
                              ? `Redeemed on ${new Date(benefit.redeemed_at || '').toLocaleDateString([], { month: 'short', day: 'numeric' })}`
                              : isExpired
                              ? 'Expired'
                              : `Valid until ${new Date(benefit.expires_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`}
                          </Text>

                          {isAvailable && (
                            <TouchableOpacity
                              style={styles.redeemBtn}
                              onPress={() => handleRedeem(benefit)}
                              disabled={redeemingBenefitId === benefit.id}
                              activeOpacity={0.8}
                            >
                              {redeemingBenefitId === benefit.id ? (
                                <ActivityIndicator size="small" color="#F5F7FA" />
                              ) : (
                                <Text style={styles.redeemBtnText}>Redeem Offer</Text>
                              )}
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              </>
            )}
          </ScrollView>
        )}

        {/* Badge Detail Modal */}
        {selectedBadge && (
          <Modal
            visible={!!selectedBadge}
            transparent
            animationType="fade"
            onRequestClose={() => setSelectedBadge(null)}
          >
            <TouchableOpacity
              style={styles.modalBackdrop}
              activeOpacity={1}
              onPress={() => setSelectedBadge(null)}
            >
              <View style={styles.detailCard}>
                <View
                  style={[
                    styles.detailIconCircle,
                    selectedBadge.is_unlocked
                      ? { backgroundColor: '#252A33', borderWidth: 1, borderColor: '#303A49' }
                      : { backgroundColor: Colors.neutral.gray100 },
                  ]}
                >
                  <Ionicons
                    name={
                      selectedBadge.is_unlocked
                        ? (selectedBadge.icon_name as any)
                        : 'lock-closed'
                    }
                    size={36}
                    color={
                      selectedBadge.is_unlocked
                        ? '#F5F7FA'
                        : Colors.neutral.gray400
                    }
                  />
                </View>

                <Text style={styles.detailTitle}>{selectedBadge.name}</Text>
                <Text style={styles.detailDescription}>
                  {selectedBadge.description}
                </Text>

                <View style={styles.detailStatusBox}>
                  {selectedBadge.is_unlocked ? (
                    <Text style={styles.detailStatusUnlocked}>
                      ✓ Earned on{' '}
                      {selectedBadge.earned_at
                        ? new Date(selectedBadge.earned_at).toLocaleDateString([], {
                            month: 'long',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        : 'Completed'}
                    </Text>
                  ) : (
                    <Text style={styles.detailStatusLocked}>
                      Keep participating in qualifying activities to unlock.
                    </Text>
                  )}
                </View>

                <TouchableOpacity
                  style={styles.detailCloseBtn}
                  onPress={() => setSelectedBadge(null)}
                >
                  <Text style={styles.detailCloseText}>Close</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </Modal>
        )}
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.neutral.offWhite,
  },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing[5],
    borderBottomWidth: 1,
    borderBottomColor: Colors.neutral.gray200,
    backgroundColor: Colors.neutral.white,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.neutral.gray100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    color: Colors.neutral.charcoal,
  },
  headerSpacer: {
    width: 36,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: Spacing[5],
    paddingBottom: Spacing[16],
  },
  levelCard: {
    backgroundColor: Colors.neutral.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing[4],
    marginBottom: Spacing[4],
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    ...Shadows.card,
  },
  levelHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[2],
    marginBottom: Spacing[1],
  },
  levelBadgePill: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: Spacing[2],
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  levelBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: '#F5F7FA',
  },
  levelTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.h3,
    color: Colors.neutral.charcoal,
  },
  levelDescription: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray600,
    lineHeight: 20,
    marginBottom: Spacing[4],
  },
  levelFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: Spacing[2],
    borderTopWidth: 1,
    borderTopColor: Colors.neutral.gray100,
  },
  levelFooterText: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
  },
  streakCard: {
    backgroundColor: Colors.neutral.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing[4],
    marginBottom: Spacing[5],
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...Shadows.card,
  },
  streakLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[3],
    flex: 1,
  },
  flameCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFEDD5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  streakTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: Colors.neutral.charcoal,
  },
  streakSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
    marginTop: 2,
  },
  streakRight: {
    maxWidth: 130,
  },
  streakHelp: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: Colors.neutral.gray500,
    textAlign: 'right',
  },
  sectionHeader: {
    marginBottom: Spacing[2],
    marginTop: Spacing[1],
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
    letterSpacing: 0.8,
  },
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing[2],
    marginBottom: Spacing[6],
  },
  badgeCard: {
    width: '31%',
    backgroundColor: Colors.neutral.white,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing[3],
    paddingHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
  },
  badgeCardUnlocked: {
    borderColor: '#303A49',
    backgroundColor: Colors.neutral.white,
  },
  badgeCardLocked: {
    opacity: 0.75,
    backgroundColor: Colors.neutral.gray50,
  },
  badgeIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing[1],
  },
  badgeName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: Colors.neutral.charcoal,
    textAlign: 'center',
    marginBottom: 2,
  },
  badgeStatusText: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: Colors.neutral.gray400,
    textAlign: 'center',
  },
  benefitsList: {
    gap: Spacing[4],
  },
  benefitCard: {
    backgroundColor: Colors.neutral.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing[4],
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    ...Shadows.card,
  },
  benefitCardRedeemed: {
    opacity: 0.65,
    backgroundColor: Colors.neutral.gray50,
  },
  benefitTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing[2],
  },
  benefitVenueName: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: Colors.neutral.charcoal,
  },
  benefitAddress: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
    marginTop: 2,
  },
  discountPill: {
    paddingHorizontal: Spacing[2],
    paddingVertical: 3,
    borderRadius: BorderRadius.sm,
  },
  discountText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
  },
  sportsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: Spacing[3],
  },
  sportChip: {
    backgroundColor: Colors.neutral.gray100,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  sportChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: Colors.neutral.gray600,
  },
  promoCodeBox: {
    backgroundColor: Colors.neutral.gray50,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    borderRadius: BorderRadius.md,
    padding: Spacing[3],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing[3],
  },
  promoCodeLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: Colors.neutral.gray400,
    letterSpacing: 0.6,
  },
  promoCodeValue: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: '#F5F7FA',
    letterSpacing: 1.5,
    marginTop: 2,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing[2],
    paddingVertical: 4,
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    borderRadius: BorderRadius.sm,
  },
  copyBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xs,
    color: '#F5F7FA',
  },
  benefitFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  validityText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
  },
  redeemBtn: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: Spacing[4],
    paddingVertical: 7,
    borderRadius: BorderRadius.md,
  },
  redeemBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xs,
    color: '#F5F7FA',
  },
  emptyBenefitsCard: {
    backgroundColor: Colors.neutral.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing[6],
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
  },
  emptyBenefitsTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.md,
    color: Colors.neutral.charcoal,
    marginTop: Spacing[1],
  },
  emptyBenefitsSub: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 16,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing[6],
  },
  detailCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: Colors.neutral.white,
    borderRadius: BorderRadius.xl,
    padding: Spacing[6],
    alignItems: 'center',
    ...Shadows.lg,
  },
  detailIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing[3],
  },
  detailTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    color: Colors.neutral.charcoal,
    textAlign: 'center',
    marginBottom: Spacing[1],
  },
  detailDescription: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray600,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Spacing[4],
  },
  detailStatusBox: {
    paddingVertical: Spacing[2],
    paddingHorizontal: Spacing[3],
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.neutral.gray50,
    width: '100%',
    alignItems: 'center',
    marginBottom: Spacing[5],
  },
  detailStatusUnlocked: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xs,
    color: Colors.brand.greenDark,
  },
  detailStatusLocked: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
    textAlign: 'center',
  },
  detailCloseBtn: {
    width: '100%',
    backgroundColor: Colors.neutral.gray100,
    paddingVertical: Spacing[2],
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  detailCloseText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: Colors.neutral.charcoal,
  },
});
