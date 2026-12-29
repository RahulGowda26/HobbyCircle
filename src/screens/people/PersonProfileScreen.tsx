// src/screens/people/PersonProfileScreen.tsx
// FORAY — Complete Other Person's Profile Redesign
// Distinct visitor-focused experience: Understanding another person, discovering Interests in Common,
// exploring permitted Moments, Recent Activities, and Public Communities, and managing Friendship.
// Strictly monochromatic adaptive Light/Dark glass UI, zero green/colourful accents, strict privacy & safety.

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  Share,
  Modal,
  TextInput,
  RefreshControl,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../types/navigation';
import { useAuth } from '../../hooks/useAuth';
import { ProfileService } from '../../services/profile.service';
import { ConnectionService } from '../../services/connection.service';
import { ActivityService } from '../../services/activity.service';
import { CommunityService } from '../../services/community.service';
import { PostService, type PostItem } from '../../services/post.service';
import { supabase } from '../../lib/supabase';
import type {
  ProfileRow,
  UserHobbyWithDetails,
  ActivityWithDetails,
  ConnectionStatus,
} from '../../types/database';
import type { CommunityWithDetails } from '../../types/community';
import { getHobbyImageUrl } from '../../constants/images';
import { getCanonicalAvatarUrl } from '../../utils/avatar';
import { FontFamily } from '../../theme';
import { AppDialog, GlassSurface, useGlassTokens } from '../../components/ui';
import { getBottomScrollPadding } from '../../components/navigation/GlassmorphicTabBar';
import { isActivityEnded } from '../../utils/activityDate';
import { formatActivitySchedule } from '../explore/components/DiscoveryActivityCard';
import {
  ProfileCoverHero,
  ProfileInterestTiles,
  ProfileMomentsGrid,
  ProfileCommunityLogosList,
} from '../profile/components/ProfileSharedComponents';
import { PostDetailModal } from '../profile/PostDetailModal';
import { ActivityDetailModal } from '../activities/ActivityDetailModal';

const REPORT_REASONS = [
  'Inappropriate behaviour or harassment',
  'Fake or impersonated profile',
  'Spam or solicitation',
  'Safety concern',
  'Other',
];

const isUuid = (id?: string | null): boolean =>
  Boolean(id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id));

