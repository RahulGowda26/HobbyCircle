// HomeScreen — Main personalized dashboard of HobbyCircle
// 100% powered by real Supabase data, real matching calculations, and real community activities.
// Restored to the clean, human-built 9-section light layout matching reference screenshots:
// 1. HomeHeader (Brand mark, "HobbyCircle", "Bengaluru ∨", Search, Notifications)
// 2. HomeDiscoveryCarousel (Hero carousel with 16px margins, "DISCOVER HOBBY", "Explore →", dots)
//    (Conditional: HomeYourBookingSection)
// 3. YourPlansSection ("My Plans", "+ Host", "See all →", Play Pass cards)
// 4. HomeFromYourCommunitiesSection ("From Your Communities", "See all →", directly below plans, hidden if empty)
// 5. TodayTasksSection ("Today's Tasks & Challenges", "Open →", progress card)
// 6. PeopleYouMightClickWithSection ("People You Might Click With", scroll-reactive centering carousel)
// 7. HomeHappeningAroundYouSection ("What's Happening Around You", "+ Host", empty state with compass)
// 8. HomeCommunitiesSection ("Communities", "See all →", club cards)
// 9. HomeTrySomethingNewSection ("Try Something New", at the very bottom, hidden if empty)

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Alert,
  Platform,
  StatusBar,
  Modal,
  NativeModules,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Colors, FontFamily, FontSize, Spacing, Radii, useAppTheme } from '../../theme';
import { AppDialog } from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';

import { supabase } from '../../lib/supabase';
import { HomeService } from '../../services/home.service';
import { ConnectionService } from '../../services/connection.service';
import { ActivityService } from '../../services/activity.service';
import { isActivityUpcoming } from '../../utils/activityDate';
import { SavedService, type SavedItem } from '../../services/saved.service';
import { getBottomScrollPadding } from '../../components/navigation/GlassmorphicTabBar';
import { useGlassTokens } from '../../components/ui';
import { CommunityService } from '../../services/community.service';
import { CommunityDiscussionService } from '../../services/community-discussion.service';
import { TaskService } from '../../services/task.service';
import { ProfileService } from '../../services/profile.service';
import { NotificationService } from '../../services/notification.service';
import { SyncService } from '../../services/sync.service';
import { AppCacheService } from '../../services/cache.service';
import { hobbySessionService } from '../../services/tracker/hobby-session.service';
import { getHobbyImageUrl } from '../../constants/images';
import type { HomeData, HomeSuggestedPerson } from '../../types/home';
import type { ActivityWithDetails, UserTurfBookingItem } from '../../types/database';
import type { CommunityWithDetails, CommunityFeedData, CommunityDiscussionWithAuthor } from '../../types/community';
import type { TaskWithDetails } from '../../types/task';
import type { UserMatchProfile } from '../../types/explore';

import { HomeHeader } from './components/HomeHeader';
import { HomeSearchBar } from './components/HomeSearchBar';
import { HomeFeaturedActivityGrid } from './components/HomeFeaturedActivityGrid';
import { HomeFriendsCircleSection } from './components/HomeFriendsCircleSection';
import { FriendsCircleService, type SpontaneousPlan } from '../../services/friends-circle.service';
import { HomeMyActivitiesSection } from './components/HomeMyActivitiesSection';
import { HomeSpotlightCarousel } from './components/HomeSpotlightCarousel';
import { HomeYourNextPlanSection } from './components/HomeYourNextPlanSection';
import { HomeRecommendedSection } from './components/HomeRecommendedSection';
import { HomeDiscoverForYouSection } from './components/HomeDiscoverForYouSection';
import {
  HomeCommunityHighlightsSection,
  type CommunityHighlightItem,
} from './components/HomeCommunityHighlightsSection';
import { HomePeopleCardsSection } from './components/HomePeopleCardsSection';
import { HomeJoinedCommunitiesSection } from './components/HomeJoinedCommunitiesSection';
import { HomeYourCircleSection } from './components/HomeYourCircleSection';
import { HomeHappeningAroundYouSection } from './components/HomeHappeningAroundYouSection';
import { HomePlayNearYouSection } from './components/HomePlayNearYouSection';
import { RewardsService } from '../../services/rewards.service';
import type { RewardPartner } from '../../types/rewards';
import { TurfDetailModal } from '../turfs/TurfDetailModal';
import { HomeFromYourCircleFeed } from './components/HomeFromYourCircleFeed';
import { HomeClosingBanner } from './components/HomeClosingBanner';
import { HomeCustomBannerSection } from './components/HomeCustomBannerSection';
import {
  RemoteConfigService,
  DEFAULT_HOME_CONFIG,
  type RemoteAppConfig,
  type AppSectionConfig,
} from '../../services/remote-config.service';
import { TasksAndChallengesModal } from './components/TasksAndChallengesModal';
import { TrackerSetupModal } from '../tracker/TrackerSetupModal';
import { LiveTrackingScreen } from '../tracker/LiveTrackingScreen';
import { ActivityReviewModal } from '../tracker/ActivityReviewModal';
import { ActivityDetailScreen } from '../tracker/ActivityDetailScreen';
import { HobbyTrackingHubModal } from '../tracker/HobbyTrackingHubModal';
import { UniversalLiveSessionScreen } from '../tracker/UniversalLiveSessionScreen';
import { ManualSessionModal } from '../tracker/ManualSessionModal';
import { UniversalSessionReviewModal } from '../tracker/UniversalSessionReviewModal';
import { ActivityShareComposerModal } from '../tracker/ActivityShareComposerModal';
import { LogActivityModal } from '../tracker/LogActivityModal';
import { ViewProgressModal } from '../tracker/ViewProgressModal';
import { GoalsAndChallengesModal } from '../tracker/GoalsAndChallengesModal';
import { ActivityDashboardModal } from '../tracker/ActivityDashboardModal';
import { EventsDiscoveryModal } from '../activities/EventsDiscoveryModal';
import { PlanWithFriendsFlowModal } from '../tracker/PlanWithFriendsFlowModal';
import type { FriendPlan } from '../../services/friend-plan.service';
import { PlanSomethingModal } from '../../components/modals/PlanSomethingModal';
import type { HobbyTemplate, TrackingMode, HobbySession } from '../../types/hobby-session';
import { PostDetailModal } from '../profile/PostDetailModal';
import type { TrackedActivityType, LiveTrackingMetrics, TrackedActivity } from '../../types/tracker';
import type { PostItem } from '../../services/post.service';
import { trackerService } from '../../services/tracker/activity-tracker.service';
import { HomeSkeleton } from './components/HomeSkeleton';
import { HomeErrorState } from './components/HomeErrorState';
import { HomeTheme } from './theme/homeTheme';

import { UserProfileModal } from '../profile/UserProfileModal';
import { CreateActivityModal } from '../activities/CreateActivityModal';
import { ActivityDetailModal } from '../activities/ActivityDetailModal';
import { NotificationModal } from './components/NotificationModal';
import { CreateCommunityModal } from '../communities/CreateCommunityModal';
import { CreateCommunityActivityModal } from '../communities/components/CreateCommunityActivityModal';
import { CreateTaskModal } from '../tasks/CreateTaskModal';
import { TaskDetailModal } from '../tasks/TaskDetailModal';
import { LocationModal } from './components/LocationModal';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { MyBookingsModal } from '../profile/MyBookingsModal';
import { CategoryActivitiesModal } from './components/CategoryActivitiesModal';
import { NearbyMapModal } from './components/NearbyMapModal';
import { MyPlansModal } from './components/MyPlansModal';
import { PeopleListModal } from './components/PeopleListModal';
import { CommunitiesListModal } from './components/CommunitiesListModal';
import { DiscoverFilterModal } from '../explore/components/DiscoverFilterModal';
import { EditProfileModal } from '../profile/EditProfileModal';
import type { UserHobbyWithDetails } from '../../types/database';

