// src/screens/friends/FriendsCircleScreen.tsx
// FORAY Friends Circle — Signature Feature Destination
// Comprehensive coordination hub:
// 1. "Who's Up for Something?" (Spontaneous plans feed, quick creation, responses, convert to formal Activity)
// 2. Friends (Connected friends list, direct chat, view profiles, manage connection requests, native invite)
// 3. Common Free Time (Overlap matrix of availability across upcoming 7 days via PlanService)
// 4. Circle Polls (Interactive polls with options and live voting)
// 5. Circle Memories & Challenges (Shared photo timeline of past activities + collective goals)

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  Modal,
  Share,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { FontFamily, FontSize, Radii, Spacing, useAppTheme } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import { AppDialog } from '../../components/ui';
import {
  FriendsCircleService,
  type SpontaneousPlan,
  type CirclePoll,
  type CircleMemory,
  type CircleChallenge,
} from '../../services/friends-circle.service';
import { ConnectionService } from '../../services/connection.service';
import { ProfileService } from '../../services/profile.service';
import type { AvailabilityPeriodSlot } from '../../services/plan.service';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type FriendsCircleTab = 'whos_up' | 'friends' | 'free_time' | 'polls' | 'memories';

export function FriendsCircleScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { colors, isDark } = useAppTheme();

  // Active sub-tab
  const [activeTab, setActiveTab] = useState<FriendsCircleTab>('whos_up');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Data states
  const [plans, setPlans] = useState<SpontaneousPlan[]>([]);
  const [friends, setFriends] = useState<any[]>([]);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [freeTimeSlots, setFreeTimeSlots] = useState<AvailabilityPeriodSlot[]>([]);
  const [polls, setPolls] = useState<CirclePoll[]>([]);
  const [memories, setMemories] = useState<CircleMemory[]>([]);
  const [challenges, setChallenges] = useState<CircleChallenge[]>([]);

  // Create Spontaneous Plan Modal
  const [isCreatePlanModalVisible, setIsCreatePlanModalVisible] = useState(false);
  const [planTitle, setPlanTitle] = useState('');
  const [planCategory, setPlanCategory] = useState('Sports');
  const [planTiming, setPlanTiming] = useState('This Evening');
  const [planLocation, setPlanLocation] = useState('');
  const [planNotes, setPlanNotes] = useState('');
  const [isSubmittingPlan, setIsSubmittingPlan] = useState(false);

  // Suggest Another Plan Modal
  const [isSuggestModalVisible, setIsSuggestModalVisible] = useState(false);
  const [suggestTargetPlan, setSuggestTargetPlan] = useState<SpontaneousPlan | null>(null);
  const [suggestNote, setSuggestNote] = useState('');

  // Create Poll Modal
  const [isCreatePollModalVisible, setIsCreatePollModalVisible] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOption1, setPollOption1] = useState('');
  const [pollOption2, setPollOption2] = useState('');
  const [pollOption3, setPollOption3] = useState('');

  // Load all Friends Circle data
  const loadCircleData = useCallback(async () => {
    const activeUserId = user?.id || 'foray-member';
    try {
      const [
        loadedPlans,
        loadedFriends,
        loadedRequests,
        loadedFreeTime,
        loadedPolls,
        loadedMemories,
        loadedChallenges,
      ] = await Promise.all([
        FriendsCircleService.getSpontaneousPlans(activeUserId),
        user?.id ? ConnectionService.getAcceptedConnections(user.id).catch(() => []) : Promise.resolve([]),
        user?.id ? ConnectionService.getPendingRequests(user.id).catch(() => []) : Promise.resolve([]),
        FriendsCircleService.getCommonFreeTime(activeUserId),
        FriendsCircleService.getCirclePolls(activeUserId),
        FriendsCircleService.getCircleMemories(activeUserId),
        FriendsCircleService.getCircleChallenges(activeUserId),
      ]);

      setPlans(loadedPlans && loadedPlans.length > 0 ? loadedPlans : []);
      setFriends(loadedFriends && loadedFriends.length > 0 ? loadedFriends : []);
      setPendingRequests(loadedRequests);
      setFreeTimeSlots(loadedFreeTime);
      setPolls(loadedPolls);
      setMemories(loadedMemories);
      setChallenges(loadedChallenges);
    } catch (err) {
      console.warn('[FriendsCircleScreen] load error:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadCircleData();
  }, [loadCircleData]);

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadCircleData();
  }, [loadCircleData]);

  // ─── Actions: Spontaneous Plans ─────────────────────────────────────────────

  const handleOpenCreatePlan = (category?: string) => {
    if (category) setPlanCategory(category);
    setIsCreatePlanModalVisible(true);
  };

  const handleCreateSpontaneousPlan = async () => {
    if (!user?.id || !planTitle.trim()) {
      AppDialog.error('Missing Idea', 'Please provide a title or idea for your plan.');
      return;
    }

    try {
      setIsSubmittingPlan(true);
      await FriendsCircleService.createSpontaneousPlan(
        user.id,
        {
          title: planTitle.trim(),
          category: planCategory,
          timing: planTiming,
          location: planLocation.trim() || undefined,
          notes: planNotes.trim() || undefined,
        },
        {
          name: (user as any).user_metadata?.first_name || 'You',
          avatarUrl: (user as any).user_metadata?.avatar_url,
        }
      );

      setPlanTitle('');
      setPlanLocation('');
      setPlanNotes('');
      setIsCreatePlanModalVisible(false);
      AppDialog.success("Plan Shared! 🚀", "Your circle has been notified of your spontaneous idea.");
      await loadCircleData();
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Could not post plan.');
    } finally {
      setIsSubmittingPlan(false);
    }
  };

  const handleRespondToPlan = async (
    plan: SpontaneousPlan,
    response: 'in' | 'interested' | 'suggest_another',
    note?: string
  ) => {
    if (!user?.id) return;
    try {
      const updated = await FriendsCircleService.respondToPlan(
        user.id,
        plan.id,
        response,
        {
          name: (user as any).user_metadata?.first_name || 'You',
          avatarUrl: (user as any).user_metadata?.avatar_url,
        },
        note
      );

      if (updated) {
        setPlans((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        AppDialog.success(
          response === 'in' ? "You're In! 🙌" : response === 'interested' ? "Marked as Interested 👍" : "Suggestion Sent!",
          response === 'in' ? `You joined "${plan.title}"` : `Updated your response for "${plan.title}"`
        );
      }
    } catch (err) {
      console.warn('[FriendsCircleScreen] respond error:', err);
    }
  };

  const handleOpenSuggestModal = (plan: SpontaneousPlan) => {
    setSuggestTargetPlan(plan);
    setSuggestNote('');
    setIsSuggestModalVisible(true);
  };

  const handleSubmitSuggestion = async () => {
    if (!suggestTargetPlan || !suggestNote.trim()) return;
    await handleRespondToPlan(suggestTargetPlan, 'suggest_another', suggestNote.trim());
    setIsSuggestModalVisible(false);
    setSuggestTargetPlan(null);
  };

  const handleConvertToActivity = async (plan: SpontaneousPlan) => {
    if (!user?.id) return;
    try {
      const created = await FriendsCircleService.convertPlanToActivity(user.id, plan.id);
      AppDialog.success("Plan Confirmed! 🏆", "Spontaneous idea converted into an official FORAY Activity.");
      await loadCircleData();
      if (created) {
        navigation.navigate('ActivityDetail', { activityId: created.id, activity: created });
      }
    } catch (err: any) {
      AppDialog.error('Conversion Failed', err?.message || 'Could not convert plan.');
    }
  };

  // ─── Actions: Friends & Connections ─────────────────────────────────────────

  const handleOpenChat = (friend: any) => {
    navigation.navigate('Chat', {
      partnerId: friend.id,
      partnerName: friend.first_name || friend.username || 'Friend',
      partnerAvatarUrl: friend.avatar_url,
    });
  };

  const handleOpenProfile = (friend: any) => {
    navigation.navigate('PersonProfile', { userId: friend.id });
  };

  const handleAcceptRequest = async (requestId: string) => {
    try {
      await ConnectionService.acceptRequest(requestId);
      AppDialog.success('Connected! 🎉', 'You are now connected with this member.');
      await loadCircleData();
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Could not accept connection request.');
    }
  };

  const handleDeclineRequest = async (requestId: string) => {
    try {
      await ConnectionService.declineRequest(requestId);
      await loadCircleData();
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Could not decline request.');
    }
  };

  const handleShareInvite = async () => {
    try {
      await Share.share({
        message: 'Join me on FORAY to coordinate sports, coffee, and spontaneous plans: https://foray.app/invite',
        title: 'Join my FORAY Friends Circle',
      });
    } catch (err) {
      console.warn('[FriendsCircleScreen] share error:', err);
    }
  };

  // ─── Actions: Polls ─────────────────────────────────────────────────────────

  const handleVotePoll = async (pollId: string, optionId: string) => {
    if (!user?.id) return;
    try {
      const updated = await FriendsCircleService.voteCirclePoll(
        user.id,
        pollId,
        optionId,
        (user as any).user_metadata?.first_name || 'You'
      );
      if (updated) {
        setPolls((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      }
    } catch (err) {
      console.warn('[FriendsCircleScreen] vote poll error:', err);
    }
  };

  const handleCreatePoll = async () => {
    if (!user?.id || !pollQuestion.trim() || !pollOption1.trim() || !pollOption2.trim()) {
      AppDialog.error('Missing Info', 'Please enter a poll question and at least 2 options.');
      return;
    }

    try {
      const opts = [pollOption1, pollOption2];
      if (pollOption3.trim()) opts.push(pollOption3.trim());

      await FriendsCircleService.createCirclePoll(
        user.id,
        pollQuestion.trim(),
        opts,
        (user as any).user_metadata?.first_name || 'You'
      );

      setPollQuestion('');
      setPollOption1('');
      setPollOption2('');
      setPollOption3('');
      setIsCreatePollModalVisible(false);
      AppDialog.success('Poll Created! 📊', 'Your circle poll is live for voting.');
      await loadCircleData();
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Could not create poll.');
    }
  };

  // ─── Actions: Challenges ───────────────────────────────────────────────────

  const handleIncrementChallenge = async (challengeId: string) => {
    if (!user?.id) return;
    try {
      const updated = await FriendsCircleService.incrementChallengeProgress(
        user.id,
        challengeId,
        (user as any).user_metadata?.first_name || 'You'
      );
      if (updated) {
        setChallenges((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        AppDialog.success('Progress Logged! 🎯', 'Keep it up with your circle!');
      }
    } catch (err) {
      console.warn('[FriendsCircleScreen] challenge increment error:', err);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: '#050505', paddingTop: insets.top }]}>
      {/* ─── Top Navigation Header ────────────────────────────────────────── */}
      <View style={styles.topNav}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.topNavTitleContainer}>
          <Text style={[styles.topNavTitle, { color: '#F9FAFB' }]}>
            Friends Circle
          </Text>
          <Text style={[styles.topNavSubtitle, { color: '#9CA3AF' }]}>
            {friends.length} connected friends
          </Text>
        </View>

        <TouchableOpacity
          onPress={handleShareInvite}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.inviteHeaderBtn}
        >
          <Ionicons name="share-outline" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* ─── Segment Tabs Bar ──────────────────────────────────────────────── */}
      <View style={[styles.tabBar, { borderBottomColor: 'rgba(255, 255, 255, 0.08)' }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabScrollContainer}
        >
          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'whos_up' && styles.tabItemActive]}
            onPress={() => setActiveTab('whos_up')}
          >
            <Ionicons
              name="flash"
              size={15}
              color={activeTab === 'whos_up' ? '#FFFFFF' : '#71717A'}
            />
            <Text
              style={[
                styles.tabText,
                { color: activeTab === 'whos_up' ? '#FFFFFF' : '#71717A' },
                activeTab === 'whos_up' && styles.tabTextActive,
              ]}
            >
              Who's Up?
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'friends' && styles.tabItemActive]}
            onPress={() => setActiveTab('friends')}
          >
            <Ionicons
              name="people"
              size={15}
              color={activeTab === 'friends' ? '#FFFFFF' : '#71717A'}
            />
            <Text
              style={[
                styles.tabText,
                { color: activeTab === 'friends' ? '#FFFFFF' : '#71717A' },
                activeTab === 'friends' && styles.tabTextActive,
              ]}
            >
              Friends ({friends.length})
            </Text>
            {pendingRequests.length > 0 && (
              <View style={styles.badgeCount}>
                <Text style={styles.badgeCountText}>{pendingRequests.length}</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'free_time' && styles.tabItemActive]}
            onPress={() => setActiveTab('free_time')}
          >
            <Ionicons
              name="calendar"
              size={15}
              color={activeTab === 'free_time' ? '#FFFFFF' : '#71717A'}
            />
            <Text
              style={[
                styles.tabText,
                { color: activeTab === 'free_time' ? '#FFFFFF' : '#71717A' },
                activeTab === 'free_time' && styles.tabTextActive,
              ]}
            >
              Free Time
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'polls' && styles.tabItemActive]}
            onPress={() => setActiveTab('polls')}
          >
            <Ionicons
              name="stats-chart"
              size={15}
              color={activeTab === 'polls' ? '#FFFFFF' : '#71717A'}
            />
            <Text
              style={[
                styles.tabText,
                { color: activeTab === 'polls' ? '#FFFFFF' : '#71717A' },
                activeTab === 'polls' && styles.tabTextActive,
              ]}
            >
              Polls
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'memories' && styles.tabItemActive]}
            onPress={() => setActiveTab('memories')}
          >
            <Ionicons
              name="images"
              size={15}
              color={activeTab === 'memories' ? '#FFFFFF' : '#71717A'}
            />
            <Text
              style={[
                styles.tabText,
                { color: activeTab === 'memories' ? '#FFFFFF' : '#71717A' },
                activeTab === 'memories' && styles.tabTextActive,
              ]}
            >
              Memories & Goals
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* ─── Main Content Tabs ────────────────────────────────────────────── */}
      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={styles.mainScrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor="#FFFFFF"
          />
        }
      >
        {/* ─── TAB 1: WHO'S UP? (Spontaneous Plans) ───────────────────────── */}
        {activeTab === 'whos_up' && (
          <View>
            {/* Quick Pitch Banner */}
            <View
              style={[
                styles.actionBanner,
                {
                  backgroundColor: '#0C111A',
                  borderColor: 'rgba(255, 255, 255, 0.10)',
                },
              ]}
            >
              <View style={styles.actionBannerTop}>
                <View style={styles.actionBannerIconWrapper}>
                  <Ionicons name="sparkles" size={18} color="#FFFFFF" />
                </View>
                <View style={styles.actionBannerTextCol}>
                  <Text style={[styles.actionBannerTitle, { color: '#F9FAFB' }]}>
                    Spontaneous Plans
                  </Text>
                  <Text style={[styles.actionBannerDesc, { color: '#9CA3AF' }]}>
                    No long forms. Post an idea in 10 seconds and see who's free.
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.createIdeaMainBtn}
                onPress={() => handleOpenCreatePlan()}
                activeOpacity={0.85}
              >
                <Ionicons name="add-circle" size={18} color="#050505" />
                <Text style={styles.createIdeaMainBtnText}>Who's Up for Something?</Text>
              </TouchableOpacity>
            </View>

            {/* Quick Suggestion Chips */}
            <View style={styles.quickChipsRow}>
              {[
                { label: '🎾 Badminton', cat: 'Badminton' },
                { label: '☕ Coffee', cat: 'Coffee & Hangout' },
                { label: '⚽ Football', cat: 'Football' },
                { label: '🏃 Trail Run', cat: 'Running' },
                { label: '🎲 Board Games', cat: 'Gaming' },
              ].map((chip, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={[
                    styles.quickChip,
                    {
                      backgroundColor: '#0C111A',
                      borderColor: 'rgba(255, 255, 255, 0.12)',
                    },
                  ]}
                  onPress={() => handleOpenCreatePlan(chip.cat)}
                >
                  <Text style={[styles.quickChipText, { color: '#E5E7EB' }]}>
                    {chip.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Plans Feed */}
            {plans.map((plan) => {
              const myResponse = plan.responses.find((r) => r.userId === user?.id);
              const isCreator = plan.creatorId === user?.id;
              const inResponses = plan.responses.filter((r) => r.response === 'in');
              const interestedResponses = plan.responses.filter((r) => r.response === 'interested');
              const suggestions = plan.responses.filter((r) => r.response === 'suggest_another');

              return (
                <View
                  key={plan.id}
                  style={[
                    styles.planFullCard,
                    {
                      backgroundColor: '#0C111A',
                      borderColor: 'rgba(255, 255, 255, 0.08)',
                    },
                  ]}
                >
                  {/* Card Header: Creator & Timing */}
                  <View style={styles.planCardHeader}>
                    {plan.creatorAvatarUrl ? (
                      <Image source={{ uri: plan.creatorAvatarUrl }} style={styles.planCreatorAvatar} />
                    ) : (
                      <View style={styles.planCreatorFallback}>
                        <Text style={styles.planCreatorInitial}>
                          {plan.creatorName.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <View style={styles.planCreatorInfo}>
                      <View style={styles.creatorNameRow}>
                        <Text style={[styles.planCreatorName, { color: '#F9FAFB' }]}>
                          {isCreator ? 'You' : plan.creatorName}
                        </Text>
                        <View style={styles.categoryPill}>
                          <Text style={styles.categoryPillText}>{plan.category}</Text>
                        </View>
                      </View>
                      <View style={styles.planTimingRow}>
                        <Ionicons name="time-outline" size={12} color="#FFFFFF" />
                        <Text style={styles.planTimingText}>{plan.timing}</Text>
                        {plan.location && (
                          <>
                            <Text style={styles.dotSeparator}>·</Text>
                            <Text style={[styles.planLocationText, { color: '#9CA3AF' }]} numberOfLines={1}>
                              📍 {plan.location}
                            </Text>
                          </>
                        )}
                      </View>
                    </View>
                  </View>

                  {/* Title & Notes */}
                  <Text style={[styles.planFullTitle, { color: '#F9FAFB' }]}>
                    {plan.title}
                  </Text>
                  {plan.notes && (
                    <Text style={[styles.planNotesText, { color: '#9CA3AF' }]}>
                      "{plan.notes}"
                    </Text>
                  )}

                  {/* Social RSVP Stats */}
                  <View style={styles.rsvpStatsBox}>
                    <View style={styles.rsvpRowItem}>
                      <Text style={[styles.rsvpCountBadge, { backgroundColor: 'rgba(255, 255, 255, 0.10)', color: '#F9FAFB' }]}>
                        {inResponses.length} In
                      </Text>
                      <Text style={[styles.rsvpCountBadge, { backgroundColor: 'rgba(255, 255, 255, 0.06)', color: '#D1D5DB' }]}>
                        {interestedResponses.length} Interested
                      </Text>
                      {suggestions.length > 0 && (
                        <Text style={[styles.rsvpCountBadge, { backgroundColor: 'rgba(255, 255, 255, 0.06)', color: '#9CA3AF' }]}>
                          {suggestions.length} Suggested Alternate
                        </Text>
                      )}
                    </View>

                    {/* Participant Avatars */}
                    <View style={styles.avatarsRail}>
                      {plan.responses.map((r, i) => (
                        <View key={r.userId + i} style={styles.smallAvatarPill}>
                          <Text style={styles.smallAvatarText}>
                            {r.userName.split(' ')[0]} ({r.response === 'in' ? '✓' : '?'})
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  {/* Alternate Suggestions Display */}
                  {suggestions.length > 0 && (
                    <View style={[styles.suggestionsBox, { backgroundColor: 'rgba(255, 255, 255, 0.05)' }]}>
                      {suggestions.map((s, idx) => (
                        <Text key={idx} style={[styles.suggestionTextItem, { color: '#D1D5DB' }]}>
                          💬 <Text style={{ fontFamily: FontFamily.semiBold }}>{s.userName}:</Text> "{s.suggestedNote}"
                        </Text>
                      ))}
                    </View>
                  )}

                  {/* Actions Row: In | Interested | Suggest Another */}
                  <View style={styles.planCardActions}>
                    <TouchableOpacity
                      style={[
                        styles.planBtnIn,
                        myResponse?.response === 'in' && styles.planBtnInActive,
                      ]}
                      onPress={() => handleRespondToPlan(plan, 'in')}
                    >
                      <Ionicons
                        name={myResponse?.response === 'in' ? 'checkmark-circle' : 'hand-right'}
                        size={14}
                        color={myResponse?.response === 'in' ? '#050505' : '#F9FAFB'}
                      />
                      <Text
                        style={[
                          styles.planBtnInText,
                          myResponse?.response === 'in' && styles.planBtnInTextActive,
                        ]}
                      >
                        {myResponse?.response === 'in' ? "I'm In ✓" : "I'm In"}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.planBtnInterested,
                        { borderColor: 'rgba(255, 255, 255, 0.14)' },
                        myResponse?.response === 'interested' && styles.planBtnInterestedActive,
                      ]}
                      onPress={() => handleRespondToPlan(plan, 'interested')}
                    >
                      <Text
                        style={[
                          styles.planBtnInterestedText,
                          { color: '#E5E7EB' },
                          myResponse?.response === 'interested' && styles.planBtnInterestedTextActive,
                        ]}
                      >
                        Interested
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.planBtnSuggest, { borderColor: 'rgba(255, 255, 255, 0.14)' }]}
                      onPress={() => handleOpenSuggestModal(plan)}
                    >
                      <Ionicons name="chatbubble-ellipses-outline" size={14} color="#FFFFFF" />
                      <Text style={styles.planBtnSuggestText}>Suggest</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Creator Action: Convert to Official Activity */}
                  {plan.status === 'active' && (
                    <TouchableOpacity
                      style={[
                        styles.convertBtn,
                        { borderColor: 'rgba(255, 255, 255, 0.14)', backgroundColor: 'rgba(255, 255, 255, 0.06)' },
                      ]}
                      onPress={() => handleConvertToActivity(plan)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="flash-outline" size={15} color="#FFFFFF" />
                      <Text style={styles.convertBtnText}>Turn into FORAY Activity</Text>
                      <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
                    </TouchableOpacity>
                  )}

                  {plan.status === 'converted' && (
                    <View style={styles.convertedBadge}>
                      <Ionicons name="checkmark-done-circle" size={16} color="#FFFFFF" />
                      <Text style={styles.convertedBadgeText}>Official Activity Created</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* ─── TAB 2: FRIENDS ──────────────────────────────────────────────── */}
        {activeTab === 'friends' && (
          <View>
            {/* Pending Requests Section */}
            {pendingRequests.length > 0 && (
              <View style={styles.sectionBlock}>
                <Text style={[styles.sectionHeading, { color: '#F9FAFB' }]}>
                  Pending Connection Requests ({pendingRequests.length})
                </Text>
                {pendingRequests.map((req) => {
                  const requester = req.requester || {};
                  return (
                    <View
                      key={req.id}
                      style={[
                        styles.friendCard,
                        {
                          backgroundColor: '#0C111A',
                          borderColor: isDark ? '#2D3540' : '#E5E7EB',
                        },
                      ]}
                    >
                      {requester.avatar_url ? (
                        <Image source={{ uri: requester.avatar_url }} style={styles.friendCardAvatar} />
                      ) : (
                        <View style={styles.friendCardFallback}>
                          <Text style={styles.friendCardInitial}>
                            {(requester.first_name || 'U').charAt(0).toUpperCase()}
                          </Text>
                        </View>
                      )}
                      <View style={styles.friendCardInfo}>
                        <Text style={[styles.friendCardName, { color: '#F9FAFB' }]}>
                          {requester.first_name || 'Member'}
                        </Text>
                        <Text style={[styles.friendCardSub, { color: '#9CA3AF' }]}>
                          Wants to connect with you
                        </Text>
                      </View>
                      <View style={styles.requestActionRow}>
                        <TouchableOpacity
                          style={styles.acceptBtn}
                          onPress={() => handleAcceptRequest(req.id)}
                        >
                          <Text style={styles.acceptBtnText}>Accept</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.declineBtn}
                          onPress={() => handleDeclineRequest(req.id)}
                        >
                          <Ionicons name="close" size={16} color="#9CA3AF" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Connected Friends List */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionHeading, { color: '#F9FAFB' }]}>
                  Connected Friends ({friends.length})
                </Text>
                <TouchableOpacity onPress={handleShareInvite} style={styles.invitePill}>
                  <Ionicons name="person-add" size={13} color="#FFFFFF" />
                  <Text style={styles.invitePillText}>Invite</Text>
                </TouchableOpacity>
              </View>

              {friends.length === 0 ? (
                <View style={styles.emptyFriendsContainer}>
                  <Ionicons name="people-outline" size={40} color="#FFFFFF" />
                  <Text style={[styles.emptyFriendsTitle, { color: '#F9FAFB' }]}>
                    No connected friends yet
                  </Text>
                  <Text style={[styles.emptyFriendsDesc, { color: '#9CA3AF' }]}>
                    Invite your friends to coordinate sports, coffee, and weekend activities together!
                  </Text>
                  <TouchableOpacity style={styles.inviteBigBtn} onPress={handleShareInvite}>
                    <Ionicons name="share-social-outline" size={18} color="#050505" />
                    <Text style={styles.inviteBigBtnText}>Invite Friends</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                friends.map((friend, idx) => {
                  const partner = friend.partner || friend.user || friend;
                  const name = partner.first_name || partner.username || 'Friend';
                  const avatar = partner.avatar_url;

                  return (
                    <TouchableOpacity
                      key={partner.id || idx}
                      style={[
                        styles.friendCard,
                        {
                          backgroundColor: '#0C111A',
                          borderColor: isDark ? '#2D3540' : '#E5E7EB',
                        },
                      ]}
                      onPress={() => handleOpenProfile(partner)}
                      activeOpacity={0.8}
                    >
                      {avatar ? (
                        <Image source={{ uri: avatar }} style={styles.friendCardAvatar} />
                      ) : (
                        <View style={styles.friendCardFallback}>
                          <Text style={styles.friendCardInitial}>{name.charAt(0).toUpperCase()}</Text>
                        </View>
                      )}
                      <View style={styles.friendCardInfo}>
                        <Text style={[styles.friendCardName, { color: '#F9FAFB' }]}>
                          {name}
                        </Text>
                        <Text style={[styles.friendCardSub, { color: '#9CA3AF' }]}>
                          {partner.city || 'Bengaluru'} · Connected
                        </Text>
                      </View>

                      {/* Direct Message Button */}
                      <TouchableOpacity
                        style={[styles.chatBtn, { backgroundColor: 'rgba(255, 255, 255, 0.08)' }]}
                        onPress={() => handleOpenChat(partner)}
                      >
                        <Ionicons name="chatbubble-ellipses" size={16} color="#FFFFFF" />
                        <Text style={styles.chatBtnText}>Chat</Text>
                      </TouchableOpacity>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          </View>
        )}

        {/* ─── TAB 3: COMMON FREE TIME ────────────────────────────────────── */}
        {activeTab === 'free_time' && (
          <View>
            <View
              style={[
                styles.actionBanner,
                {
                  backgroundColor: '#0C111A',
                  borderColor: 'rgba(255, 255, 255, 0.10)',
                },
              ]}
            >
              <View style={styles.actionBannerTop}>
                <View style={[styles.actionBannerIconWrapper, { backgroundColor: 'rgba(255, 255, 255, 0.08)' }]}>
                  <Ionicons name="calendar-outline" size={18} color="#E5E7EB" />
                </View>
                <View style={styles.actionBannerTextCol}>
                  <Text style={[styles.actionBannerTitle, { color: '#F9FAFB' }]}>
                    Overlapping Free Time
                  </Text>
                  <Text style={[styles.actionBannerDesc, { color: '#9CA3AF' }]}>
                    Shared availability slots across the next 7 days without exposing calendar details.
                  </Text>
                </View>
              </View>
            </View>

            {/* Availability Slots Grid */}
            <View style={styles.slotsContainer}>
              {freeTimeSlots.map((slot) => (
                <View
                  key={slot.id}
                  style={[
                    styles.slotCard,
                    {
                      backgroundColor: '#0C111A',
                      borderColor: slot.isOverlap ? 'rgba(255, 255, 255, 0.35)' : 'rgba(255, 255, 255, 0.08)',
                    },
                  ]}
                >
                  <View style={styles.slotHeader}>
                    <View style={styles.slotDateRow}>
                      <Text style={[styles.slotDateLabel, { color: '#F9FAFB' }]}>
                        {slot.dateLabel} ({slot.dayName})
                      </Text>
                      {slot.isOverlap && (
                        <View style={styles.overlapBadge}>
                          <Ionicons name="people" size={11} color="#FFFFFF" />
                          <Text style={styles.overlapBadgeText}>High Overlap</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.slotPeriod, { color: '#FFFFFF' }]}>
                      {slot.periodLabel}
                    </Text>
                  </View>

                  <Text style={[styles.slotDescription, { color: '#9CA3AF' }]}>
                    {slot.description}
                  </Text>

                  <TouchableOpacity
                    style={styles.planSlotBtn}
                    onPress={() => {
                      setPlanTiming(`${slot.dateLabel} · ${slot.periodLabel}`);
                      handleOpenCreatePlan();
                    }}
                  >
                    <Ionicons name="flash-outline" size={13} color="#FFFFFF" />
                    <Text style={styles.planSlotBtnText}>Create Plan for this Slot</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ─── TAB 4: CIRCLE POLLS ────────────────────────────────────────── */}
        {activeTab === 'polls' && (
          <View>
            <View style={styles.pollHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionHeading, { color: '#F9FAFB' }]}>
                  Circle Polls
                </Text>
                <Text style={[styles.sectionSubHeading, { color: '#9CA3AF' }]}>
                  Decide what to do, where to eat, and which venue to pick
                </Text>
              </View>
              <TouchableOpacity
                style={styles.createPollBtn}
                onPress={() => setIsCreatePollModalVisible(true)}
              >
                <Ionicons name="add" size={16} color="#050505" />
                <Text style={styles.createPollBtnText}>New Poll</Text>
              </TouchableOpacity>
            </View>

            {polls.map((poll) => (
              <View
                key={poll.id}
                style={[
                  styles.pollCard,
                  {
                    backgroundColor: '#0C111A',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                  },
                ]}
              >
                <View style={styles.pollCardTop}>
                  <Text style={[styles.pollQuestion, { color: '#F9FAFB' }]}>
                    {poll.question}
                  </Text>
                  {poll.deadline && (
                    <Text style={[styles.pollDeadline, { color: '#9CA3AF' }]}>
                      ⏰ {poll.deadline}
                    </Text>
                  )}
                </View>

                {/* Options with Voting */}
                <View style={styles.pollOptionsContainer}>
                  {poll.options.map((opt) => {
                    const hasVoted = opt.votes.some((v) => v.userId === user?.id);
                    const pct = poll.totalVotes > 0 ? Math.round((opt.votes.length / poll.totalVotes) * 100) : 0;

                    return (
                      <TouchableOpacity
                        key={opt.id}
                        style={[
                          styles.pollOptionRow,
                          {
                            backgroundColor: '#111620',
                            borderColor: hasVoted ? 'rgba(255, 255, 255, 0.35)' : 'transparent',
                          },
                        ]}
                        onPress={() => handleVotePoll(poll.id, opt.id)}
                        activeOpacity={0.8}
                      >
                        {/* Progress Fill Background */}
                        <View
                          style={[
                            styles.pollProgressFill,
                            {
                              width: `${pct}%`,
                              backgroundColor: hasVoted ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.06)',
                            },
                          ]}
                        />

                        <View style={styles.pollOptionContent}>
                          <View style={styles.pollOptionLeft}>
                            <Ionicons
                              name={hasVoted ? 'radio-button-on' : 'radio-button-off'}
                              size={16}
                              color={hasVoted ? '#FFFFFF' : '#71717A'}
                            />
                            <Text style={[styles.pollOptionText, { color: '#F9FAFB' }]}>
                              {opt.text}
                            </Text>
                          </View>
                          <Text style={[styles.pollOptionPct, { color: hasVoted ? '#FFFFFF' : '#9CA3AF' }]}>
                            {pct}% ({opt.votes.length})
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        )}

        {/* ─── TAB 5: MEMORIES & GOALS ─────────────────────────────────────── */}
        {activeTab === 'memories' && (
          <View>
            {/* Active Challenges */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionHeading, { color: '#F9FAFB' }]}>
                Circle Challenges & Goals
              </Text>
              <Text style={[styles.sectionSubHeading, { color: '#9CA3AF' }]}>
                Group goals to stay active and achieve together
              </Text>

              {challenges.map((chal) => {
                const pct = Math.min(100, Math.round((chal.currentCount / chal.targetCount) * 100));

                return (
                  <View
                    key={chal.id}
                    style={[
                      styles.challengeCard,
                      {
                        backgroundColor: '#0C111A',
                        borderColor: 'rgba(255, 255, 255, 0.08)',
                      },
                    ]}
                  >
                    <View style={styles.chalTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.chalTitle, { color: '#F9FAFB' }]}>
                          {chal.title}
                        </Text>
                        <Text style={[styles.chalDeadline, { color: '#9CA3AF' }]}>
                          🎯 Target: {chal.targetCount} {chal.unit} · {chal.deadline}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.chalLogBtn}
                        onPress={() => handleIncrementChallenge(chal.id)}
                      >
                        <Ionicons name="add" size={14} color="#050505" />
                        <Text style={styles.chalLogBtnText}>Log +1</Text>
                      </TouchableOpacity>
                    </View>

                    {/* Progress Bar */}
                    <View style={styles.chalProgressBar}>
                      <View style={[styles.chalProgressFill, { width: `${pct}%` }]} />
                    </View>
                    <View style={styles.chalProgressLabelRow}>
                      <Text style={[styles.chalProgressText, { color: '#FFFFFF' }]}>
                        {chal.currentCount} / {chal.targetCount} {chal.unit} completed
                      </Text>
                      <Text style={[styles.chalPctText, { color: '#9CA3AF' }]}>
                        {pct}%
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Memories Timeline */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionHeading, { color: '#F9FAFB' }]}>
                Circle Memories
              </Text>
              <Text style={[styles.sectionSubHeading, { color: '#9CA3AF' }]}>
                Highlights from past activities shared with friends
              </Text>

              {memories.map((mem) => (
                <View
                  key={mem.id}
                  style={[
                    styles.memoryCard,
                    {
                      backgroundColor: '#0C111A',
                      borderColor: 'rgba(255, 255, 255, 0.08)',
                    },
                  ]}
                >
                  <Image source={{ uri: mem.photoUrl }} style={styles.memoryImg} />
                  <View style={styles.memoryContent}>
                    <Text style={[styles.memoryTitle, { color: '#F9FAFB' }]}>
                      {mem.title}
                    </Text>
                    <Text style={[styles.memoryDate, { color: '#FFFFFF' }]}>
                      {mem.dateStr}
                    </Text>
                    {mem.notes && (
                      <Text style={[styles.memoryNotes, { color: '#9CA3AF' }]}>
                        "{mem.notes}"
                      </Text>
                    )}

                    {/* Friends tagged */}
                    <View style={styles.memoryFriendsRow}>
                      <Text style={[styles.memoryWithLabel, { color: '#71717A' }]}>
                        With:
                      </Text>
                      {mem.friends.map((f, i) => (
                        <View key={f.id + i} style={styles.memoryFriendBadge}>
                          <Text style={styles.memoryFriendText}>{f.name}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {/* ─── MODAL: Create Spontaneous Plan ─────────────────────────────────── */}
      <Modal
        visible={isCreatePlanModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsCreatePlanModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: '#0C111A' }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: '#F9FAFB' }]}>
                  Who's Up for Something?
                </Text>
                <Text style={[styles.modalSubtitle, { color: '#9CA3AF' }]}>
                  Drop an idea for your friends to join
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsCreatePlanModalVisible(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={26} color="#71717A" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Plan Title */}
              <Text style={[styles.inputLabel, { color: '#D1D5DB' }]}>
                What do you want to do?
              </Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: '#111620',
                    borderColor: 'rgba(255, 255, 255, 0.12)',
                    color: '#F9FAFB',
                  },
                ]}
                placeholder="e.g. Badminton doubles match, Grab coffee & chat..."
                placeholderTextColor="#71717A"
                value={planTitle}
                onChangeText={setPlanTitle}
              />

              {/* Category Chips */}
              <Text style={[styles.inputLabel, { color: '#D1D5DB', marginTop: 12 }]}>
                Category
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.modalChipsRail}>
                {['Badminton', 'Coffee & Hangout', 'Running', 'Football', 'Tennis', 'Board Games', 'Exploration'].map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.modalChip,
                      planCategory === cat && styles.modalChipActive,
                      { borderColor: planCategory === cat ? '#FFFFFF' : 'rgba(255, 255, 255, 0.14)' },
                    ]}
                    onPress={() => setPlanCategory(cat)}
                  >
                    <Text
                      style={[
                        styles.modalChipText,
                        { color: planCategory === cat ? '#FFFFFF' : '#9CA3AF' },
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Timing selector */}
              <Text style={[styles.inputLabel, { color: '#D1D5DB', marginTop: 12 }]}>
                When?
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.modalChipsRail}>
                {['This Evening', 'Tonight (8 PM)', 'Tomorrow Morning', 'This Saturday', 'This Sunday'].map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[
                      styles.modalChip,
                      planTiming === t && styles.modalChipActive,
                      { borderColor: planTiming === t ? '#FFFFFF' : 'rgba(255, 255, 255, 0.14)' },
                    ]}
                    onPress={() => setPlanTiming(t)}
                  >
                    <Text
                      style={[
                        styles.modalChipText,
                        { color: planTiming === t ? '#FFFFFF' : '#9CA3AF' },
                      ]}
                    >
                      {t}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Location */}
              <Text style={[styles.inputLabel, { color: '#D1D5DB', marginTop: 12 }]}>
                Where? (Optional)
              </Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: '#111620',
                    borderColor: 'rgba(255, 255, 255, 0.12)',
                    color: '#F9FAFB',
                  },
                ]}
                placeholder="e.g. Play Arena, Third Wave Indiranagar..."
                placeholderTextColor="#71717A"
                value={planLocation}
                onChangeText={setPlanLocation}
              />

              {/* Notes */}
              <Text style={[styles.inputLabel, { color: '#D1D5DB', marginTop: 12 }]}>
                Notes or message (Optional)
              </Text>
              <TextInput
                style={[
                  styles.textInputArea,
                  {
                    backgroundColor: '#111620',
                    borderColor: 'rgba(255, 255, 255, 0.12)',
                    color: '#F9FAFB',
                  },
                ]}
                placeholder="e.g. Looking for 2 more people for doubles! Intermediate friendly."
                placeholderTextColor="#71717A"
                value={planNotes}
                onChangeText={setPlanNotes}
                multiline
                numberOfLines={3}
              />

              {/* Submit Button */}
              <TouchableOpacity
                style={styles.modalSubmitBtn}
                onPress={handleCreateSpontaneousPlan}
                disabled={isSubmittingPlan}
              >
                {isSubmittingPlan ? (
                  <ActivityIndicator size="small" color="#050505" />
                ) : (
                  <>
                    <Ionicons name="send" size={16} color="#050505" />
                    <Text style={styles.modalSubmitBtnText}>Post to Circle</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ─── MODAL: Suggest Another Plan ─────────────────────────────────────── */}
      <Modal
        visible={isSuggestModalVisible}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setIsSuggestModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSmallContent, { backgroundColor: '#0C111A' }]}>
            <Text style={[styles.modalTitle, { color: '#F9FAFB' }]}>
              Suggest Another Plan
            </Text>
            <Text style={[styles.modalSubtitle, { color: '#9CA3AF' }]}>
              Propose an alternative time, date or venue
            </Text>

            <TextInput
              style={[
                styles.textInputArea,
                {
                  backgroundColor: '#111620',
                  borderColor: 'rgba(255, 255, 255, 0.12)',
                  color: '#F9FAFB',
                  marginTop: 14,
                },
              ]}
              placeholder="e.g. Can we do Sunday 7 AM instead? Or Play Arena venue?"
              placeholderTextColor="#71717A"
              value={suggestNote}
              onChangeText={setSuggestNote}
              multiline
              numberOfLines={3}
            />

            <View style={styles.modalSmallBtnRow}>
              <TouchableOpacity
                style={styles.cancelSmallBtn}
                onPress={() => setIsSuggestModalVisible(false)}
              >
                <Text style={styles.cancelSmallBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.submitSmallBtn}
                onPress={handleSubmitSuggestion}
              >
                <Text style={styles.submitSmallBtnText}>Send Suggestion</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ─── MODAL: Create Poll ──────────────────────────────────────────────── */}
      <Modal
        visible={isCreatePollModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsCreatePollModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: '#0C111A' }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: '#F9FAFB' }]}>
                Create Circle Poll
              </Text>
              <TouchableOpacity onPress={() => setIsCreatePollModalVisible(false)}>
                <Ionicons name="close-circle" size={26} color="#71717A" />
              </TouchableOpacity>
            </View>

            <Text style={[styles.inputLabel, { color: '#D1D5DB' }]}>
              Question
            </Text>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: '#111620',
                  borderColor: 'rgba(255, 255, 255, 0.12)',
                  color: '#F9FAFB',
                },
              ]}
              placeholder="e.g. Which turf should we book for Saturday?"
              placeholderTextColor="#71717A"
              value={pollQuestion}
              onChangeText={setPollQuestion}
            />

            <Text style={[styles.inputLabel, { color: '#D1D5DB', marginTop: 12 }]}>
              Option 1
            </Text>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: '#111620',
                  borderColor: 'rgba(255, 255, 255, 0.12)',
                  color: '#F9FAFB',
                },
              ]}
              placeholder="e.g. Play Arena Yelahanka"
              placeholderTextColor="#71717A"
              value={pollOption1}
              onChangeText={setPollOption1}
            />

            <Text style={[styles.inputLabel, { color: '#D1D5DB', marginTop: 12 }]}>
              Option 2
            </Text>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: '#111620',
                  borderColor: 'rgba(255, 255, 255, 0.12)',
                  color: '#F9FAFB',
                },
              ]}
              placeholder="e.g. Dribble Arena Indiranagar"
              placeholderTextColor="#71717A"
              value={pollOption2}
              onChangeText={setPollOption2}
            />

            <Text style={[styles.inputLabel, { color: '#D1D5DB', marginTop: 12 }]}>
              Option 3 (Optional)
            </Text>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: '#111620',
                  borderColor: 'rgba(255, 255, 255, 0.12)',
                  color: '#F9FAFB',
                },
              ]}
              placeholder="e.g. Third Wave Coffee hangout instead"
              placeholderTextColor="#71717A"
              value={pollOption3}
              onChangeText={setPollOption3}
            />

            <TouchableOpacity style={styles.modalSubmitBtn} onPress={handleCreatePoll}>
              <Ionicons name="stats-chart" size={16} color="#050505" />
              <Text style={styles.modalSubmitBtnText}>Create Poll</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    padding: 4,
    marginRight: 10,
  },
  topNavTitleContainer: {
    flex: 1,
  },
  topNavTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    letterSpacing: -0.3,
  },
  topNavSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 1,
  },
  inviteHeaderBtn: {
    padding: 6,
  },
  tabBar: {
    borderBottomWidth: 1,
  },
  tabScrollContainer: {
    paddingHorizontal: 16,
    gap: 16,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomColor: '#FFFFFF',
  },
  tabText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  tabTextActive: {
    fontFamily: FontFamily.semiBold,
  },
  badgeCount: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radii.full,
  },
  badgeCountText: {
    color: '#050505',
    fontFamily: FontFamily.bold,
    fontSize: 10,
  },
  mainScroll: {
    flex: 1,
  },
  mainScrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  actionBanner: {
    padding: 16,
    borderRadius: Radii.xl,
    borderWidth: 1,
    marginBottom: 16,
  },
  actionBannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  actionBannerIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  actionBannerTextCol: {
    flex: 1,
  },
  actionBannerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
  },
  actionBannerDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 2,
  },
  createIdeaMainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingVertical: 11,
    borderRadius: Radii.full,
  },
  createIdeaMainBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#050505',
  },
  quickChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  quickChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  planFullCard: {
    padding: 16,
    borderRadius: Radii.xl,
    borderWidth: 1,
    marginBottom: 14,
  },
  planCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  planCreatorAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginRight: 10,
  },
  planCreatorFallback: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  planCreatorInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  planCreatorInfo: {
    flex: 1,
  },
  creatorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  planCreatorName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
  categoryPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.sm,
  },
  categoryPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: '#FFFFFF',
  },
  planTimingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  planTimingText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  dotSeparator: {
    color: '#9CA3AF',
    fontSize: 12,
  },
  planLocationText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    flexShrink: 1,
  },
  planFullTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 6,
  },
  planNotesText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    fontStyle: 'italic',
    marginBottom: 12,
  },
  rsvpStatsBox: {
    marginTop: 6,
    marginBottom: 12,
  },
  rsvpRowItem: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  rsvpCountBadge: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.sm,
    overflow: 'hidden',
  },
  avatarsRail: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  smallAvatarPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  smallAvatarText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  suggestionsBox: {
    padding: 10,
    borderRadius: Radii.md,
    marginBottom: 12,
    gap: 4,
  },
  suggestionTextItem: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  planCardActions: {
    flexDirection: 'row',
    gap: 8,
  },
  planBtnIn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    paddingVertical: 8,
    borderRadius: Radii.full,
  },
  planBtnInActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  planBtnInText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#F9FAFB',
  },
  planBtnInTextActive: {
    color: '#050505',
  },
  planBtnInterested: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  planBtnInterestedActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderColor: '#FFFFFF',
  },
  planBtnInterestedText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  planBtnInterestedTextActive: {
    color: '#FFFFFF',
  },
  planBtnSuggest: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  planBtnSuggestText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#FFFFFF',
  },
  convertBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radii.lg,
    borderWidth: 1,
    marginTop: 12,
  },
  convertBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  convertedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 10,
  },
  convertedBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#E5E7EB',
  },
  sectionBlock: {
    marginBottom: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    letterSpacing: -0.2,
  },
  sectionSubHeading: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 2,
    marginBottom: 12,
  },
  invitePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  invitePillText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  friendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: Radii.xl,
    borderWidth: 1,
    marginBottom: 10,
  },
  friendCardAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
  },
  friendCardFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  friendCardInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#E5E7EB',
  },
  friendCardInfo: {
    flex: 1,
  },
  friendCardName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
  friendCardSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 1,
  },
  chatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.full,
  },
  chatBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#FFFFFF',
  },
  requestActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  acceptBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
  },
  acceptBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#050505',
  },
  declineBtn: {
    padding: 6,
  },
  emptyFriendsContainer: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  emptyFriendsTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    marginTop: 12,
    marginBottom: 6,
  },
  emptyFriendsDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  inviteBigBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.full,
  },
  inviteBigBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#050505',
  },
  slotsContainer: {
    gap: 12,
  },
  slotCard: {
    padding: 14,
    borderRadius: Radii.xl,
    borderWidth: 1,
  },
  slotHeader: {
    marginBottom: 8,
  },
  slotDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  slotDateLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  overlapBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radii.sm,
  },
  overlapBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: '#FFFFFF',
  },
  slotPeriod: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  slotDescription: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginBottom: 10,
  },
  planSlotBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
  },
  planSlotBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#FFFFFF',
  },
  pollHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  createPollBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.full,
  },
  createPollBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#050505',
  },
  pollCard: {
    padding: 16,
    borderRadius: Radii.xl,
    borderWidth: 1,
    marginBottom: 14,
  },
  pollCardTop: {
    marginBottom: 12,
  },
  pollQuestion: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 4,
  },
  pollDeadline: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
  },
  pollOptionsContainer: {
    gap: 8,
  },
  pollOptionRow: {
    borderRadius: Radii.md,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
  },
  pollProgressFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  pollOptionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    position: 'relative',
    zIndex: 1,
  },
  pollOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  pollOptionText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    flex: 1,
  },
  pollOptionPct: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  challengeCard: {
    padding: 14,
    borderRadius: Radii.xl,
    borderWidth: 1,
    marginBottom: 12,
  },
  chalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  chalTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  chalDeadline: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    marginTop: 2,
  },
  chalLogBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  chalLogBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#050505',
  },
  chalProgressBar: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#37415130',
    overflow: 'hidden',
    marginBottom: 6,
  },
  chalProgressFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  chalProgressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chalProgressText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  chalPctText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
  },
  memoryCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 16,
  },
  memoryImg: {
    width: '100%',
    height: 160,
  },
  memoryContent: {
    padding: 14,
  },
  memoryTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  memoryDate: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    marginTop: 2,
  },
  memoryNotes: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 6,
  },
  memoryFriendsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  memoryWithLabel: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
  },
  memoryFriendBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radii.sm,
  },
  memoryFriendText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: '#00000080',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: Radii['3xl'],
    borderTopRightRadius: Radii['3xl'],
    padding: 20,
    maxHeight: '85%',
  },
  modalSmallContent: {
    margin: 20,
    borderRadius: Radii.xl,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
  },
  modalSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 2,
  },
  inputLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    marginBottom: 6,
  },
  textInput: {
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: FontFamily.regular,
    fontSize: 14,
  },
  textInputArea: {
    height: 80,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  modalChipsRail: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  modalChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
    borderWidth: 1,
    marginRight: 8,
  },
  modalChipActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  modalChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  modalSubmitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    borderRadius: Radii.full,
    marginTop: 20,
    marginBottom: 10,
  },
  modalSubmitBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#050505',
  },
  modalSmallBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  cancelSmallBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  cancelSmallBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#9CA3AF',
  },
  submitSmallBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Radii.full,
  },
  submitSmallBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#050505',
  },
});
