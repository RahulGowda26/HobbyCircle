// src/screens/profile/ProfileScreen.tsx
// FORAY — Complete My Profile Redesign
// Personal identity, self-expression, Your FORAY Journey, Progression, Interests,
// Moments gallery, Activity History, Communities, Connections, and Profile Management.
// Strictly monochromatic UI, adaptive Light/Dark crystal-clear glass, 100% real data.

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
  Share,
  Modal,
  StatusBar,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

import { useAuth } from '../../hooks/useAuth';
import { supabase } from '../../lib/supabase';
import { AppDialog, GlassSurface, useGlassTokens } from '../../components/ui';
import { SyncService } from '../../services/sync.service';
import { FontFamily, useAppTheme } from '../../theme';

import { ProfileService } from '../../services/profile.service';
import { ActivityService } from '../../services/activity.service';
import { CommunityService } from '../../services/community.service';
import { ConnectionService } from '../../services/connection.service';
import { ReviewService } from '../../services/review.service';
import { PostService, type PostItem } from '../../services/post.service';
import { SavedService, type SavedItem } from '../../services/saved.service';
import { StreakService } from '../../services/streak.service';
import { ReputationService } from '../../services/reputation.service';
import type { WeeklyStreakData } from '../../types/reputation';

import { getHobbyImageUrl } from '../../constants/images';
import { getCanonicalAvatarUrl } from '../../utils/avatar';
import { getBottomScrollPadding } from '../../components/navigation/GlassmorphicTabBar';
import { isActivityEnded } from '../../utils/activityDate';
import { formatActivitySchedule } from '../explore/components/DiscoveryActivityCard';

import {
  ProfileCoverHero,
  ProfileJourneyMetrics,
  ProfileInterestTiles,
  ProfileMomentsGrid,
  ProfileCommunityLogosList,
  ProfileConnectionsPreview,
} from './components/ProfileSharedComponents';

// Modals
import { EditProfileModal } from './EditProfileModal';
import { HobbiesModal } from './HobbiesModal';
import { AvailabilityModal } from './AvailabilityModal';
import { CreatePostModal } from './CreatePostModal';
import { PostDetailModal } from './PostDetailModal';
import { SettingsModal } from './SettingsModal';
import { ConnectionsModal } from './ConnectionsModal';
import { ActivityDetailModal } from '../activities/ActivityDetailModal';
import { SavedItemsModal } from './SavedItemsModal';
import { ReviewsModal } from './ReviewsModal';
import { AllActivitiesModal } from './AllActivitiesModal';
import { AllCommunitiesModal } from './AllCommunitiesModal';
import { AllPostsModal } from './AllPostsModal';
import { HelpSupportModal } from './HelpSupportModal';

import type {
  ProfileRow,
  UserHobbyWithDetails,
  ActivityWithDetails,
  CommunityWithDetails,
  UserLocationRow,
  UserAvailabilityRow,
  UserReviewWithDetails,
  RatingSummary,
} from '../../types/database';

function formatAvailabilitySummary(slots: UserAvailabilityRow[]): string {
  if (!slots || slots.length === 0) return 'Not configured';
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const uniqueDays = Array.from(new Set(slots.map((s) => days[s.day_of_week] || ''))).filter(Boolean);
  const periods = Array.from(new Set(slots.map((s) => s.time_period)));
  if (uniqueDays.length === 0) return `${slots.length} slots`;
  return `${uniqueDays.slice(0, 3).join(', ')}${uniqueDays.length > 3 ? '…' : ''} · ${periods.join(', ')}`;
}

