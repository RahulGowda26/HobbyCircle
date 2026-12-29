// ExploreScreen — Discover Gateway matching the locked UX blueprint
// Header: "Discover" + City location indicator + Purpose statement
// Gateway: 3 Large visual destination cards (ACTIVITIES, PEOPLE, TURFS)
// Sub-navigation: Activities list, People 2-col grid (no compatibility scores), Turf partner directory

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
  TextInput,
  Alert,
  BackHandler,
  Platform,
  Dimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, FontFamily, FontSize, Spacing, Radii, useAppTheme } from '../../theme';
import { Button, SectionHeader, AppDialog } from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import { getBottomScrollPadding } from '../../components/navigation/GlassmorphicTabBar';

import { MatchingService } from '../../services/matching.service';
import { ConnectionService } from '../../services/connection.service';
import { ActivityService } from '../../services/activity.service';
import { ProfileService } from '../../services/profile.service';
import { RewardsService } from '../../services/rewards.service';
import { PeopleGridCard } from './components/PeopleGridCard';
import { ActivityCard } from './components/ActivityCard';
import { TurfCard } from './components/TurfCard';
import { CommunityCard } from './components/CommunityCard';
import { CommunitiesView } from './CommunitiesView';
import { TurfsView } from './TurfsView';
import { DiscoverPeopleRow } from './components/DiscoverPeopleRow';
import { DiscoverFilterModal } from './components/DiscoverFilterModal';
import { TrendingActivityCard } from './components/TrendingActivityCard';
import { PopularCommunityCard } from './components/PopularCommunityCard';
import { LocationModal } from '../home/components/LocationModal';
import { CreateCommunityModal } from '../communities/CreateCommunityModal';
import { NotificationModal } from '../home/components/NotificationModal';
import { UserProfileModal } from '../profile/UserProfileModal';
import { CreateActivityModal } from '../activities/CreateActivityModal';
import { ActivityDetailModal } from '../activities/ActivityDetailModal';
import { ActivitiesHomeView } from '../activities/ActivitiesHomeView';
import { PeopleHomeView } from '../people/PeopleHomeView';
import { TurfDetailModal } from '../turfs/TurfDetailModal';
import { MyBookingsModal } from '../profile/MyBookingsModal';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import type { AppStackParamList } from '../../types/navigation';
import type { UserMatchProfile } from '../../types/explore';
import type { RewardPartner } from '../../types/rewards';
import type { HobbyRow, ActivityWithDetails, ProfileRow } from '../../types/database';
import type { CommunityWithDetails } from '../../types/community';
import { CommunityService } from '../../services/community.service';
import { SyncService } from '../../services/sync.service';
import { AppCacheService } from '../../services/cache.service';
import { getAvatarImageUrl, getHobbyImageUrl } from '../../constants/images';
import { DiscoveryActivityCard, formatActivitySchedule } from './components/DiscoveryActivityCard';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export type DestinationView = 'gateway' | 'activities' | 'people' | 'turfs' | 'communities';
export type DiscoveryFilterTab = 'for_you' | 'nearby' | 'today' | 'this_weekend';

export const DISCOVERY_TIME_TABS: { id: DiscoveryFilterTab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'for_you', label: 'For You', icon: 'sparkles' },
  { id: 'nearby', label: 'Nearby', icon: 'location-outline' },
  { id: 'today', label: 'Today', icon: 'calendar-outline' },
  { id: 'this_weekend', label: 'This Weekend', icon: 'calendar' },
];

export const FORAY = {
  bg: '#050505',
  surface: '#0C111A',
  surfaceSubtle: '#101722',
  surfaceElevated: '#141C28',
  border: 'rgba(255, 255, 255, 0.08)',
  borderLight: 'rgba(255, 255, 255, 0.12)',
  accent: '#A6BB58',
  white: '#FFFFFF',
  textPrimary: '#FFFFFF',
  textSecondary: '#C0C5CC',
  textMuted: '#9299A3',
  black: '#050505',
};

export type QuickFilterId = 'for_you' | 'nearby' | 'upcoming' | 'this_week' | 'filters';

export const QUICK_FILTERS: { id: QuickFilterId; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'for_you', label: 'For You', icon: 'sparkles' },
  { id: 'nearby', label: 'Nearby', icon: 'location-sharp' },
  { id: 'upcoming', label: 'Upcoming', icon: 'calendar-outline' },
  { id: 'this_week', label: 'This Week', icon: 'time-outline' },
  { id: 'filters', label: 'Filters', icon: 'options-outline' },
];

export const DISCOVERY_FOUR_CARDS = [
  {
    id: 'activities' as const,
    title: 'Activities',
    subtitle: 'Find & join activities',
    image: 'https://images.unsplash.com/photo-1517466787929-bc90951d0974?w=800&auto=format&fit=crop&q=80',
    icon: 'football-outline' as const,
  },
  {
    id: 'people' as const,
    title: 'People',
    subtitle: 'Meet like-minded people',
    image: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&auto=format&fit=crop&q=80',
    icon: 'people-outline' as const,
  },
  {
    id: 'turfs' as const,
    title: 'Turfs & Venues',
    subtitle: 'Discover & book venues',
    image: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&auto=format&fit=crop&q=80',
    icon: 'grid-outline' as const,
  },
  {
    id: 'communities' as const,
    title: 'Communities',
    subtitle: 'Join active circles',
    image: 'https://images.unsplash.com/photo-1551632811-561732d1e306?w=800&auto=format&fit=crop&q=80',
    icon: 'people-circle-outline' as const,
  },
];

interface DiscoveryGridCardItemProps {
  card: (typeof DISCOVERY_FOUR_CARDS)[number];
  onPress: () => void;
}

