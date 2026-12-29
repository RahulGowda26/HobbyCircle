// HomeYourNextPlanSection — Displays user's upcoming plan or approved discovery empty-state card
// Section 4: Your Next Plan
// Shows: Activity/plan name, date, time, participant count, status, See All action,
// and discovery photo empty state when user has no scheduled plans.

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing, useAppTheme } from '../../../theme';
import { getHobbyImageUrl } from '../../../constants/images';
import type { ActivityWithDetails, UserTurfBookingItem } from '../../../types/database';
import type { HomeNextActivity } from '../../../types/home';

interface HomeYourNextPlanSectionProps {
  upcomingActivities: (HomeNextActivity | ActivityWithDetails)[];
  bookings?: UserTurfBookingItem[];
  onPressActivity: (activity: ActivityWithDetails) => void;
  onPressBooking?: (booking: UserTurfBookingItem) => void;
  onPressMeetPeople: () => void;
  onPressJoinActivities: () => void;
  onPressSeeAll?: () => void;
}

const EMPTY_STATE_PHOTO =
  'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=800&q=80';

export const HomeYourNextPlanSection = React.memo(function HomeYourNextPlanSection({
  upcomingActivities = [],
  bookings = [],
  onPressActivity,
  onPressBooking,
  onPressMeetPeople,
  onPressJoinActivities,
  onPressSeeAll,
}: HomeYourNextPlanSectionProps) {
  const { colors, isDark } = useAppTheme();
  // Only display confirmed plans: filter activities to confirmed/joined status
  const confirmedActivities = upcomingActivities.filter((item) => {
    const act: ActivityWithDetails = 'activity' in item ? item.activity : item;
    // Allow creator activities (is_user_joined=true, user_participant_status=null)
    // and joined/accepted participants. Exclude requested/declined.
    const status = act.user_participant_status;
    if (status === null || status === undefined) {
      // Creator or activity with no explicit participant row — allow if is_user_joined
      return act.is_user_joined !== false;
    }
    return status === 'joined' || status === 'accepted';
  });

  const confirmedBookings = bookings.filter((b) => b.status === 'confirmed');
  const hasPlans = confirmedActivities.length > 0 || confirmedBookings.length > 0;

  return (
    <View style={[styles.container, { backgroundColor: 'transparent' }]}>
      {/* Header Row: Title + See All */}
      <View style={styles.headerBlock}>
        <View style={styles.titleRow}>
          <Ionicons name="calendar" size={18} color={colors.skyBlue} />
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]} numberOfLines={1}>
            Your Next Plan
          </Text>
        </View>
        {onPressSeeAll && (
          <TouchableOpacity
            onPress={onPressSeeAll}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.seeAllBtn}
          >
            <Text style={[styles.seeAllText, { color: colors.accent }]}>See all</Text>
          </TouchableOpacity>
        )}
      </View>

      {!hasPlans ? (
        /* Clean Compact Empty-State Card for No Confirmed Plans */
        <View style={[styles.compactEmptyCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
          <View style={styles.emptyTopRow}>
            <View style={[styles.emptyIconCircle, { backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(56, 189, 248, 0.10)' }]}>
              <Ionicons name="calendar-outline" size={20} color={colors.skyBlue} />
            </View>
            <View style={styles.emptyContentCol}>
              <Text style={[styles.emptyHeadline, { color: colors.textPrimary }]}>No upcoming plans</Text>
              <Text style={[styles.emptySubtext, { color: colors.textMuted }]}>
                Explore activities or plan something with friends
              </Text>
            </View>
          </View>

          <View style={styles.emptyActionsRow}>
            <TouchableOpacity
              style={[
                styles.emptyActionBtn,
                {
                  backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(56, 189, 248, 0.10)',
                  borderColor: isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(56, 189, 248, 0.25)',
                },
              ]}
              onPress={onPressJoinActivities}
              activeOpacity={0.8}
            >
              <Ionicons name="compass-outline" size={14} color={colors.skyBlue} />
              <Text style={[styles.emptyActionBtnText, { color: colors.skyBlue }]}>Explore Activities</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.emptyActionBtn,
                styles.emptyActionBtnSecondary,
                {
                  backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.04)',
                  borderColor: colors.borderSubtle,
                },
              ]}
              onPress={onPressMeetPeople}
              activeOpacity={0.8}
            >
              <Ionicons name="people-outline" size={14} color={colors.textMuted} />
              <Text style={[styles.emptyActionBtnText, { color: colors.textSecondary }]}>Meet People</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        /* Active Scheduled Plan Card */
        <View style={styles.plansContainer}>
          {confirmedActivities.slice(0, 1).map((item, idx) => {
            const act: ActivityWithDetails = 'activity' in item ? item.activity : item;
            const isCreator = !act.user_participant_status && act.is_user_joined !== false;
            const dateObj = act.scheduled_at ? new Date(act.scheduled_at) : new Date();
            const monthStr = dateObj.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
            const dayNum = dateObj.getDate();
            const timeStr = dateObj.toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
              hour12: true,
            });

            const imgUri = (act as any).image_url || getHobbyImageUrl(act.hobby?.name || act.title);
            const participantCount = (act.participants ?? []).filter(
              (p) => p.status === 'joined' || p.status === 'accepted'
            ).length;
            const badgeLabel = isCreator ? 'Hosting' : 'Confirmed';

            return (
              <TouchableOpacity
                key={act.id || `act-${idx}`}
                style={[
                  styles.activePlanCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.borderSubtle,
                  },
                ]}
                onPress={() => onPressActivity(act)}
                activeOpacity={0.9}
              >
                <View
                  style={[
                    styles.activeDateBadge,
                    {
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.04)',
                      borderColor: colors.borderSubtle,
                    },
                  ]}
                >
                  <Text style={[styles.activeDateMonth, { color: colors.accent }]}>{monthStr}</Text>
                  <Text style={[styles.activeDateDay, { color: colors.textPrimary }]}>{dayNum}</Text>
                </View>

                <Image source={{ uri: imgUri }} style={styles.activeThumb} />

                <View style={styles.activeInfoCol}>
                  <View style={styles.planHeaderRow}>
                    <Text style={[styles.activeTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                      {act.title}
                    </Text>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: isCreator
                            ? (isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(56, 189, 248, 0.12)')
                            : (isDark ? 'rgba(166, 187, 88, 0.18)' : 'rgba(132, 155, 66, 0.15)'),
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          { color: isCreator ? colors.skyBlue : colors.accent },
                        ]}
                      >
                        {badgeLabel}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.activeMetaRow}>
                    <Ionicons name="time-outline" size={13} color={colors.textMuted} />
                    <Text style={[styles.activeMetaText, { color: colors.textMuted }]}>{timeStr}</Text>
                    <Text style={[styles.metaDot, { color: colors.textMuted }]}>•</Text>
                    <Ionicons name="people-outline" size={13} color={colors.textMuted} />
                    <Text style={[styles.activeMetaText, { color: colors.textMuted }]}>
                      {participantCount} {participantCount === 1 ? 'person' : 'people'}
                    </Text>
                  </View>

                  {act.location_name && (
                    <View style={styles.activeMetaRow}>
                      <Ionicons name="location-outline" size={13} color={colors.textMuted} />
                      <Text style={[styles.activeMetaText, { color: colors.textMuted }]} numberOfLines={1}>
                        {act.location_name}
                      </Text>
                    </View>
                  )}
                </View>

                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[5],
    backgroundColor: '#050505',
  },
  headerBlock: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  titleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 8,
  },
  sectionTitle: {
    flex: 1,
    fontFamily: FontFamily.bold,
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: -0.4,
  },
  seeAllBtn: {
    flexShrink: 0,
  },
  seeAllText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#38BDF8',
  },
  compactEmptyCard: {
    borderRadius: 16,
    backgroundColor: '#16191D',
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 14,
    gap: 12,
  },
  emptyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emptyIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContentCol: {
    flex: 1,
    gap: 2,
  },
  emptyHeadline: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  emptySubtext: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#9CA3AF',
    lineHeight: 16,
  },
  emptyActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emptyActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    borderRadius: 10,
    height: 36,
  },
  emptyActionBtnSecondary: {
    backgroundColor: '#1F242B',
    borderColor: '#2E3540',
  },
  emptyActionBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#38BDF8',
  },
  plansContainer: {
    gap: 10,
  },
  activePlanCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#191919',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#222222',
    padding: 12,
    gap: 12,
  },
  activeDateBadge: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#222222',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  activeDateMonth: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#849B42',
  },
  activeDateDay: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    marginTop: -2,
  },
  activeThumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: '#141414',
  },
  activeInfoCol: {
    flex: 1,
    gap: 3,
  },
  planHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  activeTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
    color: '#FFFFFF',
    flex: 1,
  },
  statusBadge: {
    backgroundColor: 'rgba(132, 155, 66, 0.18)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusBadgeHost: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
  },
  statusBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: '#849B42',
  },
  activeMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  activeMetaText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#999999',
  },
  metaDot: {
    fontSize: 10,
    color: '#666666',
    marginHorizontal: 2,
  },
});