export function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { width: viewportWidth } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && viewportWidth >= 960;
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const glass = useGlassTokens();
  const { preference } = useAppTheme();

  const topInset = Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 0);

  // Data states
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [hobbies, setHobbies] = useState<UserHobbyWithDetails[]>([]);
  const [activities, setActivities] = useState<ActivityWithDetails[]>([]);
  const [communities, setCommunities] = useState<CommunityWithDetails[]>([]);
  const [connections, setConnections] = useState<ProfileRow[]>([]);
  const [userLocation, setUserLocation] = useState<UserLocationRow | null>(null);
  const [availability, setAvailability] = useState<UserAvailabilityRow[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [reviews, setReviews] = useState<UserReviewWithDetails[]>([]);
  const [ratingSummary, setRatingSummary] = useState<RatingSummary | null>(null);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [streakData, setStreakData] = useState<WeeklyStreakData | null>(null);
  const [reputationScore, setReputationScore] = useState<number>(100);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Modal states
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [isHobbiesModalVisible, setIsHobbiesModalVisible] = useState(false);
  const [isAvailabilityModalVisible, setIsAvailabilityModalVisible] = useState(false);
  const [isCreatePostModalVisible, setIsCreatePostModalVisible] = useState(false);
  const [isSettingsModalVisible, setIsSettingsModalVisible] = useState(false);
  const [isConnectionsModalVisible, setIsConnectionsModalVisible] = useState(false);
  const [isSavedItemsModalVisible, setIsSavedItemsModalVisible] = useState(false);
  const [isReviewsModalVisible, setIsReviewsModalVisible] = useState(false);
  const [isAllActivitiesModalVisible, setIsAllActivitiesModalVisible] = useState(false);
  const [isAllCommunitiesModalVisible, setIsAllCommunitiesModalVisible] = useState(false);
  const [isAllPostsModalVisible, setIsAllPostsModalVisible] = useState(false);
  const [isHelpModalVisible, setIsHelpModalVisible] = useState(false);
  const [isQrModalVisible, setIsQrModalVisible] = useState(false);
  const [isOverflowVisible, setIsOverflowVisible] = useState(false);

  const [selectedPost, setSelectedPost] = useState<PostItem | null>(null);
  const [selectedActivity, setSelectedActivity] = useState<ActivityWithDetails | null>(null);

  const loadProfile = useCallback(
    async (silent = false) => {
      if (!user?.id) return;
      if (!silent) setIsLoading(true);
      try {
        const [
          prof,
          hobsRes,
          acts,
          comms,
          conns,
          loc,
          avail,
          userPosts,
          userReviews,
          userRating,
          saved,
          streak,
          rep,
        ] = await Promise.all([
          ProfileService.getProfile(user.id, true),
          supabase.from('user_hobbies').select('*, hobby:hobbies(*)').eq('user_id', user.id),
          ActivityService.getMyActivities(user.id).catch(() => []),
          CommunityService.getMyCommunities(user.id).catch(() => []),
          ConnectionService.getAcceptedConnections(user.id).catch(() => []),
          ProfileService.getUserLocation(user.id).catch(() => null),
          ProfileService.getUserAvailability(user.id).catch(() => []),
          PostService.getUserPosts(user.id, user.id).catch(() => []),
          ReviewService.getUserReviews(user.id).catch(() => []),
          ReviewService.getUserRatingSummary(user.id).catch(() => null),
          SavedService.getSavedItems(user.id).catch(() => []),
          StreakService.getUserStreak(user.id).catch(() => null),
          ReputationService.getReputation('participant', user.id).catch(() => null),
        ]);

        setProfile(prof);
        setHobbies((hobsRes.data || []) as UserHobbyWithDetails[]);
        setActivities(acts || []);
        setCommunities(comms || []);
        setConnections(conns || []);
        setUserLocation(loc);
        setAvailability(avail || []);
        setPosts(userPosts || []);
        setReviews(userReviews || []);
        setRatingSummary(userRating);
        setSavedItems(saved || []);
        setStreakData(streak);
        if (rep && typeof rep.score === 'number') {
          setReputationScore(rep.score);
        }
      } catch (err) {
        console.warn('[ProfileScreen] loadProfile error:', err);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [user?.id]
  );

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    const events = [
      'profile_updated',
      'posts_changed',
      'activities_changed',
      'connections_changed',
      'communities_changed',
      'saved_items_changed',
    ] as const;
    const unsubs = events.map((ev) => SyncService.subscribe(ev, () => void loadProfile(true)));
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [loadProfile]);

  // Real Identity strings (no hardcoded personal names)
  const displayName = useMemo(() => {
    const full = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim();
    if (full) return full;
    if (user?.email) return user.email.split('@')[0];
    return 'Member';
  }, [profile, user?.email]);

  const displayHandle = useMemo(() => {
    if (profile?.username) return `@${profile.username.replace(/^@/, '')}`;
    if (user?.email) return `@${user.email.split('@')[0]}`;
    return '@member';
  }, [profile?.username, user?.email]);

  // Real Activity History deduplication & date classification
  const { completedActivities, recentHistory } = useMemo(() => {
    const seen = new Set<string>();
    const deduped = activities.filter((a) => {
      if (!a || !a.id || seen.has(a.id)) return false;
      seen.add(a.id);
      return true;
    });
    const nowMs = Date.now();
    const completed = deduped.filter((a) => isActivityEnded(a, nowMs));
    const sorted = [...deduped].sort(
      (a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime()
    );
    return { completedActivities: completed, recentHistory: sorted };
  }, [activities]);

  // Real Progression calculation from completed activities & connections
  const userXP = completedActivities.length * 150 + connections.length * 50 + posts.length * 40;
  const userLevel = Math.max(1, Math.floor(userXP / 500) + 1);
  const xpIntoLevel = userXP % 500;
  const levelProgressPct = Math.round((xpIntoLevel / 500) * 100);

  const handleShareProfile = useCallback(async () => {
    const handle = displayHandle.replace(/^@/, '');
    try {
      await Share.share({
        title: `${displayName} on FORAY`,
        message: `Connect with ${displayName} (${displayHandle}) on FORAY: https://foray.app/u/${handle}`,
      });
    } catch {}
  }, [displayName, displayHandle]);

  const handleLogout = useCallback(async () => {
    const ok = await AppDialog.confirm({
      title: 'Log Out',
      message: 'Are you sure you want to log out of FORAY?',
      confirmText: 'Log Out',
      cancelText: 'Cancel',
      isDestructive: true,
    });
    if (!ok) return;
    await supabase.auth.signOut();
  }, []);

  const interestTiles = useMemo(
    () =>
      hobbies.map((uh) => ({
        id: uh.id,
        name: uh.hobby?.name || 'Interest',
        subtitle: uh.skill_level ? uh.skill_level.replace('_', ' ') : null,
        imageUrl: uh.hobby?.image_url || getHobbyImageUrl(uh.hobby?.name),
      })),
    [hobbies]
  );

  const avatarUrl = getCanonicalAvatarUrl(profile);

  const journeySection = (
    <View style={[styles.sectionBlock, isDesktopWeb && styles.desktopSection]}>
      <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>Your FORAY Journey</Text>
      <ProfileJourneyMetrics
        metrics={[
          {
            key: 'completed',
            label: 'Completed',
            value: completedActivities.length,
            icon: 'checkmark-done-outline',
            onPress: () => setIsAllActivitiesModalVisible(true),
          },
          {
            key: 'communities',
            label: 'Communities',
            value: communities.length,
            icon: 'people-outline',
            onPress: () => setIsAllCommunitiesModalVisible(true),
          },
          {
            key: 'connections',
            label: 'Connections',
            value: connections.length,
            icon: 'person-add-outline',
            onPress: () => setIsConnectionsModalVisible(true),
          },
        ]}
      />

      {/* Progression & Reputation Card */}
      <GlassSurface
        level="secondary"
        borderRadius={16}
        onPress={() =>
          navigation.navigate('ReputationDetail', {
            entityType: 'participant',
            entityId: user?.id,
          })
        }
        activeOpacity={0.85}
        style={styles.progressionCard}
        contentStyle={styles.progressionInner}
      >
        <View style={styles.progressionTop}>
          <View>
            <Text style={[styles.progressionLevel, { color: glass.textPrimary }]}>
              Level {userLevel}
            </Text>
            <Text style={[styles.progressionMeta, { color: glass.textSecondary }]}>
              {userXP.toLocaleString()} XP · Reputation {reputationScore}/100
              {streakData && streakData.current_streak_weeks > 0
                ? ` · ${streakData.current_streak_weeks}w streak`
                : ''}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={glass.textMuted} />
        </View>
        <View style={[styles.progressTrack, { backgroundColor: glass.pillTint }]}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.max(4, levelProgressPct)}%`,
                backgroundColor: glass.controlActiveBg,
              },
            ]}
          />
        </View>
      </GlassSurface>
    </View>
  );

  const interestsSection = (
    <View style={[styles.sectionBlockNoPad, isDesktopWeb && styles.desktopSection]}>
      <View style={[styles.sectionHeader, isDesktopWeb && styles.desktopSectionHeader]}>
        <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>Interests</Text>
        <TouchableOpacity onPress={() => setIsHobbiesModalVisible(true)}>
          <Text style={[styles.sectionAction, { color: glass.textSecondary }]}>Edit</Text>
        </TouchableOpacity>
      </View>

      {interestTiles.length > 0 ? (
        <ProfileInterestTiles
          items={interestTiles}
          onPressItem={(item) =>
            navigation.navigate('DiscoverTab', {
              initialDestination: 'activities',
              filterCategory: item.name,
            })
          }
        />
      ) : (
        <View style={isDesktopWeb ? undefined : { paddingHorizontal: 16 }}>
          <GlassSurface
            level="secondary"
            borderRadius={16}
            onPress={() => setIsHobbiesModalVisible(true)}
            contentStyle={styles.emptyInline}
          >
            <Text style={[styles.emptyInlineTitle, { color: glass.textPrimary }]}>
              Add your interests
            </Text>
            <Text style={[styles.emptyInlineSub, { color: glass.textSecondary }]}>
              Choose hobbies to personalise activities, communities, and people you meet.
            </Text>
          </GlassSurface>
        </View>
      )}
    </View>
  );

  const momentsSection = (
    <View style={[styles.sectionBlock, isDesktopWeb && styles.desktopSection]}>
      <View style={styles.sectionHeaderNoPad}>
        <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>Moments</Text>
        <View style={styles.headerActionPair}>
          {posts.length > 0 && (
            <TouchableOpacity onPress={() => setIsAllPostsModalVisible(true)}>
              <Text style={[styles.sectionAction, { color: glass.textSecondary }]}>View all</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => setIsCreatePostModalVisible(true)}>
            <Text style={[styles.sectionAction, { color: glass.textPrimary }]}>+ Add</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ProfileMomentsGrid
        posts={posts}
        isLoading={isLoading}
        emptyTitle="No moments yet"
        emptySubtitle="Share experiences that make your FORAY journey yours."
        actionLabel="Share Moment"
        onPressAction={() => setIsCreatePostModalVisible(true)}
        onPressPost={(post) => setSelectedPost(post)}
      />
    </View>
  );

  const historySection = (
    <View style={[styles.sectionBlock, isDesktopWeb && styles.desktopSection]}>
      <View style={styles.sectionHeaderNoPad}>
        <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>Activity History</Text>
        <View style={styles.headerActionPair}>
          <TouchableOpacity onPress={() => navigation.navigate('HobbyHistory')}>
            <Text style={[styles.sectionAction, { color: glass.textSecondary }]}>
              Tracking log
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setIsAllActivitiesModalVisible(true)}>
            <Text style={[styles.sectionAction, { color: glass.textSecondary }]}>View all</Text>
          </TouchableOpacity>
        </View>
      </View>

      {recentHistory.length === 0 ? (
        <GlassSurface level="secondary" borderRadius={16} contentStyle={styles.emptyInline}>
          <Text style={[styles.emptyInlineTitle, { color: glass.textPrimary }]}>
            No activity history yet
          </Text>
          <Text style={[styles.emptyInlineSub, { color: glass.textSecondary }]}>
            Sessions you host or join will be recorded here.
          </Text>
        </GlassSurface>
      ) : (
        <View style={styles.stackGap}>
          {recentHistory.slice(0, 4).map((act) => {
            const isEnded = isActivityEnded(act);
            const isHost = Boolean(user?.id && act.creator_id === user.id);
            const statusLabel = isEnded ? 'Completed' : isHost ? 'Hosting' : 'Upcoming';
            const photo = act.photo_url || getHobbyImageUrl(act.hobby?.name, act.title);
            return (
              <GlassSurface
                key={act.id}
                level="primary"
                borderRadius={14}
                onPress={() => setSelectedActivity(act)}
                contentStyle={styles.historyRow}
              >
                <Image
                  source={{ uri: photo }}
                  style={[styles.historyThumb, { backgroundColor: glass.mediaPlaceholderBg }]}
                  resizeMode="cover"
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.historyTitle, { color: glass.textPrimary }]} numberOfLines={1}>
                    {act.title}
                  </Text>
                  <Text style={[styles.historyMeta, { color: glass.textSecondary }]} numberOfLines={1}>
                    {formatActivitySchedule(act.scheduled_at)} · {act.location_name || 'Venue'}
                  </Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: glass.pillTint }]}>
                  <Text style={[styles.statusBadgeText, { color: glass.textPrimary }]}>
                    {statusLabel}
                  </Text>
                </View>
              </GlassSurface>
            );
          })}
        </View>
      )}
    </View>
  );

  const communitiesSection = (
    <View style={[styles.sectionBlock, isDesktopWeb && styles.desktopSection]}>
      <View style={styles.sectionHeaderNoPad}>
        <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>Communities</Text>
        {communities.length > 0 && (
          <TouchableOpacity onPress={() => setIsAllCommunitiesModalVisible(true)}>
            <Text style={[styles.sectionAction, { color: glass.textSecondary }]}>View all</Text>
          </TouchableOpacity>
        )}
      </View>

      {communities.length > 0 ? (
        <ProfileCommunityLogosList
          communities={communities.slice(0, 4)}
          onPressCommunity={(comm) =>
            navigation.navigate('CommunityDetail', { communityId: comm.id })
          }
        />
      ) : (
        <GlassSurface
          level="secondary"
          borderRadius={16}
          onPress={() =>
            navigation.navigate('DiscoverTab', { initialDestination: 'communities' })
          }
          contentStyle={styles.emptyInline}
        >
          <Text style={[styles.emptyInlineTitle, { color: glass.textPrimary }]}>
            No communities joined
          </Text>
          <Text style={[styles.emptyInlineSub, { color: glass.textSecondary }]}>
            Explore local hobby communities on Discover.
          </Text>
        </GlassSurface>
      )}
    </View>
  );

  const connectionsSection = (
    <View style={[styles.sectionBlockNoPad, isDesktopWeb && styles.desktopSection]}>
      <View style={[styles.sectionHeader, isDesktopWeb && styles.desktopSectionHeader]}>
        <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>Connections</Text>
        <TouchableOpacity onPress={() => setIsConnectionsModalVisible(true)}>
          <Text style={[styles.sectionAction, { color: glass.textSecondary }]}>View all</Text>
        </TouchableOpacity>
      </View>

      {connections.length > 0 ? (
        <ProfileConnectionsPreview
          connections={connections.slice(0, 10)}
          onPressPerson={(person) =>
            navigation.navigate('PersonProfile', { userId: person.id })
          }
        />
      ) : (
        <View style={isDesktopWeb ? undefined : { paddingHorizontal: 16 }}>
          <GlassSurface
            level="secondary"
            borderRadius={16}
            onPress={() => navigation.navigate('PeopleHome')}
            contentStyle={styles.emptyInline}
          >
            <Text style={[styles.emptyInlineTitle, { color: glass.textPrimary }]}>
              No connections yet
            </Text>
            <Text style={[styles.emptyInlineSub, { color: glass.textSecondary }]}>
              Meet people who share your interests on People Discovery.
            </Text>
          </GlassSurface>
        </View>
      )}
    </View>
  );

  const managementSection = (
    <View style={[styles.sectionBlock, isDesktopWeb && styles.desktopSection]}>
      <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>Management</Text>
      <GlassSurface level="primary" borderRadius={16} contentStyle={styles.mgmtList}>
        {[
          {
            icon: 'time-outline' as const,
            label: 'Availability',
            sub: formatAvailabilitySummary(availability),
            onPress: () => setIsAvailabilityModalVisible(true),
          },
          {
            icon: 'bookmark-outline' as const,
            label: 'Saved Items',
            sub: `${savedItems.length} saved`,
            onPress: () => setIsSavedItemsModalVisible(true),
          },
          {
            icon: 'star-outline' as const,
            label: 'Reviews',
            sub:
              ratingSummary && ratingSummary.totalReviews > 0
                ? `${ratingSummary.averageRating.toFixed(1)} · ${ratingSummary.totalReviews} reviews`
                : 'No reviews yet',
            onPress: () => setIsReviewsModalVisible(true),
          },
          {
            icon: 'settings-outline' as const,
            label: 'Settings & Privacy',
            sub: `Theme: ${preference}`,
            onPress: () => setIsSettingsModalVisible(true),
          },
          {
            icon: 'help-circle-outline' as const,
            label: 'Help & Support',
            sub: 'Safety & guidelines',
            onPress: () => setIsHelpModalVisible(true),
          },
        ].map((row, idx, arr) => (
          <TouchableOpacity
            key={row.label}
            onPress={row.onPress}
            activeOpacity={0.75}
            style={[
              styles.mgmtRow,
              idx < arr.length - 1 && {
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: glass.divider,
              },
            ]}
          >
            <Ionicons name={row.icon} size={19} color={glass.textPrimary} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.mgmtLabel, { color: glass.textPrimary }]}>{row.label}</Text>
              <Text style={[styles.mgmtSub, { color: glass.textMuted }]} numberOfLines={1}>
                {row.sub}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={glass.textMuted} />
          </TouchableOpacity>
        ))}
      </GlassSurface>

      <TouchableOpacity
        onPress={() => void handleLogout()}
        style={[styles.logoutBtn, { borderColor: glass.borderColor.secondary }]}
        activeOpacity={0.8}
      >
        <Text style={[styles.logoutText, { color: glass.textSecondary }]}>Log Out</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: glass.canvasBg }]}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          isDesktopWeb && styles.desktopScrollContent,
          { paddingBottom: isDesktopWeb ? 48 : getBottomScrollPadding(insets.bottom) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              setIsRefreshing(true);
              void loadProfile(true);
            }}
            tintColor={glass.textPrimary}
          />
        }
      >
        {isDesktopWeb ? (
          <>
            {/* Compact Editorial Desktop Profile Header Card */}
            <View style={styles.desktopHeroCard}>
              <View style={styles.desktopBanner}>
                {profile?.cover_image_url ? (
                  <Image
                    source={{ uri: profile.cover_image_url }}
                    style={styles.desktopBannerImg}
                    resizeMode="cover"
                  />
                ) : (
                  <LinearGradient
                    colors={['#1C2029', '#11141B', '#0C0E13']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                )}
                <LinearGradient
                  colors={['rgba(12,14,19,0.05)', 'rgba(12,14,19,0.65)']}
                  style={StyleSheet.absoluteFill}
                />
              </View>

              <View style={styles.desktopHeroBody}>
                <View style={styles.desktopAvatarWrap}>
                  {avatarUrl ? (
                    <Image
                      source={{ uri: avatarUrl }}
                      style={styles.desktopAvatarImg}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.desktopAvatarFallback}>
                      <Text style={styles.desktopAvatarInitial}>
                        {(displayName.trim()[0] || 'F').toUpperCase()}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.desktopIdentityCol}>
                  <View style={styles.nameRow}>
                    <Text style={[styles.desktopDisplayName, { color: glass.textPrimary }]}>
                      {displayName}
                    </Text>
                    {profile?.is_verified && (
                      <Ionicons name="checkmark-circle" size={19} color={glass.textPrimary} />
                    )}
                  </View>

                  <View style={styles.desktopMetaRow}>
                    <Text style={[styles.handleText, { color: glass.textSecondary }]}>
                      {displayHandle}
                    </Text>
                    {(userLocation?.city || profile?.city) ? (
                      <>
                        <Text style={[styles.desktopMetaDot, { color: glass.textMuted }]}>·</Text>
                        <View style={styles.locationRow}>
                          <Ionicons name="location-outline" size={13} color={glass.textMuted} />
                          <Text style={[styles.locationText, { color: glass.textMuted }]}>
                            {userLocation?.city || profile?.city}
                          </Text>
                        </View>
                      </>
                    ) : null}
                  </View>

                  {profile?.bio ? (
                    <Text style={[styles.desktopBioText, { color: glass.textSecondary }]}>
                      {profile.bio}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.desktopActionsRow}>
                  <TouchableOpacity
                    onPress={() => setIsEditModalVisible(true)}
                    style={styles.desktopPrimaryBtn}
                    activeOpacity={0.86}
                  >
                    <Text style={styles.desktopPrimaryBtnText}>Edit Profile</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => void handleShareProfile()}
                    style={styles.desktopIconBtn}
                    accessibilityLabel="Share profile"
                  >
                    <Ionicons name="share-outline" size={17} color="#F5F0E8" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setIsQrModalVisible(true)}
                    style={styles.desktopIconBtn}
                    accessibilityLabel="Profile QR code"
                  >
                    <Ionicons name="qr-code-outline" size={17} color="#F5F0E8" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setIsOverflowVisible(true)}
                    style={styles.desktopIconBtn}
                    accessibilityLabel="More profile options"
                  >
                    <Ionicons name="ellipsis-horizontal" size={17} color="#F5F0E8" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Balanced 2-Column Desktop Body */}
            <View style={styles.desktopColumns}>
              <View style={styles.desktopLeftCol}>
                {journeySection}
                {interestsSection}
                {managementSection}
              </View>
              <View style={styles.desktopRightCol}>
                {momentsSection}
                {historySection}
                {communitiesSection}
                {connectionsSection}
              </View>
            </View>
          </>
        ) : (
          <>
            {/* A. Immersive Cover & Prominent Profile Photo */}
            <ProfileCoverHero
              coverUrl={profile?.cover_image_url}
              avatarUrl={avatarUrl}
              displayName={displayName}
              topInset={topInset}
              rightActions={
                <>
                  <TouchableOpacity
                    onPress={() => setIsEditModalVisible(true)}
                    style={styles.heroPillBtn}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.heroPillText}>Edit Profile</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => void handleShareProfile()}
                    style={styles.heroCircleBtn}
                    accessibilityLabel="Share profile"
                  >
                    <Ionicons name="share-outline" size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setIsQrModalVisible(true)}
                    style={styles.heroCircleBtn}
                    accessibilityLabel="Profile QR code"
                  >
                    <Ionicons name="qr-code-outline" size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setIsOverflowVisible(true)}
                    style={styles.heroCircleBtn}
                    accessibilityLabel="More profile options"
                  >
                    <Ionicons name="ellipsis-horizontal" size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                </>
              }
            />

            {/* B. Identity Section */}
            <View style={styles.identitySection}>
              <View style={styles.nameRow}>
                <Text style={[styles.displayName, { color: glass.textPrimary }]}>{displayName}</Text>
                {profile?.is_verified && (
                  <Ionicons name="checkmark-circle" size={18} color={glass.textPrimary} />
                )}
              </View>
              <Text style={[styles.handleText, { color: glass.textSecondary }]}>{displayHandle}</Text>

              {(userLocation?.city || profile?.city) ? (
                <View style={styles.locationRow}>
                  <Ionicons name="location-outline" size={14} color={glass.textMuted} />
                  <Text style={[styles.locationText, { color: glass.textMuted }]}>
                    {userLocation?.city || profile?.city}
                  </Text>
                </View>
              ) : null}

              {profile?.bio ? (
                <Text style={[styles.bioText, { color: glass.textSecondary }]}>{profile.bio}</Text>
              ) : null}
            </View>

            {journeySection}
            {interestsSection}
            {momentsSection}
            {historySection}
            {communitiesSection}
            {connectionsSection}
            {managementSection}
          </>
        )}
      </ScrollView>

      {/* Overflow Menu Modal */}
      <Modal
        visible={isOverflowVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOverflowVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setIsOverflowVisible(false)}
        >
          <GlassSurface
            level="primary"
            borderRadius={18}
            style={[styles.overflowSheet, { backgroundColor: glass.canvasBg }]}
            contentStyle={styles.overflowInner}
          >
            {[
              { label: 'Edit Profile', onPress: () => setIsEditModalVisible(true) },
              { label: 'Manage Interests', onPress: () => setIsHobbiesModalVisible(true) },
              { label: 'Settings & Privacy', onPress: () => setIsSettingsModalVisible(true) },
              { label: 'Help & Support', onPress: () => setIsHelpModalVisible(true) },
            ].map((opt) => (
              <TouchableOpacity
                key={opt.label}
                onPress={() => {
                  setIsOverflowVisible(false);
                  opt.onPress();
                }}
                style={styles.overflowItem}
              >
                <Text style={[styles.overflowText, { color: glass.textPrimary }]}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </GlassSurface>
        </TouchableOpacity>
      </Modal>

      {/* QR Profile Modal */}
      <Modal
        visible={isQrModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsQrModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setIsQrModalVisible(false)}
        >
          <GlassSurface
            level="primary"
            borderRadius={22}
            style={[styles.qrCard, { backgroundColor: glass.canvasBg }]}
            contentStyle={styles.qrInner}
          >
            <Ionicons name="qr-code" size={156} color={glass.textPrimary} />
            <Text style={[styles.qrHandle, { color: glass.textPrimary }]}>{displayHandle}</Text>
            <Text style={[styles.qrSub, { color: glass.textSecondary }]}>
              Scan to connect with {displayName} on FORAY
            </Text>
          </GlassSurface>
        </TouchableOpacity>
      </Modal>

      {/* Connected Modals */}
      {profile && (
        <EditProfileModal
          visible={isEditModalVisible}
          profile={profile}
          onClose={() => setIsEditModalVisible(false)}
          onProfileUpdated={() => void loadProfile(true)}
        />
      )}
      <HobbiesModal
        visible={isHobbiesModalVisible}
        userId={user?.id || ''}
        currentHobbies={hobbies}
        onClose={() => setIsHobbiesModalVisible(false)}
        onHobbiesUpdated={() => void loadProfile(true)}
      />
      <AvailabilityModal
        visible={isAvailabilityModalVisible}
        userId={user?.id || ''}
        currentAvailability={availability}
        onClose={() => setIsAvailabilityModalVisible(false)}
        onAvailabilityUpdated={() => void loadProfile(true)}
      />
      <CreatePostModal
        visible={isCreatePostModalVisible}
        userId={user?.id || ''}
        onClose={() => setIsCreatePostModalVisible(false)}
        onPostCreated={() => void loadProfile(true)}
      />
      <SettingsModal
        visible={isSettingsModalVisible}
        userProfile={profile}
        onClose={() => setIsSettingsModalVisible(false)}
      />
      <ConnectionsModal
        visible={isConnectionsModalVisible}
        userId={user?.id || ''}
        connections={connections}
        onClose={() => setIsConnectionsModalVisible(false)}
        onMessage={(partner) => {
          setIsConnectionsModalVisible(false);
          navigation.navigate('Chat', {
            partnerId: partner.id,
            partnerName: partner.first_name || 'Member',
            partnerAvatarUrl: partner.avatar_url ?? null,
          });
        }}
        onDiscoverPeople={() => {
          setIsConnectionsModalVisible(false);
          navigation.navigate('PeopleHome');
        }}
        onViewProfile={(partner) => {
          setIsConnectionsModalVisible(false);
          navigation.navigate('PersonProfile', { userId: partner.id });
        }}
      />
      <SavedItemsModal
        visible={isSavedItemsModalVisible}
        userId={user?.id || ''}
        savedItems={savedItems}
        onItemUnsaved={() => void loadProfile(true)}
        onClose={() => setIsSavedItemsModalVisible(false)}
        onSelectActivity={(id) => {
          setIsSavedItemsModalVisible(false);
          navigation.navigate('ActivityDetail', { activityId: id });
        }}
        onSelectCommunity={(id) => {
          setIsSavedItemsModalVisible(false);
          navigation.navigate('CommunityDetail', { communityId: id });
        }}
      />
      <ReviewsModal
        visible={isReviewsModalVisible}
        reviews={reviews}
        ratingSummary={
          ratingSummary || {
            averageRating: 0,
            totalReviews: 0,
            distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
            percentages: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
          }
        }
        onClose={() => setIsReviewsModalVisible(false)}
      />
      <AllActivitiesModal
        visible={isAllActivitiesModalVisible}
        userId={user?.id || ''}
        activities={activities}
        onClose={() => setIsAllActivitiesModalVisible(false)}
        onSelectActivity={(act) => {
          setIsAllActivitiesModalVisible(false);
          setSelectedActivity(act);
        }}
      />
      <AllCommunitiesModal
        visible={isAllCommunitiesModalVisible}
        communities={communities}
        onClose={() => setIsAllCommunitiesModalVisible(false)}
        onSelectCommunity={(comm) => {
          setIsAllCommunitiesModalVisible(false);
          navigation.navigate('CommunityDetail', { communityId: comm.id });
        }}
      />
      <AllPostsModal
        visible={isAllPostsModalVisible}
        posts={posts}
        onClose={() => setIsAllPostsModalVisible(false)}
        onSelectPost={(post) => {
          setIsAllPostsModalVisible(false);
          setSelectedPost(post);
        }}
        onCreatePost={() => {
          setIsAllPostsModalVisible(false);
          setIsCreatePostModalVisible(true);
        }}
      />
      <HelpSupportModal
        visible={isHelpModalVisible}
        onClose={() => setIsHelpModalVisible(false)}
      />

      {selectedPost && (
        <PostDetailModal
          visible={Boolean(selectedPost)}
          post={selectedPost}
          currentUserId={user?.id || ''}
          onClose={() => setSelectedPost(null)}
          onPostDeleted={() => {
            setSelectedPost(null);
            void loadProfile(true);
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
            void loadProfile(true);
          }}
          onRefresh={() => void loadProfile(true)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  desktopScrollContent: {
    width: '100%',
    maxWidth: 1080,
    alignSelf: 'center',
    paddingHorizontal: 32,
    paddingTop: 28,
  },
  desktopHeroCard: {
    backgroundColor: '#0C0E13',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(245, 240, 232, 0.08)',
    overflow: 'hidden',
    marginBottom: 24,
  },
  desktopBanner: {
    width: '100%',
    height: 118,
    position: 'relative',
    overflow: 'hidden',
  },
  desktopBannerImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  desktopHeroBody: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 28,
    paddingBottom: 24,
    paddingTop: 14,
    gap: 20,
  },
  desktopAvatarWrap: {
    marginTop: -56,
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 4,
    borderColor: '#0C0E13',
    backgroundColor: '#191B20',
    overflow: 'hidden',
    flexShrink: 0,
  },
  desktopAvatarImg: {
    width: '100%',
    height: '100%',
  },
  desktopAvatarFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#191B20',
  },
  desktopAvatarInitial: {
    fontFamily: FontFamily.extraBold,
    fontSize: 32,
    color: '#F5F0E8',
  },
  desktopIdentityCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  desktopDisplayName: {
    fontFamily: FontFamily.extraBold,
    fontSize: 26,
    letterSpacing: -0.6,
  },
  desktopMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  desktopMetaDot: {
    fontSize: 14,
  },
  desktopBioText: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
  },
  desktopActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  desktopPrimaryBtn: {
    paddingHorizontal: 18,
    height: 36,
    borderRadius: 999,
    backgroundColor: '#F5F0E8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  desktopPrimaryBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#08090C',
  },
  desktopIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#151922',
    borderWidth: 1,
    borderColor: 'rgba(245, 240, 232, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  desktopColumns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 24,
  },
  desktopLeftCol: {
    width: 348,
    flexShrink: 0,
    gap: 24,
  },
  desktopRightCol: {
    flex: 1,
    minWidth: 0,
    gap: 24,
  },
  desktopSection: {
    paddingHorizontal: 0,
    marginBottom: 0,
  },
  desktopSectionHeader: {
    paddingHorizontal: 0,
  },
  heroPillBtn: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(5, 6, 8, 0.52)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.24)',
  },
  heroPillText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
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
    marginBottom: 20,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  displayName: {
    fontFamily: FontFamily.extraBold,
    fontSize: 26,
    letterSpacing: -0.6,
  },
  handleText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  locationText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
  },
  bioText: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  sectionBlock: {
    paddingHorizontal: 16,
    marginBottom: 24,
    gap: 12,
  },
  sectionBlockNoPad: {
    marginBottom: 24,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  sectionHeaderNoPad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerActionPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    letterSpacing: -0.3,
  },
  sectionAction: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
  },
  progressionCard: {
    marginTop: 2,
  },
  progressionInner: {
    padding: 14,
    gap: 10,
  },
  progressionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressionLevel: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  progressionMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    marginTop: 2,
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  emptyInline: {
    padding: 18,
    gap: 4,
  },
  emptyInlineTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
  },
  emptyInlineSub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  stackGap: {
    gap: 10,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
  },
  historyThumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
  },
  historyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
  },
  historyMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
  },
  mgmtList: {
    overflow: 'hidden',
  },
  mgmtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
  },
  mgmtLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
  },
  mgmtSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 1,
  },
  logoutBtn: {
    height: 44,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  overflowSheet: {
    width: '100%',
    maxWidth: 320,
  },
  overflowInner: {
    paddingVertical: 8,
  },
  overflowItem: {
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  overflowText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
  },
  qrCard: {
    width: '100%',
    maxWidth: 300,
  },
  qrInner: {
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  qrHandle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
  },
  qrSub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    textAlign: 'center',
  },
});

export default ProfileScreen;