export function PersonProfileScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const route = useRoute<RouteProp<AppStackParamList, 'PersonProfile'>>();
  const { user } = useAuth();
  const glass = useGlassTokens();

  const topInset = Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 0);

  const params: any = route.params || {};
  const targetUserId: string = params.userId || params.profileId || params.match?.profile?.id || '';
  const initialMatch = params.match;
  const isOwnProfile = Boolean(user?.id && targetUserId === user.id);

  // Data state
  const [profile, setProfile] = useState<ProfileRow | null>(initialMatch?.profile || null);
  const [hobbies, setHobbies] = useState<UserHobbyWithDetails[]>(initialMatch?.hobbies || []);
  const [myHobbies, setMyHobbies] = useState<UserHobbyWithDetails[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [activities, setActivities] = useState<ActivityWithDetails[]>([]);
  const [communities, setCommunities] = useState<CommunityWithDetails[]>([]);

  // Relationship state
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus | null>(
    initialMatch?.connectionStatus || null
  );
  const [connectionId, setConnectionId] = useState<string | null>(
    initialMatch?.connectionId || null
  );
  const [isConnectionRequester, setIsConnectionRequester] = useState<boolean>(
    Boolean(initialMatch?.isConnectionRequester)
  );
  const [isRestricted, setIsRestricted] = useState(false);

  // UI state
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBioExpanded, setIsBioExpanded] = useState(false);

  // Modals
  const [isOptionsMenuVisible, setIsOptionsMenuVisible] = useState(false);
  const [isReportModalVisible, setIsReportModalVisible] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const [selectedPost, setSelectedPost] = useState<PostItem | null>(null);
  const [selectedActivity, setSelectedActivity] = useState<ActivityWithDetails | null>(null);

  const loadProfileData = useCallback(
    async (silent = false) => {
      if (!targetUserId) {
        setIsLoading(false);
        setErrorMsg('Profile not found.');
        return;
      }

      if (!silent) setIsLoading(true);
      setErrorMsg(null);

      try {
        if (!isUuid(targetUserId)) {
          setIsLoading(false);
          return;
        }

        // Check block status first for safety
        if (user?.id && !isOwnProfile) {
          const blocked = await ConnectionService.isBlockedBetween(user.id, targetUserId).catch(
            () => false
          );
          if (blocked) {
            setIsRestricted(true);
            setIsLoading(false);
            setIsRefreshing(false);
            return;
          }
        }

        // Tier 1: Core profile, target hobbies, my hobbies, and connection status
        const [pubProfile, targetHobbies, callerHobbies, conn] = await Promise.all([
          ProfileService.getPublicProfile(targetUserId, true),
          ProfileService.getUserHobbies(targetUserId).catch(() => []),
          user?.id ? ProfileService.getUserHobbies(user.id).catch(() => []) : Promise.resolve([]),
          user?.id && !isOwnProfile
            ? ConnectionService.getConnectionBetween(user.id, targetUserId).catch(() => null)
            : Promise.resolve(null),
        ]);

        if (!pubProfile) {
          setErrorMsg('This profile is unavailable.');
          setIsLoading(false);
          setIsRefreshing(false);
          return;
        }

        const connStatus = (conn?.status as ConnectionStatus) || null;
        if (!isOwnProfile && pubProfile.open_to_new_people === false && connStatus !== 'accepted') {
          setProfile(pubProfile);
          setIsRestricted(true);
          setIsLoading(false);
          setIsRefreshing(false);
          return;
        }

        setIsRestricted(false);
        setProfile(pubProfile);
        setHobbies(targetHobbies || []);
        setMyHobbies(callerHobbies || []);
        setConnectionStatus(connStatus);
        setConnectionId(conn?.id || null);
        setIsConnectionRequester(Boolean(conn && user?.id && conn.requester_id === user.id));

        // Tier 2: Permitted Moments, Activities & Communities
        const [postsRes, actsRes, commsRes] = await Promise.allSettled([
          PostService.getUserPosts(targetUserId, user?.id),
          ActivityService.getUserProfileActivities(targetUserId),
          CommunityService.getMyCommunities(targetUserId),
        ]);

        if (postsRes.status === 'fulfilled') {
          setPosts(postsRes.value || []);
        }
        if (actsRes.status === 'fulfilled' && actsRes.value) {
          const combined = [
            ...(actsRes.value.upcoming || []),
            ...(actsRes.value.completed || []),
          ];
          // Privacy & safety: exclude cancelled, pending, and invite-only activities
          const seen = new Set<string>();
          const visibleActs = combined.filter((a) => {
            if (!a || !a.id || seen.has(a.id)) return false;
            if (a.status === 'cancelled' || a.who_can_join === 'invite_only') return false;
            if (a.approval_status === 'pending_approval' || a.approval_status === 'rejected') {
              return false;
            }
            seen.add(a.id);
            return true;
          });
          setActivities(visibleActs);
        }
        if (commsRes.status === 'fulfilled') {
          // Exclude private communities from visitor view unless own profile
          const visibleComms = (commsRes.value || []).filter(
            (c) => isOwnProfile || c.visibility !== 'private'
          );
          setCommunities(visibleComms);
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to load profile.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [targetUserId, user?.id, isOwnProfile]
  );

  useEffect(() => {
    void loadProfileData();
  }, [loadProfileData]);

  // Realtime sync on connection or post updates
  useEffect(() => {
    if (!isUuid(targetUserId)) return;
    const channel = supabase
      .channel(`person_profile_${targetUserId}_${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'connections' }, () => {
        void loadProfileData(true);
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'posts', filter: `user_id=eq.${targetUserId}` },
        () => {
          void loadProfileData(true);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [targetUserId, loadProfileData]);

  const displayName = useMemo(() => {
    const full = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim();
    return full || 'Member';
  }, [profile]);

  const handleText = profile?.username ? `@${profile.username.replace(/^@/, '')}` : null;
  const coverUrl =
    profile?.cover_image_url ||
    (profile as any)?.cover_photo_url ||
    (profile as any)?.cover_url ||
    null;

  // Compute Interests in Common
  const sharedInterests = useMemo(() => {
    if (myHobbies.length === 0 || hobbies.length === 0) return [];
    const myIds = new Set(myHobbies.map((h) => h.hobby_id));
    const myNames = new Set(myHobbies.map((h) => (h.hobby?.name || '').toLowerCase().trim()));
    return hobbies
      .filter(
        (h) =>
          myIds.has(h.hobby_id) ||
          myNames.has((h.hobby?.name || '').toLowerCase().trim())
      )
      .map((h) => ({
        id: h.id,
        name: h.hobby?.name || 'Interest',
        subtitle: 'In common',
        imageUrl: h.hobby?.image_url || getHobbyImageUrl(h.hobby?.name),
      }));
  }, [myHobbies, hobbies]);

  // Friendship action handlers
  const handleConnect = useCallback(async () => {
    if (!user?.id || isConnecting || isOwnProfile || isRestricted) return;
    setIsConnecting(true);
    try {
      if (connectionStatus === 'pending' && !isConnectionRequester && connectionId) {
        await ConnectionService.acceptRequest(connectionId);
        setConnectionStatus('accepted');
        AppDialog.success('Friends', `You are now friends with ${displayName}.`);
      } else if (connectionStatus === 'pending' && connectionId) {
        const ok = await AppDialog.confirm({
          title: 'Withdraw Request',
          message: `Cancel your friend request to ${displayName}?`,
          confirmText: 'Withdraw',
          cancelText: 'Keep',
          isDestructive: true,
        });
        if (ok) {
          await ConnectionService.cancelRequest(connectionId);
          setConnectionStatus(null);
          setConnectionId(null);
          setIsConnectionRequester(false);
        }
      } else if (connectionStatus === 'accepted' && connectionId) {
        const ok = await AppDialog.confirm({
          title: 'Remove Friend',
          message: `Remove ${displayName} from your friends?`,
          confirmText: 'Remove',
          cancelText: 'Cancel',
          isDestructive: true,
        });
        if (ok) {
          await ConnectionService.removeConnection(connectionId);
          setConnectionStatus(null);
          setConnectionId(null);
        }
      } else {
        const res = await ConnectionService.sendRequest(user.id, targetUserId);
        setConnectionStatus(res.status);
        setConnectionId(res.id);
        setIsConnectionRequester(true);
        AppDialog.success('Request Sent', `Friend request sent to ${displayName}.`);
      }
    } catch (err: any) {
      AppDialog.error('Notice', err?.message || 'Unable to update friendship.');
    } finally {
      setIsConnecting(false);
    }
  }, [
    user?.id,
    isConnecting,
    isOwnProfile,
    isRestricted,
    connectionStatus,
    isConnectionRequester,
    connectionId,
    targetUserId,
    displayName,
  ]);

  const handleDeclineRequest = useCallback(async () => {
    if (!connectionId || isConnecting) return;
    setIsConnecting(true);
    try {
      await ConnectionService.declineRequest(connectionId);
      setConnectionStatus(null);
      setConnectionId(null);
      setIsConnectionRequester(false);
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Could not decline request.');
    } finally {
      setIsConnecting(false);
    }
  }, [connectionId, isConnecting]);

  const handleMessage = useCallback(() => {
    if (connectionStatus !== 'accepted' && !isOwnProfile) return;
    navigation.navigate('Chat', {
      connectionId: connectionId || undefined,
      partnerId: targetUserId,
      partnerName: displayName,
      partnerAvatarUrl: getCanonicalAvatarUrl(profile),
    });
  }, [connectionStatus, isOwnProfile, navigation, connectionId, targetUserId, displayName, profile]);

  const handleShareProfile = useCallback(async () => {
    try {
      await Share.share({
        title: `${displayName} on FORAY`,
        message: `Check out ${displayName}'s profile on FORAY.`,
      });
    } catch {}
  }, [displayName]);

  const handleBlockUser = useCallback(async () => {
    if (!user?.id || isOwnProfile) return;
    const ok = await AppDialog.confirm({
      title: 'Block User',
      message: `Block ${displayName}? You will no longer see each other's profiles or messages.`,
      confirmText: 'Block',
      cancelText: 'Cancel',
      isDestructive: true,
    });
    if (!ok) return;
    try {
      await ConnectionService.blockUser(user.id, targetUserId);
      setIsRestricted(true);
      AppDialog.success('Blocked', `${displayName} has been blocked.`);
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Could not block user.');
    }
  }, [user?.id, isOwnProfile, displayName, targetUserId]);

  const handleSubmitReport = useCallback(async () => {
    if (!user?.id || isSubmittingReport) return;
    setIsSubmittingReport(true);
    try {
      await ConnectionService.reportUser(
        user.id,
        targetUserId,
        reportReason,
        reportDetails.trim() || undefined
      );
      setIsReportModalVisible(false);
      setReportDetails('');
      AppDialog.success('Report Submitted', 'Thank you. Our safety team will review this report.');
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Unable to submit report.');
    } finally {
      setIsSubmittingReport(false);
    }
  }, [user?.id, targetUserId, reportReason, reportDetails, isSubmittingReport]);

  if (isLoading) {
    return (
      <View style={[styles.centerState, { backgroundColor: glass.canvasBg }]}>
        <StatusBar barStyle={glass.statusBarStyle} />
        <ActivityIndicator size="small" color={glass.textPrimary} />
        <Text style={[styles.stateText, { color: glass.textSecondary }]}>Loading profile...</Text>
      </View>
    );
  }

  if (isRestricted || errorMsg) {
    return (
      <View style={[styles.centerState, { backgroundColor: glass.canvasBg, padding: 24 }]}>
        <StatusBar barStyle={glass.statusBarStyle} />
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={[styles.backFallbackBtn, { top: topInset + 12 }]}
        >
          <Ionicons name="arrow-back" size={22} color={glass.textPrimary} />
        </TouchableOpacity>
        <GlassSurface level="secondary" borderRadius={20} contentStyle={styles.restrictedCard}>
          <Ionicons name="lock-closed-outline" size={28} color={glass.textSecondary} />
          <Text style={[styles.restrictedTitle, { color: glass.textPrimary }]}>
            {isRestricted ? 'Profile Unavailable' : 'Could Not Load Profile'}
          </Text>
          <Text style={[styles.restrictedSub, { color: glass.textSecondary }]}>
            {isRestricted
              ? 'This profile is private or unavailable to view.'
              : errorMsg}
          </Text>
        </GlassSurface>
      </View>
    );
  }

  const isPendingIncoming = connectionStatus === 'pending' && !isConnectionRequester;
  const isPendingOutgoing = connectionStatus === 'pending' && isConnectionRequester;
  const isFriends = connectionStatus === 'accepted';

  return (
    <View style={[styles.root, { backgroundColor: glass.canvasBg }]}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: getBottomScrollPadding(insets.bottom) }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              setIsRefreshing(true);
              void loadProfileData(true);
            }}
            tintColor={glass.textPrimary}
          />
        }
      >
        {/* A. Immersive Profile Introduction */}
        <ProfileCoverHero
          coverUrl={coverUrl}
          avatarUrl={getCanonicalAvatarUrl(profile)}
          displayName={displayName}
          topInset={topInset}
          onBack={() => navigation.goBack()}
          rightActions={
            <TouchableOpacity
              onPress={() => setIsOptionsMenuVisible(true)}
              style={styles.heroCircleBtn}
              accessibilityLabel="Profile options"
            >
              <Ionicons name="ellipsis-horizontal" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          }
        />

        {/* Identity & Shared Interest Indication */}
        <View style={styles.identitySection}>
          <View style={styles.nameRow}>
            <Text style={[styles.displayName, { color: glass.textPrimary }]}>{displayName}</Text>
            {profile?.is_verified && (
              <Ionicons name="checkmark-circle" size={18} color={glass.textPrimary} />
            )}
          </View>

          {handleText ? (
            <Text style={[styles.handleText, { color: glass.textSecondary }]}>{handleText}</Text>
          ) : null}

          <View style={styles.metaLine}>
            {profile?.city ? (
              <View style={styles.metaChip}>
                <Ionicons name="location-outline" size={13} color={glass.textMuted} />
                <Text style={[styles.metaText, { color: glass.textMuted }]}>{profile.city}</Text>
              </View>
            ) : null}
            {!isOwnProfile && sharedInterests.length > 0 && (
              <View style={[styles.sharedBadge, { backgroundColor: glass.pillTint }]}>
                <Text style={[styles.sharedBadgeText, { color: glass.textPrimary }]}>
                  {sharedInterests.length}{' '}
                  {sharedInterests.length === 1 ? 'interest' : 'interests'} in common
                </Text>
              </View>
            )}
          </View>

          {/* B. Connection Actions */}
          {isOwnProfile ? (
            <View style={styles.actionsRow}>
              <TouchableOpacity
                onPress={() => navigation.navigate('MainTabs', { screen: 'ProfileTab' } as any)}
                style={[styles.primaryActionBtn, { backgroundColor: glass.controlActiveBg }]}
              >
                <Text style={[styles.primaryActionText, { color: glass.controlActiveText }]}>
                  Edit Profile
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => void handleShareProfile()}
                style={[
                  styles.secondaryActionBtn,
                  { backgroundColor: glass.pillTint, borderColor: glass.pillBorder },
                ]}
              >
                <Text style={[styles.secondaryActionText, { color: glass.textPrimary }]}>
                  Share
                </Text>
              </TouchableOpacity>
            </View>
          ) : isPendingIncoming ? (
            <View style={styles.actionsRow}>
              <TouchableOpacity
                onPress={() => void handleConnect()}
                disabled={isConnecting}
                style={[styles.primaryActionBtn, { backgroundColor: glass.controlActiveBg }]}
              >
                <Text style={[styles.primaryActionText, { color: glass.controlActiveText }]}>
                  Respond to Request · Accept
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => void handleDeclineRequest()}
                disabled={isConnecting}
                style={[
                  styles.secondaryActionBtn,
                  { backgroundColor: glass.pillTint, borderColor: glass.pillBorder },
                ]}
              >
                <Text style={[styles.secondaryActionText, { color: glass.textPrimary }]}>
                  Decline
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.actionsRow}>
              <TouchableOpacity
                onPress={() => void handleConnect()}
                disabled={isConnecting}
                style={[
                  isFriends || isPendingOutgoing ? styles.secondaryActionBtnFlex : styles.primaryActionBtn,
                  isFriends || isPendingOutgoing
                    ? { backgroundColor: glass.pillTint, borderColor: glass.pillBorder }
                    : { backgroundColor: glass.controlActiveBg },
                ]}
              >
                {isConnecting ? (
                  <ActivityIndicator
                    size="small"
                    color={isFriends || isPendingOutgoing ? glass.textPrimary : glass.controlActiveText}
                  />
                ) : (
                  <Text
                    style={[
                      isFriends || isPendingOutgoing
                        ? styles.secondaryActionText
                        : styles.primaryActionText,
                      {
                        color:
                          isFriends || isPendingOutgoing
                            ? glass.textPrimary
                            : glass.controlActiveText,
                      },
                    ]}
                  >
                    {isFriends ? 'Friends' : isPendingOutgoing ? 'Request Sent' : 'Add Friend'}
                  </Text>
                )}
              </TouchableOpacity>

              {isFriends && (
                <TouchableOpacity
                  onPress={handleMessage}
                  style={[styles.primaryActionBtn, { backgroundColor: glass.controlActiveBg }]}
                >
                  <Ionicons name="chatbubble-outline" size={15} color={glass.controlActiveText} />
                  <Text style={[styles.primaryActionText, { color: glass.controlActiveText }]}>
                    Message
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        {/* 1. Interests in Common */}
        {!isOwnProfile && (
          <View style={styles.sectionBlockNoPad}>
            <Text style={[styles.sectionTitlePad, { color: glass.textPrimary }]}>
              Interests in Common
            </Text>
            {sharedInterests.length > 0 ? (
              <ProfileInterestTiles
                items={sharedInterests}
                onPressItem={(item) =>
                  navigation.navigate('MainTabs', {
                    screen: 'DiscoverTab',
                    params: { initialDestination: 'activities', filterCategory: item.name },
                  } as any)
                }
              />
            ) : (
              <Text style={[styles.emptyLine, { paddingHorizontal: 20, color: glass.textMuted }]}>
                No overlapping interests with {displayName} yet.
              </Text>
            )}
          </View>
        )}

        {/* 2. About */}
        {(profile?.bio || profile?.occupation || profile?.languages || profile?.city) && (
          <View style={[styles.sectionBlock, styles.sectionDivider]}>
            <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>About</Text>
            {profile?.bio ? (
              <Text style={[styles.aboutBody, { color: glass.textSecondary }]}>
                {profile.bio}
              </Text>
            ) : null}
            {profile?.city ? (
              <View style={styles.aboutLocationRow}>
                <Ionicons name="location-outline" size={14} color={glass.textMuted} />
                <Text style={[styles.aboutMeta, { color: glass.textMuted }]}>{profile.city}</Text>
              </View>
            ) : null}
            {profile?.occupation ? (
              <Text style={[styles.aboutMeta, { color: glass.textMuted }]}>
                {profile.occupation}
              </Text>
            ) : null}
            {profile?.languages ? (
              <Text style={[styles.aboutMeta, { color: glass.textMuted }]}>
                Languages: {profile.languages}
              </Text>
            ) : null}
          </View>
        )}

        {/* 3. Hobbies */}
        <View style={[styles.sectionBlock, styles.sectionDivider]}>
          <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>Hobbies</Text>
          {hobbies.length > 0 ? (
            <View style={styles.hobbiesGrid}>
              {hobbies.map((uh) => {
                const label = uh.hobby?.name || 'Hobby';
                const lower = label.toLowerCase();
                const iconName: keyof typeof Ionicons.glyphMap =
                  lower.includes('photo') ? 'camera-outline'
                  : lower.includes('cycl') ? 'bicycle-outline'
                  : lower.includes('hik') || lower.includes('trek') ? 'trail-sign-outline'
                  : lower.includes('foot') || lower.includes('crick') || lower.includes('sport') ? 'football-outline'
                  : lower.includes('fit') || lower.includes('gym') || lower.includes('run') ? 'barbell-outline'
                  : lower.includes('gam') || lower.includes('board') || lower.includes('chess') ? 'game-controller-outline'
                  : lower.includes('music') || lower.includes('guitar') ? 'musical-notes-outline'
                  : lower.includes('dance') ? 'sparkles-outline'
                  : lower.includes('food') || lower.includes('cook') ? 'cafe-outline'
                  : 'compass-outline';
                return (
                  <View key={uh.id || uh.hobby_id} style={styles.hobbyTile}>
                    <Ionicons name={iconName} size={16} color="#E5E7EB" />
                    <Text style={styles.hobbyTileText} numberOfLines={1}>
                      {label}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <Text style={[styles.emptyLine, { color: glass.textMuted }]}>
              No hobbies listed yet.
            </Text>
          )}
        </View>

        {/* 4. Moments */}
        <View style={[styles.sectionBlock, styles.sectionDivider]}>
          <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>Moments</Text>
          <ProfileMomentsGrid
            posts={posts}
            emptyTitle="No moments shared"
            emptySubtitle={`${displayName} hasn't shared any public moments yet.`}
            onPressPost={(post) => setSelectedPost(post)}
          />
        </View>

        {/* 5. Recent Activities */}
        {activities.length > 0 && (
          <View style={[styles.sectionBlock, styles.sectionDivider]}>
            <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>Recent Activities</Text>
            <View style={styles.stackGap}>
              {activities.slice(0, 5).map((act) => {
                const isEnded = isActivityEnded(act);
                const photo = act.photo_url || getHobbyImageUrl(act.hobby?.name, act.title);
                return (
                  <TouchableOpacity
                    key={act.id}
                    activeOpacity={0.78}
                    onPress={() => setSelectedActivity(act)}
                    style={[styles.activityRow, styles.activityRowEditorial]}
                  >
                    <Image
                      source={{ uri: photo }}
                      style={[styles.activityThumb, { backgroundColor: glass.mediaPlaceholderBg }]}
                      resizeMode="cover"
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[styles.activityTitle, { color: glass.textPrimary }]} numberOfLines={1}>
                        {act.title}
                      </Text>
                      <Text style={[styles.activityMeta, { color: glass.textSecondary }]} numberOfLines={1}>
                        {formatActivitySchedule(act.scheduled_at)} · {act.location_name || 'Area confirmed'}
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: glass.pillTint }]}>
                      <Text style={[styles.statusBadgeText, { color: glass.textPrimary }]}>
                        {isEnded ? 'Completed' : 'Joined'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* 6. Communities */}
        {communities.length > 0 && (
          <View style={[styles.sectionBlock, styles.sectionDivider]}>
            <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>Communities</Text>
            <ProfileCommunityLogosList
              communities={communities.slice(0, 6)}
              onPressCommunity={(comm) =>
                navigation.navigate('CommunityDetail', { communityId: comm.id })
              }
            />
          </View>
        )}
      </ScrollView>

      {/* Options Bottom Sheet */}
      <Modal
        visible={isOptionsMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOptionsMenuVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setIsOptionsMenuVisible(false)}
        >
          <GlassSurface
            level="primary"
            borderRadius={18}
            style={[styles.menuCard, { backgroundColor: glass.canvasBg }]}
            contentStyle={styles.menuInner}
          >
            <TouchableOpacity
              onPress={() => {
                setIsOptionsMenuVisible(false);
                void handleShareProfile();
              }}
              style={styles.menuItem}
            >
              <Text style={[styles.menuText, { color: glass.textPrimary }]}>Share Profile</Text>
            </TouchableOpacity>
            {!isOwnProfile && (
              <>
                <TouchableOpacity
                  onPress={() => {
                    setIsOptionsMenuVisible(false);
                    setIsReportModalVisible(true);
                  }}
                  style={styles.menuItem}
                >
                  <Text style={[styles.menuText, { color: glass.textPrimary }]}>Report User</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setIsOptionsMenuVisible(false);
                    void handleBlockUser();
                  }}
                  style={styles.menuItem}
                >
                  <Text style={[styles.menuText, { color: '#EF4444' }]}>Block User</Text>
                </TouchableOpacity>
              </>
            )}
          </GlassSurface>
        </TouchableOpacity>
      </Modal>

      {/* Report Modal */}
      <Modal
        visible={isReportModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsReportModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <GlassSurface
            level="primary"
            borderRadius={20}
            style={[styles.reportCard, { backgroundColor: glass.canvasBg }]}
            contentStyle={styles.reportInner}
          >
            <Text style={[styles.reportTitle, { color: glass.textPrimary }]}>
              Report {displayName}
            </Text>
            {REPORT_REASONS.map((r) => (
              <TouchableOpacity
                key={r}
                onPress={() => setReportReason(r)}
                style={[
                  styles.reasonRow,
                  {
                    backgroundColor:
                      reportReason === r ? glass.controlActiveBg : glass.pillTint,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.reasonText,
                    {
                      color:
                        reportReason === r ? glass.controlActiveText : glass.textPrimary,
                    },
                  ]}
                >
                  {r}
                </Text>
              </TouchableOpacity>
            ))}
            <TextInput
              value={reportDetails}
              onChangeText={setReportDetails}
              placeholder="Additional context (optional)"
              placeholderTextColor={glass.textMuted}
              style={[
                styles.reportInput,
                { color: glass.textPrimary, borderColor: glass.divider },
              ]}
              multiline
            />
            <View style={styles.reportActions}>
              <TouchableOpacity onPress={() => setIsReportModalVisible(false)}>
                <Text style={[styles.menuText, { color: glass.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => void handleSubmitReport()}
                disabled={isSubmittingReport}
                style={[styles.submitReportBtn, { backgroundColor: glass.controlActiveBg }]}
              >
                <Text style={[styles.primaryActionText, { color: glass.controlActiveText }]}>
                  {isSubmittingReport ? 'Submitting...' : 'Submit Report'}
                </Text>
              </TouchableOpacity>
            </View>
          </GlassSurface>
        </View>
      </Modal>

      {selectedPost && (
        <PostDetailModal
          visible={Boolean(selectedPost)}
          post={selectedPost}
          currentUserId={user?.id || ''}
          onClose={() => setSelectedPost(null)}
          onPostDeleted={() => {
            setSelectedPost(null);
            void loadProfileData(true);
          }}
        />
      )}

      {selectedActivity && (
        <ActivityDetailModal
          visible={Boolean(selectedActivity)}
          activity={selectedActivity}
          currentUserId={user?.id || ''}
          onClose={() => setSelectedActivity(null)}
          onJoin={async (act) => {
            if (!user?.id) return;
            await ActivityService.joinActivity(act.id, user.id);
            void loadProfileData(true);
          }}
          onRefresh={() => void loadProfileData(true)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  sectionDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingTop: 18,
  },
  aboutBody: {
    fontFamily: FontFamily.regular,
    fontSize: 14.5,
    lineHeight: 21,
  },
  aboutLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  emptyLine: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    lineHeight: 19,
  },
  hobbiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  hobbyTile: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#121418',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  hobbyTileText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    color: '#F3F4F6',
  },
  activityRowEditorial: {
    paddingVertical: 8,
    paddingHorizontal: 0,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  stateText: { fontFamily: FontFamily.medium, fontSize: 14 },
  backFallbackBtn: {
    position: 'absolute',
    left: 16,
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restrictedCard: { padding: 28, alignItems: 'center', gap: 8, width: '100%', maxWidth: 320 },
  restrictedTitle: { fontFamily: FontFamily.bold, fontSize: 17 },
  restrictedSub: { fontFamily: FontFamily.regular, fontSize: 13.5, textAlign: 'center', lineHeight: 19 },
  heroCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(5, 6, 8, 0.52)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  identitySection: {
    paddingHorizontal: 20,
    gap: 4,
    marginBottom: 22,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  displayName: { fontFamily: FontFamily.extraBold, fontSize: 26, letterSpacing: -0.6 },
  handleText: { fontFamily: FontFamily.medium, fontSize: 14 },
  metaLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  metaChip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontFamily: FontFamily.regular, fontSize: 13 },
  sharedBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  sharedBadgeText: { fontFamily: FontFamily.semiBold, fontSize: 12 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  primaryActionBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryActionText: { fontFamily: FontFamily.bold, fontSize: 14 },
  secondaryActionBtn: {
    paddingHorizontal: 18,
    height: 42,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionBtnFlex: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionText: { fontFamily: FontFamily.bold, fontSize: 14 },
  sectionBlock: { paddingHorizontal: 16, marginBottom: 24, gap: 12 },
  sectionBlockNoPad: { marginBottom: 24, gap: 12 },
  sectionTitle: { fontFamily: FontFamily.bold, fontSize: 18, letterSpacing: -0.3 },
  sectionTitlePad: { fontFamily: FontFamily.bold, fontSize: 18, letterSpacing: -0.3, paddingHorizontal: 16 },
  emptyCard: { padding: 18, gap: 4 },
  emptyTitle: { fontFamily: FontFamily.bold, fontSize: 14.5 },
  emptySub: { fontFamily: FontFamily.regular, fontSize: 13, lineHeight: 18 },
  aboutCard: { padding: 16, gap: 8 },
  aboutText: { fontFamily: FontFamily.regular, fontSize: 14, lineHeight: 20 },
  aboutMeta: { fontFamily: FontFamily.medium, fontSize: 13 },
  stackGap: { gap: 10 },
  activityRow: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12 },
  activityThumb: { width: 48, height: 48, borderRadius: 10 },
  activityTitle: { fontFamily: FontFamily.bold, fontSize: 14.5 },
  activityMeta: { fontFamily: FontFamily.regular, fontSize: 12.5 },
  statusBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  statusBadgeText: { fontFamily: FontFamily.semiBold, fontSize: 11 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  menuCard: { width: '100%', maxWidth: 300 },
  menuInner: { paddingVertical: 8 },
  menuItem: { paddingHorizontal: 18, paddingVertical: 14 },
  menuText: { fontFamily: FontFamily.semiBold, fontSize: 15 },
  reportCard: { width: '100%', maxWidth: 360 },
  reportInner: { padding: 20, gap: 10 },
  reportTitle: { fontFamily: FontFamily.bold, fontSize: 17, marginBottom: 4 },
  reasonRow: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 },
  reasonText: { fontFamily: FontFamily.medium, fontSize: 13.5 },
  reportInput: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    padding: 10,
    minHeight: 70,
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
  },
  reportActions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 16, marginTop: 6 },
  submitReportBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
});

export default PersonProfileScreen;
