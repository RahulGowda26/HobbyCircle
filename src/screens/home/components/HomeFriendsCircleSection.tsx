// src/screens/home/components/HomeFriendsCircleSection.tsx
// FORAY — Friend Circle: Editorial Social Circle Strip & Shared Activity Feed
// Features:
// - Larger 64px unobstructed circular profile photographs with names below
// - Subtle online indicator dot ONLY when actual presence field exists (zero fabrication)
// - "Add Friend" horizontal action tile at end of scroll strip
// - Minimal charcoal/hairline presentation for shared friend activities, plans, & challenges

import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { FontFamily } from '../../../theme';
import {
  FriendsCircleService,
  type SpontaneousPlan,
  type CircleChallenge,
} from '../../../services/friends-circle.service';
import { ActivityService } from '../../../services/activity.service';
import { SyncService } from '../../../services/sync.service';
import type { ActivityWithDetails } from '../../../types/database';
import { formatActivitySchedule } from '../../explore/components/DiscoveryActivityCard';
import { useGlassTokens } from '../../../components/ui';
import { getCanonicalAvatarUrl, getInitials } from '../../../utils/avatar';

const IVORY = '#F5F0E8';
const CHAMPAGNE = '#C9A96E';
const MUTED = '#8E8A84';
const CHARCOAL = '#111214';
const HAIRLINE = 'rgba(245, 240, 232, 0.09)';
const ONLINE_SAGE = '#4A9E72';

export interface HomeFriendsCircleSectionProps {
  currentUserId?: string;
  friends?: any[];
  plans?: SpontaneousPlan[];
  onPressSeeAll: () => void;
  onPressFriend?: (friend: any) => void;
  onPressCreateIdea?: (prefilledCategory?: string) => void;
  onPressRespond?: (plan: SpontaneousPlan, response: 'in' | 'interested') => void;
  onPressPlanDetails?: (plan: SpontaneousPlan) => void;
  onPressInviteFriends?: () => void;
  onPressChallenges?: () => void;
  onPressAttendTogether?: () => void;
  onPressPlanTogether?: () => void;
}

function getFriendDisplayName(friend: any): string {
  if (!friend) return 'Member';
  const combined = [friend.first_name, friend.last_name].filter(Boolean).join(' ').trim();
  if (combined) return combined;
  return friend.name || friend.full_name || friend.username || 'Member';
}

function hasVerifiedOnlinePresence(friend: any): boolean {
  if (!friend) return false;
  if (friend.is_online === true || friend.isOnline === true || friend.online === true) {
    return true;
  }
  if (typeof friend.last_seen_at === 'string' && friend.last_seen_at) {
    const ms = new Date(friend.last_seen_at).getTime();
    if (!Number.isNaN(ms) && Date.now() - ms < 5 * 60 * 1000) {
      return true;
    }
  }
  return false;
}

