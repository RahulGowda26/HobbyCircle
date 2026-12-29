// src/screens/home/components/HomeYourCircleSection.tsx
// Section 9: Your Circle — Genuine friends, invitations, and group-planning section
// Displays pending invitations, upcoming group plans, and friend activities with live RSVP.

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing, useAppTheme } from '../../../theme';
import { friendPlanService, type FriendPlan } from '../../../services/friend-plan.service';
import { ConnectionService } from '../../../services/connection.service';

export interface HomeYourCircleSectionProps {
  userId: string;
  onPressPlan: (plan: FriendPlan) => void;
  onPressCreatePlan: () => void;
  onPressFindFriends: () => void;
  onPressSeeAll: () => void;
  onPressFriend?: (friendUserId: string) => void;
}

export const HomeYourCircleSection = React.memo(
  function HomeYourCircleSection({
    userId,
    onPressPlan,
    onPressCreatePlan,
    onPressFindFriends,
    onPressSeeAll,
    onPressFriend,
  }: HomeYourCircleSectionProps) {
    const { isDark } = useAppTheme();
    const [plans, setPlans] = useState<FriendPlan[]>([]);
    const [friends, setFriends] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [processingPlanId, setProcessingPlanId] = useState<string | null>(null);

    const loadData = useCallback(async () => {
      if (!userId) return;
      setIsLoading(true);
      try {
        const [loadedPlans, loadedConnections] = await Promise.all([
          friendPlanService.getPlans(userId),
          ConnectionService.getAcceptedConnections(userId).catch(() => []),
        ]);
        setPlans(loadedPlans || []);
        setFriends(loadedConnections || []);
      } catch (err) {
        console.warn('[HomeYourCircleSection] load error:', err);
      } finally {
        setIsLoading(false);
      }
    }, [userId]);

    useEffect(() => {
      loadData();
    }, [loadData]);

    const handleRsvp = async (planId: string, status: 'going' | 'declined') => {
      if (!userId) return;
      setProcessingPlanId(planId);
      try {
        await friendPlanService.updateRsvp(planId, status);
        await loadData();
      } catch (err) {
        console.warn('[HomeYourCircleSection] updateRsvp error:', err);
      } finally {
        setProcessingPlanId(null);
      }
    };

    const upcomingPlans = plans.filter((p) => p.isUpcoming && p.status !== 'cancelled');
    const hasPlans = upcomingPlans.length > 0;
    const hasFriends = friends.length > 0;

    return (
      <View style={styles.container}>
        {/* Section Header */}
        <View style={styles.headerBlock}>
          <View style={styles.titleColumn}>
            <View style={styles.titleRow}>
              <Ionicons name="people-circle-outline" size={20} color="#63B99A" />
              <Text style={styles.sectionTitle}>Your Circle</Text>
            </View>
            <Text style={styles.sectionSubtitle}>
              Plans, invitations and updates from your friends
            </Text>
          </View>
          <TouchableOpacity
            onPress={onPressSeeAll}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.seeAllText}>See all →</Text>
          </TouchableOpacity>
        </View>

        {/* Friends Horizontal Avatar Row (if user has accepted friends) */}
        {hasFriends && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.friendsRail}
          >
            {friends.slice(0, 10).map((conn, idx) => {
              const partner = conn.partner || conn.user || conn;
              const name = partner.full_name || partner.username || 'Friend';
              const avatar = partner.avatar_url;
              const partnerId = partner.id || `friend-${idx}`;

              return (
                <TouchableOpacity
                  key={partnerId}
                  style={styles.friendAvatarItem}
                  onPress={() => onPressFriend?.(partnerId)}
                  activeOpacity={0.8}
                >
                  <View style={styles.avatarBorder}>
                    {avatar ? (
                      <Image source={{ uri: avatar }} style={styles.friendAvatarImg} />
                    ) : (
                      <View style={styles.avatarFallback}>
                        <Text style={styles.avatarFallbackText}>
                          {name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.friendName} numberOfLines={1}>
                    {name.split(' ')[0]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Content: Plans or Empty State */}
        {isLoading && !hasPlans ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#63B99A" />
          </View>
        ) : !hasPlans ? (
          /* Sleek Apple-style Empty State */
          <View style={styles.emptyCard}>
            <View style={styles.emptyTopRow}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="sparkles" size={20} color="#63B99A" />
              </View>
              <View style={styles.emptyTextCol}>
                <Text style={styles.emptyTitle}>No plans with friends yet</Text>
                <Text style={styles.emptyDesc}>
                  Pick an activity, set a time, and invite your circle to join.
                </Text>
              </View>
            </View>

            <View style={styles.emptyActionsRow}>
              <TouchableOpacity
                style={styles.primaryActionBtn}
                onPress={onPressCreatePlan}
                activeOpacity={0.8}
              >
                <Ionicons name="calendar-outline" size={14} color="#FFFFFF" />
                <Text style={styles.primaryActionText}>Plan with Friends</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryActionBtn}
                onPress={onPressFindFriends}
                activeOpacity={0.8}
              >
                <Ionicons name="person-add-outline" size={14} color="#63B99A" />
                <Text style={styles.secondaryActionText}>Find Friends</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          /* Active Plans Horizontal Rail */
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.plansRail}
          >
            {upcomingPlans.map((plan) => {
              const isPending = plan.myRsvp === 'maybe' || !plan.myRsvp;
              const isOrganizer = plan.creatorId === userId;
              const isProcessing = processingPlanId === plan.id;

              return (
                <TouchableOpacity
                  key={plan.id}
                  style={styles.planCard}
                  onPress={() => onPressPlan(plan)}
                  activeOpacity={0.88}
                >
                  <View style={styles.planCardHeader}>
                    <View style={styles.categoryBadge}>
                      <Text style={styles.categoryBadgeText}>{plan.activityCategory || 'Activity'}</Text>
                    </View>
                    <View
                      style={[
                        styles.statusBadge,
                        isPending ? styles.statusBadgePending : styles.statusBadgeGoing,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          isPending ? styles.statusBadgeTextPending : styles.statusBadgeTextGoing,
                        ]}
                      >
                        {isOrganizer ? 'Hosting' : isPending ? 'Invitation' : 'Going'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.planTitle} numberOfLines={1}>
                    {plan.activityName}
                  </Text>

                  <View style={styles.planMetaRow}>
                    <Ionicons name="calendar-outline" size={13} color="#9CA3AF" />
                    <Text style={styles.planMetaText}>{plan.dateStr}</Text>
                    <Text style={styles.metaDot}>•</Text>
                    <Ionicons name="time-outline" size={13} color="#9CA3AF" />
                    <Text style={styles.planMetaText}>{plan.timeStr}</Text>
                  </View>

                  {plan.venueName && (
                    <View style={styles.planMetaRow}>
                      <Ionicons name="location-outline" size={13} color="#63B99A" />
                      <Text style={styles.planVenueText} numberOfLines={1}>
                        {plan.venueName}
                      </Text>
                    </View>
                  )}

                  {/* Actions for Pending Invitations */}
                  {isPending && !isOrganizer && (
                    <View style={styles.invitationActionsRow}>
                      <TouchableOpacity
                        style={styles.acceptBtn}
                        onPress={() => handleRsvp(plan.id, 'going')}
                        disabled={isProcessing}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.acceptBtnText}>Accept</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.declineBtn}
                        onPress={() => handleRsvp(plan.id, 'declined')}
                        disabled={isProcessing}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.declineBtnText}>Decline</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing[5],
  },
  headerBlock: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing[5],
    marginBottom: Spacing[3],
  },
  titleColumn: {
    flex: 1,
    paddingRight: Spacing[2],
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 19,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#9CA3AF',
    marginTop: 2,
    lineHeight: 18,
  },
  seeAllText: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    color: '#63B99A',
    marginTop: 2,
  },
  friendsRail: {
    paddingHorizontal: Spacing[5],
    gap: 12,
    marginBottom: 12,
  },
  friendAvatarItem: {
    alignItems: 'center',
    width: 52,
  },
  avatarBorder: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    borderColor: '#63B99A',
    overflow: 'hidden',
    backgroundColor: '#1E232B',
  },
  friendAvatarImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  avatarFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(117, 221, 181, 0.15)',
  },
  avatarFallbackText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#63B99A',
  },
  friendName: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#D1D5DB',
    marginTop: 4,
    textAlign: 'center',
  },
  loadingContainer: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  emptyCard: {
    marginHorizontal: Spacing[5],
    backgroundColor: '#16191D',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 16,
    gap: 14,
  },
  emptyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emptyIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(117, 221, 181, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTextCol: {
    flex: 1,
    gap: 2,
  },
  emptyTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  emptyDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#9CA3AF',
    lineHeight: 17,
  },
  emptyActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  primaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#10B981',
    borderRadius: 12,
    height: 38,
  },
  primaryActionText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#0B0E14',
  },
  secondaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(117, 221, 181, 0.1)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(117, 221, 181, 0.3)',
    height: 38,
  },
  secondaryActionText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#63B99A',
  },
  plansRail: {
    paddingHorizontal: Spacing[5],
    gap: 12,
  },
  planCard: {
    width: 250,
    backgroundColor: '#16191D',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 14,
    gap: 8,
  },
  planCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  categoryBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#9CA3AF',
  },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  statusBadgeGoing: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  statusBadgePending: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
  },
  statusBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10.5,
  },
  statusBadgeTextGoing: {
    color: '#10B981',
  },
  statusBadgeTextPending: {
    color: '#F59E0B',
  },
  planTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
    marginTop: 2,
  },
  planMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  planMetaText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#9CA3AF',
  },
  metaDot: {
    fontSize: 10,
    color: '#666666',
    marginHorizontal: 2,
  },
  planVenueText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#63B99A',
    flex: 1,
  },
  invitationActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  acceptBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    borderRadius: 8,
    paddingVertical: 6,
  },
  acceptBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
    color: '#0B0E14',
  },
  declineBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 8,
    paddingVertical: 6,
  },
  declineBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#9CA3AF',
  },
});
