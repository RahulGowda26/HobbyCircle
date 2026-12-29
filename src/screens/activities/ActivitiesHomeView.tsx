// src/screens/activities/ActivitiesHomeView.tsx
// Complete Activities Home Screen matching Screen 1 in the locked design reference (media_1793508159096_1de95198.jpg)
// Features:
// 1. Header with FORAY branding, notification icon with dot, profile avatar, "Activities" title and supporting text.
// 2. Large photographic Featured Activity carousel with ⭐ Featured badge, activity name, subtitle, circular arrow button, and pagination dots.
// 3. "Browse by Category" section with See All link and 8 compact category tiles (Outdoor, Sports, Fitness, Wellness, Creative, Learn, Indoor, More).
// 4. "Nearby Activities" section with See All link and compact photographic activity cards with N going badge, title, location, date/time, and chevron.

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../types/navigation';
import { useAuth } from '../../hooks/useAuth';
import { ActivityService } from '../../services/activity.service';
import type { ActivityWithDetails } from '../../types/database';
import { NotificationModal } from '../home/components/NotificationModal';
import { getAvatarImageUrl } from '../../constants/images';
import { useAppTheme } from '../../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const FEATURED_CARD_WIDTH = SCREEN_WIDTH - 32;

export interface CategoryTileItem {
  id: string;
  name: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const CATEGORY_TILES: CategoryTileItem[] = [
  { id: 'Outdoor', name: 'Outdoor', icon: 'trail-sign-outline' },
  { id: 'Sports', name: 'Sports', icon: 'football-outline' },
  { id: 'Fitness', name: 'Fitness', icon: 'barbell-outline' },
  { id: 'Wellness', name: 'Wellness', icon: 'flower-outline' },
  { id: 'Creative', name: 'Creative', icon: 'color-palette-outline' },
  { id: 'Learn', name: 'Learn', icon: 'school-outline' },
  { id: 'Indoor', name: 'Indoor', icon: 'game-controller-outline' },
  { id: 'More', name: 'More', icon: 'grid-outline' },
];

const FEATURED_ITEMS = [
  {
    id: 'feat-football',
    activityId: 'act-football-meet-001',
    title: 'Football',
    subtitle: 'Matches • Training • Meetups',
    imageUrl: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80',
    category: 'Sports',
  },
  {
    id: 'feat-badminton',
    activityId: 'act-badminton-meet-002',
    title: 'Badminton',
    subtitle: 'Doubles • Rallies • Tournaments',
    imageUrl: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1200&q=80',
    category: 'Sports',
  },
  {
    id: 'feat-hiking',
    activityId: 'act-sunset-hike-003',
    title: 'Hiking',
    subtitle: 'Treks • Nature Trails • Sunsets',
    imageUrl: 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=1200&q=80',
    category: 'Outdoor',
  },
];

interface ActivitiesHomeViewProps {
  userCity?: string;
  onBackToDiscover?: () => void;
  onOpenActivityDetail?: (act: ActivityWithDetails) => void;
  onOpenCategories?: (categoryName?: string) => void;
  onOpenNearby?: () => void;
  onOpenCreateModal?: () => void;
  onOpenLocationModal?: () => void;
}

export const ActivitiesHomeView = React.memo(function ActivitiesHomeView({
  userCity = 'Bengaluru',
  onBackToDiscover,
  onOpenActivityDetail,
  onOpenCategories,
  onOpenNearby,
  onOpenCreateModal,
}: ActivitiesHomeViewProps) {
  const { colors, isDark } = useAppTheme();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { user } = useAuth();

  const [activities, setActivities] = useState<ActivityWithDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeFeaturedIndex, setActiveFeaturedIndex] = useState(0);
  const [isNotificationModalVisible, setIsNotificationModalVisible] = useState(false);

  // Load activities from real service
  const loadActivities = useCallback(async (isRefresh = false) => {
    if (!user?.id) return;
    if (isRefresh) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const data = await ActivityService.getActivities(user.id);
      setActivities(data || []);
    } catch (err: any) {
      console.warn('[ActivitiesHomeView] load error:', err?.message);
      setActivities([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  const handleOpenDetail = (act: ActivityWithDetails) => {
    if (onOpenActivityDetail) {
      onOpenActivityDetail(act);
    } else {
      navigation.navigate('ActivityDetail', {
        activityId: act.id,
        activity: act,
      });
    }
  };

  const handleOpenCategory = (catName?: string) => {
    if (onOpenCategories) {
      onOpenCategories(catName);
    } else {
      navigation.navigate('ActivityCategories', catName ? { selectedCategory: catName } : undefined);
    }
  };

  const handleOpenFeatured = (featuredItem: typeof FEATURED_ITEMS[0]) => {
    navigation.navigate('ActivityEvents', {
      hobbyName: featuredItem.title,
      category: featuredItem.category,
      imageUrl: featuredItem.imageUrl,
    });
  };

  const userAvatar = user?.user_metadata?.avatar_url || getAvatarImageUrl(user?.id);

  // Nearby activities: all activities sorted by proximity or scheduled time
  const nearbyActivities = useMemo(() => {
    return activities.slice(0, 5);
  }, [activities]);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* 1. Header with FORAY Branding, Notification, Profile Avatar */}
      <View style={[styles.topHeader, { borderBottomColor: colors.borderSubtle }]}>
        <View style={styles.brandContainer}>
          {onBackToDiscover && (
            <TouchableOpacity
              style={{ marginRight: 10, padding: 4 }}
              onPress={onBackToDiscover}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Back to Discover"
            >
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          )}
          <Text style={[styles.forayBrand, { color: colors.textPrimary }]}>FORAY</Text>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={[styles.headerIconButton, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
            onPress={() => setIsNotificationModalVisible(true)}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={21} color={colors.textPrimary} />
            <View style={[styles.notificationDot, { backgroundColor: colors.accent }]} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.avatarButton, { borderColor: colors.borderSubtle }]}
            onPress={() => navigation.navigate('PersonProfile', { userId: user?.id || '' })}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Profile"
          >
            <Image source={{ uri: userAvatar }} style={styles.avatarImage} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={[styles.scroll, { backgroundColor: colors.bg }]}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadActivities(true)}
            tintColor={colors.accent}
          />
        }
      >
        {/* Main Title & Subtitle */}
        <View style={styles.titleSection}>
          <Text style={[styles.headingTitle, { color: colors.textPrimary }]}>Activities</Text>
          <Text style={[styles.headingSubtitle, { color: colors.textSecondary }]}>Explore, plan and join activities around you.</Text>
        </View>

        {/* 2. Featured Activity Photographic Carousel Card */}
        <View style={styles.featuredContainer}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => {
              const idx = Math.round(e.nativeEvent.contentOffset.x / FEATURED_CARD_WIDTH);
              setActiveFeaturedIndex(idx);
            }}
            contentContainerStyle={styles.featuredScroll}
          >
            {FEATURED_ITEMS.map((feat) => (
              <TouchableOpacity
                key={feat.id}
                style={[styles.featuredCard, { width: FEATURED_CARD_WIDTH, backgroundColor: colors.surface }]}
                activeOpacity={0.9}
                onPress={() => handleOpenFeatured(feat)}
                accessibilityRole="button"
                accessibilityLabel={`Featured: ${feat.title}`}
              >
                <Image source={{ uri: feat.imageUrl }} style={styles.featuredImage} resizeMode="cover" />

                {/* Top-left ⭐ Featured badge */}
                <View style={[styles.featuredBadge, { backgroundColor: colors.accent }]}>
                  <Ionicons name="star" size={11} color={isDark ? '#050505' : '#FFFFFF'} style={styles.starIcon} />
                  <Text style={[styles.featuredBadgeText, { color: isDark ? '#050505' : '#FFFFFF' }]}>Featured</Text>
                </View>

                {/* Bottom Overlay with title, subtitle, and circular arrow */}
                <LinearGradient
                  colors={['transparent', 'rgba(5, 5, 5, 0.45)', 'rgba(5, 5, 5, 0.92)', isDark ? '#050505' : 'rgba(0,0,0,0.85)']}
                  locations={[0, 0.35, 0.75, 1]}
                  style={styles.featuredOverlay}
                >
                  <View style={styles.featuredTextCol}>
                    <Text style={styles.featuredTitle}>{feat.title}</Text>
                    <Text style={styles.featuredSubtitle}>{feat.subtitle}</Text>
                  </View>

                  <View style={styles.featuredArrowBtn}>
                    <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                  </View>
                </LinearGradient>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Pagination Indicators */}
          <View style={styles.paginationRow}>
            {FEATURED_ITEMS.map((_, idx) => (
              <View
                key={idx}
                style={[
                  styles.paginationDot,
                  { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.15)' },
                  activeFeaturedIndex === idx && [styles.paginationDotActive, { backgroundColor: colors.accent }],
                ]}
              />
            ))}
          </View>
        </View>

        {/* 3. Browse by Category Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>Browse by Category</Text>
          <TouchableOpacity
            onPress={() => handleOpenCategory()}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={[styles.seeAllLink, { color: colors.accent }]}>See All &gt;</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.categoryGrid}>
          {CATEGORY_TILES.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[styles.categoryTile, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
              activeOpacity={0.8}
              onPress={() => handleOpenCategory(cat.name === 'More' ? undefined : cat.name)}
              accessibilityRole="button"
              accessibilityLabel={`Category: ${cat.name}`}
            >
              <Ionicons name={cat.icon} size={22} color={colors.textPrimary} style={styles.categoryIcon} />
              <Text style={[styles.categoryLabel, { color: colors.textPrimary }]}>{cat.name}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* 4. Nearby Activities Section */}
        <View style={[styles.sectionHeaderRow, { marginTop: 26 }]}>
          <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>Nearby Activities</Text>
          <TouchableOpacity
            onPress={() => handleOpenCategory()}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={[styles.seeAllLink, { color: colors.accent }]}>See All &gt;</Text>
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading nearby activities...</Text>
          </View>
        ) : nearbyActivities.length === 0 ? (
          <View style={[styles.emptyNearbyBox, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
            <Ionicons name="calendar-outline" size={32} color={colors.textMuted} style={{ marginBottom: 8 }} />
            <Text style={[styles.emptyNearbyTitle, { color: colors.textPrimary }]}>No activities scheduled nearby</Text>
            <Text style={[styles.emptyNearbySubtitle, { color: colors.textSecondary }]}>
              Be the first to organize a meetup or plan in your area!
            </Text>
            <TouchableOpacity
              style={[styles.emptyCreateBtn, { backgroundColor: colors.accent }]}
              onPress={() => (onOpenCreateModal ? onOpenCreateModal() : navigation.navigate('CreateTab' as any))}
              activeOpacity={0.85}
            >
              <Ionicons name="add" size={16} color={isDark ? '#050505' : '#FFFFFF'} style={{ marginRight: 5 }} />
              <Text style={[styles.emptyCreateBtnText, { color: isDark ? '#050505' : '#FFFFFF' }]}>Create an Activity</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.nearbyList}>
            {nearbyActivities.map((act) => {
              const coverImg =
                act.photo_url ||
                'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=600&q=80';
              const goingCount = (act.accepted_participants?.length || 0) + 1; // including host

              // Format date/time
              const dateStr = act.scheduled_at
                ? new Date(act.scheduled_at).toLocaleDateString(undefined, {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                  })
                : 'Upcoming';
              const timeStr = act.scheduled_at
                ? new Date(act.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : '5:00 PM';

              return (
                <TouchableOpacity
                  key={act.id}
                  style={[styles.nearbyCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
                  activeOpacity={0.8}
                  onPress={() => handleOpenDetail(act)}
                  accessibilityRole="button"
                  accessibilityLabel={`${act.title}, ${act.location_name}`}
                >
                  {/* Left: Thumbnail with N going badge */}
                  <View style={styles.nearbyImageWrap}>
                    <Image source={{ uri: coverImg }} style={styles.nearbyImage} resizeMode="cover" />
                    <View style={[styles.goingBadge, { backgroundColor: colors.accent }]}>
                      <Text style={[styles.goingBadgeText, { color: isDark ? '#050505' : '#FFFFFF' }]}>{goingCount} going</Text>
                    </View>
                  </View>

                  {/* Middle: Details */}
                  <View style={styles.nearbyDetails}>
                    <Text style={[styles.nearbyTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                      {act.title}
                    </Text>

                    <View style={styles.metaRow}>
                      <Ionicons name="location-sharp" size={12} color={colors.textSecondary} style={styles.metaIcon} />
                      <Text style={[styles.metaText, { color: colors.textSecondary }]} numberOfLines={1}>
                        {act.location_name}
                      </Text>
                    </View>

                    <View style={styles.metaRow}>
                      <Ionicons name="calendar-outline" size={12} color={colors.textSecondary} style={styles.metaIcon} />
                      <Text style={[styles.metaText, { color: colors.textSecondary }]} numberOfLines={1}>
                        {dateStr} • {timeStr}
                      </Text>
                    </View>
                  </View>

                  {/* Right: Chevron */}
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} style={styles.nearbyChevron} />
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Notification Modal */}
      <NotificationModal
        visible={isNotificationModalVisible}
        userId={user?.id || ''}
        onClose={() => setIsNotificationModalVisible(false)}
        onOpenActivity={(activityId) => {
          setIsNotificationModalVisible(false);
          navigation.navigate('ActivityDetail', { activityId });
        }}
        onOpenProfile={(targetUserId) => {
          setIsNotificationModalVisible(false);
          navigation.navigate('PersonProfile', { userId: targetUserId });
        }}
        onOpenCommunity={(communityId) => {
          setIsNotificationModalVisible(false);
          navigation.navigate('CommunityDetail', { communityId });
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  forayBrand: {
    fontSize: 21,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0C111A',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  notificationDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#A6BB58',
  },
  avatarButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#0C111A',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 40,
  },
  titleSection: {
    marginBottom: 16,
  },
  headingTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  headingSubtitle: {
    fontSize: 13.5,
    color: '#8E8E93',
    fontWeight: '400',
  },
  featuredContainer: {
    marginBottom: 24,
  },
  featuredScroll: {
    paddingVertical: 2,
  },
  featuredCard: {
    height: 200,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#0C111A',
    position: 'relative',
  },
  featuredImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  featuredBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#A6BB58',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
  starIcon: {
    marginRight: 1,
  },
  featuredBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#050505',
    letterSpacing: 0.2,
  },
  featuredOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '65%',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  featuredTextCol: {
    flex: 1,
    marginRight: 12,
  },
  featuredTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  featuredSubtitle: {
    fontSize: 12.5,
    color: '#C0C5CC',
    fontWeight: '500',
  },
  featuredArrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    gap: 6,
  },
  paginationDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  paginationDotActive: {
    width: 18,
    backgroundColor: '#A6BB58',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  seeAllLink: {
    fontSize: 13,
    fontWeight: '600',
    color: '#A6BB58',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  categoryTile: {
    width: (SCREEN_WIDTH - 32 - 30) / 4,
    height: 74,
    backgroundColor: '#0C111A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  categoryIcon: {
    marginBottom: 5,
  },
  categoryLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  nearbyList: {
    gap: 10,
  },
  nearbyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 10,
  },
  nearbyImageWrap: {
    width: 90,
    height: 76,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#101722',
  },
  nearbyImage: {
    width: '100%',
    height: '100%',
  },
  goingBadge: {
    position: 'absolute',
    bottom: 5,
    left: 5,
    backgroundColor: '#A6BB58',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  goingBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#050505',
  },
  nearbyDetails: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center',
    gap: 3,
  },
  nearbyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
    marginBottom: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaIcon: {
    marginRight: 4,
  },
  metaText: {
    fontSize: 12,
    color: '#9299A3',
  },
  nearbyChevron: {
    marginLeft: 4,
    marginRight: 2,
  },
  loadingBox: {
    paddingVertical: 30,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: '#9299A3',
  },
  emptyNearbyBox: {
    paddingVertical: 32,
    alignItems: 'center',
    paddingHorizontal: 20,
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  emptyNearbyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
    textAlign: 'center',
  },
  emptyNearbySubtitle: {
    fontSize: 12.5,
    color: '#9299A3',
    textAlign: 'center',
    lineHeight: 17,
    marginBottom: 14,
  },
  emptyCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#A6BB58',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  emptyCreateBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#050505',
  },
});