export function HomeFriendsCircleSection({
  currentUserId,
  friends = [],
  plans: propsPlans = [],
  onPressSeeAll,
  onPressFriend,
  onPressRespond,
  onPressPlanDetails,
  onPressInviteFriends,
  onPressChallenges,
}: HomeFriendsCircleSectionProps) {
  const glass = useGlassTokens();
  const navigation = useNavigation<any>();
  const [challenges, setChallenges] = useState<CircleChallenge[]>([]);
  const [activities, setActivities] = useState<ActivityWithDetails[]>([]);
  const [localPlans, setLocalPlans] = useState<SpontaneousPlan[]>(propsPlans);

  const titleColor = glass.isDark ? IVORY : glass.textPrimary;
  const mutedColor = glass.isDark ? MUTED : glass.textMuted;
  const accentColor = glass.isDark ? CHAMPAGNE : glass.textPrimary;
  const surfaceBg = glass.isDark ? CHARCOAL : glass.surfaceBg.primary;
  const dividerColor = glass.isDark ? HAIRLINE : glass.divider;

  useEffect(() => {
    setLocalPlans(propsPlans);
  }, [propsPlans]);

  useEffect(() => {
    let isMounted = true;
    if (!currentUserId) return;

    async function loadCircleFeed() {
      try {
        const [loadedChallenges, loadedActivities, loadedPlans] = await Promise.all([
          FriendsCircleService.getCircleChallenges(currentUserId!).catch(() => []),
          ActivityService.getActivities(currentUserId!).catch(() => []),
          propsPlans.length > 0
            ? Promise.resolve(propsPlans)
            : FriendsCircleService.getSpontaneousPlans(currentUserId!).catch(() => []),
        ]);

        if (!isMounted) return;
        setChallenges(loadedChallenges || []);
        setActivities(loadedActivities || []);
        if (propsPlans.length === 0) {
          setLocalPlans(loadedPlans || []);
        }
      } catch {
        // Leave state clean when offline or empty
      }
    }

    loadCircleFeed();
    const unsubActivities = SyncService.subscribe('activities_changed', () => {
      void loadCircleFeed();
    });
    const unsubConnections = SyncService.subscribe('connections_changed', () => {
      void loadCircleFeed();
    });
    return () => {
      isMounted = false;
      unsubActivities();
      unsubConnections();
    };
  }, [currentUserId, propsPlans.length]);

  const friendIdSet = useMemo(() => {
    const ids = new Set<string>();
    for (const f of friends) {
      const id = f?.id || f?.user_id;
      if (id) ids.add(id);
    }
    return ids;
  }, [friends]);

  const sharedFriendActivities = useMemo(() => {
    if (friendIdSet.size === 0 || activities.length === 0) return [];
    const seen = new Set<string>();
    const results: { activity: ActivityWithDetails; friendProfiles: any[] }[] = [];

    for (const act of activities) {
      if (act.status === 'cancelled' || seen.has(act.id)) continue;
      const participants = act.participants || [];
      const involvedFriends: any[] = [];
      const seenFriendIds = new Set<string>();

      if (act.creator_id && friendIdSet.has(act.creator_id)) {
        const match = friends.find((f) => (f.id || f.user_id) === act.creator_id);
        if (match) {
          seenFriendIds.add(act.creator_id);
          involvedFriends.push(match);
        }
      }

      for (const p of participants) {
        const pid = p.user_id;
        if (pid && friendIdSet.has(pid) && !seenFriendIds.has(pid)) {
          const match = friends.find((f) => (f.id || f.user_id) === pid) || p.profile;
          if (match) {
            seenFriendIds.add(pid);
            involvedFriends.push(match);
          }
        }
      }

      if (involvedFriends.length > 0) {
        seen.add(act.id);
        results.push({ activity: act, friendProfiles: involvedFriends });
      }
    }
    return results.slice(0, 3);
  }, [activities, friends, friendIdSet]);

  const activePlans = useMemo(
    () => localPlans.filter((p) => p.status === 'active').slice(0, 2),
    [localPlans]
  );

  const activeChallenge = challenges.length > 0 ? challenges[0] : null;
  const hasSecondaryFeed =
    sharedFriendActivities.length > 0 ||
    activePlans.length > 0 ||
    Boolean(activeChallenge);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleCol}>
          <Text style={[styles.sectionTitle, { color: titleColor }]}>Friend Circle</Text>
          {friends.length > 0 && (
            <Text style={[styles.sectionSubtitle, { color: mutedColor }]}>
              {friends.length} {friends.length === 1 ? 'friend' : 'friends'} in your circle
            </Text>
          )}
        </View>
        <TouchableOpacity
          onPress={onPressSeeAll}
          activeOpacity={0.75}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Open Circle"
        >
          <Text style={[styles.seeAllText, { color: accentColor }]}>Open Circle →</Text>
        </TouchableOpacity>
      </View>

      {friends.length === 0 ? (
        <View style={styles.spaciousEmptyWrap}>
          <View style={styles.spaciousIconBadge}>
            <Ionicons name="people-outline" size={28} color="#E5E7EB" />
          </View>
          <Text style={[styles.spaciousEmptyTitle, { color: titleColor }]}>
            Good things are better together.
          </Text>
          <Text style={[styles.spaciousEmptySubtitle, { color: mutedColor }]}>
            Find people who share your interests and build your circle on FORAY.
          </Text>
          <View style={styles.spaciousActionsRow}>
            <TouchableOpacity
              style={styles.spaciousPrimaryBtn}
              onPress={onPressInviteFriends || onPressSeeAll}
              activeOpacity={0.82}
              accessibilityRole="button"
              accessibilityLabel="Add Friends"
            >
              <Text style={styles.spaciousPrimaryBtnText}>Add Friends</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.spaciousOutlineBtn}
              onPress={onPressSeeAll}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Open Circle"
            >
              <Text style={styles.spaciousOutlineBtnText}>Open Circle</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <>
          {/* Larger Unobstructed Circular Friend Strip + Add Friend Tile at End */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.friendsStrip}
          >
        {friends.slice(0, 14).map((friend, idx) => {
          const fullName = getFriendDisplayName(friend);
          const firstName = fullName.split(' ')[0];
          const avatar = getCanonicalAvatarUrl({
            ...friend,
            avatar_url: friend.avatar_url || friend.avatar,
            full_name: fullName,
          });
          const isOnline = hasVerifiedOnlinePresence(friend);

          return (
            <TouchableOpacity
              key={friend.id || friend.user_id || idx}
              style={styles.friendChip}
              onPress={() => (onPressFriend ? onPressFriend(friend) : onPressSeeAll())}
              activeOpacity={0.82}
              accessibilityRole="button"
              accessibilityLabel={`${fullName}${isOnline ? ', online' : ''}`}
            >
              <View style={styles.avatarRingWrap}>
                {avatar ? (
                  <Image
                    source={{ uri: avatar }}
                    style={[styles.friendAvatar, { borderColor: dividerColor }]}
                    resizeMode="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.friendAvatarFallback,
                      { backgroundColor: surfaceBg, borderColor: dividerColor },
                    ]}
                  >
                    <Text style={[styles.friendAvatarInitial, { color: titleColor }]}>
                      {getInitials(fullName) || firstName.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}

                {isOnline && (
                  <View style={[styles.onlineDot, { borderColor: '#000000' }]} />
                )}
              </View>

              <Text style={[styles.friendName, { color: titleColor }]} numberOfLines={1}>
                {firstName}
              </Text>
            </TouchableOpacity>
          );
        })}

        {/* Add Friend Circle Entry at End */}
        <TouchableOpacity
          style={styles.friendChip}
          onPress={onPressInviteFriends || onPressSeeAll}
          activeOpacity={0.82}
          accessibilityRole="button"
          accessibilityLabel="Add Friend"
        >
          <View
            style={[
              styles.addFriendCircle,
              { backgroundColor: surfaceBg, borderColor: 'rgba(201, 169, 110, 0.38)' },
            ]}
          >
            <Ionicons name="person-add-outline" size={22} color={accentColor} />
          </View>
          <Text style={[styles.friendName, { color: accentColor }]} numberOfLines={1}>
            Add Friend
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Secondary Shared Feed (Only when actual activity/plans exist; otherwise compact prompt) */}
      {hasSecondaryFeed ? (
        <View style={styles.cardsStack}>
          {sharedFriendActivities.map(({ activity, friendProfiles }) => {
            const scheduleText = formatActivitySchedule(activity.scheduled_at);
            const namesSummary = friendProfiles
              .slice(0, 2)
              .map((f) => getFriendDisplayName(f).split(' ')[0])
              .join(', ');
            const extraCount = friendProfiles.length - 2;

            return (
              <TouchableOpacity
                key={activity.id}
                style={[styles.editorialRowCard, { borderTopColor: dividerColor }]}
                onPress={() => navigation.navigate('ActivityDetail', { activityId: activity.id })}
                activeOpacity={0.85}
              >
                <View style={styles.cardTopRow}>
                  <View style={styles.avatarStackRow}>
                    {friendProfiles.slice(0, 3).map((f, idx) => {
                      const fName = getFriendDisplayName(f);
                      const avatar = getCanonicalAvatarUrl({
                        ...f,
                        avatar_url: f.avatar_url || f.avatar,
                        full_name: fName,
                      });
                      return (
                        <View
                          key={f.id || f.user_id || idx}
                          style={[
                            styles.stackedAvatarWrap,
                            { backgroundColor: surfaceBg, borderColor: '#000000' },
                            idx > 0 && { marginLeft: -8 },
                          ]}
                        >
                          {avatar ? (
                            <Image source={{ uri: avatar }} style={styles.stackedAvatarImg} />
                          ) : (
                            <Text style={[styles.stackedAvatarInitial, { color: titleColor }]}>
                              {fName.charAt(0).toUpperCase()}
                            </Text>
                          )}
                        </View>
                      );
                    })}
                    <Text style={[styles.whoText, { color: mutedColor }]} numberOfLines={1}>
                      {namesSummary}
                      {extraCount > 0 ? ` +${extraCount}` : ''} going
                    </Text>
                  </View>
                  <Text style={[styles.tagKicker, { color: accentColor }]}>SHARED ACTIVITY</Text>
                </View>

                <Text style={[styles.cardTitle, { color: titleColor }]} numberOfLines={1}>
                  {activity.title}
                </Text>
                <Text style={[styles.cardMeta, { color: mutedColor }]} numberOfLines={1}>
                  {scheduleText} · {activity.location_name || 'Bengaluru'}
                </Text>
              </TouchableOpacity>
            );
          })}

          {activePlans.map((plan) => {
            const inCount = plan.responses.filter((r) => r.response === 'in').length;
            const myResponse = currentUserId
              ? plan.responses.find((r) => r.userId === currentUserId)?.response
              : undefined;

            return (
              <TouchableOpacity
                key={plan.id}
                style={[styles.editorialRowCard, { borderTopColor: dividerColor }]}
                onPress={() => (onPressPlanDetails ? onPressPlanDetails(plan) : onPressSeeAll())}
                activeOpacity={0.85}
              >
                <View style={styles.cardTopRow}>
                  <View style={styles.avatarStackRow}>
                    {plan.creatorAvatarUrl ? (
                      <Image source={{ uri: plan.creatorAvatarUrl }} style={styles.creatorAvatar} />
                    ) : (
                      <View style={[styles.creatorAvatarFallback, { backgroundColor: surfaceBg }]}>
                        <Text style={[styles.stackedAvatarInitial, { color: titleColor }]}>
                          {plan.creatorName.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <Text style={[styles.whoText, { color: mutedColor }]} numberOfLines={1}>
                      {plan.creatorName}
                    </Text>
                  </View>
                  <Text style={[styles.tagKicker, { color: accentColor }]}>PLAN</Text>
                </View>

                <Text style={[styles.cardTitle, { color: titleColor }]} numberOfLines={2}>
                  {plan.title}
                </Text>
                <Text style={[styles.cardMeta, { color: mutedColor }]} numberOfLines={1}>
                  {[plan.timing, plan.location].filter(Boolean).join(' · ')}
                  {inCount > 0 ? ` · ${inCount} in` : ''}
                </Text>

                {onPressRespond && (
                  <View style={styles.planActions}>
                    <TouchableOpacity
                      style={[
                        styles.planBtn,
                        { borderColor: dividerColor },
                        myResponse === 'in' && { backgroundColor: IVORY, borderColor: IVORY },
                      ]}
                      onPress={() => onPressRespond(plan, 'in')}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.planBtnText,
                          { color: myResponse === 'in' ? '#000000' : titleColor },
                        ]}
                      >
                        {myResponse === 'in' ? "✓ I'm In" : "I'm In"}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.planBtn,
                        { borderColor: dividerColor },
                        myResponse === 'interested' && { backgroundColor: IVORY, borderColor: IVORY },
                      ]}
                      onPress={() => onPressRespond(plan, 'interested')}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.planBtnText,
                          { color: myResponse === 'interested' ? '#000000' : titleColor },
                        ]}
                      >
                        Interested
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}

          {activeChallenge && (
            <TouchableOpacity
              style={[styles.editorialRowCard, { borderTopColor: dividerColor }]}
              onPress={onPressChallenges || onPressSeeAll}
              activeOpacity={0.85}
            >
              <View style={styles.cardTopRow}>
                <Text style={[styles.whoText, { color: mutedColor }]}>
                  {activeChallenge.category}
                </Text>
                <Text style={[styles.tagKicker, { color: accentColor }]}>CHALLENGE</Text>
              </View>
              <Text style={[styles.cardTitle, { color: titleColor }]} numberOfLines={1}>
                {activeChallenge.title}
              </Text>
              <View style={[styles.progressTrack, { backgroundColor: surfaceBg }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: accentColor,
                      width: `${Math.min(
                        100,
                        Math.round(
                          (activeChallenge.currentCount / Math.max(1, activeChallenge.targetCount)) *
                            100
                        )
                      )}%` as any,
                    },
                  ]}
                />
              </View>
              <View style={styles.challengeFooter}>
                <Text style={[styles.cardMeta, { color: mutedColor }]}>
                  {activeChallenge.currentCount} / {activeChallenge.targetCount}{' '}
                  {activeChallenge.unit}
                </Text>
                <Text style={[styles.cardMeta, { color: mutedColor }]}>
                  {activeChallenge.deadline}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        </View>
      ) : friends.length === 0 ? (
        <View style={[styles.compactPrompt, { borderTopColor: dividerColor }]}>
          <Text style={[styles.compactPromptText, { color: mutedColor }]}>
            Connect with people around you to plan spontaneous outings together.
          </Text>
        </View>
      ) : null}
        </>
      )}
    </View>
  );
}