export const HomeScreen = React.memo(function HomeScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width: viewportWidth } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && viewportWidth >= 960;
  const statusBarHeight = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 36) : 0;
  const topInset = Math.max(insets.top, statusBarHeight);
  const glass = useGlassTokens();
  const homeCanvasBg = isDark ? '#000000' : glass.canvasBg;
  const homeScrollRef = useRef<ScrollView | null>(null);
  const didResetInitialScroll = useRef(false);
  const launchOverlayHandoffScheduled = useRef(false);
  const hideLaunchOverlayAfterHomeLayout = useCallback(() => {
    if (launchOverlayHandoffScheduled.current) return;
    launchOverlayHandoffScheduled.current = true;
    // Keep the native icon above the window until Home has completed layout,
    // then hand off on the next rendered frame instead of exposing black.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        NativeModules.HobbyCircleLaunchOverlay?.hideLaunchIcon?.();
      });
    });
  }, []);
  const handleInitialScrollLayout = useCallback(() => {
    if (didResetInitialScroll.current) return;
    didResetInitialScroll.current = true;
    requestAnimationFrame(() => homeScrollRef.current?.scrollTo({ x: 0, y: 0, animated: false }));
  }, []);


  // Data & loading state
  const initialCache = useMemo(() => {
    return user?.id ? AppCacheService.getStale<HomeData>('homeData:' + user.id).data : null;
  }, [user?.id]);

  const [homeData, setHomeData] = useState<HomeData | null>(initialCache);
  const [communities, setCommunities] = useState<CommunityWithDetails[]>([]);
  const [joinedCommunities, setJoinedCommunities] = useState<CommunityWithDetails[]>([]);
  const [recentCommunityDiscussions, setRecentCommunityDiscussions] = useState<CommunityDiscussionWithAuthor[]>([]);
  const [communityFeed, setCommunityFeed] = useState<CommunityFeedData>({
    joinedCommunities: [],
    priority: 0,
    items: [],
  });
  const [isCommunityFeedLoading, setIsCommunityFeedLoading] = useState(false);
  const [selectedCommunityForSuggestion, setSelectedCommunityForSuggestion] = useState<CommunityWithDetails | null>(null);
  const [isCommunityPickerVisible, setIsCommunityPickerVisible] = useState(false);
  const [isSuggestModalVisible, setIsSuggestModalVisible] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // In-flight action IDs
  const [connectingUserId, setConnectingUserId] = useState<string | null>(null);
  const [joiningActivityId, setJoiningActivityId] = useState<string | null>(null);

  // Modals state
  const [selectedMatch, setSelectedMatch] = useState<UserMatchProfile | null>(null);
  const [isProfileModalVisible, setIsProfileModalVisible] = useState(false);
  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
  const [isCreateCommunityModalVisible, setIsCreateCommunityModalVisible] = useState(false);
  const [isNotificationModalVisible, setIsNotificationModalVisible] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<ActivityWithDetails | null>(null);
  const [isTasksModalVisible, setIsTasksModalVisible] = useState(false);
  const [isLocationModalVisible, setIsLocationModalVisible] = useState(false);
  const [isGlobalSearchModalVisible, setIsGlobalSearchModalVisible] = useState(false);
  const [isMyBookingsModalVisible, setIsMyBookingsModalVisible] = useState(false);
  const [currentCity, setCurrentCity] = useState('Bengaluru');
  const [discoveryRadiusKm, setDiscoveryRadiusKm] = useState(10);

  // Dedicated section action modals state
  const [isCategoryActivitiesModalVisible, setIsCategoryActivitiesModalVisible] = useState(false);
  const [categoryModalTitle, setCategoryModalTitle] = useState('Activities');
  const [categoryModalSubtitle, setCategoryModalSubtitle] = useState<string | undefined>(undefined);
  const [categoryModalFilterKey, setCategoryModalFilterKey] = useState<string | undefined>('all');

  const [isNearbyMapModalVisible, setIsNearbyMapModalVisible] = useState(false);
  const [isMyPlansModalVisible, setIsMyPlansModalVisible] = useState(false);
  const [isPeopleListModalVisible, setIsPeopleListModalVisible] = useState(false);
  const [isCommunitiesListModalVisible, setIsCommunitiesListModalVisible] = useState(false);
  const [joiningCommunityId, setJoiningCommunityId] = useState<string | null>(null);

  const [isDiscoverFilterModalVisible, setIsDiscoverFilterModalVisible] = useState(false);
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterMaxDistance, setFilterMaxDistance] = useState<number | null>(null);

  const [isEditProfileModalVisible, setIsEditProfileModalVisible] = useState(false);
  const [userHobbies, setUserHobbies] = useState<UserHobbyWithDetails[]>([]);

  const handlePressBooking = useCallback((_booking: UserTurfBookingItem) => {
    setIsMyBookingsModalVisible(true);
  }, []);

  // Tasks state
  const [myTasks, setMyTasks] = useState<TaskWithDetails[]>([]);
  const [partnerTasks, setPartnerTasks] = useState<TaskWithDetails[]>([]);
  const [selectedTask, setSelectedTask] = useState<TaskWithDetails | null>(null);
  const [isTaskModalVisible, setIsTaskModalVisible] = useState(false);
  const [isTaskDetailVisible, setIsTaskDetailVisible] = useState(false);
  const [loggingTaskId, setLoggingTaskId] = useState<string | null>(null);
  const [nudgingTaskId, setNudgingTaskId] = useState<string | null>(null);

  // Tracker state
  const [isTrackerSetupVisible, setIsTrackerSetupVisible] = useState(false);
  const [isLiveTrackingVisible, setIsLiveTrackingVisible] = useState(false);
  const [isReviewVisible, setIsReviewVisible] = useState(false);
  const [reviewMetrics, setReviewMetrics] = useState<LiveTrackingMetrics | null>(null);
  const [activeTrackingType, setActiveTrackingType] = useState<TrackedActivityType>('run');
  const [selectedTrackedActivity, setSelectedTrackedActivity] = useState<TrackedActivity | null>(null);
  const [isActivityDetailVisible, setIsActivityDetailVisible] = useState(false);

  // Circle social feed state
  const [selectedFeedPost, setSelectedFeedPost] = useState<PostItem | null>(null);
  const [isFeedPostDetailVisible, setIsFeedPostDetailVisible] = useState(false);

  // Dynamic remote experience configuration (FORAY Control Phase 4)
  const [remoteConfig, setRemoteConfig] = useState<RemoteAppConfig>(DEFAULT_HOME_CONFIG);

  // My Activities state (Attending | Saved | Past)
  const [attendingActivities, setAttendingActivities] = useState<ActivityWithDetails[]>([]);
  const [savedActivities, setSavedActivities] = useState<SavedItem[]>([]);
  const [pastActivities, setPastActivities] = useState<ActivityWithDetails[]>([]);
  const [isActivitiesLoading, setIsActivitiesLoading] = useState<boolean>(false);

  // Turfs & Places to Explore state
  const [homeTurfPartners, setHomeTurfPartners] = useState<RewardPartner[]>([]);
  const [selectedHomeTurf, setSelectedHomeTurf] = useState<RewardPartner | null>(null);
  const [isHomeTurfDetailVisible, setIsHomeTurfDetailVisible] = useState(false);



  // Universal Hobby Tracking & Quick Access states
  const [isUniversalTrackingHubVisible, setIsUniversalTrackingHubVisible] = useState(false);
  const [trackingHubInitialMode, setTrackingHubInitialMode] = useState<'track' | 'log'>('track');
  const [isUniversalLiveSessionVisible, setIsUniversalLiveSessionVisible] = useState(false);
  const [isManualSessionModalVisible, setIsManualSessionModalVisible] = useState(false);
  const [activeManualTemplate, setActiveManualTemplate] = useState<HobbyTemplate | null>(null);
  const [isUniversalReviewVisible, setIsUniversalReviewVisible] = useState(false);
  const [universalReviewSession, setUniversalReviewSession] = useState<HobbySession | null>(null);
  const [isShareComposerVisible, setIsShareComposerVisible] = useState(false);
  const [shareComposerSession, setShareComposerSession] = useState<HobbySession | null>(null);

  // Friends Circle state
  const [spontaneousPlans, setSpontaneousPlans] = useState<SpontaneousPlan[]>([]);
  const [friendsCircleList, setFriendsCircleList] = useState<any[]>([]);

  // Plan with Friends states
  const [isFriendPickerVisible, setIsFriendPickerVisible] = useState(false);
  const [acceptedFriends, setAcceptedFriends] = useState<any[]>([]);
  const [selectedFriendToPlan, setSelectedFriendToPlan] = useState<any | null>(null);
  const [isPlanWithFriendsVisible, setIsPlanWithFriendsVisible] = useState(false);

  // Dedicated Locked Flow Modal States
  const [isLogActivityModalVisible, setIsLogActivityModalVisible] = useState(false);
  const [isViewProgressModalVisible, setIsViewProgressModalVisible] = useState(false);
  const [isGoalsAndChallengesModalVisible, setIsGoalsAndChallengesModalVisible] = useState(false);
  const [isActivityDashboardModalVisible, setIsActivityDashboardModalVisible] = useState(false);
  const [isEventsDiscoveryModalVisible, setIsEventsDiscoveryModalVisible] = useState(false);
  const [isPlanWithFriendsFlowVisible, setIsPlanWithFriendsFlowVisible] = useState(false);
  const [selectedPlanForDetails, setSelectedPlanForDetails] = useState<FriendPlan | null>(null);

  // ─── Quick Access Handlers ──────────────────────────────────────────────
  // 1. Track Activity — Opens Universal Hobby Tracking Hub Modal (running, cycling, hiking, etc.)
  const handleQuickAccessTrackActivity = useCallback(() => {
    setIsUniversalTrackingHubVisible(true);
  }, []);

  // 2. Log an Activity — Opens manual-entry flow for completed sessions
  const handleQuickAccessLogActivity = useCallback(() => {
    setIsLogActivityModalVisible(true);
  }, []);

  // 3. View Progress — Opens saved activity history & insights dashboard
  const handleQuickAccessViewProgress = useCallback(() => {
    setIsViewProgressModalVisible(true);
  }, []);

  // 4. Set Goals — Opens personal goal creation & challenges
  const handleQuickAccessSetGoals = useCallback(() => {
    setIsGoalsAndChallengesModalVisible(true);
  }, []);

  // 5. Plan with Friends — Opens planning wizard flow
  const handleQuickAccessPlanWithFriends = useCallback(() => {
    setIsPlanWithFriendsFlowVisible(true);
  }, []);

  const handleSelectFriendToPlan = useCallback((friend: any) => {
    setSelectedFriendToPlan(friend);
    setIsFriendPickerVisible(false);
    setTimeout(() => {
      setIsPlanWithFriendsVisible(true);
    }, 200);
  }, []);

  // Universal Tracking session handlers
  const handleStartLiveSession = useCallback(
    async (template: HobbyTemplate, mode?: TrackingMode) => {
      setIsUniversalTrackingHubVisible(false);
      setIsUniversalLiveSessionVisible(true);
      try {
        await hobbySessionService.startLiveSession(template, mode || template.recommendedMode);
      } catch (err: any) {
        console.warn('[HomeScreen] start live error:', err);
      }
    },
    []
  );

  const handleFinishToReview = useCallback((session: HobbySession) => {
    setIsUniversalLiveSessionVisible(false);
    setUniversalReviewSession(session);
    setIsUniversalReviewVisible(true);
  }, []);

  const handleQuickLogSession = useCallback((template: HobbyTemplate) => {
    setIsUniversalTrackingHubVisible(false);
    setActiveManualTemplate(template);
    setTimeout(() => {
      setIsManualSessionModalVisible(true);
    }, 200);
  }, []);

  const handleOpenShareComposer = useCallback((session: HobbySession | null) => {
    setShareComposerSession(session);
    setTimeout(() => {
      setIsShareComposerVisible(true);
    }, 300);
  }, []);

  const handleStartTracking = useCallback(async (type: TrackedActivityType) => {
    setActiveTrackingType(type);
    setIsTrackerSetupVisible(false);
    setIsLiveTrackingVisible(true);
    try {
      await trackerService.startTracking(type);
    } catch (err: any) {
      console.warn('[HomeScreen] startTracking error:', err);
    }
  }, []);

  const handleFinishTracking = useCallback((metrics: LiveTrackingMetrics) => {
    setIsLiveTrackingVisible(false);
    setReviewMetrics(metrics);
    setIsReviewVisible(true);
  }, []);

  const handleActivitySaved = useCallback((activity: TrackedActivity) => {
    setIsReviewVisible(false);
    setReviewMetrics(null);
    AppDialog.success('Activity Saved!', `Your ${activity.activity_type} has been saved.`);
  }, []);

  // Load Tasks
  const tasksRequestRef = useRef<Promise<void> | null>(null);
  const loadTasks = useCallback(async (forceRefresh = false) => {
    if (!user?.id) return;
    if (tasksRequestRef.current) return tasksRequestRef.current;
    tasksRequestRef.current = (async () => {
      try {
        const [mine, partners] = await Promise.all([
          AppCacheService.fetch(`homeTasks:mine:${user.id}`, () => TaskService.getMyTasks(user.id), {
            ttlMs: AppCacheService.TTL.FEED,
            forceRefresh,
          }),
          AppCacheService.fetch(`homeTasks:partners:${user.id}`, () => TaskService.getPartnerTasks(user.id), {
            ttlMs: AppCacheService.TTL.FEED,
            forceRefresh,
          }),
        ]);
        setMyTasks(mine);
        setPartnerTasks(partners);
      } catch (err) {
        console.warn('[HomeScreen] loadTasks error:', err);
      } finally {
        tasksRequestRef.current = null;
      }
    })();
    return tasksRequestRef.current;
  }, [user?.id]);

  // Suggest Activity for community
  const handleSuggestActivity = useCallback((community?: CommunityWithDetails) => {
    if (community) {
      setSelectedCommunityForSuggestion(community);
      setIsSuggestModalVisible(true);
      return;
    }
    const joined = communityFeed.joinedCommunities;
    if (joined.length === 1) {
      setSelectedCommunityForSuggestion(joined[0]);
      setIsSuggestModalVisible(true);
    } else if (joined.length > 1) {
      setIsCommunityPickerVisible(true);
    } else {
      navigation.navigate('DiscoverTab');
    }
  }, [communityFeed.joinedCommunities, navigation]);

  const handleSelectCommunityForSuggestion = useCallback((comm: CommunityWithDetails) => {
    setIsCommunityPickerVisible(false);
    setSelectedCommunityForSuggestion(comm);
    setIsSuggestModalVisible(true);
  }, []);

  // Load Communities & From Your Communities Feed
  const communitiesRequestRef = useRef<Promise<void> | null>(null);
  const loadCommunities = useCallback(async (forceRefresh = false) => {
    if (!user?.id) return;
    if (communitiesRequestRef.current) return communitiesRequestRef.current;
    try {
      setIsCommunityFeedLoading(true);
      communitiesRequestRef.current = (async () => {
        const [myList, feed, allList] = await Promise.all([
          AppCacheService.fetch(`homeCommunities:joined:${user.id}`, () => CommunityService.getMyCommunities(user.id), {
            ttlMs: AppCacheService.TTL.FEED,
            forceRefresh,
          }),
          AppCacheService.fetch(`homeCommunities:feed:${user.id}`, () => CommunityService.getFromYourCommunitiesFeed(user.id), {
            ttlMs: AppCacheService.TTL.FEED,
            forceRefresh,
          }),
          AppCacheService.fetch(`homeCommunities:discover:${user.id}`, () => CommunityService.getCommunities({ limit: 10 }, user.id), {
            ttlMs: AppCacheService.TTL.FEED,
            forceRefresh,
          }),
        ]);
        setJoinedCommunities(myList);
        setCommunityFeed(feed);
        setCommunities(allList);

        // Fetch recent discussions (all 5 types) strictly for communities the user belongs to
        const commIdsForDiscussions = (myList || []).slice(0, 10).map((c: any) => c.id);
        if (commIdsForDiscussions.length > 0) {
          try {
            const discussions = await CommunityDiscussionService.getRecentDiscussions(commIdsForDiscussions, user.id, 15);
            setRecentCommunityDiscussions(discussions);
          } catch (discErr) {
            console.warn('[HomeScreen] Failed to load community discussions:', discErr);
          }
        } else {
          setRecentCommunityDiscussions([]);
        }
      })();
      await communitiesRequestRef.current;
    } catch (err) {
      console.warn('[HomeScreen] loadCommunities error:', err);
    } finally {
      communitiesRequestRef.current = null;
      setIsCommunityFeedLoading(false);
    }
  }, [user?.id]);

  // Remote configuration loader (FORAY Control Phase 4)
  const loadRemoteConfig = useCallback(
    async (forceRefresh = false) => {
      try {
        const config = await RemoteConfigService.getActiveConfig(
          'home_screen',
          undefined, // Resolves via strict build profile environment
          user?.id,
          forceRefresh
        );
        if (config) {
          setRemoteConfig(config);
        }
      } catch (err) {
        console.warn('[HomeScreen] loadRemoteConfig error:', err);
      }
    },
    [user?.id]
  );

  // Fetch user profile activities (Attending, Saved, Past)
  const loadUserActivities = useCallback(async () => {
    if (!user?.id) return;
    setIsActivitiesLoading(true);
    try {
      const [profileActs, saved] = await Promise.all([
        ActivityService.getUserProfileActivities(user.id),
        SavedService.getSavedItems(user.id, 'activity'),
      ]);
      if (profileActs) {
        setAttendingActivities(profileActs.upcoming || []);
        setPastActivities(profileActs.completed || []);
      }
      if (saved) {
        setSavedActivities(saved);
      }
    } catch (err) {
      console.warn('[HomeScreen] loadUserActivities error:', err);
    } finally {
      setIsActivitiesLoading(false);
    }
  }, [user?.id]);

  // Fetch Friends Circle (Spontaneous Plans & Connected Friends)
  const loadFriendsCircle = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [loadedPlans, loadedFriends] = await Promise.all([
        FriendsCircleService.getSpontaneousPlans(user.id),
        ConnectionService.getAcceptedConnections(user.id).catch(() => []),
      ]);
      setSpontaneousPlans(loadedPlans);
      setFriendsCircleList(loadedFriends);
    } catch (err) {
      console.warn('[HomeScreen] loadFriendsCircle error:', err);
    }
  }, [user?.id]);

  // 1. Fetch Home Data from Supabase
  const loadHomeData = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial', forceRefresh = mode === 'refresh') => {
      if (!user?.id) return;

      const cacheKey = 'homeData:' + user.id;
      if (mode === 'refresh') {
        setIsRefreshing(true);
      }
      setErrorMessage(null);

      try {
        void loadTasks();
        void loadCommunities(forceRefresh);
        void loadUserActivities();
        void loadFriendsCircle();
        void loadRemoteConfig(forceRefresh);
        void RewardsService.getPartners().then((partners) => {
          if (partners) setHomeTurfPartners(partners);
        }).catch(() => {});
        const data = await AppCacheService.fetch(
          cacheKey,
          () => HomeService.getHomeData(user.id),
          { ttlMs: AppCacheService.TTL.FEED, forceRefresh }
        );
        setHomeData(data);
        if (data.location?.city) {
          setCurrentCity(data.location.city);
        }
        if (data?.profile?.discovery_radius_km) {
          setDiscoveryRadiusKm(data.profile.discovery_radius_km);
        }
      } catch (err: any) {
        console.warn('[HomeScreen] loadHomeData error:', err);
        if (mode !== 'silent') {
          setErrorMessage(err?.message || 'Could not load your personalized recommendations.');
        }
      } finally {
        if (mode === 'refresh') setIsRefreshing(false);
      }
    },
    [user?.id, loadTasks, loadCommunities, loadUserActivities, loadFriendsCircle, loadRemoteConfig]
  );

  useEffect(() => {
    loadHomeData(AppCacheService.getStale<HomeData>('homeData:' + user?.id).data ? 'silent' : 'initial');
  }, [loadHomeData, user?.id]);

  // Recover any finished-but-unsaved completed session after interruption
  useEffect(() => {
    if (!user?.id) return;
    hobbySessionService
      .getPendingUnsavedCompletedSession(user.id)
      .then((pending) => {
        if (pending && !isUniversalReviewVisible) {
          setUniversalReviewSession(pending);
          setIsUniversalReviewVisible(true);
        }
      })
      .catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    const unsubFocus = navigation.addListener('focus', () => {
      loadHomeData('silent', true);
      void loadRemoteConfig(true);
    });
    return unsubFocus;
  }, [navigation, loadHomeData, loadRemoteConfig]);

  // Real-time synchronization via centralized SyncService (activities, turfs, communities, connections, notifications, app config)
  useEffect(() => {
    if (!user?.id) return;

    const unsubs = [
      SyncService.subscribe('activities_changed', () => {
        loadHomeData('silent', true);
      }),
      SyncService.subscribe('bookings_changed', () => {
        loadHomeData('silent', true);
      }),
      SyncService.subscribe('communities_changed', () => {
        loadHomeData('silent', true);
        loadCommunities(true);
      }),
      SyncService.subscribe('connections_changed', () => {
        loadHomeData('silent', true);
      }),
      SyncService.subscribe('notifications_changed', () => {
        NotificationService.getUnreadCount(user.id).then((count) => {
          setHomeData((prev) => (prev ? { ...prev, unreadNotificationCount: count } : prev));
        });
      }),
      SyncService.subscribe('app_config_changed', () => {
        loadRemoteConfig(true);
      }),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user?.id, loadHomeData, loadCommunities]);

  // Task Actions
  const handleTaskCheckIn = async (task: TaskWithDetails) => {
    if (!user?.id || loggingTaskId) return;
    try {
      setLoggingTaskId(task.id);
      await TaskService.logDailyTask(user.id, {
        task_id: task.id,
        is_completed: !task.todayLog?.is_completed,
      });
      await loadTasks(true);
    } catch (err: any) {
      console.warn('[HomeScreen] handleTaskCheckIn error:', err);
      AppDialog.error('Check-in Failed', err?.message || 'Please try again.');
    } finally {
      setLoggingTaskId(null);
    }
  };

  const handleAcceptTask = async (task: TaskWithDetails) => {
    if (!user?.id) return;
    try {
      await TaskService.acceptTask(task.id, user.id);
      AppDialog.success('Challenge Accepted! 🎯', `You are now tracking "${task.title}".`);
      await loadTasks(true);
    } catch (err: any) {
      AppDialog.error('Failed to Accept', err?.message || 'Please try again.');
    }
  };

  const handleDeclineTask = async (task: TaskWithDetails) => {
    if (!user?.id) return;
    try {
      await TaskService.declineTask(task.id, user.id);
      await loadTasks(true);
    } catch (err: any) {
      AppDialog.error('Failed to Decline', err?.message || 'Please try again.');
    }
  };

  const handleTaskNudge = async (task: TaskWithDetails) => {
    if (!user?.id || nudgingTaskId) return;
    try {
      setNudgingTaskId(task.id);
      const isCompleted = !!task.todayLog?.is_completed;
      const type = isCompleted ? 'high_five' : 'nudge';
      await TaskService.sendNudge(task.id, user.id, task.assignee_id, type);
      AppDialog.success(
        type === 'high_five' ? 'High Five Sent! 🙌' : 'Nudge Sent! ⚡',
        `Cheered on ${task.assignee?.first_name || 'your partner'}!`
      );
      await loadTasks(true);
    } catch (err: any) {
      AppDialog.error('Nudge Failed', err?.message || 'Could not send nudge.');
    } finally {
      setLoggingTaskId(null);
    }
  };


  // 2. Connect / Accept Request Handler
  const handleConnect = useCallback(
    async (person: HomeSuggestedPerson) => {
      if (!user?.id || connectingUserId) return;

      // A. Accept incoming pending request
      if (person.connectionStatus === 'pending' && !person.isConnectionRequester && person.connectionId) {
        try {
          setConnectingUserId(person.profile.id);

          setHomeData((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              suggestedPeople: prev.suggestedPeople.map((p) =>
                p.profile.id === person.profile.id ? { ...p, connectionStatus: 'accepted' } : p
              ),
            };
          });

          const updated = await ConnectionService.acceptRequest(person.connectionId);

          setHomeData((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              suggestedPeople: prev.suggestedPeople.map((p) =>
                p.profile.id === person.profile.id ? { ...p, connectionStatus: updated.status } : p
              ),
            };
          });
        } catch (err) {
          console.warn('[HomeScreen] acceptRequest error:', err);
          loadHomeData('silent', true);
        } finally {
          setConnectingUserId(null);
        }
        return;
      }

      // B. Send new connection request
      try {
        setConnectingUserId(person.profile.id);

        setHomeData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            suggestedPeople: prev.suggestedPeople.map((p) =>
              p.profile.id === person.profile.id
                ? { ...p, connectionStatus: 'pending', isConnectionRequester: true }
                : p
            ),
          };
        });

        if (person.profile.id.startsWith('p-')) {
          // Demo/curated profile: simulate short delay
          await new Promise((resolve) => setTimeout(resolve, 400));
          return;
        }

        const conn = await ConnectionService.sendRequest(user.id, person.profile.id);

        setHomeData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            suggestedPeople: prev.suggestedPeople.map((p) =>
              p.profile.id === person.profile.id
                ? {
                    ...p,
                    connectionId: conn.id,
                    connectionStatus: conn.status,
                    isConnectionRequester: true,
                  }
                : p
            ),
          };
        });
      } catch (err) {
        console.warn('[HomeScreen] sendRequest error:', err);
        loadHomeData('silent', true);
      } finally {
        setConnectingUserId(null);
      }
    },
    [user?.id, connectingUserId, loadHomeData]
  );

  // 3. Chat Navigation Handler
  const handleOpenChat = useCallback(
    (person: HomeSuggestedPerson) => {
      if (!person.connectionId) return;
      setIsProfileModalVisible(false);
      navigation.navigate('Chat', {
        connectionId: person.connectionId,
        partnerId: person.profile.id,
        partnerName: person.profile.first_name,
        partnerAvatarUrl: person.profile.avatar_url,
        sharedHobby: person.sharedHobbyName,
        matchScore: person.matchScore,
      });
    },
    [navigation]
  );

  // Quick RSVP for Friends Circle Spontaneous Plans on Home Screen
  const handleRespondSpontaneousPlan = useCallback(
    async (plan: SpontaneousPlan, response: 'in' | 'interested') => {
      if (!user?.id) return;
      try {
        const updated = await FriendsCircleService.respondToPlan(
          user.id,
          plan.id,
          response,
          {
            name: (user as any).user_metadata?.first_name || 'You',
            avatarUrl: (user as any).user_metadata?.avatar_url,
          }
        );
        if (updated) {
          setSpontaneousPlans((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
          AppDialog.success(
            response === 'in' ? "You're In! 🙌" : "Marked as Interested 👍",
            `Updated your response for "${plan.title}"`
          );
        }
      } catch (err) {
        console.warn('[HomeScreen] handleRespondSpontaneousPlan error:', err);
      }
    },
    [user]
  );

  // 4. Join Activity Handler
  const handleJoinActivity = useCallback(
    async (activity: ActivityWithDetails) => {
      if (!user?.id || joiningActivityId) return;

      try {
        setJoiningActivityId(activity.id);

        // Optimistic update: mark status as 'requested' (awaiting approval), NOT confirmed!
        setHomeData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            nearbyActivities: prev.nearbyActivities.map((a) =>
              a.id === activity.id
                ? {
                    ...a,
                    is_user_joined: false,
                    user_participant_status: 'requested',
                    participants: [
                      ...(a.participants || []),
                      {
                        id: 'temp',
                        activity_id: a.id,
                        user_id: user.id,
                        status: 'requested',
                        created_at: new Date().toISOString(),
                        profile: prev.profile,
                      },
                    ],
                  }
                : a
            ),
          };
        });

        const res = await ActivityService.joinActivity(activity.id, user.id);
        // Reconcile optimistic state with the server response
        setHomeData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            nearbyActivities: prev.nearbyActivities.map((a) =>
              a.id === activity.id
                ? {
                    ...a,
                    is_user_joined: res.status === 'accepted' || res.status === 'joined',
                    user_participant_status: res.status as any,
                  }
                : a
            ),
          };
        });
        if (res?.status === 'accepted' || res?.status === 'joined') {
          AppDialog.success('Joined!', 'You have joined this activity.');
        } else {
          AppDialog.show({
            type: 'success',
            title: 'Request sent',
            message: 'Your request is on its way to the host. We’ll let you know when they respond.',
            confirmText: 'Got it',
          });
        }
        loadHomeData('silent', true);
      } catch (err: any) {
        console.warn('[HomeScreen] joinActivity error:', err);
        // Rollback optimistic state
        setHomeData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            nearbyActivities: prev.nearbyActivities.map((a) =>
              a.id === activity.id
                ? {
                    ...a,
                    is_user_joined: activity.is_user_joined,
                    user_participant_status: activity.user_participant_status,
                    participants: activity.participants,
                  }
                : a
            ),
          };
        });
        AppDialog.error('Unable to Request', err?.message || 'Could not send join request.');
        loadHomeData('silent', true);
      } finally {
        setJoiningActivityId(null);
      }
    },

    [user?.id, joiningActivityId, loadHomeData]
  );

  // 5. Open Person Profile Screen
  const handleOpenPersonProfile = useCallback(
    (person: HomeSuggestedPerson) => {
      navigation.navigate('PersonProfile', {
        userId: person.profile.id,
        match: {
          profile: person.profile,
          hobbies: person.hobbies || (person as any).sharedHobbies,
          sharedHobbies: (person as any).sharedHobbies || person.hobbies?.map((h: any) => h.hobby?.name || h),
          connectionStatus: person.connectionStatus,
          connectionId: person.connectionId,
          isConnectionRequester: person.isConnectionRequester,
          city: person.city,
        },
      });
    },
    [navigation]
  );

  // User hobbies loader
  const loadUserHobbies = useCallback(async () => {
    if (!user?.id) return;
    try {
      const data = await ProfileService.getUserHobbies(user.id);
      setUserHobbies(data as any);
    } catch (err) {
      console.warn('[HomeScreen] loadUserHobbies error:', err);
    }
  }, [user?.id]);

  useEffect(() => {
    loadUserHobbies();
  }, [loadUserHobbies]);

  const activeHobbies: UserHobbyWithDetails[] = useMemo(() => {
    if (userHobbies.length > 0) return userHobbies;
    return (homeData?.hobbyRecommendations || []).map((hr) => ({
      id: hr.hobby.id,
      user_id: user?.id || '',
      hobby_id: hr.hobby.id,
      skill_level: hr.userSkillLevel,
      is_active: true,
      created_at: new Date().toISOString(),
      hobby: hr.hobby,
    }));
  }, [userHobbies, homeData?.hobbyRecommendations, user?.id]);

  const handleOpenCategoryActivities = useCallback(
    (title: string, subtitle?: string, filterKey?: string) => {
      setCategoryModalTitle(title);
      setCategoryModalSubtitle(subtitle);
      setCategoryModalFilterKey(filterKey);
      setIsCategoryActivitiesModalVisible(true);
    },
    []
  );

  const handleJoinCommunity = useCallback(
    async (community: CommunityWithDetails) => {
      if (!user?.id || joiningCommunityId) return;
      try {
        setJoiningCommunityId(community.id);
        await CommunityService.joinCommunity(community.id);
        await loadCommunities(true);
      } catch (err: any) {
        console.warn('[HomeScreen] joinCommunity error:', err);
        AppDialog.error('Join Community Failed', err?.message || 'Could not join community.');
      } finally {
        setJoiningCommunityId(null);
      }

    },
    [user?.id, joiningCommunityId, loadCommunities]
  );

  const upcomingActivityList = useMemo(() => {
    return (homeData?.upcomingActivities || []).map((ua) => ua.activity);
  }, [homeData?.upcomingActivities]);

  const CATEGORY_MAP: Record<string, { title: string; subtitle: string; filterKey: string }> = {
    Sports: { title: 'Sports & Games', subtitle: 'Badminton, Football, Tennis & more', filterKey: 'sports' },
    Music: { title: 'Music & Jamming', subtitle: 'Acoustic sessions, bands & choir', filterKey: 'music' },
    Arts: { title: 'Art & Craft', subtitle: 'Pottery, painting & sketching', filterKey: 'arts' },
    Photography: { title: 'Photography', subtitle: 'Photo walks & creative workshops', filterKey: 'photography' },
    Outdoor: { title: 'Outdoor & Adventure', subtitle: 'Hiking, cycling & trail runs', filterKey: 'outdoor' },
    Games: { title: 'Gaming & Esports', subtitle: 'Board games, LAN & console meetups', filterKey: 'gaming' },
  };

  const handleSelectGridCategory = useCallback(
    (catKey: string) => {
      const target = CATEGORY_MAP[catKey] || {
        title: catKey,
        subtitle: 'Find meetups & activities',
        filterKey: catKey.toLowerCase(),
      };
      handleOpenCategoryActivities(target.title, target.subtitle, target.filterKey);
    },
    [handleOpenCategoryActivities]
  );

  const FILTER_CATEGORIES = ['All', 'Sports', 'Music', 'Arts', 'Photography', 'Outdoor', 'Games'];

  // 6. Navigation and Action Callbacks
  const handlePressNotifications = useCallback(() => {
    setIsNotificationModalVisible(true);
  }, []);

  const handlePressSearch = useCallback(() => {
    setIsGlobalSearchModalVisible(true);
  }, []);

  const handleSelectActivity = useCallback((activity: ActivityWithDetails) => {
    setSelectedActivity(activity);
  }, []);

  const attendingList = useMemo(() => {
    const rawList =
      attendingActivities.length > 0
        ? attendingActivities
        : (homeData?.upcomingActivities || [])
            .map((item) => ('activity' in item ? item.activity : (item as any)))
            .filter(Boolean);

    const nowMs = Date.now();
    return rawList.filter((act) => isActivityUpcoming(act, nowMs));
  }, [attendingActivities, homeData?.upcomingActivities]);

  const handleSelectSavedItem = useCallback(
    async (item: SavedItem) => {
      const match =
        attendingList.find((a) => a.id === item.targetId) ||
        pastActivities.find((a) => a.id === item.targetId) ||
        (homeData?.nearbyActivities || []).find((a) => a.id === item.targetId);
      if (match) {
        handleSelectActivity(match);
      } else {
        try {
          const act = await ActivityService.getActivityById(item.targetId, user?.id);
          if (act) {
            handleSelectActivity(act);
          }
        } catch (e) {
          console.warn('[HomeScreen] handleSelectSavedItem error:', e);
        }
      }
    },
    [attendingList, pastActivities, homeData?.nearbyActivities, user?.id, handleSelectActivity]
  );

  const handleSeeAllPlans = useCallback(() => {
    setIsMyPlansModalVisible(true);
  }, []);

  const handleCreatePlan = useCallback(() => {
    setIsCreateModalVisible(true);
  }, []);

  // Cast vote on a community poll directly from Home Screen
  const handleVoteCommunityPoll = useCallback(
    async (discussionId: string, optionId: string): Promise<boolean> => {
      if (!user?.id) {
        AppDialog.info('Sign In Required', 'Please sign in to vote in community polls.');
        return false;
      }

      // Optimistic update for instant visual feedback on Home card
      setRecentCommunityDiscussions((prev) =>
        prev.map((p) => {
          if (p.id !== discussionId) return p;
          const updatedOptions = (p.poll_options || []).map((opt) => {
            const isChosen = opt.id === optionId;
            const newCount = (opt.vote_count || 0) + (isChosen ? 1 : 0);
            return {
              ...opt,
              vote_count: newCount,
              has_voted: isChosen,
            };
          });
          const total = updatedOptions.reduce((acc, o) => acc + (o.vote_count || 0), 0);
          return {
            ...p,
            user_voted_option_id: optionId,
            poll_options: updatedOptions.map((opt) => ({
              ...opt,
              percentage: total > 0 ? Math.round((opt.vote_count / total) * 100) : 0,
            })),
          };
        })
      );

      const res = await CommunityDiscussionService.votePoll(discussionId, optionId, user.id);
      if (res.success) {
        // Broadcast across screens (e.g. DiscussionDetailScreen)
        SyncService.emitCommunitiesChanged({
          action: 'poll_vote',
          data: { discussionId, optionId, userId: user.id },
        });
        return true;
      } else {
        AppDialog.error('Vote Failed', res.error || 'Failed to submit vote. Please try again.');
        loadCommunities(true);
        return false;
      }
    },
    [user?.id, loadCommunities]
  );

  // Community Highlights items (Section 5) — All 5 discussion types + community events
  const communityHighlights = useMemo<CommunityHighlightItem[]>(() => {
    const highlights: CommunityHighlightItem[] = [];
    const nowMs = Date.now();
    const addedDiscussionIds = new Set<string>();

    // 0. All recent community discussions (post, question, poll, recommendation, announcement)
    if (recentCommunityDiscussions && recentCommunityDiscussions.length > 0) {
      for (const disc of recentCommunityDiscussions) {
        if (addedDiscussionIds.has(disc.id)) continue;
        addedDiscussionIds.add(disc.id);
        const comm =
          joinedCommunities.find((c) => c.id === disc.community_id) ||
          communities.find((c) => c.id === disc.community_id);
        const totalVotes =
          disc.poll_options?.reduce((sum, o) => sum + (o.vote_count || 0), 0) ?? 0;
        const type = (disc.type as CommunityHighlightItem['type']) || 'post';

        highlights.push({
          id: `disc_${disc.id}`,
          type,
          discussionId: disc.id,
          title: disc.title,
          description: disc.content,
          content: disc.content,
          communityId: disc.community_id,
          communityName: comm?.name || 'Community',
          communityImageUrl:
            comm?.avatar_url ||
            (comm as any)?.image_url ||
            comm?.cover_url ||
            getHobbyImageUrl(comm?.hobby?.name || comm?.name || disc.title),
          pollOptions: disc.poll_options,
          userVotedOptionId: disc.user_voted_option_id,
          totalVotes,
          authorId: disc.author?.id,
          authorName: disc.author ? disc.author.first_name || disc.author.username || 'Member' : undefined,
          authorAvatarUrl: disc.author?.avatar_url || undefined,
          createdAt: disc.created_at,
          replyCount: disc.reply_count ?? 0,
        });
      }
    }

    // 1. From community feed items (genuine upcoming activities)
    if (communityFeed?.items) {
      for (const item of communityFeed.items) {
        if (item.type === 'activity' && item.activity) {
          const scheduledTime = item.activity.scheduled_at
            ? new Date(item.activity.scheduled_at).getTime()
            : 0;
          if (scheduledTime >= nowMs) {
            highlights.push({
              id: `feed_act_${item.activity.id}`,
              type: 'event',
              title: item.activity.title,
              description: item.activity.description || undefined,
              scheduledAt: item.activity.scheduled_at,
              locationName: item.activity.location_name || undefined,
              communityId: item.community?.id || item.activity.community_id || '',
              communityName: item.community?.name || 'Community Event',
              communityImageUrl:
                (item.community as any)?.image_url ||
                (item.community as any)?.cover_url ||
                getHobbyImageUrl(item.activity.hobby?.name || item.activity.title),
              statusBadge: 'Upcoming',
              spotsLeft:
                (item.activity.max_participants || 10) - (item.activity.participants?.length || 1),
            });
          }
        }
      }
    }

    // 2. From activities with community_id (unexpired future activities only)
    const allActs = [
      ...(homeData?.nearbyActivities || []),
      ...(homeData?.allEligibleActivities || []),
    ];
    for (const act of allActs) {
      const scheduledTime = act.scheduled_at ? new Date(act.scheduled_at).getTime() : 0;
      if (act.community_id && scheduledTime >= nowMs && !highlights.some((h) => h.id.includes(act.id))) {
        const comm =
          (act as any).community ||
          communities.find((c) => c.id === act.community_id) ||
          joinedCommunities.find((c) => c.id === act.community_id);
        highlights.push({
          id: `act_${act.id}`,
          type: 'event',
          title: act.title,
          description: act.description || undefined,
          scheduledAt: act.scheduled_at,
          locationName: act.location_name || undefined,
          communityId: act.community_id,
          communityName: comm?.name || 'Community Event',
          communityImageUrl:
            comm?.image_url ||
            comm?.cover_url ||
            getHobbyImageUrl(act.hobby?.name || comm?.hobby?.name || act.title),
          statusBadge: 'Registration Open',
          spotsLeft: (act.max_participants || 10) - (act.participants?.length || 1),
        });
      }
    }

    return highlights;
  }, [communityFeed, homeData?.nearbyActivities, homeData?.allEligibleActivities, communities, joinedCommunities, recentCommunityDiscussions]);

  // Combined and deduplicated activities for Discover for You section
  // Prioritizes nearby activities first, then personalized recommendations
  const discoverActivities = useMemo(() => {
    const nearby = homeData?.nearbyActivities || [];
    const eligible = homeData?.allEligibleActivities || [];

    const seenIds = new Set<string>();
    const list: ActivityWithDetails[] = [];

    for (const act of nearby) {
      if (act?.id && !seenIds.has(act.id)) {
        seenIds.add(act.id);
        list.push(act);
      }
    }
    for (const act of eligible) {
      if (act?.id && !seenIds.has(act.id)) {
        seenIds.add(act.id);
        list.push(act);
      }
    }

    return list;
  }, [homeData?.nearbyActivities, homeData?.allEligibleActivities]);

  // Map of upcoming activity counts per community
  const communityUpcomingCounts = useMemo<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    const nowMs = Date.now();
    const allActivities = [
      ...(homeData?.nearbyActivities || []),
      ...(homeData?.allEligibleActivities || []),
      ...(attendingList || []),
    ];
    for (const act of allActivities) {
      if (act.community_id) {
        const schedTime = act.scheduled_at ? new Date(act.scheduled_at).getTime() : 0;
        if (schedTime >= nowMs) {
          map[act.community_id] = (map[act.community_id] || 0) + 1;
        }
      }
    }
    return map;
  }, [homeData?.nearbyActivities, homeData?.allEligibleActivities, attendingList]);

  // Sorted dynamic sections driving Home experience:
  // 1. Header (FORAY logo + location + bell + avatar) & Prominent Search Bar
  // 2. Featured Activity Grid (Track, Log, Progress, Goals, Plan with Friends)
  // 3. My Activities (Attending | Saved | Past)
  // 4. My Communities (Joined communities horizontal logo showcase)
  // 5. Community Highlights (Posts, polls, updates from joined communities)
  // 6. Friends Circle (Coordination hub & spontaneous ideas)
  const sortedSections = useMemo<AppSectionConfig[]>(() => {
    return [
      {
        id: 'sec_header',
        type: 'header',
        title: 'Header',
        enabled: true,
        order: 1,
        is_system: true,
      },
      {
        id: 'sec_track_activity',
        type: 'track_activity',
        title: 'Track Activity',
        enabled: true,
        order: 2,
      },
      {
        id: 'sec_my_activities',
        type: 'my_activities',
        title: 'My Activities',
        enabled: true,
        order: 3,
      },
      {
        id: 'sec_community_highlights',
        type: 'community_highlights',
        title: 'Community Updates',
        enabled: true,
        order: 4,
      },
      {
        id: 'sec_friends_circle',
        type: 'friends_circle',
        title: 'Friend Circle',
        enabled: true,
        order: 5,
      },
      {
        id: 'sec_joined_communities',
        type: 'joined_communities',
        title: 'My Communities',
        enabled: true,
        order: 6,
      },
    ];
  }, []);

  // Dynamic Section Component Dispatcher
  const renderHomeSection = useCallback(
    (section: AppSectionConfig) => {
      if (!homeData) return null;

      switch (section.type) {
        case 'header':
          return (
            <View key={section.id}>
              <HomeHeader
                profile={homeData.profile}
                unreadCount={homeData.unreadNotificationCount}
                currentCity={currentCity}
                onPressNotifications={handlePressNotifications}
                onPressSearch={() => setIsGlobalSearchModalVisible(true)}
                onPressLocation={() => setIsLocationModalVisible(true)}
                onPressProfile={() => navigation.navigate('ProfileTab')}
                onPressLogo={() => homeScrollRef.current?.scrollTo({ y: 0, animated: true })}
              />
              <HomeSearchBar
                onPress={() => setIsGlobalSearchModalVisible(true)}
                onPressFilter={() => setIsDiscoverFilterModalVisible(true)}
                hasActiveFilter={filterCategory !== 'All' || filterMaxDistance !== null}
              />
            </View>
          );
        case 'track_activity':
          return (
            <HomeFeaturedActivityGrid
              key={section.id}
              onTrackActivity={handleQuickAccessTrackActivity}
              onContinueTracking={() => setIsUniversalLiveSessionVisible(true)}
              onLogActivity={handleQuickAccessLogActivity}
              onViewProgress={handleQuickAccessViewProgress}
              onSetGoals={handleQuickAccessSetGoals}
              onPlanWithFriends={handleQuickAccessPlanWithFriends}
              onPressViewPastTracks={() => navigation.navigate('HobbyHistory')}
            />
          );
        case 'my_activities':
        case 'your_plans':
          return (
            <HomeMyActivitiesSection
              key={section.id}
              currentUserId={user?.id}
              attendingActivities={attendingList}
              savedItems={savedActivities}
              pastActivities={pastActivities}
              isLoading={isActivitiesLoading}
              onPressActivity={handleSelectActivity}
              onPressSavedItem={handleSelectSavedItem}
              onExploreActivities={() =>
                navigation.navigate('DiscoverTab', { initialDestination: 'activities' })
              }
              onPressSeeAll={() => setIsMyPlansModalVisible(true)}
            />
          );
        case 'community_highlights':
          return (
            <HomeCommunityHighlightsSection
              key={section.id}
              title="Community Updates"
              highlights={communityHighlights}
              onVotePoll={handleVoteCommunityPoll}
              onPressHighlight={(item) => {
                const isDiscussion = ['post', 'question', 'poll', 'recommendation', 'announcement'].includes(item.type || '');
                if (isDiscussion && (item.discussionId || item.id.startsWith('disc_'))) {
                  const discussionId = item.discussionId || item.id.replace(/^disc_/, '');
                  navigation.navigate('CommunityDiscussionDetail', {
                    communityId: item.communityId,
                    discussionId,
                  });
                } else if (item.type === 'event' && (item.id.startsWith('feed_act_') || item.id.startsWith('act_'))) {
                  const activityId = item.id.replace(/^(feed_act_|act_)/, '');
                  navigation.navigate('ActivityDetail', { activityId });
                } else if (item.communityId) {
                  navigation.navigate('CommunityDetail', { communityId: item.communityId });
                }
              }}
              onPressSeeAll={() => navigation.navigate('CommunityUpdates')}
              onExploreCommunities={() =>
                navigation.navigate('DiscoverTab', {
                  initialDestination: 'communities',
                  initialTab: 'communities',
                })
              }
            />
          );
        case 'friends_circle':
        case 'your_circle':
          return (
            <HomeFriendsCircleSection
              key={section.id}
              currentUserId={user?.id}
              friends={friendsCircleList}
              plans={spontaneousPlans}
              onPressSeeAll={() => navigation.navigate('FriendsCircle')}
              onPressFriend={(partner) => navigation.navigate('PersonProfile', { userId: partner.id })}
              onPressCreateIdea={() => navigation.navigate('FriendsCircle')}
              onPressRespond={handleRespondSpontaneousPlan}
              onPressPlanDetails={() => navigation.navigate('FriendsCircle')}
              onPressInviteFriends={() => navigation.navigate('PeopleHome')}
            />
          );
        case 'communities':
        case 'joined_communities':
          return (
            <HomeJoinedCommunitiesSection
              key={section.id}
              title="My Communities"
              communities={joinedCommunities}
              isLoading={isCommunityFeedLoading}
              joiningCommunityId={joiningCommunityId}
              upcomingActivityCounts={communityUpcomingCounts}
              onPressCommunity={(comm) =>
                navigation.navigate('CommunityDetail', { communityId: comm.id })
              }
              onExploreCommunities={() =>
                navigation.navigate('DiscoverTab', {
                  initialDestination: 'communities',
                  initialTab: 'communities',
                })
              }
              onPressSeeAll={() =>
                navigation.navigate('AllCommunities', {
                  type: 'all',
                  title: 'Communities',
                })
              }
              onJoinCommunity={handleJoinCommunity}
            />
          );
        default:
          return null;
      }
    },
    [
      homeData,
      currentCity,
      handlePressNotifications,
      navigation,
      filterCategory,
      filterMaxDistance,
      handleQuickAccessTrackActivity,
      handleQuickAccessLogActivity,
      handleQuickAccessViewProgress,
      handleQuickAccessSetGoals,
      handleQuickAccessPlanWithFriends,
      user?.id,
      attendingList,
      savedActivities,
      pastActivities,
      isActivitiesLoading,
      handleSelectActivity,
      handleSelectSavedItem,
      joinedCommunities,
      isCommunityFeedLoading,
      joiningCommunityId,
      handleJoinCommunity,
      communityHighlights,
      handleVoteCommunityPoll,
      friendsCircleList,
      spontaneousPlans,
      handleRespondSpontaneousPlan,
      communityUpcomingCounts,
    ]
  );

  // When the cache is empty, keep every Home control behind one coherent
  // placeholder state. Cached data bypasses this branch and renders immediately.
  if (!homeData) {
    if (errorMessage) {
      return (
        <View
          onLayout={hideLaunchOverlayAfterHomeLayout}
          style={[styles.safeArea, { paddingTop: topInset, backgroundColor: homeCanvasBg }]}
        >
          <StatusBar barStyle={glass.statusBarStyle} />
          <HomeErrorState errorMessage={errorMessage} onRetry={() => loadHomeData()} />
        </View>
      );
    }

    return (
      <View style={[styles.safeArea, { paddingTop: topInset, backgroundColor: homeCanvasBg }]}>
        <StatusBar barStyle={glass.statusBarStyle} />
        <ScrollView
          ref={homeScrollRef}
          onLayout={handleInitialScrollLayout}
          style={[styles.scrollView, { backgroundColor: homeCanvasBg }]}
          contentContainerStyle={[
            styles.scrollContent,
            isDesktopWeb && styles.desktopScrollContent,
            { paddingBottom: isDesktopWeb ? 48 : getBottomScrollPadding(insets.bottom) },
          ]}
          contentInsetAdjustmentBehavior="never"
          showsVerticalScrollIndicator={false}
        >
          <HomeSkeleton onLayout={hideLaunchOverlayAfterHomeLayout} />
        </ScrollView>
      </View>
    );
  }

  return (
    <View
      onLayout={hideLaunchOverlayAfterHomeLayout}
      style={[styles.safeArea, { paddingTop: topInset, backgroundColor: homeCanvasBg }]}
    >
      <StatusBar barStyle={glass.statusBarStyle} />
      <ScrollView
        ref={homeScrollRef}
        onLayout={handleInitialScrollLayout}
        style={[styles.scrollView, { backgroundColor: homeCanvasBg }]}
        contentContainerStyle={[
          styles.scrollContent,
          isDesktopWeb && styles.desktopScrollContent,
          { paddingBottom: isDesktopWeb ? 48 : getBottomScrollPadding(insets.bottom) },
        ]}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadHomeData('refresh')}
            tintColor={glass.textPrimary}
          />
        }
      >
        {/* Dynamic remotely configured experience sections */}
        {sortedSections.map(renderHomeSection)}
      </ScrollView>

      {/* User Profile Modal */}
      <UserProfileModal
        visible={isProfileModalVisible && !!selectedMatch}
        match={selectedMatch}
        onClose={() => setIsProfileModalVisible(false)}
        onConnect={() => {
          if (selectedMatch) {
            const found = homeData.suggestedPeople.find(
              (p) => p.profile.id === selectedMatch.profile.id
            );
            if (found) {
              setSelectedMatch((prev) =>
                prev
                  ? {
                      ...prev,
                      connectionStatus: 'pending',
                      isConnectionRequester: true,
                    }
                  : prev
              );
              handleConnect(found);
            }
          }
        }}
        onMessage={() => {
          if (selectedMatch) {
            const found = homeData.suggestedPeople.find(
              (p) => p.profile.id === selectedMatch.profile.id
            );
            if (found) handleOpenChat(found);
          }
        }}
        isConnecting={connectingUserId === selectedMatch?.profile.id}
      />

      {/* Create Activity Modal */}
      <CreateActivityModal
        visible={isCreateModalVisible}
        hobbies={homeData.hobbyRecommendations.map((hr) => hr.hobby)}
        currentUserId={user?.id || ''}
        onClose={() => setIsCreateModalVisible(false)}
        onCreated={() => {
          setIsCreateModalVisible(false);
          loadHomeData('silent', true);
        }}
      />

      {/* Create Community Modal */}
      <CreateCommunityModal
        visible={isCreateCommunityModalVisible}
        hobbies={homeData.hobbyRecommendations.map((hr) => hr.hobby)}
        currentUserId={user?.id || ''}
        defaultCity="Bengaluru"
        onClose={() => setIsCreateCommunityModalVisible(false)}
        onCreated={(communityId) => {
          setIsCreateCommunityModalVisible(false);
          loadCommunities(true);
          if (communityId) {
            navigation.navigate('CommunityDetail', { communityId });
          }
        }}
      />

      {/* Activity Details Modal */}
      <ActivityDetailModal
        visible={!!selectedActivity}
        activity={selectedActivity}
        currentUserId={user?.id || ''}
        onClose={() => setSelectedActivity(null)}
        onOpenChat={(act) => {
          setSelectedActivity(null);
          navigation.navigate('Chat', {
            isActivityChat: true,
            activityId: act.id,
            activityTitle: act.title,
            partnerName: act.title,
            participantCount: act.participants?.length,
            sharedHobby: act.hobby?.name,
          });
        }}
        onJoin={async (act) => {
          await handleJoinActivity(act);
          setSelectedActivity(null);
        }}
        onLeave={async (act) => {
          if (!user?.id) return;
          try {
            if (act.user_participant_status === 'requested') {
              await ActivityService.cancelJoinRequest(act.id);
            } else {
              await ActivityService.leaveActivity(act.id, user.id);
            }
            loadHomeData('silent', true);
            setSelectedActivity(null);
          } catch (err: any) {
            console.warn('[HomeScreen] leaveActivity error:', err);
            AppDialog.error('Error', err?.message || 'Could not update participation.');
          }
        }}

        onRefresh={() => loadHomeData('silent', true)}
        isProcessing={joiningActivityId === selectedActivity?.id}
      />

      {/* Turf Details Modal for Places to Explore */}
      <TurfDetailModal
        visible={isHomeTurfDetailVisible && !!selectedHomeTurf}
        venueId={selectedHomeTurf?.id || null}
        onClose={() => {
          setIsHomeTurfDetailVisible(false);
          setSelectedHomeTurf(null);
        }}
        onBookingConfirmed={() => {
          setIsHomeTurfDetailVisible(false);
          setSelectedHomeTurf(null);
          loadHomeData('silent', true);
        }}
      />

      {/* Custom Notification Modal */}
      <NotificationModal
        visible={isNotificationModalVisible}
        userId={user?.id || ''}
        onClose={() => setIsNotificationModalVisible(false)}
        onNotificationsUpdated={() => loadHomeData('silent', true)}
        onOpenProfile={(targetUserId) => {
          setIsNotificationModalVisible(false);
          navigation.navigate('PersonProfile', { userId: targetUserId });
        }}
        onOpenCommunity={(communityId) => {
          setIsNotificationModalVisible(false);
          navigation.navigate('CommunityDetail', { communityId });
        }}
        onOpenChat={async (actorId, actorName) => {
          if (!user?.id) return;
          setIsNotificationModalVisible(false);
          try {
            const conn = await ConnectionService.getConnectionBetween(user.id, actorId);
            navigation.navigate('Chat', {
              connectionId: conn?.id,
              partnerId: actorId,
              partnerName: actorName || 'Member',
            });
          } catch {
            navigation.navigate('Chat', {
              partnerId: actorId,
              partnerName: actorName || 'Member',
            });
          }
        }}
        onOpenActivity={async (activityId) => {
          setIsNotificationModalVisible(false);
          try {
            const act = await ActivityService.getActivityById(activityId, user?.id);
            if (act) {
              setSelectedActivity(act);
            } else {
              navigation.navigate('ActivityDetail', { activityId });
            }
          } catch (err) {
            console.warn('[HomeScreen] openActivity error:', err);
            navigation.navigate('ActivityDetail', { activityId });
          }
        }}
        onOpenPost={(postId) => {
          setIsNotificationModalVisible(false);
          navigation.navigate('CommunityDiscussionDetail', {
            communityId: '',
            discussionId: postId,
          });
        }}
        onOpenReputation={() => {
          setIsNotificationModalVisible(false);
          navigation.navigate('ReputationDetail');
        }}
      />

      {/* Tasks and Challenges Dedicated Modal */}
      <TasksAndChallengesModal
        visible={isTasksModalVisible}
        myTasks={myTasks}
        partnerTasks={partnerTasks}
        onClose={() => setIsTasksModalVisible(false)}
        onPressTask={(task: any) => {
          setSelectedTask(task);
          setIsTaskDetailVisible(true);
        }}
        onCheckIn={handleTaskCheckIn}
        onAccept={handleAcceptTask}
        onDecline={handleDeclineTask}
        onNudge={handleTaskNudge}
        onPressCreate={() => {
          setIsTasksModalVisible(false);
          setIsTaskModalVisible(true);
        }}
        loggingTaskId={loggingTaskId}
        nudgingTaskId={nudgingTaskId}
      />

      {/* Create Task / Habit Modal */}
      <CreateTaskModal
        visible={isTaskModalVisible}
        hobbies={homeData.hobbyRecommendations.map((hr) => hr.hobby)}
        currentUserId={user?.id || ''}
        onClose={() => setIsTaskModalVisible(false)}
        onCreated={() => {
          setIsTaskModalVisible(false);
          loadTasks(true);
        }}
      />

      {/* Task Detail Modal */}
      <TaskDetailModal
        visible={isTaskDetailVisible}
        task={selectedTask}
        currentUserId={user?.id || ''}
        onClose={() => {
          setIsTaskDetailVisible(false);
          setSelectedTask(null);
        }}
        onLogged={async () => {
          await loadTasks(true);
          if (selectedTask && user?.id) {
            const refreshed = await TaskService.getTaskDetails(selectedTask.id, user.id);
            setSelectedTask(refreshed);
          }
        }}
        onNudged={async () => {
          await loadTasks(true);
          if (selectedTask && user?.id) {
            const refreshed = await TaskService.getTaskDetails(selectedTask.id, user.id);
            setSelectedTask(refreshed);
          }
        }}
      />

      {/* Global Search Modal */}
      <GlobalSearchModal
        visible={isGlobalSearchModalVisible}
        currentUserId={user?.id || ''}
        onClose={() => setIsGlobalSearchModalVisible(false)}
        onSelectPerson={(p) => {
          setIsGlobalSearchModalVisible(false);
          setSelectedMatch(p);
          setIsProfileModalVisible(true);
        }}
        onSelectActivity={(act) => {
          setIsGlobalSearchModalVisible(false);
          handleSelectActivity(act);
        }}
        onSelectCommunity={(comm) => {
          setIsGlobalSearchModalVisible(false);
          navigation.navigate('CommunityDetail', { communityId: comm.id });
        }}
        onSelectHobby={(hobby) => {
          setIsGlobalSearchModalVisible(false);
          handleOpenCategoryActivities(hobby.name, undefined, hobby.name);
        }}
        onSelectTurf={(turf) => {
          setIsGlobalSearchModalVisible(false);
          navigation.navigate('DiscoverTab', { initialDestination: 'turfs' });
        }}
      />

      {/* Location & Radius Modal */}
      <LocationModal
        visible={isLocationModalVisible}
        currentUserId={user?.id || ''}
        initialCity={currentCity}
        initialRadiusKm={discoveryRadiusKm}
        onClose={() => setIsLocationModalVisible(false)}
        onLocationSaved={(city, radius) => {
          setCurrentCity(city);
          setDiscoveryRadiusKm(radius);
          loadHomeData('silent', true);
        }}
      />

      {/* My Turf Bookings Modal */}
      <MyBookingsModal
        visible={isMyBookingsModalVisible}
        onClose={() => setIsMyBookingsModalVisible(false)}
      />

      {/* Category Activities Filtered Listing Modal */}
      <CategoryActivitiesModal
        visible={isCategoryActivitiesModalVisible}
        categoryTitle={categoryModalTitle}
        categorySubtitle={categoryModalSubtitle}
        filterKey={categoryModalFilterKey}
        quickActivities={homeData.quickActivities || []}
        madeForYouActivities={homeData.nearbyActivities || []}
        trySomethingNewActivities={homeData.trySomethingNewActivities || []}
        allActivities={homeData.allEligibleActivities || []}
        hasUserHobbies={(userHobbies?.length ?? 0) > 0 || (homeData.hobbyRecommendations?.length ?? 0) > 0}
        onClose={() => setIsCategoryActivitiesModalVisible(false)}
        onSelectActivity={(act) => {
          setIsCategoryActivitiesModalVisible(false);
          handleSelectActivity(act);
        }}
      />

      {/* Nearby Map Radar Modal */}
      <NearbyMapModal
        visible={isNearbyMapModalVisible}
        currentCity={currentCity}
        activities={
          (homeData?.nearbyActivities && homeData.nearbyActivities.length > 0)
            ? homeData.nearbyActivities
            : ((homeData?.quickActivities && homeData.quickActivities.length > 0)
                ? homeData.quickActivities
                : (homeData?.allEligibleActivities || []))
        }
        onClose={() => {
          console.log('[HomeScreen] Closing NearbyMapModal');
          setIsNearbyMapModalVisible(false);
        }}
        onSelectActivity={(act) => {
          setIsNearbyMapModalVisible(false);
          handleSelectActivity(act);
        }}
        onViewAll={() => {
          console.log('[HomeScreen] onViewAll called from NearbyMapModal -> navigating to NearbyActivities');
          setIsNearbyMapModalVisible(false);
          setTimeout(() => {
            navigation.navigate('NearbyActivities');
          }, 150);
        }}
      />

      {/* My Plans / Calendar Schedule Modal */}
      <MyPlansModal
        visible={isMyPlansModalVisible}
        upcomingActivities={upcomingActivityList}
        bookings={homeData.confirmedBookings || []}
        onClose={() => setIsMyPlansModalVisible(false)}
        onSelectActivity={(act) => {
          setIsMyPlansModalVisible(false);
          handleSelectActivity(act);
        }}
        onSelectBooking={(bk) => {
          setIsMyPlansModalVisible(false);
          handlePressBooking(bk);
        }}
        onPressExploreActivities={() => {
          setIsMyPlansModalVisible(false);
          handleOpenCategoryActivities(
            'Upcoming Activities',
            'Discover activities happening around you',
            'all'
          );
        }}
      />

      {/* People Directory Modal */}
      <PeopleListModal
        visible={isPeopleListModalVisible}
        people={homeData.suggestedPeople}
        connectingUserId={connectingUserId}
        onClose={() => setIsPeopleListModalVisible(false)}
        onSelectPerson={(person) => {
          setIsPeopleListModalVisible(false);
          handleOpenPersonProfile(person);
        }}
        onConnect={handleConnect}
      />

      {/* Communities Directory Modal */}
      <CommunitiesListModal
        visible={isCommunitiesListModalVisible}
        communities={communities}
        joiningCommunityId={joiningCommunityId}
        onClose={() => setIsCommunitiesListModalVisible(false)}
        onSelectCommunity={(comm) => {
          setIsCommunitiesListModalVisible(false);
          navigation.navigate('CommunityDetail', { communityId: comm.id });
        }}
        onJoinCommunity={handleJoinCommunity}
      />

      {/* Discover Filter Modal (Search bar filter icon) */}
      <DiscoverFilterModal
        visible={isDiscoverFilterModalVisible}
        selectedCategory={filterCategory}
        categories={FILTER_CATEGORIES}
        maxDistanceKm={filterMaxDistance}
        userCity={currentCity}
        onSelectCategory={(cat) => {
          setFilterCategory(cat);
          setIsDiscoverFilterModalVisible(false);
          if (cat !== 'All') {
            handleOpenCategoryActivities(cat, undefined, cat.toLowerCase());
          }
        }}
        onSelectMaxDistance={(dist) => {
          setFilterMaxDistance(dist);
          setDiscoveryRadiusKm(dist || 10);
        }}
        onOpenLocationModal={() => {
          setIsDiscoverFilterModalVisible(false);
          setIsLocationModalVisible(true);
        }}
        onReset={() => {
          setFilterCategory('All');
          setFilterMaxDistance(null);
        }}
        onClose={() => setIsDiscoverFilterModalVisible(false)}
      />

      {/* Edit Profile / Hobbies Modal */}
      {homeData.profile && (
        <EditProfileModal
          visible={isEditProfileModalVisible}
          profile={homeData.profile}
          onClose={() => setIsEditProfileModalVisible(false)}
          onProfileUpdated={() => {
            loadHomeData('silent', true);
            loadUserHobbies();
          }}
        />
      )}

      {/* Suggest Community Activity Modal */}
      {selectedCommunityForSuggestion && (
        <CreateCommunityActivityModal
          visible={isSuggestModalVisible}
          community={selectedCommunityForSuggestion}
          currentUserId={user?.id || ''}
          isLeader={
            selectedCommunityForSuggestion.user_role === 'owner' ||
            selectedCommunityForSuggestion.user_role === 'admin'
          }
          onClose={() => {
            setIsSuggestModalVisible(false);
            setSelectedCommunityForSuggestion(null);
          }}
          onSuccess={(_activityId) => {
            setIsSuggestModalVisible(false);
            setSelectedCommunityForSuggestion(null);
            loadCommunities(true);
            loadHomeData('silent', true);
          }}
        />
      )}

      {/* Community Picker Modal for Suggestions */}
      <Modal
        visible={isCommunityPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsCommunityPickerVisible(false)}
      >
        <TouchableOpacity
          style={styles.pickerModalOverlay}
          activeOpacity={1}
          onPress={() => setIsCommunityPickerVisible(false)}
        >
          <View style={styles.pickerSheet}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>Choose a Community</Text>
              <TouchableOpacity onPress={() => setIsCommunityPickerVisible(false)}>
                <Ionicons name="close" size={22} color={Colors.neutral.charcoal} />
              </TouchableOpacity>
            </View>
            <Text style={styles.pickerSubtitle}>
              Select which joined community you want to suggest an activity for:
            </Text>
            <ScrollView style={styles.pickerList}>
              {communityFeed.joinedCommunities.map((comm) => (
                <TouchableOpacity
                  key={comm.id}
                  style={styles.pickerItem}
                  onPress={() => handleSelectCommunityForSuggestion(comm)}
                >
                  <Ionicons name="people-circle" size={24} color={Colors.brand.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickerItemName}>{comm.name}</Text>
                    <Text style={styles.pickerItemCity}>
                      {comm.city || 'Bengaluru'} · {comm.hobby?.name || 'Community'}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={Colors.neutral.gray400} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Tracker Setup Modal */}
      <TrackerSetupModal
        visible={isTrackerSetupVisible}
        onClose={() => setIsTrackerSetupVisible(false)}
        onStartTracking={handleStartTracking}
      />

      {/* Live Tracking Fullscreen Modal */}
      <Modal
        visible={isLiveTrackingVisible}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => {}}
      >
        <LiveTrackingScreen
          activityType={activeTrackingType}
          onClose={() => setIsLiveTrackingVisible(false)}
          onFinish={handleFinishTracking}
        />
      </Modal>

      {/* Activity Review & Save Modal */}
      <ActivityReviewModal
        visible={isReviewVisible}
        metrics={reviewMetrics}
        onClose={() => {
          setIsReviewVisible(false);
          setReviewMetrics(null);
        }}
        onSaved={handleActivitySaved}
      />

      {/* Activity Detail Modal */}
      {selectedTrackedActivity && (
        <Modal
          visible={isActivityDetailVisible}
          animationType="slide"
          statusBarTranslucent
          onRequestClose={() => setIsActivityDetailVisible(false)}
        >
          <ActivityDetailScreen
            activity={selectedTrackedActivity}
            onBack={() => setIsActivityDetailVisible(false)}
            onDeleted={() => {
              setIsActivityDetailVisible(false);
              setSelectedTrackedActivity(null);
            }}
          />
        </Modal>
      )}

      {/* Circle Post Detail Modal */}
      {selectedFeedPost && (
        <PostDetailModal
          visible={isFeedPostDetailVisible}
          post={selectedFeedPost}
          currentUserId={user?.id || ''}
          currentUserAvatar={user?.user_metadata?.avatar_url || null}
          onClose={() => {
            setIsFeedPostDetailVisible(false);
            setSelectedFeedPost(null);
          }}
          onPressUser={(targetUserId) => {
            setIsFeedPostDetailVisible(false);
            setSelectedFeedPost(null);
            const person = homeData.suggestedPeople.find((p) => p.profile.id === targetUserId);
            if (person) {
              handleOpenPersonProfile(person);
            } else {
              navigation.navigate('PersonProfile', { userId: targetUserId });
            }
          }}
        />
      )}



      {/* Universal Hobby Tracking Hub Modal */}
      <HobbyTrackingHubModal
        visible={isUniversalTrackingHubVisible}
        onClose={() => setIsUniversalTrackingHubVisible(false)}
        onStartLiveSession={handleStartLiveSession}
        onQuickLogSession={handleQuickLogSession}
        onOpenHistory={() => {
          setIsUniversalTrackingHubVisible(false);
          navigation.navigate('HobbyHistory');
        }}
        initialMode={trackingHubInitialMode}
      />

      {/* Universal Live Session Screen */}
      <UniversalLiveSessionScreen
        visible={isUniversalLiveSessionVisible}
        onClose={() => setIsUniversalLiveSessionVisible(false)}
        onFinishToReview={handleFinishToReview}
      />

      {/* Manual Session Modal */}
      {activeManualTemplate && (
        <ManualSessionModal
          visible={isManualSessionModalVisible}
          template={activeManualTemplate}
          onClose={() => {
            setIsManualSessionModalVisible(false);
            setActiveManualTemplate(null);
          }}
          onSessionLogged={(session) => {
            setIsManualSessionModalVisible(false);
            setActiveManualTemplate(null);
            handleFinishToReview(session);
          }}
        />
      )}

      {/* Universal Session Review Modal */}
      <UniversalSessionReviewModal
        visible={isUniversalReviewVisible}
        session={universalReviewSession}
        onClose={() => {
          setIsUniversalReviewVisible(false);
          setUniversalReviewSession(null);
        }}
        onSaved={(_savedSession) => {
          setIsUniversalReviewVisible(false);
          setUniversalReviewSession(null);
          AppDialog.success('Session Saved!', 'Your hobby session has been logged to your progress history.');
        }}
        onShareToFeed={(savedSession) => {
          setIsUniversalReviewVisible(false);
          setUniversalReviewSession(null);
          handleOpenShareComposer(savedSession);
        }}
      />

      {/* Activity Share Composer Modal */}
      {user?.id && (
        <ActivityShareComposerModal
          visible={isShareComposerVisible}
          session={shareComposerSession}
          userId={user.id}
          onClose={() => {
            setIsShareComposerVisible(false);
            setShareComposerSession(null);
          }}
          onPublished={() => {
            setIsShareComposerVisible(false);
            setShareComposerSession(null);
            AppDialog.success('Published!', 'Your activity has been shared with your circle.');
          }}
        />
      )}

      {/* Plan with Friends Connection Picker Sheet */}
      <Modal
        visible={isFriendPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsFriendPickerVisible(false)}
      >
        <TouchableOpacity
          style={styles.pickerModalOverlay}
          activeOpacity={1}
          onPress={() => setIsFriendPickerVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={styles.pickerSheet}
            onPress={(e) => e.stopPropagation?.()}
          >
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>Plan with a Friend</Text>
              <TouchableOpacity onPress={() => setIsFriendPickerVisible(false)}>
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <Text style={styles.pickerSubtitle}>
              Select a friend from your circle to schedule or invite to a hobby session
            </Text>

            {acceptedFriends.length === 0 ? (
              <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                <Text style={{ color: Colors.neutral.gray400, fontFamily: FontFamily.medium, fontSize: 13, textAlign: 'center' }}>
                  No connected friends yet. Connect with members in your circle or explore communities!
                </Text>
              </View>
            ) : (
              <ScrollView style={styles.pickerList} showsVerticalScrollIndicator={false}>
                {acceptedFriends.map((friend) => (
                  <TouchableOpacity
                    key={friend.id}
                    style={styles.pickerItem}
                    onPress={() => handleSelectFriendToPlan(friend)}
                  >
                    <Image
                      source={
                        friend.avatar_url
                          ? { uri: friend.avatar_url }
                          : { uri: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150' }
                      }
                      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#333' }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pickerItemName}>
                        {friend.first_name} {friend.last_name || ''}
                      </Text>
                      {friend.city ? (
                        <Text style={styles.pickerItemCity}>{friend.city}</Text>
                      ) : null}
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={Colors.neutral.gray500} />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Plan Something Modal */}
      {isPlanWithFriendsVisible && (
        <PlanSomethingModal
          visible={isPlanWithFriendsVisible}
          targetUser={
            selectedFriendToPlan
              ? {
                  id: selectedFriendToPlan.id,
                  first_name: selectedFriendToPlan.first_name || 'Friend',
                  avatar_url: selectedFriendToPlan.avatar_url,
                }
              : null
          }
          connectionId={selectedFriendToPlan?.connection_id}
          currentUserId={user?.id || ''}
          onClose={() => {
            setIsPlanWithFriendsVisible(false);
            setSelectedFriendToPlan(null);
          }}
          onPlanCreated={(act) => {
            setIsPlanWithFriendsVisible(false);
            setSelectedFriendToPlan(null);
            loadHomeData('silent', true);
            handleSelectActivity(act);
          }}
          onViewActivity={(act) => {
            setIsPlanWithFriendsVisible(false);
            setSelectedFriendToPlan(null);
            handleSelectActivity(act);
          }}
        />
      )}

      {/* Flow B: Log an Activity Modal */}
      <LogActivityModal
        visible={isLogActivityModalVisible}
        onClose={() => setIsLogActivityModalVisible(false)}
        onSessionLogged={() => {
          loadHomeData('silent', true);
        }}
        onShareSession={(session) => {
          setShareComposerSession(session);
          setIsShareComposerVisible(true);
        }}
      />

      {/* Flow C: View Progress Dashboard Modal */}
      <ViewProgressModal
        visible={isViewProgressModalVisible}
        onClose={() => setIsViewProgressModalVisible(false)}
        onStartActivity={() => {
          setIsViewProgressModalVisible(false);
          setTrackingHubInitialMode('track');
          setIsUniversalTrackingHubVisible(true);
        }}
        onOpenLogModal={() => {
          setIsViewProgressModalVisible(false);
          setIsLogActivityModalVisible(true);
        }}
      />

      {/* Flow D: Goals & Challenges Modal */}
      <GoalsAndChallengesModal
        visible={isGoalsAndChallengesModalVisible}
        onClose={() => setIsGoalsAndChallengesModalVisible(false)}
        challenges={myTasks}
        onCheckInChallenge={(task) => {
          setSelectedTask(task);
          setIsTaskDetailVisible(true);
        }}
      />

      {/* Flow E: Plan with Friends Flow Modal */}
      <PlanWithFriendsFlowModal
        visible={isPlanWithFriendsFlowVisible}
        initialPlan={selectedPlanForDetails}
        onClose={() => {
          setIsPlanWithFriendsFlowVisible(false);
          setSelectedPlanForDetails(null);
        }}
        onPlanConfirmed={() => {
          loadHomeData('silent', true);
        }}
        onOpenChat={() => {
          navigation.navigate('Chat');
        }}
      />

      {/* Activity Tracking Dashboard Modal (Connected Home Features) */}
      <ActivityDashboardModal
        visible={isActivityDashboardModalVisible}
        onClose={() => setIsActivityDashboardModalVisible(false)}
        onStartTracking={() => {
          setIsActivityDashboardModalVisible(false);
          setTrackingHubInitialMode('track');
          setIsUniversalTrackingHubVisible(true);
        }}
        onOpenHistory={() => {
          setIsActivityDashboardModalVisible(false);
          setIsViewProgressModalVisible(true);
        }}
      />

      {/* Events Discovery Modal (Connected Home Features) */}
      <EventsDiscoveryModal
        visible={isEventsDiscoveryModalVisible}
        onClose={() => setIsEventsDiscoveryModalVisible(false)}
        onSelectEvent={(activity) => {
          setIsEventsDiscoveryModalVisible(false);
          setSelectedActivity(activity);
          setIsActivityDetailVisible(true);
        }}
      />
    </View>
  );
});
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#000000',
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#000000',
  },
  scrollContent: {
    paddingBottom: 0,
  },
  desktopScrollContent: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    paddingHorizontal: 28,
    paddingTop: 12,
  },
  peopleSectionContainer: {
    marginTop: Spacing[1],
    marginBottom: Spacing[5],
  },
  sectionHeaderRowWithPadding: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing[5],
    marginBottom: Spacing[3],
  },
  largeSectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  seeAllButton: {
    paddingVertical: 4,
    paddingLeft: 4,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: Colors.brand.primary,
  },
  peopleHorizontalScroll: {
    paddingHorizontal: Spacing[5],
    gap: Spacing[3],
    paddingBottom: Spacing[1],
  },
  emptyCard: {
    backgroundColor: '#12141C',
    borderRadius: Radii.card,
    padding: Spacing[5],
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: Colors.neutral.white,
    marginBottom: Spacing[1],
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 260,
  },
  pickerModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: '#12141C',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '60%',
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  pickerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#FFFFFF',
  },
  pickerSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: Colors.neutral.gray500,
    marginBottom: 16,
  },
  pickerList: {
    maxHeight: 280,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
  },
  pickerItemName: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  pickerItemCity: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: Colors.neutral.gray500,
    marginTop: 2,
  },
  ambientOrbTop: {
    position: 'absolute',
    top: -60,
    right: -70,
    width: 280,
    height: 280,
    borderRadius: 140,
  },
  ambientOrbMid: {
    position: 'absolute',
    top: 320,
    left: -90,
    width: 260,
    height: 260,
    borderRadius: 130,
  },
});
