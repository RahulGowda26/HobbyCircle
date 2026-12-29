// src/screens/activities/NearbyActivitiesScreen.tsx
// FORAY — Complete Activities Discovery Experience
// Tabs: Nearby (default) | Recommended | Coming Up
// Features: Multi-select Category & Date filters, Advanced Filter Sheet, Location & Map Area Picker,
// Sticky collapsible filter toolbar, Editorial Activity Cards (initial batch 8 + infinite pagination),
// Floating List / Map switcher with MapLibre clustering, theme adaptation & pin preview.

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
  ActivityIndicator,
  StatusBar,
  Platform,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Map, Camera, Marker } from '@maplibre/maplibre-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../types/navigation';
import { FontFamily } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import { GlassSurface, useGlassTokens } from '../../components/ui';
import { getBottomScrollPadding } from '../../components/navigation/GlassmorphicTabBar';
import { ActivityService } from '../../services/activity.service';
import { ProfileService } from '../../services/profile.service';
import { SavedService } from '../../services/saved.service';
import { SearchService, type RecommendationFeedback } from '../../services/search.service';
import { SyncService } from '../../services/sync.service';
import {
  MAP_PROVIDERS,
  DEFAULT_CENTER_COORDINATES,
  isValidCoordinate,
} from '../../services/maplibre.config';
import {
  toExploreActivityItem,
  computeClusteredMarkers,
  type RenderedMarker,
} from '../../utils/mapClustering';
import {
  DEFAULT_ACTIVITY_FILTERS,
  filterActivities,
  rankNearbyActivities,
  rankRecommendedActivities,
  expandNearbyRadiusIfNeeded,
  resolveActivityDiscoveryStatus,
  type ActivityFilterState,
  type DiscoverySortOption,
  type NearbyDateChip,
  type ComingUpDateChip,
} from '../../utils/activityDiscovery';
import { isActivityUpcoming } from '../../utils/activityDate';
import { getHobbyImageUrl } from '../../constants/images';
import { formatActivitySchedule } from '../explore/components/DiscoveryActivityCard';
import { EditorialActivityCard } from '../explore/components/EditorialActivityCard';
import { DiscoverFilterSheet } from '../explore/components/DiscoverFilterSheet';
import {
  LocationSelectionModal,
  type SelectedAreaResult,
} from '../explore/components/LocationSelectionModal';
import { UniversalSearchModal } from '../explore/components/UniversalSearchModal';
import { EventPhotoMarker } from '../explore/components/EventPhotoMarker';
import type { ActivityWithDetails } from '../../types/database';

type ActivitiesTab = 'nearby' | 'recommended' | 'coming_up';

const PAGE_SIZE = 8;

const SORT_OPTIONS: { key: DiscoverySortOption; label: string }[] = [
  { key: 'relevant', label: 'Most relevant' },
  { key: 'nearest', label: 'Nearest' },
  { key: 'soonest', label: 'Soonest' },
  { key: 'newest', label: 'Recently added' },
];

const NEARBY_DATE_CHIPS: { key: NearbyDateChip; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'tomorrow', label: 'Tomorrow' },
  { key: 'this_weekend', label: 'This weekend' },
];

const COMING_UP_DATE_CHIPS: { key: ComingUpDateChip; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'this_weekend', label: 'This weekend' },
  { key: 'this_week', label: 'This week' },
  { key: 'next_week', label: 'Next week' },
];