const DiscoveryGridCardItem = React.memo(function DiscoveryGridCardItem({
  card,
  onPress,
}: DiscoveryGridCardItemProps) {
  return (
    <TouchableOpacity
      style={styles.gridCard}
      activeOpacity={0.88}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${card.title} - ${card.subtitle}`}
    >
      <Image source={{ uri: card.image }} style={styles.gridCardImage} resizeMode="cover" />
      <LinearGradient
        colors={['rgba(8,9,12,0.15)', 'rgba(8,9,12,0.65)', '#050505']}
        locations={[0, 0.5, 1]}
        style={styles.gridCardGradient}
      />
      <View style={styles.gridCardTopIcon}>
        <Ionicons name={card.icon} size={16} color="#FFFFFF" />
      </View>
      <View style={styles.gridCardBottom}>
        <View style={styles.gridCardTextCol}>
          <Text style={styles.gridCardTitle}>{card.title}</Text>
          <Text style={styles.gridCardSubtitle} numberOfLines={1}>
            {card.subtitle}
          </Text>
        </View>
        <View style={styles.gridCardArrowBtn}>
          <Ionicons name="arrow-forward" size={13} color="#FFFFFF" />
        </View>
      </View>
    </TouchableOpacity>
  );
});

export const DISCOVERY_EXPLORE_ACTIVITIES = [
  { id: 'football', label: 'Football', icon: 'football' as const, hobbyName: 'Football' },
  { id: 'badminton', label: 'Badminton', icon: 'tennisball' as const, hobbyName: 'Badminton' },
  { id: 'cycling', label: 'Cycling', icon: 'bicycle' as const, hobbyName: 'Cycling' },
  { id: 'tennis', label: 'Tennis', icon: 'tennisball' as const, hobbyName: 'Tennis' },
  { id: 'hiking', label: 'Hiking', icon: 'trail-sign' as const, hobbyName: 'Hiking' },
  { id: 'gaming', label: 'Gaming', icon: 'game-controller' as const, hobbyName: 'Gaming' },
  { id: 'board_games', label: 'Board Games', icon: 'cube' as const, hobbyName: 'Board Games' },
  { id: 'photography', label: 'Photography', icon: 'camera' as const, hobbyName: 'Photography' },
  { id: 'art', label: 'Art', icon: 'color-palette' as const, hobbyName: 'Art' },
  { id: 'running', label: 'Running', icon: 'walk' as const, hobbyName: 'Running' },
];

function isSameDay(d1: Date, d2: Date): boolean {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

function isWithinHours(date: Date, now: Date, hours: number): boolean {
  const diffMs = date.getTime() - now.getTime();
  return diffMs >= 0 && diffMs <= hours * 60 * 60 * 1000;
}

function getUpcomingWeekendRange(referenceDate: Date = new Date()): { start: Date; end: Date } {
  const now = new Date(referenceDate);
  const day = now.getDay(); // 0 is Sun, 6 is Sat
  const sat = new Date(now);
  const sun = new Date(now);

  if (day === 6) {
    sat.setHours(0, 0, 0, 0);
    sun.setDate(now.getDate() + 1);
    sun.setHours(23, 59, 59, 999);
  } else if (day === 0) {
    sat.setDate(now.getDate() - 1);
    sat.setHours(0, 0, 0, 0);
    sun.setHours(23, 59, 59, 999);
  } else {
    const daysUntilSat = 6 - day;
    sat.setDate(now.getDate() + daysUntilSat);
    sat.setHours(0, 0, 0, 0);
    sun.setDate(now.getDate() + daysUntilSat + 1);
    sun.setHours(23, 59, 59, 999);
  }

  return { start: sat, end: sun };
}

function isComingUpWeekday(date: Date, now: Date): boolean {
  const diffMs = date.getTime() - now.getTime();
  if (diffMs < 0) return false;
  const day = date.getDay();
  const isWeekday = day >= 1 && day <= 5;
  const within14Days = diffMs <= 14 * 24 * 60 * 60 * 1000;
  return isWeekday && within14Days;
}

export const discoveryTheme = {
  background: '#050505',
  surface: '#0C111A',
  surfaceElevated: '#101722',
  surfacePressed: '#141C28',
  border: 'rgba(255, 255, 255, 0.08)',
  borderSubtle: 'rgba(255, 255, 255, 0.05)',
  textPrimary: '#FFFFFF',
  textSecondary: '#C0C5CC',
  textMuted: '#9299A3',
  buttonBackground: '#101722',
  buttonBorder: 'rgba(255, 255, 255, 0.08)',
  buttonText: '#FFFFFF',
  selectedBackground: '#A6BB58',
  selectedText: '#050505',
};

const CATEGORIES = ['All', 'Sports', 'Outdoor', 'Creative', 'Music', 'Social'];
const TURF_SPORTS = ['All', 'Badminton', 'Football', 'Pickleball', 'Tennis', 'Cricket'];

export const DISCOVERY_CATEGORY_TABS: { id: DestinationView; label: string }[] = [
  { id: 'gateway', label: 'All' },
  { id: 'activities', label: 'Activities' },
  { id: 'people', label: 'People' },
  { id: 'turfs', label: 'Turfs & Venues' },
  { id: 'communities', label: 'Communities' },
];

export const DISCOVERY_CATEGORY_CARDS = [
  {
    id: 'activities' as const,
    title: 'Activities',
    description: 'Join activities and events happening near you.',
    iconName: 'walk' as const,
    image: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=800&auto=format&fit=crop&q=80',
  },
  {
    id: 'people' as const,
    title: 'People',
    description: 'Find people who share your hobbies.',
    iconName: 'people' as const,
    image: 'https://images.unsplash.com/photo-1539635278303-d4002c07eae3?w=800&auto=format&fit=crop&q=80',
  },
  {
    id: 'turfs' as const,
    title: 'Turfs & Venues',
    description: 'Discover and book the best places to play.',
    iconName: 'location-sharp' as const,
    image: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&auto=format&fit=crop&q=80',
  },
  {
    id: 'communities' as const,
    title: 'Communities',
    description: 'Join communities and be part of something bigger.',
    iconName: 'people' as const,
    image: 'https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?w=800&auto=format&fit=crop&q=80',
  },
];

const DISCOVERY_TABS: { id: DestinationView; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'people', label: 'People', icon: 'people' },
  { id: 'activities', label: 'Activities', icon: 'calendar' },
  { id: 'communities', label: 'Communities', icon: 'chatbubbles' },
  { id: 'turfs', label: 'Turfs', icon: 'football' },
];

const HERO_IMAGE = 'https://images.unsplash.com/photo-1551958219-acbc608c6377?w=1200&auto=format&fit=crop&q=80';

const GATEWAY_IMAGES = {
  activities: 'https://images.unsplash.com/photo-1551958219-acbc608c6377?w=900&auto=format&fit=crop&q=80',
  people: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=900&auto=format&fit=crop&q=80',
  turfs: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=900&auto=format&fit=crop&q=80',
  communities: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?w=900&auto=format&fit=crop&q=80',
};

function formatPopularSchedule(isoString?: string | null): string {
  if (!isoString) return 'Upcoming';
  try {
    const d = new Date(isoString);
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    const tomorrow = new Date();
    tomorrow.setDate(now.getDate() + 1);
    const isTomorrow =
      d.getDate() === tomorrow.getDate() &&
      d.getMonth() === tomorrow.getMonth() &&
      d.getFullYear() === tomorrow.getFullYear();

    const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const day = isToday ? 'Today' : isTomorrow ? 'Tomorrow' : d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    return `${day} · ${time}`;
  } catch {
    return 'Upcoming';
  }
}


const keyExtractorPerson = (item: UserMatchProfile) => item.profile.id;
const keyExtractorActivity = (item: ActivityWithDetails) => item.id;
const keyExtractorTurf = (item: RewardPartner, index: number) => item.id || item.venue_name || String(index);
const keyExtractorCommunity = (item: CommunityWithDetails) => item.id;

export const ExploreScreen = React.memo(function ExploreScreen() {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { user } = useAuth();

  // Active Filter Tab (For You, Nearby, Today, This Weekend)
  const [activeFilterTab, setActiveFilterTab] = useState<DiscoveryFilterTab>('for_you');
  const [myUserHobbies, setMyUserHobbies] = useState<any[]>([]);

  // Navigation & Destination State
  const [activeDestination, setActiveDestination] = useState<DestinationView>('gateway');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedSport, setSelectedSport] = useState('All');
  const [selectedHobbyId, setSelectedHobbyId] = useState<string | null>(null);
  const [isLocationModalVisible, setIsLocationModalVisible] = useState(false);
  const [isSearchVisible, setIsSearchVisible] = useState(false);
  const [isFilterModalVisible, setIsFilterModalVisible] = useState(false);
  const [isNotificationModalVisible, setIsNotificationModalVisible] = useState(false);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number | null>(null);

  // Quick Filter State (Nearby, Trending, Events, For You)
  const [activeQuickFilter, setActiveQuickFilter] = useState<QuickFilterId>('nearby');
  const [isTopEventJoinedOptimistic, setIsTopEventJoinedOptimistic] = useState(false);

  // Data State
  const initialCache = useMemo(() => {
    return user?.id ? AppCacheService.get<any>('exploreFeed:' + user.id) : null;
  }, [user?.id]);

  const [matches, setMatches] = useState<UserMatchProfile[]>(initialCache?.matches || []);
  const [activities, setActivities] = useState<ActivityWithDetails[]>(initialCache?.activities || []);
  const [turfPartners, setTurfPartners] = useState<RewardPartner[]>(initialCache?.turfPartners || []);
  const [hobbies, setHobbies] = useState<HobbyRow[]>(initialCache?.hobbies || []);
  const [myProfile, setMyProfile] = useState<ProfileRow | null>(initialCache?.myProfile || null);
  const [userCity, setUserCity] = useState(initialCache?.userCity || 'Yelahanka');

  // Loading & Action State
  const [isLoading, setIsLoading] = useState(!initialCache);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [connectingUserId, setConnectingUserId] = useState<string | null>(null);
  const [processingActivityId, setProcessingActivityId] = useState<string | null>(null);

  // Modals State
  const [selectedMatch, setSelectedMatch] = useState<UserMatchProfile | null>(null);
  const [isProfileModalVisible, setIsProfileModalVisible] = useState(false);
  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<ActivityWithDetails | null>(null);
  const [isActivityDetailModalVisible, setIsActivityDetailModalVisible] = useState(false);
  const [selectedTurfVenueId, setSelectedTurfVenueId] = useState<string | null>(null);
  const [isTurfModalVisible, setIsTurfModalVisible] = useState(false);
  const [isMyBookingsModalVisible, setIsMyBookingsModalVisible] = useState(false);
  const [showDevFixtures, setShowDevFixtures] = useState(false);

  // Communities State
  const [communities, setCommunities] = useState<CommunityWithDetails[]>([]);
  const [isCommunitiesLoading, setIsCommunitiesLoading] = useState(false);
  const [isCommunitiesRefreshing, setIsCommunitiesRefreshing] = useState(false);
  const [communitiesPage, setCommunitiesPage] = useState(0);
  const [hasMoreCommunities, setHasMoreCommunities] = useState(true);
  const [isLoadingMoreCommunities, setIsLoadingMoreCommunities] = useState(false);
  const [isCreateCommunityModalVisible, setIsCreateCommunityModalVisible] = useState(false);
  const [processingCommunityId, setProcessingCommunityId] = useState<string | null>(null);
  const [selectedCommunityHobby, setSelectedCommunityHobby] = useState('All');

  const route = useRoute<any>();

  // Handle deep-linking navigation params from Home
  useEffect(() => {
    if (route.params) {
      if (route.params.resetToGateway) {
        setActiveDestination('gateway');
        setSearchQuery('');
        return;
      }
      const { initialDestination, initialTab, filterHobbyId, filterHobbyName, filterCategory, searchQuery: paramSearch } = route.params;
      let targetDest = initialDestination || initialTab;
      if (targetDest === 'map') {
        targetDest = 'activities';
      }
      if (filterCategory || filterHobbyName) {
        targetDest = targetDest || 'activities';
        if (filterCategory) {
          setSelectedCategory(filterCategory);
        }
      }
      if (
        targetDest === 'for_you' ||
        targetDest === 'nearby' ||
        targetDest === 'today' ||
        targetDest === 'this_weekend' ||
        targetDest === 'weekend'
      ) {
        setActiveFilterTab(targetDest === 'weekend' ? 'this_weekend' : targetDest);
        setActiveDestination('gateway');
      } else if (
        targetDest &&
        (targetDest === 'activities' || targetDest === 'people' || targetDest === 'turfs' || targetDest === 'communities' || targetDest === 'gateway')
      ) {
        setActiveDestination(targetDest);
      }
      if (filterHobbyId !== undefined) {
        setSelectedHobbyId(filterHobbyId || null);
      }
      if (paramSearch || filterHobbyName) {
        setSearchQuery(paramSearch || filterHobbyName || '');
      }
    }
  }, [route.params]);

  // Handle Android hardware back press when in a destination sub-view
  useEffect(() => {
    const onBackPress = () => {
      if (activeDestination !== 'gateway') {
        setActiveDestination('gateway');
        setSearchQuery('');
        return true;
      }
      return false;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, [activeDestination]);

  // Recent Searches & Bookmarks State
  const RECENT_SEARCHES_STORAGE_KEY = '@hobbicircle:recent_searches';
  const BOOKMARKS_STORAGE_KEY = '@hobbicircle:bookmarked_activities';
  const DEFAULT_RECENT_SEARCHES = ['Badminton near me', 'Photography groups', 'Football turf'];

  const [recentSearches, setRecentSearches] = useState<string[]>(DEFAULT_RECENT_SEARCHES);
  const [bookmarkedActivities, setBookmarkedActivities] = useState<Record<string, boolean>>({});

  useEffect(() => {
    AsyncStorage.getItem(RECENT_SEARCHES_STORAGE_KEY)
      .then((val) => {
        if (val) {
          try {
            const parsed = JSON.parse(val);
            if (Array.isArray(parsed) && parsed.length > 0) {
              setRecentSearches(parsed);
            }
          } catch {}
        }
      })
      .catch(() => {});

    AsyncStorage.getItem(BOOKMARKS_STORAGE_KEY)
      .then((val) => {
        if (val) {
          try {
            const parsed = JSON.parse(val);
            if (parsed && typeof parsed === 'object') {
              setBookmarkedActivities(parsed);
            }
          } catch {}
        }
      })
      .catch(() => {});
  }, []);

  const handleSaveSearch = useCallback((query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setRecentSearches((prev) => {
      const filtered = prev.filter((s) => s.toLowerCase() !== trimmed.toLowerCase());
      const updated = [trimmed, ...filtered].slice(0, 10);
      AsyncStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  }, []);

  const handleSelectRecentSearch = useCallback((query: string) => {
    setSearchQuery(query);
  }, []);

  const handleRemoveRecentSearch = useCallback((query: string) => {
    setRecentSearches((prev) => {
      const updated = prev.filter((s) => s !== query);
      AsyncStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  }, []);

  const handleClearAllSearches = useCallback(() => {
    setRecentSearches([]);
    AsyncStorage.removeItem(RECENT_SEARCHES_STORAGE_KEY).catch(() => {});
  }, []);

  const handleToggleBookmarkActivity = useCallback((activityId: string, e?: any) => {
    e?.stopPropagation?.();
    setBookmarkedActivities((prev) => {
      const updated = { ...prev, [activityId]: !prev[activityId] };
      AsyncStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  }, []);

  // Handle bottom tab press or route param reset to gateway
  useEffect(() => {
    if (route.params?.resetToGateway) {
      setActiveDestination('gateway');
      setSearchQuery('');
    }
  }, [route.params?.resetToGateway]);

  useEffect(() => {
    const unsubscribe = (navigation as any).addListener('tabPress', () => {
      setActiveDestination('gateway');
      setSearchQuery('');
    });
    return unsubscribe;
  }, [navigation]);

  // 1. Initial Load: profile, location, hobbies, partners, user hobbies
  useEffect(() => {
    let isMounted = true;

    async function initData() {
      if (!user?.id) return;
      try {
        const [activeHobbies, profile, location, partners, userHobbiesData] = await Promise.all([
          ProfileService.getActiveHobbies(),
          ProfileService.getProfile(user.id),
          ProfileService.getUserLocation(user.id).catch(() => null),
          RewardsService.getPartners({ includeDemo: showDevFixtures }),
          ProfileService.getUserHobbies(user.id).catch(() => []),
        ]);

        if (isMounted) {
          setHobbies(activeHobbies);
          setMyProfile(profile);
          setTurfPartners(partners);
          setMyUserHobbies(userHobbiesData);
          if (location?.city) {
            setUserCity(location.city);
          }
        }
      } catch (err) {
        console.warn('[ExploreScreen] initData error:', err);
      }
    }

    initData();
    return () => {
      isMounted = false;
    };
  }, [user?.id, showDevFixtures]);

  // 2. Fetch People & Activities (supports silent mode for non-disruptive background updates)
  const loadFeed = useCallback(async (isRefresh = false, isSilent = false) => {
    if (!user?.id) return;

    const hasCache = Boolean(AppCacheService.get('exploreFeed:' + user.id));
    if (!isSilent && !hasCache) {
      if (isRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
    }

    try {
      const [matchData, activityData, partnerData, userHobbiesData] = await Promise.all([
        MatchingService.getExploreMatches(user.id, selectedHobbyId),
        ActivityService.getActivities(user.id, selectedHobbyId),
        RewardsService.getPartners({ includeDemo: showDevFixtures }),
        ProfileService.getUserHobbies(user.id).catch(() => []),
      ]);
      setMatches(matchData);
      setActivities(activityData);
      setTurfPartners(partnerData);
      setMyUserHobbies(userHobbiesData);

      AppCacheService.set('exploreFeed:' + user.id, {
        matches: matchData,
        activities: activityData,
        turfPartners: partnerData,
      }, AppCacheService.TTL.FEED);
    } catch (err) {
      console.warn('[ExploreScreen] loadFeed error:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [user?.id, selectedHobbyId, showDevFixtures]);

  // Load Communities with server-side pagination and debounced search
  const loadCommunities = useCallback(
    async (isRefresh = false, page = 0, search = '', isSilent = false) => {
      if (!user?.id) return;
      if (!isSilent) {
        if (isRefresh || page === 0) {
          if (isRefresh) setIsCommunitiesRefreshing(true);
          else setIsCommunitiesLoading(true);
        } else {
          setIsLoadingMoreCommunities(true);
        }
      }

      try {
        const hobbyId =
          selectedCommunityHobby !== 'All'
            ? hobbies.find((h) => h.name.toLowerCase() === selectedCommunityHobby.toLowerCase())?.id
            : undefined;

        const PAGE_SIZE = 20;
        const data = await CommunityService.getCommunities(
          {
            hobbyId,
            // No city filter — all communities are globally discoverable
            search: search.trim() || undefined,
            limit: PAGE_SIZE,
            offset: page * PAGE_SIZE,
          },
          user.id
        );

        if (page === 0) {
          setCommunities(data);
          setCommunitiesPage(0);
        } else {
          setCommunities((prev) => {
            const existingIds = new Set(prev.map((c) => c.id));
            const newItems = data.filter((c) => !existingIds.has(c.id));
            return [...prev, ...newItems];
          });
          setCommunitiesPage(page);
        }
        setHasMoreCommunities(data.length >= PAGE_SIZE);
      } catch (err) {
        console.warn('[ExploreScreen] loadCommunities error:', err);
      } finally {
        if (!isSilent) {
          setIsCommunitiesLoading(false);
          setIsCommunitiesRefreshing(false);
          setIsLoadingMoreCommunities(false);
        }
      }
    },
    [user?.id, userCity, selectedCommunityHobby, hobbies]
  );

  // Debounced search trigger for server querying
  useEffect(() => {
    const timer = setTimeout(() => {
      loadCommunities(false, 0, searchQuery);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery, selectedCommunityHobby, loadCommunities]);

  useEffect(() => {
    loadFeed(false, Boolean(AppCacheService.get('exploreFeed:' + user?.id)));
    loadCommunities(true);
  }, [loadFeed, loadCommunities, user?.id]);

  // Background refresh on tab focus without wiping or blocking screen
  useEffect(() => {
    const unsubFocus = navigation.addListener('focus', () => {
      loadFeed(false, true);
    });
    return unsubFocus;
  }, [navigation, loadFeed]);

  // Real-time synchronization via centralized SyncService (activities, communities, bookings, connections)
  useEffect(() => {
    if (!user?.id) return;

    const unsubs = [
      SyncService.subscribe('activities_changed', () => {
        loadFeed(false, true);
      }),
      SyncService.subscribe('communities_changed', () => {
        loadCommunities(false, 0, searchQuery, true);
      }),
      SyncService.subscribe('bookings_changed', () => {
        loadFeed(false, true);
      }),
      SyncService.subscribe('connections_changed', () => {
        loadFeed(false, true);
      }),
    ];

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [user?.id, loadFeed, loadCommunities, searchQuery]);

  // Join Community Handler
  const handleJoinCommunity = useCallback(
    async (comm: CommunityWithDetails) => {
      if (!user?.id) return;
      try {
        setProcessingCommunityId(comm.id);
        // Optimistic update
        setCommunities((prev) =>
          prev.map((c) =>
            c.id === comm.id
              ? {
                  ...c,
                  user_membership_status: 'joined',
                  user_role: 'member',
                  member_count: c.member_count + 1,
                }
              : c
          )
        );
        const res = await CommunityService.joinCommunity(comm.id);
        if (!res.success) {
          AppDialog.error('Unable to Join', res.error || 'Failed to join community.');
          loadCommunities(true);
        } else {
          AppDialog.success('Joined Community', `You are now a member of ${comm.name}!`);
        }
      } catch (err: any) {
        AppDialog.error('Error', err?.message || 'Failed to join community.');
        loadCommunities(true);
      } finally {
        setProcessingCommunityId(null);
      }
    },
    [user?.id, loadCommunities]
  );

  // Request to Join Community Handler
  const handleRequestJoinCommunity = useCallback(
    async (comm: CommunityWithDetails) => {
      if (!user?.id) return;
      try {
        setProcessingCommunityId(comm.id);
        // Optimistic update
        setCommunities((prev) =>
          prev.map((c) =>
            c.id === comm.id ? { ...c, user_membership_status: 'requested' } : c
          )
        );
        const res = await CommunityService.requestToJoin(comm.id);
        if (!res.success) {
          AppDialog.error('Request Failed', res.error || 'Failed to submit join request.');
          loadCommunities(true);
        } else {
          AppDialog.success('Request Submitted', 'The community owner or admins will review your request.');
        }
      } catch (err: any) {
        AppDialog.error('Error', err?.message || 'Failed to submit join request.');
        loadCommunities(true);
      } finally {
        setProcessingCommunityId(null);
      }
    },
    [user?.id, loadCommunities]
  );


  const filteredCommunities = useMemo(() => {
    return communities.filter((c) => {
      if (selectedCommunityHobby !== 'All') {
        if (c.hobby?.name?.toLowerCase() !== selectedCommunityHobby.toLowerCase()) {
          return false;
        }
      }
      return true;
    });
  }, [communities, selectedCommunityHobby]);

  // Connect Handler
  const handleConnect = useCallback(async (targetUser: UserMatchProfile) => {
    if (!user?.id) return;

    if (targetUser.connectionStatus === 'pending' && !targetUser.isConnectionRequester && targetUser.connectionId) {
      try {
        setConnectingUserId(targetUser.profile.id);
        setMatches((prev) =>
          prev.map((m) =>
            m.profile.id === targetUser.profile.id ? { ...m, connectionStatus: 'accepted' } : m
          )
        );
        setSelectedMatch((prev) =>
          prev && prev.profile.id === targetUser.profile.id
            ? { ...prev, connectionStatus: 'accepted' }
            : prev
        );
        await ConnectionService.acceptRequest(targetUser.connectionId);
        loadFeed();
      } catch (err) {
        console.warn('[ExploreScreen] accept connection error:', err);
      } finally {
        setConnectingUserId(null);
      }
      return;
    }

    try {
      setConnectingUserId(targetUser.profile.id);
      setSelectedMatch((prev) =>
        prev && prev.profile.id === targetUser.profile.id
          ? { ...prev, connectionStatus: 'pending', isConnectionRequester: true }
          : prev
      );
      setMatches((prev) =>
        prev.map((m) =>
          m.profile.id === targetUser.profile.id
            ? { ...m, connectionStatus: 'pending', isConnectionRequester: true }
            : m
        )
      );
      await ConnectionService.sendRequest(user.id, targetUser.profile.id);
      loadFeed();
    } catch (err) {
      console.warn('[ExploreScreen] handleConnect error:', err);
      loadFeed();
    } finally {
      setConnectingUserId(null);
    }
  }, [user?.id, loadFeed]);

  // Cancel Request Handler
  const handleCancelRequest = useCallback(async (targetUser: UserMatchProfile) => {
    if (!user?.id) return;
    try {
      setConnectingUserId(targetUser.profile.id);
      setMatches((prev) =>
        prev.map((m) =>
          m.profile.id === targetUser.profile.id
            ? { ...m, connectionStatus: null, isConnectionRequester: false, connectionId: null }
            : m
        )
      );
      if (targetUser.connectionId) {
        await ConnectionService.cancelRequest(targetUser.connectionId);
      } else {
        await ConnectionService.cancelRequestBetween(user.id, targetUser.profile.id);
      }
      loadFeed();
    } catch (err) {
      console.warn('[ExploreScreen] handleCancelRequest error:', err);
      loadFeed();
    } finally {
      setConnectingUserId(null);
    }
  }, [user?.id, loadFeed]);

  // Decline Request Handler
  const handleDeclineRequest = useCallback(async (targetUser: UserMatchProfile) => {
    if (!user?.id || !targetUser.connectionId) return;
    try {
      setConnectingUserId(targetUser.profile.id);
      setMatches((prev) =>
        prev.map((m) =>
          m.profile.id === targetUser.profile.id
            ? { ...m, connectionStatus: 'declined' }
            : m
        )
      );
      await ConnectionService.declineRequest(targetUser.connectionId);
      loadFeed();
    } catch (err) {
      console.warn('[ExploreScreen] handleDeclineRequest error:', err);
      loadFeed();
    } finally {
      setConnectingUserId(null);
    }
  }, [user?.id, loadFeed]);

  // Remove Connection Handler
  const handleRemoveConnection = useCallback(async (targetUser: UserMatchProfile) => {
    if (!user?.id) return;
    try {
      setConnectingUserId(targetUser.profile.id);
      setMatches((prev) =>
        prev.map((m) =>
          m.profile.id === targetUser.profile.id
            ? { ...m, connectionStatus: null, isConnectionRequester: false, connectionId: null }
            : m
        )
      );
      if (targetUser.connectionId) {
        await ConnectionService.removeConnection(targetUser.connectionId);
      }
      loadFeed();
    } catch (err) {
      console.warn('[ExploreScreen] handleRemoveConnection error:', err);
      loadFeed();
    } finally {
      setConnectingUserId(null);
    }
  }, [user?.id, loadFeed]);

  // Join / Request Activity Handler
  const handleJoinActivity = useCallback(async (activity: ActivityWithDetails) => {
    if (!user?.id) return;

    try {
      setProcessingActivityId(activity.id);
      // Safe optimistic update: mark status as 'requested' (awaiting approval)
      setActivities((prev) =>
        prev.map((a) =>
          a.id === activity.id
            ? {
                ...a,
                is_user_joined: false,
                user_participant_status: 'requested',
              }
            : a
        )
      );

      const res = await ActivityService.requestToJoin(activity.id);
      // Reconcile with server response
      setActivities((prev) =>
        prev.map((a) =>
          a.id === activity.id
            ? {
                ...a,
                is_user_joined: res.status === 'accepted' || res.status === 'joined',
                user_participant_status: res.status as any,
              }
            : a
        )
      );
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
      loadFeed(false, true);
    } catch (err: any) {
      console.warn('[ExploreScreen] handleJoinActivity error:', err);
      // Rollback optimistic state
      setActivities((prev) =>
        prev.map((a) =>
          a.id === activity.id
            ? {
                ...a,
                is_user_joined: activity.is_user_joined,
                user_participant_status: activity.user_participant_status,
              }
            : a
        )
      );
      AppDialog.error('Unable to Request', err?.message || 'Could not request to join this activity.');
      loadFeed(false, true);
    } finally {
      setProcessingActivityId(null);
    }
  }, [user?.id, loadFeed]);

  // Leave Activity Handler
  const handleLeaveActivity = useCallback(async (activity: ActivityWithDetails) => {
    if (!user?.id) return;

    const confirmed = await AppDialog.confirm({
      title: 'Leave Activity',
      message: 'Are you sure you want to leave this activity?',
      confirmText: 'Leave',
      cancelText: 'Cancel',
      isDestructive: true,
    });
    if (!confirmed) return;

    try {
      setProcessingActivityId(activity.id);
      await ActivityService.leaveActivity(activity.id, user.id);
      AppDialog.info('Left Activity', 'You have left this activity session.');
      loadFeed();
    } catch (err: any) {
      console.warn('[ExploreScreen] handleLeaveActivity error:', err);
      AppDialog.error('Unable to Leave', err?.message || 'Could not leave this activity.');
      loadFeed();
    } finally {
      setProcessingActivityId(null);
    }
  }, [user?.id, loadFeed]);


  // Open Chat Handler
  const handleOpenChat = useCallback((match: UserMatchProfile) => {
    if (!match.connectionId) return;
    setIsProfileModalVisible(false);
    navigation.navigate('Chat', {
      connectionId: match.connectionId,
      partnerId: match.profile.id,
      partnerName: match.profile.first_name,
      partnerAvatarUrl: match.profile.avatar_url,
      sharedHobby: match.sharedHobbyName,
    });
  }, [navigation]);

  const handleOpenMatchProfile = useCallback((match: UserMatchProfile) => {
    navigation.navigate('PersonProfile', {
      userId: match.profile.id,
      match,
    });
  }, [navigation]);

  const handleOpenActivityDetail = useCallback((activity: ActivityWithDetails) => {
    setSelectedActivity(activity);
    setIsActivityDetailModalVisible(true);
  }, []);

  // Filtered Datasets
  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (maxDistanceKm != null && m.distanceKm != null && m.distanceKm > maxDistanceKm) {
        return false;
      }

      if (selectedCategory !== 'All') {
        const cat = selectedCategory.toLowerCase();
        let matchCat = false;

        if (cat === 'sports') {
          matchCat =
            m.sharedHobbyName?.toLowerCase().includes('sport') ||
            m.hobbies?.some(
              (h) =>
                h.hobby?.category?.toLowerCase().includes('sport') ||
                ['tennis', 'badminton', 'football', 'cricket', 'basketball', 'volleyball', 'table tennis', 'swimming', 'squash', 'padel', 'pickleball'].some((s) =>
                  h.hobby?.name?.toLowerCase().includes(s)
                )
            );
        } else if (cat === 'outdoor') {
          matchCat =
            m.sharedHobbyName?.toLowerCase().includes('outdoor') ||
            m.sharedHobbyName?.toLowerCase().includes('fitness') ||
            m.hobbies?.some(
              (h) =>
                h.hobby?.category?.toLowerCase().includes('outdoor') ||
                h.hobby?.category?.toLowerCase().includes('fitness') ||
                ['running', 'cycling', 'hiking', 'trekking', 'skating', 'calisthenics', 'yoga'].some((s) =>
                  h.hobby?.name?.toLowerCase().includes(s)
                )
            );
        } else if (cat === 'creative') {
          matchCat =
            m.sharedHobbyName?.toLowerCase().includes('creative') ||
            m.sharedHobbyName?.toLowerCase().includes('art') ||
            m.hobbies?.some(
              (h) =>
                h.hobby?.category?.toLowerCase().includes('creative') ||
                h.hobby?.category?.toLowerCase().includes('art') ||
                ['painting', 'sketching', 'photography', 'pottery', 'drawing', 'crafts', 'origami'].some((s) =>
                  h.hobby?.name?.toLowerCase().includes(s)
                )
            );
        } else if (cat === 'music') {
          matchCat =
            m.sharedHobbyName?.toLowerCase().includes('music') ||
            m.hobbies?.some(
              (h) =>
                h.hobby?.category?.toLowerCase().includes('music') ||
                ['guitar', 'piano', 'singing', 'music', 'drums', 'violin', 'ukulele', 'keyboard', 'bass'].some((s) =>
                  h.hobby?.name?.toLowerCase().includes(s)
                )
            );
        } else if (cat === 'social') {
          matchCat =
            m.sharedHobbyName?.toLowerCase().includes('social') ||
            m.hobbies?.some(
              (h) =>
                h.hobby?.category?.toLowerCase().includes('entertainment') ||
                h.hobby?.category?.toLowerCase().includes('food') ||
                h.hobby?.category?.toLowerCase().includes('mind') ||
                ['board games', 'coffee', 'gaming', 'chess', 'reading', 'book club', 'cooking', 'trivia'].some((s) =>
                  h.hobby?.name?.toLowerCase().includes(s)
                )
            );
        } else {
          matchCat =
            m.sharedHobbyName?.toLowerCase().includes(cat) ||
            m.hobbies?.some(
              (h) =>
                h.hobby?.category?.toLowerCase().includes(cat) ||
                h.hobby?.name?.toLowerCase().includes(cat)
            );
        }

        if (!matchCat) return false;
      }

      if (!searchQuery) return true;
      const query = searchQuery.toLowerCase().trim();
      const cleanHandleQuery = query.replace(/^@/, '');
      const handle = (m.profile.username || m.profile.first_name || '').toLowerCase();
      return (
        m.profile.first_name?.toLowerCase().includes(query) ||
        handle.includes(cleanHandleQuery) ||
        (m.profile.username && m.profile.username.toLowerCase().includes(cleanHandleQuery)) ||
        m.sharedHobbyName?.toLowerCase().includes(query) ||
        m.hobbies?.some((h) => h.hobby?.name?.toLowerCase().includes(query)) ||
        m.city?.toLowerCase().includes(query)
      );
    });
  }, [matches, selectedCategory, searchQuery, maxDistanceKm]);

  const filteredActivities = useMemo(() => {
    return activities.filter((a) => {
      if (selectedCategory !== 'All') {
        const cat = selectedCategory.toLowerCase();
        const matchCat =
          a.hobby?.category?.toLowerCase() === cat ||
          a.hobby?.name?.toLowerCase().includes(cat);
        if (!matchCat) return false;
      }
      if (!searchQuery) return true;
      const query = searchQuery.toLowerCase().trim();
      return (
        a.title?.toLowerCase().includes(query) ||
        a.hobby?.name?.toLowerCase().includes(query) ||
        a.location_name?.toLowerCase().includes(query)
      );
    });
  }, [activities, selectedCategory, searchQuery]);

  const filteredTurfs = useMemo(() => {
    return turfPartners.filter((t) => {
      if (selectedSport !== 'All') {
        const sport = selectedSport.toLowerCase();
        const matchesSport = t.sports?.some((s) => s.toLowerCase().includes(sport));
        if (!matchesSport) return false;
      }
      if (!searchQuery) return true;
      const query = searchQuery.toLowerCase().trim();
      return (
        t.venue_name?.toLowerCase().includes(query) ||
        t.business_name?.toLowerCase().includes(query) ||
        t.address?.toLowerCase().includes(query) ||
        t.sports?.some((s) => s.toLowerCase().includes(query))
      );
    });
  }, [turfPartners, selectedSport, searchQuery]);

  // Eligible upcoming activities (excluding past, cancelled, completed)
  const eligibleActivities = useMemo(() => {
    const now = Date.now();
    return activities.filter((act) => {
      if (act.status === 'cancelled' || act.status === 'completed') {
        return false;
      }
      const startMs = new Date(act.scheduled_at).getTime();
      const endMs = act.end_at ? new Date(act.end_at).getTime() : startMs + 60 * 60 * 1000;
      if (endMs < now) {
        return false;
      }
      return true;
    });
  }, [activities]);

  // Bucketed Discovery Sections
  const {
    trendingActivities,
    happeningSoonActivities,
    comingUpActivities,
    thisWeekendActivities,
    suggestedActivities,
    nearbyActivities,
    todayActivities,
  } = useMemo(() => {
    const now = new Date();
    const weekend = getUpcomingWeekendRange(now);

    // 1. Trending in Bengaluru: rank by popularity (participant count) and start time
    const sortedByPopularity = [...eligibleActivities].sort((a, b) => {
      const aCount = (a.participants ?? []).length;
      const bCount = (b.participants ?? []).length;
      if (bCount !== aCount) return bCount - aCount;
      return new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime();
    });
    const trending = sortedByPopularity.slice(0, 6);
    const trendingIds = new Set(trending.slice(0, 3).map((a) => a.id));

    // 2. Happening Soon: next 24-48 hours
    const happeningSoonPool = eligibleActivities
      .filter((a) => {
        const d = new Date(a.scheduled_at);
        return isWithinHours(d, now, 48);
      })
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());

    // Deduplicate from top trending if pool is sufficient
    const happeningSoon =
      happeningSoonPool.length > 3
        ? happeningSoonPool.filter((a) => !trendingIds.has(a.id))
        : happeningSoonPool;

    // 3. Coming Up: weekday plans & following week
    const comingUpPool = eligibleActivities
      .filter((a) => isComingUpWeekday(new Date(a.scheduled_at), now))
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());

    const comingUp =
      comingUpPool.length > 4
        ? comingUpPool.filter((a) => !trendingIds.has(a.id))
        : comingUpPool;

    // 4. This Weekend: upcoming Saturday and Sunday
    const thisWeekend = eligibleActivities
      .filter((a) => {
        const t = new Date(a.scheduled_at).getTime();
        return t >= weekend.start.getTime() && t <= weekend.end.getTime();
      })
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());

    // 5. Suggested for You: personalized based on user hobbies and interests
    const userHobbyNames = new Set(
      (myUserHobbies || []).map((h) => (h.hobby?.name || '').toLowerCase().trim())
    );
    const userHobbyIds = new Set(
      (myUserHobbies || []).map((h) => h.hobby_id)
    );

    const suggested = [...eligibleActivities].sort((a, b) => {
      const aMatch =
        (a.hobby_id && userHobbyIds.has(a.hobby_id)) ||
        (a.hobby?.name && userHobbyNames.has(a.hobby.name.toLowerCase().trim())) ||
        (a.title && Array.from(userHobbyNames).some((h) => a.title.toLowerCase().includes(h)));
      const bMatch =
        (b.hobby_id && userHobbyIds.has(b.hobby_id)) ||
        (b.hobby?.name && userHobbyNames.has(b.hobby.name.toLowerCase().trim())) ||
        (b.title && Array.from(userHobbyNames).some((h) => b.title.toLowerCase().includes(h)));

      if (aMatch && !bMatch) return -1;
      if (!aMatch && bMatch) return 1;
      return (b.participants?.length || 0) - (a.participants?.length || 0);
    });

    // 6. Nearby: prioritize distance
    const nearby = [...eligibleActivities].sort((a, b) => {
      const distA = a.distance_km ?? 999;
      const distB = b.distance_km ?? 999;
      return distA - distB;
    });

    // 7. Today: only today
    const today = eligibleActivities
      .filter((a) => isSameDay(new Date(a.scheduled_at), now))
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());

    return {
      trendingActivities: trending,
      happeningSoonActivities: happeningSoon,
      comingUpActivities: comingUp,
      thisWeekendActivities: thisWeekend,
      suggestedActivities: suggested,
      nearbyActivities: nearby,
      todayActivities: today,
    };
  }, [eligibleActivities, myUserHobbies]);

  // Backward-compatibility alias
  const popularActivities = trendingActivities;

  const isTopEventJoined = useMemo(() => {
    if (eligibleActivities[0] && user?.id) {
      return (
        eligibleActivities[0].participants?.some((p) => p.user_id === user.id) ??
        isTopEventJoinedOptimistic
      );
    }
    return isTopEventJoinedOptimistic;
  }, [eligibleActivities, user?.id, isTopEventJoinedOptimistic]);

  const popularCommunityList = useMemo(() => {
    return (communities || []).slice(0, 6).map((c) => ({
      id: c.id,
      name: c.name,
      memberCount: `${c.member_count || 1} members`,
      image:
        c.avatar_url ||
        'https://images.unsplash.com/photo-1511632765486-a01980e01a18?w=400&auto=format&fit=crop&q=80',
    }));
  }, [communities]);

  const trendingHobbyItems = useMemo(() => {
    if (!hobbies || hobbies.length === 0) return [];
    return hobbies.slice(0, 5).map((h) => ({
      id: h.id,
      hobby: h.name,
      countText: 'Active hobby',
      image: getHobbyImageUrl(h.name),
    }));
  }, [hobbies]);

  // Render Sub-view Items
  const renderPeopleItem = useCallback(
    ({ item }: { item: UserMatchProfile }) => (
      <View style={styles.peopleGridItemWrapper}>
        <PeopleGridCard match={item} onPress={handleOpenMatchProfile} />
      </View>
    ),
    [handleOpenMatchProfile]
  );

  const renderActivityItem = useCallback(
    ({ item }: { item: ActivityWithDetails }) => (
      <ActivityCard
        activity={item}
        onJoin={handleJoinActivity}
        onLeave={handleLeaveActivity}
        onPress={handleOpenActivityDetail}
        isProcessing={processingActivityId === item.id}
      />
    ),
    [handleJoinActivity, handleLeaveActivity, handleOpenActivityDetail, processingActivityId]
  );

  const renderTurfItem = useCallback(
    ({ item }: { item: RewardPartner }) => (
      <TurfCard
        partner={item}
        onPress={(partner) => {
          if (partner.id) {
            setSelectedTurfVenueId(partner.id);
            setIsTurfModalVisible(true);
          }
        }}
      />
    ),
    []
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right']}>
      {activeDestination === 'gateway' ? (
        <ScrollView
          style={[styles.gatewayScroll, { backgroundColor: colors.bg }]}
          contentContainerStyle={[styles.gatewayContent, { paddingBottom: getBottomScrollPadding(insets.bottom) }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => loadFeed(true)}
              tintColor={colors.accent}
            />
          }
        >
          {/* A. Hero Section with Mountain Sunset Photography & FORAY Header */}
          <View style={styles.heroSection}>
            <Image
              source={{
                uri: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1200&auto=format&fit=crop&q=80',
              }}
              style={styles.heroBackgroundImage}
              resizeMode="cover"
            />
            <LinearGradient
              colors={['rgba(5,5,5,0.3)', 'rgba(5,5,5,0.7)', isDark ? '#050505' : colors.bg]}
              locations={[0, 0.55, 1]}
              style={styles.heroGradientOverlay}
            />

            {/* Top Bar: Clean Discover Header with Location Selector, Notification bell, Avatar */}
            <View style={styles.topHeader}>
              <View style={styles.brandContainer}>
                <Text style={styles.brandTitle}>
                  Discover
                </Text>
              </View>

              <View style={styles.headerRight}>
                {/* Location selector pill */}
                <TouchableOpacity
                  style={[styles.locationPill, { backgroundColor: isDark ? 'rgba(18, 21, 29, 0.85)' : 'rgba(255, 255, 255, 0.9)', borderColor: colors.borderSubtle }]}
                  onPress={() => setIsLocationModalVisible(true)}
                  activeOpacity={0.7}
                  accessibilityLabel="Select location"
                >
                  <Ionicons name="location" size={13} color={colors.accent} style={{ marginRight: 4 }} />
                  <Text style={[styles.locationPillText, { color: colors.textPrimary }]} numberOfLines={1}>
                    {userCity || 'Bengaluru'}
                  </Text>
                  <Ionicons name="chevron-down" size={12} color={colors.textSecondary} style={{ marginLeft: 3 }} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.headerIconButton, { backgroundColor: isDark ? 'rgba(18, 21, 29, 0.75)' : 'rgba(255, 255, 255, 0.85)', borderColor: colors.borderSubtle }]}
                  onPress={() => setIsNotificationModalVisible(true)}
                  activeOpacity={0.7}
                  accessibilityLabel="Notifications"
                >
                  <Ionicons name="notifications-outline" size={20} color={colors.textPrimary} />
                  <View style={[styles.unreadDot, { backgroundColor: colors.accent }]} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.avatarButton, { borderColor: colors.borderSubtle, backgroundColor: colors.surface }]}
                  onPress={() => navigation.navigate('MainTabs', { screen: 'Profile' } as any)}
                  activeOpacity={0.8}
                  accessibilityLabel="My Profile"
                >
                  <Image
                    source={{
                      uri:
                        user?.user_metadata?.avatar_url ||
                        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
                    }}
                    style={styles.avatarImage}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Discovery Title & Purpose */}
            <View style={styles.heroTitleContainer}>
              <Text style={styles.heroMainTitle}>Discovery</Text>
              <Text style={styles.heroSubtitle}>
                Explore people, activities, turfs and communities around you.
              </Text>
            </View>
          </View>

          {/* B. Global Search Bar */}
          <View style={styles.searchBarWrapper}>
            <View style={[styles.searchBarContainer, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <Ionicons name="search" size={18} color={colors.textMuted} style={{ marginRight: 10 }} />
              <TextInput
                placeholder="Search activities, people, turfs, communities..."
                placeholderTextColor={colors.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={() => handleSaveSearch(searchQuery)}
                returnKeyType="search"
                style={[styles.searchInput, { color: colors.textPrimary }]}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity
                  onPress={() => setSearchQuery('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={{ marginRight: 4 }}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search text"
                >
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* C. Quick Discovery Filters (Nearby, Trending, Events, For You) */}
          <View style={styles.quickFiltersContainer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickFiltersScroll}
            >
              {QUICK_FILTERS.map((filter) => {
                const isSelected = activeQuickFilter === filter.id;
                return (
                  <TouchableOpacity
                    key={filter.id}
                    style={[
                      styles.quickFilterPill,
                      { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                      isSelected && { backgroundColor: colors.accent, borderColor: colors.accent },
                    ]}
                    onPress={() => {
                      if (filter.id === 'filters') {
                        setIsFilterModalVisible(true);
                      } else {
                        setActiveQuickFilter(filter.id);
                      }
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={filter.icon}
                      size={14}
                      color={isSelected ? (isDark ? '#050505' : '#FFFFFF') : colors.textSecondary}
                      style={{ marginRight: 6 }}
                    />
                    <Text
                      style={[
                        styles.quickFilterText,
                        { color: colors.textSecondary },
                        isSelected && { color: isDark ? '#050505' : '#FFFFFF', fontWeight: '700' },
                      ]}
                    >
                      {filter.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* D. Live Search or Main Discovery Sections */}
          {searchQuery.trim().length > 0 ? (
            <View style={styles.searchPreviewContainer}>
              <View style={styles.searchHeaderRow}>
                <Text style={styles.searchResultSummary}>Results for "{searchQuery}"</Text>
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Text style={styles.clearSearchLink}>Clear</Text>
                </TouchableOpacity>
              </View>

              {/* Matching Activities */}
              <View style={styles.searchSection}>
                <SectionHeader
                  title={`Activities (${filteredActivities.length})`}
                  actionText="Explore all →"
                  onAction={() => setActiveDestination('activities')}
                />
                {filteredActivities.slice(0, 3).map((act) => (
                  <ActivityCard
                    key={act.id}
                    activity={act}
                    onJoin={handleJoinActivity}
                    onLeave={handleLeaveActivity}
                    onPress={handleOpenActivityDetail}
                    isProcessing={processingActivityId === act.id}
                  />
                ))}
                {filteredActivities.length === 0 && (
                  <Text style={styles.noSearchText}>No matching activities found.</Text>
                )}
              </View>

              {/* Matching People */}
              <View style={styles.searchSection}>
                <SectionHeader
                  title={`People (${filteredMatches.length})`}
                  actionText="Explore all →"
                  onAction={() => setActiveDestination('people')}
                />
                {filteredMatches.slice(0, 3).map((m) => (
                  <DiscoverPeopleRow
                    key={m.profile.id}
                    match={m}
                    currentUserId={user?.id}
                    onPress={() => handleOpenMatchProfile(m)}
                    onConnect={() => handleConnect(m)}
                    onCancelRequest={() => handleCancelRequest(m)}
                    onAccept={() => handleConnect(m)}
                    onDecline={() => handleDeclineRequest(m)}
                    onMessage={() => handleOpenChat(m)}
                    onRemoveConnection={() => handleRemoveConnection(m)}
                    onViewMutuals={() => handleOpenMatchProfile(m)}
                    isConnecting={connectingUserId === m.profile.id}
                  />
                ))}
                {filteredMatches.length === 0 && (
                  <Text style={styles.noSearchText}>No matching people found nearby.</Text>
                )}
              </View>

              {/* Matching Turfs */}
              <View style={styles.searchSection}>
                <SectionHeader
                  title={`Turfs & Venues (${filteredTurfs.length})`}
                  actionText="Explore all →"
                  onAction={() => setActiveDestination('turfs')}
                />
                {filteredTurfs.slice(0, 3).map((turf, idx) => (
                  <TurfCard
                    key={turf.id || idx}
                    partner={turf}
                    onPress={(partner) => {
                      if (partner.id) {
                        setSelectedTurfVenueId(partner.id);
                        setIsTurfModalVisible(true);
                      }
                    }}
                  />
                ))}
                {filteredTurfs.length === 0 && (
                  <Text style={styles.noSearchText}>No matching turfs found.</Text>
                )}
              </View>

              {/* Matching Communities */}
              <View style={styles.searchSection}>
                <SectionHeader
                  title={`Communities (${filteredCommunities.length})`}
                  actionText="Explore all →"
                  onAction={() => setActiveDestination('communities')}
                />
                {filteredCommunities.slice(0, 3).map((comm) => (
                  <CommunityCard
                    key={comm.id}
                    community={comm}
                    onPress={() => setActiveDestination('communities')}
                    onJoin={handleJoinCommunity}
                    isProcessing={processingCommunityId === comm.id}
                  />
                ))}
                {filteredCommunities.length === 0 && (
                  <Text style={styles.noSearchText}>No matching communities found.</Text>
                )}
              </View>
            </View>
          ) : (
            <View style={styles.mainDiscoveryBody}>
              {/* E. Four Main Discovery Cards: 2x2 Grid */}
              <View style={styles.fourCardsGrid}>
                {DISCOVERY_FOUR_CARDS.map((card) => (
                  <DiscoveryGridCardItem
                    key={card.id}
                    card={card}
                    onPress={() => {
                      setActiveDestination(card.id);
                      setSearchQuery('');
                    }}
                  />
                ))}
              </View>

              {/* 6. Activities Near You */}
              <View style={styles.discoverySection}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionTitleWithIcon}>
                    <Ionicons name="calendar" size={19} color={colors.accent} style={{ marginRight: 7 }} />
                    <Text style={[styles.sectionHeadingText, { color: colors.textPrimary }]}>Activities Near You</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setActiveDestination('activities')}
                    activeOpacity={0.7}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={[styles.sectionSeeAllLink, { color: colors.accent }]}>See All &gt;</Text>
                  </TouchableOpacity>
                </View>

                {eligibleActivities.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.horizontalScrollPadding}
                  >
                    {eligibleActivities.slice(0, 8).map((act) => {
                      const isJoined =
                        act.participants?.some((p) => p.user_id === user?.id) || act.creator_id === user?.id;
                      const actImage =
                        act.photo_url || getHobbyImageUrl(act.hobby?.name, act.title);
                      const spotsCount = act.participants?.length || 1;
                      const maxSpots = act.max_participants;

                      return (
                        <TouchableOpacity
                          key={act.id}
                          style={[styles.activityDiscoverCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
                          activeOpacity={0.88}
                          onPress={() => handleOpenActivityDetail(act)}
                        >
                          <View style={styles.activityDiscoverImageWrapper}>
                            <Image source={{ uri: actImage }} style={styles.activityDiscoverImage} resizeMode="cover" />
                            {act.hobby?.name && (
                              <View style={styles.activityDiscoverCategoryBadge}>
                                <Text style={styles.activityDiscoverCategoryText}>{act.hobby.name}</Text>
                              </View>
                            )}
                          </View>
                          <View style={styles.activityDiscoverBody}>
                            <Text style={[styles.activityDiscoverTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                              {act.title}
                            </Text>
                            <Text style={[styles.activityDiscoverSchedule, { color: colors.accent }]} numberOfLines={1}>
                              📅 {formatActivitySchedule(act.scheduled_at)}
                            </Text>
                            <Text style={[styles.activityDiscoverLocation, { color: colors.textSecondary }]} numberOfLines={1}>
                              📍 {act.location_name || userCity}
                            </Text>
                            <View style={styles.activityDiscoverBottomRow}>
                              <Text style={[styles.activityDiscoverSpots, { color: colors.textSecondary }]}>
                                {maxSpots ? `${spotsCount}/${maxSpots} spots` : `${spotsCount} going`}
                              </Text>
                              <TouchableOpacity
                                style={[
                                  styles.activityJoinBtn,
                                  { borderColor: colors.accent },
                                  isJoined && { backgroundColor: colors.accent },
                                ]}
                                onPress={(e) => {
                                  e.stopPropagation();
                                  if (isJoined) {
                                    handleLeaveActivity(act);
                                  } else {
                                    handleJoinActivity(act);
                                  }
                                }}
                                activeOpacity={0.75}
                              >
                                <Text
                                  style={[
                                    styles.activityJoinBtnText,
                                    { color: colors.accent },
                                    isJoined && { color: isDark ? '#050505' : '#FFFFFF' },
                                  ]}
                                >
                                  {isJoined ? 'Joined' : 'Join'}
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                ) : (
                  <TouchableOpacity
                    style={[styles.emptyEventsCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
                    onPress={() => setIsCreateModalVisible(true)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="calendar-outline" size={24} color={colors.accent} style={{ marginBottom: 6 }} />
                    <Text style={[styles.emptyEventsTitle, { color: colors.textPrimary }]}>No upcoming activities nearby</Text>
                    <Text style={[styles.emptyEventsSubtitle, { color: colors.textSecondary }]}>Host an activity to bring people together.</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* 7. Popular Communities */}
              {popularCommunityList.length > 0 ? (
                <View style={styles.discoverySection}>
                  <View style={styles.sectionHeaderRow}>
                    <View style={styles.sectionTitleWithIcon}>
                      <Ionicons name="people-circle-outline" size={19} color={colors.accent} style={{ marginRight: 7 }} />
                      <Text style={[styles.sectionHeadingText, { color: colors.textPrimary }]}>Popular Communities</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        setActiveDestination('communities');
                      }}
                      activeOpacity={0.7}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Text style={[styles.sectionSeeAllLink, { color: colors.accent }]}>See All &gt;</Text>
                    </TouchableOpacity>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.horizontalScrollPadding}
                  >
                    {popularCommunityList.map((comm) => (
                      <TouchableOpacity
                        key={comm.id}
                        style={[styles.popularCommunityCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
                        activeOpacity={0.88}
                        onPress={() => {
                          setActiveDestination('communities');
                        }}
                      >
                        <Image source={{ uri: comm.image }} style={styles.popularCommunityImage} resizeMode="cover" />
                        <LinearGradient
                          colors={['transparent', isDark ? 'rgba(5,5,5,0.85)' : 'rgba(0,0,0,0.7)', isDark ? '#050505' : 'rgba(0,0,0,0.9)']}
                          locations={[0.2, 0.7, 1]}
                          style={styles.popularCommunityGradient}
                        />
                        <View style={styles.popularCommunityMeta}>
                          <Text style={styles.popularCommunityTitle} numberOfLines={2}>
                            {comm.name}
                          </Text>
                          <Text style={styles.popularCommunityMembers}>{comm.memberCount}</Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              {/* 8. Find People — Matching media_1794666423427_e734c08e.jpg */}
              <View style={styles.discoverySection}>
                <View style={styles.sectionHeaderRow}>
                  <View>
                    <View style={styles.sectionTitleWithIcon}>
                      <Ionicons name="people" size={19} color={colors.accent} style={{ marginRight: 7 }} />
                      <Text style={[styles.sectionHeadingText, { color: colors.textPrimary }]}>Find People</Text>
                    </View>
                    <Text style={[styles.sectionSubtitleText, { color: colors.textSecondary }]}>
                      Find people with similar interests nearby
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setActiveDestination('people')}
                    activeOpacity={0.7}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={[styles.sectionSeeAllLink, { color: colors.accent }]}>See All &gt;</Text>
                  </TouchableOpacity>
                </View>

                {filteredMatches.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.peopleHorizontalScroll}
                  >
                    {filteredMatches.slice(0, 8).map((m) => {
                      const avatarUrl =
                        m.profile.avatar_url || getAvatarImageUrl(m.profile.first_name || 'Member');
                      const displayName = `${m.profile.first_name || m.profile.username || 'Member'}${
                        m.profile.last_name ? ' ' + m.profile.last_name.charAt(0) + '.' : ''
                      }`;
                      const distanceText = m.distanceKm != null ? `${Math.round(m.distanceKm)} km away` : 'Nearby';
                      const matchPct = Math.max(70, Math.min(99, Math.round(m.matchScore || 84)));
                      const isConnected = m.connectionStatus === 'accepted';
                      const isPending = m.connectionStatus === 'pending';
                      const isConnecting = connectingUserId === m.profile.id;
                      const hobbiesList = (m.hobbies || []).slice(0, 2).map((h) => h.hobby?.name || 'Hobby');

                      return (
                        <TouchableOpacity
                          key={m.profile.id}
                          style={[styles.peopleSpotlightCard, { borderColor: colors.borderSubtle }]}
                          activeOpacity={0.9}
                          onPress={() => handleOpenMatchProfile(m)}
                        >
                          <Image source={{ uri: avatarUrl }} style={styles.peopleSpotlightImage} resizeMode="cover" />
                          <LinearGradient
                            colors={['rgba(0,0,0,0.4)', 'transparent', 'rgba(5,5,5,0.7)', '#050505']}
                            locations={[0, 0.35, 0.7, 1]}
                            style={styles.peopleSpotlightGradient}
                          />

                          {/* Top row: Match badge + Distance badge */}
                          <View style={styles.peopleTopBadgesRow}>
                            <View style={styles.peopleMatchBadge}>
                              <Text style={styles.peopleMatchBadgeText}>{matchPct}% Match</Text>
                            </View>
                            <View style={styles.peopleDistanceBadge}>
                              <Ionicons name="location" size={11} color="#FFFFFF" style={{ marginRight: 3 }} />
                              <Text style={styles.peopleDistanceBadgeText}>{distanceText}</Text>
                            </View>
                          </View>

                          {/* Bottom info */}
                          <View style={styles.peopleSpotlightBottom}>
                            <Text style={styles.peopleSpotlightName} numberOfLines={1}>
                              {displayName}
                            </Text>
                            <Text style={styles.peopleSpotlightSub} numberOfLines={1}>
                              {m.city || userCity} · Active member
                            </Text>

                            {hobbiesList.length > 0 && (
                              <View style={styles.peopleHobbiesRow}>
                                {hobbiesList.map((hName, idx) => (
                                  <View key={idx} style={styles.peopleHobbyPill}>
                                    <Text style={styles.peopleHobbyPillText}>{hName}</Text>
                                  </View>
                                ))}
                              </View>
                            )}

                            {/* Full-width white Connect button matching media_1794666423427_e734c08e.jpg */}
                            <TouchableOpacity
                              style={[
                                styles.peopleConnectBtn,
                                isConnected && styles.peopleConnectedBtn,
                                isPending && styles.peopleRequestedBtn,
                              ]}
                              onPress={(e) => {
                                e.stopPropagation();
                                if (!isConnected && !isPending) {
                                  handleConnect(m);
                                }
                              }}
                              activeOpacity={0.8}
                              disabled={isConnected || isPending || isConnecting}
                            >
                              {isConnecting ? (
                                <ActivityIndicator size="small" color="#050505" />
                              ) : (
                                <Text
                                  style={[
                                    styles.peopleConnectBtnText,
                                    (isConnected || isPending) && styles.peopleConnectedBtnText,
                                  ]}
                                >
                                  {isConnected ? '✓ Connected' : isPending ? 'Requested' : 'Connect'}
                                </Text>
                              )}
                            </TouchableOpacity>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                ) : (
                  <View style={[styles.emptyEventsCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                    <Ionicons name="people-outline" size={24} color={colors.accent} style={{ marginBottom: 6 }} />
                    <Text style={[styles.emptyEventsTitle, { color: colors.textPrimary }]}>No people nearby yet</Text>
                    <Text style={[styles.emptyEventsSubtitle, { color: colors.textSecondary }]}>Adjust your distance filter to meet people in neighboring areas.</Text>
                  </View>
                )}
              </View>
            </View>
          )}
        </ScrollView>
      ) : (
        /* ================================================================= */
        /* SUB-VIEWS (PEOPLE | ACTIVITIES | COMMUNITIES | TURFS)            */
        /* ================================================================= */
        <View style={[styles.peopleScreenContainer, { backgroundColor: colors.bg }]}>
          {activeDestination === 'people' ? (
            <PeopleHomeView
              userCity={userCity}
              onBackToDiscover={() => {
                setActiveDestination('gateway');
                setSearchQuery('');
              }}
              onOpenProfile={(match) => {
                navigation.navigate('PersonProfile', {
                  userId: match.profile.id,
                  match,
                });
              }}
              onOpenRecommended={(params) => {
                navigation.navigate('RecommendedPeople', params);
              }}
              onOpenLocationModal={() => setIsLocationModalVisible(true)}
            />
          ) : activeDestination === 'activities' ? (
            <ActivitiesHomeView
              userCity={userCity}
              onBackToDiscover={() => {
                setActiveDestination('gateway');
                setSearchQuery('');
              }}
              onOpenActivityDetail={(act) => {
                navigation.navigate('ActivityDetail', { activityId: act.id, activity: act });
              }}
              onOpenCategories={(catName) =>
                navigation.navigate('ActivityCategories', catName ? { selectedCategory: catName } : undefined)
              }
              onOpenNearby={() => navigation.navigate('NearbyActivities')}
              onOpenCreateModal={() => setIsCreateModalVisible(true)}
              onOpenLocationModal={() => setIsLocationModalVisible(true)}
            />
          ) : activeDestination === 'communities' ? (
            <CommunitiesView
              userCity={userCity}
              onBackToDiscover={() => {
                setActiveDestination('gateway');
                setSearchQuery('');
              }}
              onOpenCreateModal={() => setIsCreateCommunityModalVisible(true)}
              onOpenLocationModal={() => setIsLocationModalVisible(true)}
            />
          ) : activeDestination === 'turfs' ? (
            <TurfsView
              userCity={userCity}
              onBackToDiscover={() => {
                setActiveDestination('gateway');
                setSearchQuery('');
              }}
              onOpenTurfDetail={(id) => {
                setSelectedTurfVenueId(id);
                setIsTurfModalVisible(true);
              }}
              onOpenNotificationModal={() => setIsNotificationModalVisible(true)}
            />
          ) : null}
        </View>
      )}

      {/* Profile Modal */}
      <UserProfileModal
        visible={isProfileModalVisible}
        match={selectedMatch}
        onClose={() => setIsProfileModalVisible(false)}
        onConnect={() => selectedMatch && handleConnect(selectedMatch)}
        onMessage={() => selectedMatch && handleOpenChat(selectedMatch)}
        isConnecting={selectedMatch ? connectingUserId === selectedMatch.profile.id : false}
      />

      {/* Create Modal */}
      {user?.id && (
        <CreateActivityModal
          visible={isCreateModalVisible}
          hobbies={hobbies}
          currentUserId={user.id}
          onClose={() => setIsCreateModalVisible(false)}
          onCreated={() => {
            setActiveDestination('activities');
            loadFeed(true);
          }}
        />
      )}

      {/* Activity Details Modal */}
      {user?.id && (
        <ActivityDetailModal
          visible={isActivityDetailModalVisible}
          activity={selectedActivity}
          currentUserId={user.id}
          onClose={() => {
            setIsActivityDetailModalVisible(false);
            setSelectedActivity(null);
          }}
          onOpenChat={(act) => {
            setIsActivityDetailModalVisible(false);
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
            setIsActivityDetailModalVisible(false);
            setSelectedActivity(null);
          }}
          onLeave={async (act) => {
            await handleLeaveActivity(act);
            setIsActivityDetailModalVisible(false);
            setSelectedActivity(null);
          }}
          onRefresh={() => loadFeed(false, true)}
          isProcessing={processingActivityId === selectedActivity?.id}
        />
      )}

      {/* Turf Booking Details Modal */}
      <TurfDetailModal
        visible={isTurfModalVisible}
        venueId={selectedTurfVenueId}
        onClose={() => {
          setIsTurfModalVisible(false);
          setSelectedTurfVenueId(null);
        }}
        onOpenMyBookings={() => setIsMyBookingsModalVisible(true)}
      />

      {/* My Turf Bookings Modal */}
      <MyBookingsModal
        visible={isMyBookingsModalVisible}
        onClose={() => setIsMyBookingsModalVisible(false)}
      />

      {/* Create Community Modal */}
      {user?.id && (
        <CreateCommunityModal
          visible={isCreateCommunityModalVisible}
          hobbies={hobbies}
          currentUserId={user.id}
          defaultCity={userCity}
          onClose={() => setIsCreateCommunityModalVisible(false)}
          onCreated={(communityId) => {
            setIsCreateCommunityModalVisible(false);
            setActiveDestination('communities');
            loadCommunities(true);
            if (communityId) {
              navigation.navigate('CommunityDetail', { communityId });
            }
          }}
        />
      )}

      {/* Location Modal */}
      {user?.id && (
        <LocationModal
          visible={isLocationModalVisible}
          currentUserId={user.id}
          initialCity={userCity}
          onClose={() => setIsLocationModalVisible(false)}
          onLocationSaved={(city) => {
            setUserCity(city);
            setIsLocationModalVisible(false);
            loadFeed(true);
          }}
        />
      )}

      {/* Discover Filter Modal */}
      <DiscoverFilterModal
        visible={isFilterModalVisible}
        selectedCategory={selectedCategory}
        categories={CATEGORIES}
        maxDistanceKm={maxDistanceKm}
        userCity={userCity}
        onSelectCategory={(cat) => setSelectedCategory(cat)}
        onSelectMaxDistance={(dist) => setMaxDistanceKm(dist)}
        onOpenLocationModal={() => {
          setIsFilterModalVisible(false);
          setIsLocationModalVisible(true);
        }}
        onReset={() => {
          setSelectedCategory('All');
          setMaxDistanceKm(null);
        }}
        onClose={() => setIsFilterModalVisible(false)}
      />

      {/* Notification Modal */}
      {user?.id && (
        <NotificationModal
          visible={isNotificationModalVisible}
          userId={user.id}
          onClose={() => setIsNotificationModalVisible(false)}
          onOpenProfile={(targetUserId) => {
            setIsNotificationModalVisible(false);
            navigation.navigate('PersonProfile', { userId: targetUserId });
          }}
          onOpenCommunity={(communityId) => {
            setIsNotificationModalVisible(false);
            navigation.navigate('CommunityDetail', { communityId });
          }}
          onOpenChat={(actorId, actorName) => {
            setIsNotificationModalVisible(false);
            navigation.navigate('Chat', { partnerId: actorId, partnerName: actorName || 'HobbyBuddy' });
          }}
          onOpenActivity={(activityId) => {
            setIsNotificationModalVisible(false);
            const target = activities.find((a) => a.id === activityId);
            if (target) {
              handleOpenActivityDetail(target);
            } else {
              navigation.navigate('ActivityDetail', { activityId });
            }
          }}
          onOpenReputation={() => {
            setIsNotificationModalVisible(false);
            navigation.navigate('ReputationDetail');
          }}
        />
      )}
    </SafeAreaView>
  );
});

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#050505',
  },
  gatewayScroll: {
    flex: 1,
    backgroundColor: '#050505',
  },
  gatewayContent: {
    paddingBottom: 110,
  },

  // 1. Refined Header matching reference design
  // A. Hero Section with Mountain Sunset & FORAY Header
  heroSection: {
    position: 'relative',
    width: '100%',
    height: 250,
    overflow: 'hidden',
    justifyContent: 'space-between',
    paddingBottom: 16,
  },
  heroBackgroundImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  heroGradientOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 8 : 12,
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 22,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 2,
  },
  brandAccentO: {
    color: FORAY.accent,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
  },
  locationPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  headerIconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(18, 21, 29, 0.75)',
    borderWidth: 1,
    borderColor: FORAY.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: FORAY.accent,
  },
  avatarButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: FORAY.border,
    backgroundColor: FORAY.surface,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  heroTitleContainer: {
    paddingHorizontal: 16,
    marginTop: 'auto',
  },
  heroMainTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 30,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  heroSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    color: '#94A3B8',
    marginTop: 4,
    lineHeight: 19,
  },

  // B. Global Search Bar
  searchBarWrapper: {
    paddingHorizontal: 16,
    marginTop: 14,
    marginBottom: 12,
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: FORAY.surface,
    borderRadius: 24,
    paddingHorizontal: 16,
    height: 48,
    borderWidth: 1,
    borderColor: FORAY.border,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    color: '#FFFFFF',
    paddingVertical: 0,
  },

  // C. Quick Discovery Filters (Nearby, Trending, Events, For You)
  quickFiltersContainer: {
    marginBottom: 18,
  },
  quickFiltersScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  quickFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: FORAY.surface,
    borderWidth: 1,
    borderColor: FORAY.border,
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  quickFilterPillActive: {
    backgroundColor: FORAY.accent,
    borderColor: FORAY.accent,
  },
  quickFilterText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  quickFilterTextActive: {
    fontFamily: FontFamily.bold,
    color: FORAY.black,
    fontWeight: '700',
  },

  // D. Search Preview Container
  searchPreviewContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 16,
  },
  searchHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  searchResultSummary: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#F5F5F5',
  },
  clearSearchLink: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: FORAY.accent,
  },
  searchSection: {
    gap: 8,
  },
  noSearchText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#64748B',
    fontStyle: 'italic',
    paddingVertical: 8,
  },

  // E. Main Discovery Body & 2x2 Grid
  mainDiscoveryBody: {
    gap: 22,
  },
  fourCardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    rowGap: 12,
  },
  gridCard: {
    width: (SCREEN_WIDTH - 32 - 12) / 2,
    height: 144,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: FORAY.surface,
    borderWidth: 1,
    borderColor: FORAY.border,
    justifyContent: 'space-between',
    padding: 12,
  },
  gridCardImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  gridCardGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  gridCardTopIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridCardBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  gridCardTextCol: {
    flex: 1,
    paddingRight: 6,
  },
  gridCardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  gridCardSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  gridCardArrowBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // F. Sections & Carousels (Trending, Upcoming Events, Popular Communities)
  discoverySection: {
    marginBottom: 6,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionTitleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionHeadingText: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  sectionSeeAllLink: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: FORAY.accent,
  },
  horizontalScrollPadding: {
    paddingHorizontal: 16,
    gap: 10,
  },
  trendingCard: {
    width: 100,
    height: 125,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: FORAY.surface,
    borderWidth: 1,
    borderColor: FORAY.border,
    justifyContent: 'flex-end',
    padding: 8,
  },
  trendingCardImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  trendingCardGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  trendingCardMeta: {
    zIndex: 2,
  },
  trendingCardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  trendingCardCount: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },

  // G. Upcoming Event Card
  upcomingEventCard: {
    marginHorizontal: 16,
    flexDirection: 'row',
    backgroundColor: FORAY.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: FORAY.border,
    padding: 12,
    alignItems: 'center',
    gap: 12,
  },
  upcomingEventImage: {
    width: 84,
    height: 84,
    borderRadius: 12,
  },
  upcomingEventBody: {
    flex: 1,
    gap: 3,
  },
  upcomingEventTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  upcomingEventMetaText: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#8E96A4',
  },
  upcomingEventBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  upcomingAvatarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  upcomingAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: FORAY.surface,
  },
  upcomingGoingCount: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#94A3B8',
    marginLeft: 6,
  },
  upcomingJoinBtn: {
    height: 30,
    paddingHorizontal: 16,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: FORAY.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingJoinedBtn: {
    backgroundColor: FORAY.accent,
    borderColor: FORAY.accent,
  },
  upcomingJoinBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    fontWeight: '700',
    color: FORAY.accent,
  },
  upcomingJoinedBtnText: {
    color: FORAY.black,
  },
  emptyEventsCard: {
    marginHorizontal: 16,
    backgroundColor: FORAY.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: FORAY.border,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyEventsTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  emptyEventsSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E96A4',
    textAlign: 'center',
  },

  // H. Popular Community Card
  popularCommunityCard: {
    width: 144,
    height: 112,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: FORAY.surface,
    borderWidth: 1,
    borderColor: FORAY.border,
    justifyContent: 'flex-end',
    padding: 10,
  },
  popularCommunityImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  popularCommunityGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  popularCommunityMeta: {
    zIndex: 2,
  },
  popularCommunityTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  popularCommunityMembers: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  activityDiscoverCard: {
    width: 250,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    paddingBottom: 10,
  },
  activityDiscoverImageWrapper: {
    width: '100%',
    height: 125,
    position: 'relative',
  },
  activityDiscoverImage: {
    width: '100%',
    height: '100%',
  },
  activityDiscoverCategoryBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(5, 5, 5, 0.75)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  activityDiscoverCategoryText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  activityDiscoverBody: {
    paddingHorizontal: 10,
    paddingTop: 8,
    gap: 3,
  },
  activityDiscoverTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  activityDiscoverSchedule: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
  },
  activityDiscoverLocation: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
  },
  activityDiscoverBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  activityDiscoverSpots: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
  },
  activityJoinBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  activityJoinBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  peopleHorizontalScroll: {
    paddingHorizontal: 16,
    gap: 14,
  },
  peopleSpotlightCard: {
    width: Math.min(270, Math.round(SCREEN_WIDTH * 0.72)),
    height: Math.round(Math.min(270, Math.round(SCREEN_WIDTH * 0.72)) * 1.34),
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#0C111A',
    borderWidth: 1,
    justifyContent: 'space-between',
    padding: 14,
  },
  peopleSpotlightImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  peopleSpotlightGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  peopleTopBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  peopleMatchBadge: {
    backgroundColor: 'rgba(5, 5, 5, 0.75)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(166, 187, 88, 0.4)',
  },
  peopleMatchBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#A6BB58',
  },
  peopleDistanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(5, 5, 5, 0.75)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  peopleDistanceBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  peopleSpotlightBottom: {
    zIndex: 2,
    gap: 6,
  },
  peopleSpotlightName: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  peopleSpotlightSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#C0C5CC',
  },
  peopleHobbiesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginVertical: 4,
  },
  peopleHobbyPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  peopleHobbyPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  peopleConnectBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  peopleConnectBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#050505',
  },
  peopleConnectedBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  peopleConnectedBtnText: {
    color: '#FFFFFF',
  },
  peopleRequestedBtn: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
  },
  discoverySectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  sectionHeaderLeft: {
    flex: 1,
    paddingRight: 8,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTitleText: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#F9FAFB',
    letterSpacing: -0.2,
  },
  sectionSubtitleText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  seeAllText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#94A3B8',
  },
  horizontalCarouselContent: {
    paddingHorizontal: 16,
  },
  comingUpListContainer: {
    paddingHorizontal: 16,
    gap: 10,
  },
  suggestedGridContainer: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  emptyInlineContainer: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#121416',
    borderRadius: 12,
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: '#222529',
    alignItems: 'center',
  },
  emptyInlineText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#777C83',
  },

  // Explore by Activity (Shortcut icons)
  exploreByActivitySection: {
    marginTop: 6,
    marginBottom: 20,
  },
  exploreActivitiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    rowGap: 14,
  },
  exploreActivityItem: {
    alignItems: 'center',
    width: (SCREEN_WIDTH - 32) / 5,
  },
  exploreActivityCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#16181D',
    borderWidth: 1,
    borderColor: '#272A30',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  exploreActivityLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
  },

  // Empty state for filter tabs (Nearby, Today, Weekend)
  emptyTabContainer: {
    paddingHorizontal: 24,
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12141C',
    borderRadius: 16,
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  emptyTabTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    marginTop: 12,
    textAlign: 'center',
  },
  emptyTabSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 4,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyTabCreateBtn: {
    marginTop: 18,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyTabCreateBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#050505',
    fontWeight: '700',
  },

  // Sub-views styles
  subViewContainer: {
    flex: 1,
    backgroundColor: '#050505',
  },
  subViewHeader: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  backButtonText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: '#B0B3B8',
  },
  subViewTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  peopleScreenContainer: {
    flex: 1,
    backgroundColor: '#090A0B',
  },
  peopleHeader: {
    backgroundColor: '#090A0B',
    paddingTop: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#222529',
  },
  topLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  locationTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationSubtitleText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#777C83',
    marginTop: 1,
  },
  headerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  circularBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#121416',
    borderWidth: 1,
    borderColor: '#303338',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circularBtnActive: {
    backgroundColor: '#0C111A',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  titleSection: {
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  mainTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
    lineHeight: 32,
  },
  mainSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#777C83',
    marginTop: 2,
  },
  searchInputField: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#FFFFFF',
    padding: 0,
  },
  peopleCategoryChipsScroll: {
    marginTop: 2,
    marginBottom: 4,
  },
  categoryChipsContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  categoryChipPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#121416',
    borderWidth: 1,
    borderColor: '#303338',
  },
  categoryChipPillSelected: {
    backgroundColor: '#292C30',
    borderColor: '#1E2330',
  },
  categoryChipPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#777C83',
  },
  categoryChipPillTextSelected: {
    color: '#FFFFFF',
    fontFamily: FontFamily.semiBold,
  },
  peopleLoadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  peopleLoadingText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: '#777C83',
  },
  peopleListContent: {
    paddingTop: 12,
    paddingBottom: 96,
  },
  peopleEmptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
    gap: 8,
  },
  peopleEmptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 8,
  },
  peopleEmptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#777C83',
    textAlign: 'center',
    lineHeight: 20,
  },
  peopleGridItemWrapper: {
    width: '48%',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 96,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 18,
    color: '#FFFFFF',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#777C83',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    backgroundColor: '#292C30',
    borderWidth: 1,
    borderColor: '#1E2330',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  fabText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  subViewCategoryWrapper: {
    backgroundColor: '#090A0B',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#222529',
  },
  turfEmptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  turfEmptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#1B1D20',
    borderWidth: 1,
    borderColor: '#303338',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  partnerOnboardingCard: {
    width: '100%',
    backgroundColor: '#121416',
    borderRadius: 14,
    padding: 16,
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#303338',
  },
  partnerOnboardingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  partnerOnboardingTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  partnerOnboardingDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#777C83',
    lineHeight: 18,
    marginBottom: 12,
  },
  partnerOnboardingBtn: {
    backgroundColor: '#292C30',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  partnerOnboardingBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  devToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 20,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#121416',
    borderWidth: 1,
    borderColor: '#303338',
    borderRadius: 8,
  },
  devToggleText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#777C83',
  },
});