const AVATAR_SIZE = 64;

const styles = StyleSheet.create({
  container: {
    paddingTop: 18,
  },
  spaciousEmptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
    gap: 12,
  },
  spaciousIconBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#14161A',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  spaciousEmptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  spaciousEmptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 300,
  },
  spaciousActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 6,
  },
  spaciousPrimaryBtn: {
    backgroundColor: '#356FE6',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
  },
  spaciousPrimaryBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  spaciousOutlineBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: '#121418',
  },
  spaciousOutlineBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#F3F4F6',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  titleCol: {
    flex: 1,
    gap: 2,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 19,
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
  friendsStrip: {
    paddingHorizontal: 20,
    paddingBottom: 6,
    gap: 16,
  },
  friendChip: {
    alignItems: 'center',
    width: AVATAR_SIZE + 6,
    gap: 7,
  },
  avatarRingWrap: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    position: 'relative',
  },
  friendAvatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    borderWidth: 1,
  },
  friendAvatarFallback: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendAvatarInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: ONLINE_SAGE,
    borderWidth: 2,
  },
  addFriendCircle: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendName: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    textAlign: 'center',
    width: '100%',
  },
  cardsStack: {
    paddingHorizontal: 20,
    marginTop: 8,
  },
  editorialRowCard: {
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 5,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  avatarStackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  stackedAvatarWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackedAvatarImg: {
    width: '100%',
    height: '100%',
  },
  stackedAvatarInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
  },
  creatorAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  creatorAvatarFallback: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whoText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    flexShrink: 1,
  },
  tagKicker: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  cardTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    lineHeight: 20,
  },
  cardMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
  },
  planActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  planBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  planBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 2,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  challengeFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  compactPrompt: {
    marginHorizontal: 20,
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  compactPromptText: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    lineHeight: 18,
  },
});