export function NearbyActivitiesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const route = useRoute<any>();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const glass = useGlassTokens();

  const initialRouteTab = route.params?.initialTab;
  const [activeTab, setActiveTab] = useState<ActivitiesTab>(
    initialRouteTab === 'for_you' ? 'recommended' : 'nearby'
  );
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  // Data state
  const [allActivities, setAllActivities] = useState<ActivityWithDetails[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [userHobbyIds, setUserHobbyIds] = useState<Set<string>>(new Set());
  const [userHobbyNames, setUserHobbyNames] = useState<Set<string>>(new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [recFeedback, setRecFeedback] = useState<RecommendationFeedback>({
    notInterestedIds: [],
    moreLikeThisHobbies: [],
    moreLikeThisActivityIds: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters & sort state
  const [filters, setFilters] = useState<ActivityFilterState>(DEFAULT_ACTIVITY_FILTERS);
  const [sortBy, setSortBy] = useState<DiscoverySortOption>('relevant');
  const [currentLocation, setCurrentLocation] = useState<SelectedAreaResult>({
    city: 'Bengaluru',
    areaName: 'Bengaluru',
    latitude: DEFAULT_CENTER_COORDINATES[1],
    longitude: DEFAULT_CENTER_COORDINATES[0],
    radiusKm: route.params?.radiusKm || 25,
  });

  // Modals
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Sticky collapse state
  const [isToolbarCollapsed, setIsToolbarCollapsed] = useState(false);
  const lastScrollYRef = useRef(0);

  // Per-tab independent scroll & pagination state
  const listRef = useRef<FlatList<ActivityWithDetails> | null>(null);
  const scrollOffsetsRef = useRef<Record<ActivitiesTab, number>>({
    nearby: 0,
    recommended: 0,
    coming_up: 0,
  });
  const [pageCounts, setPageCounts] = useState<Record<ActivitiesTab, number>>({
    nearby: PAGE_SIZE,
    recommended: PAGE_SIZE,
    coming_up: PAGE_SIZE,
  });

  // Map state
  const [mapCenter, setMapCenter] = useState<[number, number]>(DEFAULT_CENTER_COORDINATES);
  const [mapZoom, setMapZoom] = useState(12);
  const [selectedMapActivity, setSelectedMapActivity] = useState<ActivityWithDetails | null>(null);
  const [highlightedActivityId, setHighlightedActivityId] = useState<string | null>(null);

  const loadData = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial', overrideLoc?: SelectedAreaResult) => {
      if (mode === 'refresh') setIsRefreshing(true);
      else setIsLoading(true);
      setErrorMsg(null);

      try {
        const userId = user?.id;
        let loc = overrideLoc || currentLocation;

        if (!overrideLoc && userId) {
          const savedLoc = await ProfileService.getUserLocation(userId).catch(() => null);
          if (savedLoc && isValidCoordinate(savedLoc.latitude, savedLoc.longitude)) {
            loc = {
              city: savedLoc.city || 'Bengaluru',
              areaName: savedLoc.city || 'Bengaluru',
              latitude: Number(savedLoc.latitude),
              longitude: Number(savedLoc.longitude),
              radiusKm: loc.radiusKm || 25,
            };
            setCurrentLocation(loc);
            setMapCenter([loc.longitude, loc.latitude]);
          }
        }

        const [acts, hobbiesCatalog, userHobbies, savedList, feedback] = await Promise.all([
          ActivityService.getActivities(userId || '', null, {
            latitude: loc.latitude,
            longitude: loc.longitude,
          }, { limit: 80 }),
          ProfileService.getActiveHobbies().catch(() => []),
          userId ? ProfileService.getUserHobbies(userId).catch(() => []) : Promise.resolve([]),
          userId ? SavedService.getSavedItems(userId, 'activity').catch(() => []) : Promise.resolve([]),
          SearchService.getRecommendationFeedback(userId || 'anon'),
        ]);

        // Deduplicate and ensure upcoming/published only
        const seen = new Set<string>();
        const cleanActs = (acts || []).filter((a) => {
          if (!a || !a.id || seen.has(a.id)) return false;
          if (a.approval_status === 'pending_approval' || a.approval_status === 'rejected') return false;
          if (!isActivityUpcoming(a)) return false;
          seen.add(a.id);
          return true;
        });

        setAllActivities(cleanActs);

        // Real hobby taxonomy names
        const catNames = Array.from(
          new Set((hobbiesCatalog || []).map((h) => h.name).filter(Boolean))
        ).slice(0, 14);
        setCategories(catNames);

        setUserHobbyIds(new Set((userHobbies || []).map((uh) => uh.hobby_id).filter(Boolean)));
        setUserHobbyNames(
          new Set((userHobbies || []).map((uh) => (uh.hobby?.name || '').toLowerCase()).filter(Boolean))
        );
        setSavedIds(new Set((savedList || []).map((s) => s.targetId)));
        setRecFeedback(feedback);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to load activities. Please try again.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [user?.id, currentLocation]
  );

  useEffect(() => {
    void loadData('initial');
  }, [user?.id]);

  // Synchronize Saved, Activity & Recommendation Feedback events
  useEffect(() => {
    const unsubSaved = SyncService.subscribe('saved_items_changed', () => {
      if (user?.id) {
        SavedService.getSavedItems(user.id, 'activity').then((items) => {
          setSavedIds(new Set(items.map((i) => i.targetId)));
        });
      }
    });
    const unsubActs = SyncService.subscribe('activities_changed', () => {
      void loadData('refresh');
    });
    const unsubFeedback = SyncService.subscribe('recommendation_feedback_changed', () => {
      SearchService.getRecommendationFeedback(user?.id || 'anon').then(setRecFeedback);
    });
    return () => {
      unsubSaved();
      unsubActs();
      unsubFeedback();
    };
  }, [user?.id, loadData]);

  // ─── Derived Tab Datasets ────────────────────────────────────────────────────

  const nearbyComputed = useMemo(() => {
    const { results, effectiveRadiusKm, wasExpanded } = expandNearbyRadiusIfNeeded(
      allActivities,
      filters
    );
    const ranked = rankNearbyActivities(results, {
      sortBy,
      userHobbyIds,
      userHobbyNames,
    });
    return { items: ranked, effectiveRadiusKm, wasExpanded };
  }, [allActivities, filters, sortBy, userHobbyIds, userHobbyNames]);

  const recommendedItems = useMemo(() => {
    const baseFiltered = filterActivities(allActivities, {
      ...filters,
      dateChips: [], // No quick date chips on Recommended
    });
    const ranked = rankRecommendedActivities(baseFiltered, {
      userHobbyIds,
      userHobbyNames,
      savedActivityIds: savedIds,
      notInterestedIds: new Set(recFeedback.notInterestedIds),
      moreLikeThisHobbies: new Set(recFeedback.moreLikeThisHobbies),
      moreLikeThisActivityIds: new Set(recFeedback.moreLikeThisActivityIds),
    });
    return ranked;
  }, [allActivities, filters, userHobbyIds, userHobbyNames, savedIds, recFeedback]);

  const comingUpItems = useMemo(() => {
    const filtered = filterActivities(allActivities, filters);
    return [...filtered].sort(
      (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
    );
  }, [allActivities, filters]);

  const activeItems = useMemo(() => {
    if (activeTab === 'nearby') return nearbyComputed.items;
    if (activeTab === 'recommended') return recommendedItems;
    return comingUpItems;
  }, [activeTab, nearbyComputed.items, recommendedItems, comingUpItems]);

  const paginatedItems = useMemo(
    () => activeItems.slice(0, pageCounts[activeTab]),
    [activeItems, pageCounts, activeTab]
  );

  // Map clustering over active tab items
  const mapMarkers: RenderedMarker[] = useMemo(() => {
    const exploreItems = activeItems
      .map((a) => toExploreActivityItem(a))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    return computeClusteredMarkers(exploreItems, mapZoom).markers;
  }, [activeItems, mapZoom]);

  // ─── Handlers ────────────────────────────────────────────────────────────────

  const handleToggleCategory = useCallback((cat: string | null) => {
    setFilters((prev) => {
      if (cat === null) return { ...prev, categories: [] };
      const exists = prev.categories.includes(cat);
      return {
        ...prev,
        categories: exists ? prev.categories.filter((c) => c !== cat) : [...prev.categories, cat],
      };
    });
  }, []);

  const handleToggleDateChip = useCallback((chip: NearbyDateChip | ComingUpDateChip | null) => {
    setFilters((prev) => {
      if (chip === null) return { ...prev, dateChips: [], customDateRange: null };
      const exists = prev.dateChips.includes(chip);
      return {
        ...prev,
        dateChips: exists ? prev.dateChips.filter((c) => c !== chip) : [...prev.dateChips, chip],
      };
    });
  }, []);

  const handleSwitchTab = useCallback(
    (nextTab: ActivitiesTab) => {
      if (nextTab === activeTab) return;
      setActiveTab(nextTab);
      requestAnimationFrame(() => {
        const targetOffset = scrollOffsetsRef.current[nextTab] || 0;
        listRef.current?.scrollToOffset({ offset: targetOffset, animated: false });
      });
    },
    [activeTab]
  );

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      scrollOffsetsRef.current[activeTab] = y;

      const delta = y - lastScrollYRef.current;
      if (y > 80 && delta > 8 && !isToolbarCollapsed) {
        setIsToolbarCollapsed(true);
      } else if ((y < 40 || delta < -12) && isToolbarCollapsed) {
        setIsToolbarCollapsed(false);
      }
      lastScrollYRef.current = y;
    },
    [activeTab, isToolbarCollapsed]
  );

  const handleLoadMore = useCallback(() => {
    if (pageCounts[activeTab] >= activeItems.length) return;
    setPageCounts((prev) => ({
      ...prev,
      [activeTab]: prev[activeTab] + PAGE_SIZE,
    }));
  }, [pageCounts, activeTab, activeItems.length]);

  const handleToggleSave = useCallback(
    async (act: ActivityWithDetails) => {
      if (!user?.id) return;
      await SavedService.toggleSave(user.id, {
        id: act.id,
        targetId: act.id,
        type: 'activity',
        title: act.title,
        subtitle: act.hobby?.name || null,
        imageUrl: act.photo_url || getHobbyImageUrl(act.hobby?.name, act.title),
        dateText: formatActivitySchedule(act.scheduled_at),
        locationText: act.location_name || null,
      });
    },
    [user?.id]
  );

  const handleOpenActivity = useCallback(
    (act: ActivityWithDetails) => {
      void SearchService.recordViewedItem(user?.id || 'anon', {
        targetId: act.id,
        type: 'activity',
        title: act.title,
        subtitle: act.location_name || act.hobby?.name || null,
        imageUrl: act.photo_url || getHobbyImageUrl(act.hobby?.name, act.title),
      });
      navigation.navigate('ActivityDetail', { activityId: act.id, activity: act });
    },
    [navigation, user?.id]
  );

  const handleSwitchViewMode = useCallback(
    (nextMode: 'list' | 'map') => {
      setViewMode(nextMode);
      if (nextMode === 'list' && selectedMapActivity) {
        setHighlightedActivityId(selectedMapActivity.id);
        const idx = activeItems.findIndex((a) => a.id === selectedMapActivity.id);
        if (idx >= 0) {
          if (idx >= pageCounts[activeTab]) {
            setPageCounts((prev) => ({ ...prev, [activeTab]: idx + PAGE_SIZE }));
          }
          requestAnimationFrame(() => {
            listRef.current?.scrollToIndex({ index: idx, animated: true, viewPosition: 0.25 });
          });
        }
      }
    },
    [selectedMapActivity, activeItems, pageCounts, activeTab]
  );

  const activeFilterCount = useMemo(() => {
    let c = filters.categories.length + filters.dateChips.length + filters.skillLevels.length + filters.groupSizes.length + filters.participationTypes.length;
    if (filters.maxDistanceKm != null) c += 1;
    if (filters.price !== 'all') c += 1;
    if (filters.availability !== 'all') c += 1;
    return c;
  }, [filters]);

  const activeFilterPills = useMemo(() => {
    const pills: { id: string; label: string; onRemove: () => void }[] = [];
    for (const cat of filters.categories) {
      pills.push({ id: `cat_${cat}`, label: cat, onRemove: () => handleToggleCategory(cat) });
    }
    for (const d of filters.dateChips) {
      pills.push({
        id: `date_${d}`,
        label: d.replace('_', ' '),
        onRemove: () => handleToggleDateChip(d),
      });
    }
    if (filters.maxDistanceKm != null) {
      pills.push({
        id: 'dist',
        label: `≤ ${filters.maxDistanceKm} km`,
        onRemove: () => setFilters((p) => ({ ...p, maxDistanceKm: null, strictDistance: false })),
      });
    }
    return pills;
  }, [filters, handleToggleCategory, handleToggleDateChip]);

  const mapStyle = glass.isDark
    ? MAP_PROVIDERS.OPEN_FREE_MAP_DARK
    : MAP_PROVIDERS.OPEN_FREE_MAP_LIBERTY;

  const bottomSwitcherOffset = getBottomScrollPadding(insets.bottom) - 12;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: glass.canvasBg }]} edges={['top']}>
      <StatusBar barStyle={glass.statusBarStyle} />

      {/* ── Page Header ── */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={22} color={glass.textPrimary} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: glass.textPrimary }]}>Activities</Text>
          <TouchableOpacity
            onPress={() => setIsLocationModalOpen(true)}
            style={styles.locationBtn}
            activeOpacity={0.75}
          >
            <Ionicons name="location-outline" size={13} color={glass.textSecondary} />
            <Text style={[styles.locationBtnText, { color: glass.textSecondary }]} numberOfLines={1}>
              {currentLocation.areaName}
            </Text>
            <Ionicons name="chevron-down" size={12} color={glass.textMuted} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={() => setIsFilterSheetOpen(true)}
          style={[styles.filterIconBtn, { borderColor: glass.pillBorder, backgroundColor: glass.pillTint }]}
          accessibilityLabel="Open advanced filters"
        >
          <Ionicons name="options-outline" size={19} color={glass.textPrimary} />
          {activeFilterCount > 0 && (
            <View style={[styles.filterBadge, { backgroundColor: glass.controlActiveBg }]}>
              <Text style={[styles.filterBadgeText, { color: glass.controlActiveText }]}>
                {activeFilterCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* ── Universal Search Bar Trigger ── */}
      <View style={styles.searchTriggerRow}>
        <GlassSurface
          level="control"
          borderRadius={14}
          onPress={() => setIsSearchOpen(true)}
          style={styles.searchTrigger}
          contentStyle={styles.searchTriggerInner}
        >
          <Ionicons name="search-outline" size={17} color={glass.textMuted} />
          <Text style={[styles.searchPlaceholder, { color: glass.textMuted }]}>
            Search activities, venues, hobbies...
          </Text>
        </GlassSurface>
      </View>

      {/* ── Sticky / Collapsible Category & Filter Toolbar ── */}
      {isToolbarCollapsed ? (
        activeFilterPills.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.stickyCollapsedRow}
            style={[styles.stickyBar, { borderBottomColor: glass.divider }]}
          >
            {activeFilterPills.map((pill) => (
              <TouchableOpacity
                key={pill.id}
                onPress={pill.onRemove}
                style={[styles.activePill, { backgroundColor: glass.controlActiveBg }]}
              >
                <Text style={[styles.activePillText, { color: glass.controlActiveText }]}>
                  {pill.label}
                </Text>
                <Ionicons name="close" size={12} color={glass.controlActiveText} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null
      ) : (
        <View>
          {/* Horizontally Scrolling Multi-Select Categories */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryRow}
          >
            <TouchableOpacity
              onPress={() => handleToggleCategory(null)}
              style={[
                styles.catChip,
                {
                  backgroundColor:
                    filters.categories.length === 0 ? glass.controlActiveBg : glass.pillTint,
                  borderColor: glass.pillBorder,
                },
              ]}
            >
              <Text
                style={[
                  styles.catChipText,
                  {
                    color:
                      filters.categories.length === 0
                        ? glass.controlActiveText
                        : glass.textPrimary,
                  },
                ]}
              >
                All
              </Text>
            </TouchableOpacity>

            {categories.map((cat) => {
              const active = filters.categories.includes(cat);
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => handleToggleCategory(cat)}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: active ? glass.controlActiveBg : glass.pillTint,
                      borderColor: glass.pillBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      { color: active ? glass.controlActiveText : glass.textPrimary },
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* ── Discovery Tabs: Nearby | Recommended | Coming Up ── */}
      <View style={[styles.tabsBar, { borderBottomColor: glass.divider }]}>
        {[
          { key: 'nearby' as ActivitiesTab, label: 'Nearby' },
          { key: 'recommended' as ActivitiesTab, label: 'Recommended' },
          { key: 'coming_up' as ActivitiesTab, label: 'Coming Up' },
        ].map((tab) => {
          const active = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => handleSwitchTab(tab.key)}
              style={[
                styles.tabBtn,
                active && { borderBottomColor: glass.textPrimary, borderBottomWidth: 2 },
              ]}
            >
              <Text
                style={[
                  styles.tabBtnText,
                  { color: active ? glass.textPrimary : glass.textMuted },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ── LIST VIEW ── */}
      {viewMode === 'list' ? (
        <FlatList
          ref={listRef}
          data={isLoading ? [] : paginatedItems}
          keyExtractor={(item) => item.id}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: getBottomScrollPadding(insets.bottom) + 56 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => void loadData('refresh')}
              tintColor={glass.textPrimary}
            />
          }
          ListHeaderComponent={
            <View style={styles.tabSubControls}>
              {/* Nearby: Sort + Multi-select Date Chips + Distance Expansion Banner */}
              {activeTab === 'nearby' && (
                <>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.subChipRow}
                  >
                    {SORT_OPTIONS.map((opt) => {
                      const active = sortBy === opt.key;
                      return (
                        <TouchableOpacity
                          key={opt.key}
                          onPress={() => setSortBy(opt.key)}
                          style={[
                            styles.subChip,
                            {
                              backgroundColor: active ? glass.controlActiveBg : glass.pillTint,
                              borderColor: glass.pillBorder,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.subChipText,
                              { color: active ? glass.controlActiveText : glass.textSecondary },
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.subChipRow}
                  >
                    <TouchableOpacity
                      onPress={() => handleToggleDateChip(null)}
                      style={[
                        styles.subChip,
                        {
                          backgroundColor:
                            filters.dateChips.length === 0
                              ? glass.controlActiveBg
                              : glass.pillTint,
                          borderColor: glass.pillBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.subChipText,
                          {
                            color:
                              filters.dateChips.length === 0
                                ? glass.controlActiveText
                                : glass.textSecondary,
                          },
                        ]}
                      >
                        Any date
                      </Text>
                    </TouchableOpacity>
                    {NEARBY_DATE_CHIPS.map((d) => {
                      const active = filters.dateChips.includes(d.key);
                      return (
                        <TouchableOpacity
                          key={d.key}
                          onPress={() => handleToggleDateChip(d.key)}
                          style={[
                            styles.subChip,
                            {
                              backgroundColor: active ? glass.controlActiveBg : glass.pillTint,
                              borderColor: glass.pillBorder,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.subChipText,
                              { color: active ? glass.controlActiveText : glass.textSecondary },
                            ]}
                          >
                            {d.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  {nearbyComputed.wasExpanded && nearbyComputed.effectiveRadiusKm != null && (
                    <GlassSurface level="secondary" borderRadius={12} contentStyle={styles.expansionBanner}>
                      <Ionicons name="expand-outline" size={15} color={glass.textSecondary} />
                      <Text style={[styles.expansionText, { color: glass.textSecondary }]}>
                        Expanded to {nearbyComputed.effectiveRadiusKm} km to show more nearby activities
                      </Text>
                    </GlassSurface>
                  )}
                </>
              )}

              {/* Coming Up: Chronological Date Filters */}
              {activeTab === 'coming_up' && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.subChipRow}
                >
                  <TouchableOpacity
                    onPress={() => handleToggleDateChip(null)}
                    style={[
                      styles.subChip,
                      {
                        backgroundColor:
                          filters.dateChips.length === 0
                            ? glass.controlActiveBg
                            : glass.pillTint,
                        borderColor: glass.pillBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.subChipText,
                        {
                          color:
                            filters.dateChips.length === 0
                              ? glass.controlActiveText
                              : glass.textSecondary,
                        },
                      ]}
                    >
                      All upcoming
                    </Text>
                  </TouchableOpacity>
                  {COMING_UP_DATE_CHIPS.map((d) => {
                    const active = filters.dateChips.includes(d.key);
                    return (
                      <TouchableOpacity
                        key={d.key}
                        onPress={() => handleToggleDateChip(d.key)}
                        style={[
                          styles.subChip,
                          {
                            backgroundColor: active ? glass.controlActiveBg : glass.pillTint,
                            borderColor: glass.pillBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.subChipText,
                            { color: active ? glass.controlActiveText : glass.textSecondary },
                          ]}
                        >
                          {d.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          }
          renderItem={({ item }) => (
            <EditorialActivityCard
              activity={item}
              isSaved={savedIds.has(item.id)}
              isHighlighted={highlightedActivityId === item.id}
              showFeedbackControls={activeTab === 'recommended'}
              onPress={handleOpenActivity}
              onToggleSave={(act) => void handleToggleSave(act)}
              onNotInterested={
                activeTab === 'recommended'
                  ? (act) => void SearchService.markNotInterested(user?.id || 'anon', act.id)
                  : undefined
              }
              onMoreLikeThis={
                activeTab === 'recommended'
                  ? (act) =>
                      void SearchService.markMoreLikeThis(
                        user?.id || 'anon',
                        act.id,
                        act.hobby?.name
                      )
                  : undefined
              }
            />
          )}
          ListEmptyComponent={
            isLoading ? (
              <View style={styles.skeletonStack}>
                {[1, 2, 3].map((k) => (
                  <GlassSurface key={k} level="secondary" borderRadius={18} style={styles.skeletonCard} />
                ))}
              </View>
            ) : errorMsg ? (
              <GlassSurface level="secondary" borderRadius={18} contentStyle={styles.emptyCard}>
                <Ionicons name="alert-circle-outline" size={26} color={glass.textSecondary} />
                <Text style={[styles.emptyTitle, { color: glass.textPrimary }]}>
                  Could not load activities
                </Text>
                <Text style={[styles.emptySubtitle, { color: glass.textSecondary }]}>
                  {errorMsg}
                </Text>
                <TouchableOpacity
                  onPress={() => void loadData('initial')}
                  style={[styles.retryBtn, { backgroundColor: glass.controlActiveBg }]}
                >
                  <Text style={[styles.retryBtnText, { color: glass.controlActiveText }]}>
                    Retry
                  </Text>
                </TouchableOpacity>
              </GlassSurface>
            ) : (
              <GlassSurface level="secondary" borderRadius={18} contentStyle={styles.emptyCard}>
                <Ionicons name="compass-outline" size={26} color={glass.textSecondary} />
                <Text style={[styles.emptyTitle, { color: glass.textPrimary }]}>
                  No matching activities
                </Text>
                <Text style={[styles.emptySubtitle, { color: glass.textSecondary }]}>
                  Try broadening your date, category, or distance filters.
                </Text>
                {activeFilterCount > 0 && (
                  <TouchableOpacity
                    onPress={() => setFilters(DEFAULT_ACTIVITY_FILTERS)}
                    style={[styles.retryBtn, { backgroundColor: glass.controlActiveBg }]}
                  >
                    <Text style={[styles.retryBtnText, { color: glass.controlActiveText }]}>
                      Reset Filters
                    </Text>
                  </TouchableOpacity>
                )}
              </GlassSurface>
            )
          }
          ListFooterComponent={
            pageCounts[activeTab] < activeItems.length ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={glass.textSecondary} />
              </View>
            ) : null
          }
        />
      ) : (
        /* ── MAP VIEW ── */
        <View style={styles.mapContainer}>
          <Map
            style={styles.mapContainer}
            mapStyle={mapStyle}
            onRegionDidChange={(e: any) => {
              const center = e?.nativeEvent?.center;
              const zoom = e?.nativeEvent?.zoom;
              if (Array.isArray(center) && center.length === 2) {
                setMapCenter([center[0], center[1]]);
              }
              if (typeof zoom === 'number') {
                setMapZoom(zoom);
              }
            }}
          >
            <Camera
              initialViewState={{
                center: mapCenter,
                zoom: mapZoom,
              }}
            />

            {mapMarkers.map((m) => {
              if (m.kind === 'cluster') {
                return (
                  <Marker
                    key={m.id}
                    id={m.id}
                    lngLat={[m.longitude, m.latitude]}
                    onPress={() => setMapZoom((z) => Math.min(16, z + 2))}
                  >
                    <View style={[styles.clusterPin, { backgroundColor: glass.controlActiveBg }]}>
                      <Text style={[styles.clusterPinText, { color: glass.controlActiveText }]}>
                        {m.count}
                      </Text>
                    </View>
                  </Marker>
                );
              }

              const act =
                m.kind === 'single'
                  ? m.activity.rawItem
                  : m.venue.activities[0]?.rawItem;
              if (!act) return null;
              return (
                <Marker
                  key={m.id}
                  id={m.id}
                  lngLat={[m.longitude, m.latitude]}
                  onPress={() => setSelectedMapActivity(act)}
                >
                  <EventPhotoMarker
                    kind={m.kind === 'venue' ? 'venue' : 'activity'}
                    photoUrl={act.photo_url || getHobbyImageUrl(act.hobby?.name, act.title)}
                    isSelected={selectedMapActivity?.id === act.id}
                    count={m.kind === 'venue' ? m.venue.activities.length : undefined}
                  />
                </Marker>
              );
            })}
          </Map>

          {/* Compact Map Bottom Preview */}
          {selectedMapActivity && (
            <GlassSurface
              level="primary"
              borderRadius={18}
              style={[styles.mapPreviewCard, { bottom: bottomSwitcherOffset + 56 }]}
              contentStyle={styles.mapPreviewInner}
            >
              <Image
                source={{
                  uri:
                    selectedMapActivity.photo_url ||
                    getHobbyImageUrl(selectedMapActivity.hobby?.name, selectedMapActivity.title),
                }}
                style={[styles.mapPreviewImg, { backgroundColor: glass.mediaPlaceholderBg }]}
                resizeMode="cover"
              />
              <View style={styles.mapPreviewBody}>
                <Text style={[styles.mapPreviewTitle, { color: glass.textPrimary }]} numberOfLines={1}>
                  {selectedMapActivity.title}
                </Text>
                <Text style={[styles.mapPreviewMeta, { color: glass.textSecondary }]} numberOfLines={1}>
                  {formatActivitySchedule(selectedMapActivity.scheduled_at, { includeTime: true })}
                </Text>
                <Text style={[styles.mapPreviewMeta, { color: glass.textMuted }]} numberOfLines={1}>
                  {selectedMapActivity.location_name} ·{' '}
                  {resolveActivityDiscoveryStatus(selectedMapActivity).spotsRemaining ?? 'Open'} spots
                </Text>
                <View style={styles.mapPreviewActions}>
                  <TouchableOpacity
                    onPress={() => handleOpenActivity(selectedMapActivity)}
                    style={[styles.mapViewBtn, { backgroundColor: glass.controlActiveBg }]}
                  >
                    <Text style={[styles.mapViewBtnText, { color: glass.controlActiveText }]}>
                      View Details
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => void handleToggleSave(selectedMapActivity)}
                    style={[styles.mapSaveBtn, { borderColor: glass.pillBorder }]}
                  >
                    <Ionicons
                      name={savedIds.has(selectedMapActivity.id) ? 'bookmark' : 'bookmark-outline'}
                      size={16}
                      color={glass.textPrimary}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            </GlassSurface>
          )}
        </View>
      )}

      {/* ── Floating Bottom-Right List / Map Switcher ── */}
      <GlassSurface
        level="control"
        borderRadius={999}
        onPress={() => handleSwitchViewMode(viewMode === 'list' ? 'map' : 'list')}
        style={[styles.viewSwitcher, { bottom: bottomSwitcherOffset }]}
        contentStyle={styles.viewSwitcherInner}
        accessibilityLabel={viewMode === 'list' ? 'Switch to map view' : 'Switch to list view'}
      >
        <Ionicons
          name={viewMode === 'list' ? 'map-outline' : 'list-outline'}
          size={17}
          color={glass.textPrimary}
        />
        <Text style={[styles.viewSwitcherText, { color: glass.textPrimary }]}>
          {viewMode === 'list' ? 'Map' : 'List'}
        </Text>
      </GlassSurface>

      {/* ── Modals ── */}
      <DiscoverFilterSheet
        visible={isFilterSheetOpen}
        filters={filters}
        categories={categories}
        activities={allActivities}
        selectedCity={currentLocation.areaName}
        onApply={(next) => setFilters(next)}
        onClose={() => setIsFilterSheetOpen(false)}
        onOpenLocation={() => setIsLocationModalOpen(true)}
      />

      <LocationSelectionModal
        visible={isLocationModalOpen}
        currentUserId={user?.id}
        currentLocation={currentLocation}
        onClose={() => setIsLocationModalOpen(false)}
        onConfirmLocation={(loc) => {
          setCurrentLocation(loc);
          setMapCenter([loc.longitude, loc.latitude]);
          void loadData('refresh', loc);
        }}
      />

      <UniversalSearchModal
        visible={isSearchOpen}
        currentUserId={user?.id}
        initialTab="activities"
        onClose={() => setIsSearchOpen(false)}
        onSelectActivity={handleOpenActivity}
        onSelectCommunity={(comm) =>
          navigation.navigate('CommunityDetail', { communityId: comm.id })
        }
        onSelectPerson={(person) =>
          navigation.navigate('PersonProfile', { userId: person.profile.id, match: person })
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontFamily: FontFamily.bold, fontSize: 18, letterSpacing: -0.3 },
  locationBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  locationBtnText: { fontFamily: FontFamily.medium, fontSize: 12.5, maxWidth: 160 },
  filterIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeText: { fontFamily: FontFamily.bold, fontSize: 10 },
  searchTriggerRow: { paddingHorizontal: 16, paddingBottom: 10 },
  searchTrigger: { height: 42 },
  searchTriggerInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  searchPlaceholder: { fontFamily: FontFamily.regular, fontSize: 14 },
  categoryRow: { paddingHorizontal: 16, paddingBottom: 10, gap: 8 },
  catChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  catChipText: { fontFamily: FontFamily.semiBold, fontSize: 13 },
  stickyBar: { borderBottomWidth: StyleSheet.hairlineWidth },
  stickyCollapsedRow: { paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  activePillText: { fontFamily: FontFamily.semiBold, fontSize: 12 },
  tabsBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
  },
  tabBtnText: { fontFamily: FontFamily.bold, fontSize: 13.5 },
  listContent: { paddingHorizontal: 16, paddingTop: 12 },
  tabSubControls: { gap: 10, marginBottom: 14 },
  subChipRow: { gap: 8 },
  subChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  subChipText: { fontFamily: FontFamily.semiBold, fontSize: 12.5 },
  expansionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  expansionText: { fontFamily: FontFamily.medium, fontSize: 12.5, flex: 1 },
  skeletonStack: { gap: 16 },
  skeletonCard: { height: 280 },
  emptyCard: { padding: 28, alignItems: 'center', gap: 8, marginTop: 16 },
  emptyTitle: { fontFamily: FontFamily.bold, fontSize: 16 },
  emptySubtitle: { fontFamily: FontFamily.regular, fontSize: 13.5, textAlign: 'center', lineHeight: 19 },
  retryBtn: { marginTop: 10, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  retryBtnText: { fontFamily: FontFamily.bold, fontSize: 13.5 },
  footerLoader: { paddingVertical: 20, alignItems: 'center' },
  mapContainer: { flex: 1 },
  clusterPin: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.6)',
  },
  clusterPinText: { fontFamily: FontFamily.bold, fontSize: 13 },
  mapPreviewCard: {
    position: 'absolute',
    left: 16,
    right: 16,
  },
  mapPreviewInner: {
    flexDirection: 'row',
    padding: 12,
    gap: 12,
    alignItems: 'center',
  },
  mapPreviewImg: { width: 82, height: 82, borderRadius: 12 },
  mapPreviewBody: { flex: 1, gap: 3 },
  mapPreviewTitle: { fontFamily: FontFamily.bold, fontSize: 15 },
  mapPreviewMeta: { fontFamily: FontFamily.regular, fontSize: 12.5 },
  mapPreviewActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  mapViewBtn: {
    flex: 1,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapViewBtnText: { fontFamily: FontFamily.bold, fontSize: 12.5 },
  mapSaveBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewSwitcher: {
    position: 'absolute',
    right: 16,
    zIndex: 40,
  },
  viewSwitcherInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 11,
    gap: 7,
  },
  viewSwitcherText: { fontFamily: FontFamily.bold, fontSize: 13.5 },
});

export default NearbyActivitiesScreen;
