// src/screens/activities/ActivityEventsScreen.tsx
// Dedicated Activity-Specific Discovery Screen (Requirement 4)
// When a user selects a catalogue activity (e.g. Football, Badminton, Hiking):
// 1. Header: Back button, Activity name, Activity icon, search action. (NO FORAY logo)
// 2. Activity Summary Hero: Cover image, name, description, real plan count, "+ Create Activity" CTA
// 3. Filter pills: All, Nearby, Upcoming, Today, This Weekend, Beginner-Friendly, Intermediate+
// 4. Activities Happening: Real activity plans/events from Supabase (activities table) with organiser, venue, date/time, participants count, View Details/Join action
// 5. Empty state with "+ Create Activity" action if no events exist. NO mock or fabricated content.

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Dimensions,
  RefreshControl,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../types/navigation';
import { useAuth } from '../../hooks/useAuth';
import { ActivityService } from '../../services/activity.service';
import { ProfileService } from '../../services/profile.service';
import type { ActivityWithDetails, HobbyRow } from '../../types/database';
import { getAvatarImageUrl, getHobbyImageUrl } from '../../constants/images';
import { CreateActivityModal } from './CreateActivityModal';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type EventFilter = 'All' | 'Nearby' | 'Upcoming' | 'Today' | 'This Weekend' | 'Beginner' | 'Intermediate';

const FILTER_PILLS: { id: EventFilter; label: string }[] = [
  { id: 'All', label: 'All' },
  { id: 'Nearby', label: 'Nearby' },
  { id: 'Upcoming', label: 'Upcoming' },
  { id: 'Today', label: 'Today' },
  { id: 'This Weekend', label: 'This Weekend' },
  { id: 'Beginner', label: 'Beginner Friendly' },
  { id: 'Intermediate', label: 'Intermediate+' },
];

export function ActivityEventsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const route = useRoute<RouteProp<AppStackParamList, 'ActivityEvents'>>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const {
    hobbyId,
    hobbyName = 'Activity',
    category,
    icon = 'football-outline',
    imageUrl,
    description,
  } = route.params || {};

  const [activeFilter, setActiveFilter] = useState<EventFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchVisible, setIsSearchVisible] = useState(false);
  const [activities, setActivities] = useState<ActivityWithDetails[]>([]);
  const [availableHobbies, setAvailableHobbies] = useState<HobbyRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);

  // Fallback cover image
  const coverImage =
    imageUrl ||
    getHobbyImageUrl(hobbyName) ||
    'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80';

  // Activity description
  const heroDescription =
    description ||
    `Discover ${hobbyName.toLowerCase()} matches, training sessions and meetups happening in your area.`;

  // Load real activities for this specific hobby from Supabase
  const loadActivities = useCallback(async (isRefresh = false) => {
    if (!user?.id) return;
    if (isRefresh) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const data = await ActivityService.getActivities(user.id, hobbyId || hobbyName);
      setActivities(data || []);
    } catch (err: any) {
      console.warn('[ActivityEventsScreen] error loading activities:', err?.message);
      setActivities([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [user?.id, hobbyId, hobbyName]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  // Load active hobbies for CreateActivityModal
  useEffect(() => {
    ProfileService.getActiveHobbies()
      .then(setAvailableHobbies)
      .catch(() => {});
  }, []);

  // Filtered list based on activeFilter and searchQuery
  const filteredActivities = useMemo(() => {
    let list = [...activities];

    // Search query filter (title, location, creator name)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((act) => {
        const titleMatch = (act.title || '').toLowerCase().includes(q);
        const locMatch = (act.location_name || '').toLowerCase().includes(q);
        const hostMatch = `${act.creator?.first_name || ''} ${act.creator?.last_name || ''}`.toLowerCase().includes(q);
        return titleMatch || locMatch || hostMatch;
      });
    }

    // Filter pills
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const todayEnd = todayStart + 24 * 60 * 60 * 1000;

    // Upcoming weekend range (Fri 17:00 to Mon 04:00)
    const dayOfWeek = now.getDay();
    const daysUntilWeekend = (5 - dayOfWeek + 7) % 7;
    const weekendStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilWeekend, 17).getTime();
    const weekendEnd = weekendStart + 60 * 60 * 1000 * 60; // through Sunday night

    if (activeFilter === 'Upcoming') {
      list = list.filter((act) => new Date(act.scheduled_at).getTime() >= now.getTime());
    } else if (activeFilter === 'Today') {
      list = list.filter((act) => {
        const t = new Date(act.scheduled_at).getTime();
        return t >= todayStart && t < todayEnd;
      });
    } else if (activeFilter === 'This Weekend') {
      list = list.filter((act) => {
        const t = new Date(act.scheduled_at).getTime();
        return t >= weekendStart && t <= weekendEnd;
      });
    } else if (activeFilter === 'Nearby') {
      list.sort((a, b) => (a.distance_km ?? 999) - (b.distance_km ?? 999));
    } else if (activeFilter === 'Beginner') {
      list = list.filter((act) =>
        act.skill_level === 'all_levels' || act.skill_level === 'beginner' || act.skill_level === 'new_to_it'
      );
    } else if (activeFilter === 'Intermediate') {
      list = list.filter((act) =>
        act.skill_level === 'intermediate' || act.skill_level === 'advanced' || act.skill_level === 'expert'
      );
    }

    return list;
  }, [activities, searchQuery, activeFilter]);

  // Navigate to existing Plan Details screen
  const handleOpenPlan = (act: ActivityWithDetails) => {
    navigation.navigate('ActivityDetail', {
      activityId: act.id,
      activity: act,
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor="#050505" />

      {/* 1. Header (No FORAY logo, includes Back button, Activity Title & Icon, Search) */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <Ionicons name={(icon as any) || 'football-outline'} size={18} color="#A6BB58" style={styles.headerIcon} />
          <Text style={styles.headerTitle} numberOfLines={1}>
            {hobbyName}
          </Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.actionIconButton}
            onPress={() => setIsSearchVisible((prev) => !prev)}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Search"
          >
            <Ionicons name="search-outline" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Collapsible Search Input */}
      {isSearchVisible && (
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color="#8E8E93" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder={`Search ${hobbyName} by title, venue or host...`}
            placeholderTextColor="#8E8E93"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-circle" size={16} color="#8E8E93" />
            </TouchableOpacity>
          )}
        </View>
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 36 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadActivities(true)}
            tintColor="#A6BB58"
            colors={['#A6BB58']}
          />
        }
      >
        {/* 2. Activity Summary Hero Card */}
        <View style={styles.heroCard}>
          <Image source={{ uri: coverImage }} style={styles.heroImage} resizeMode="cover" />
          <LinearGradient
            colors={['rgba(5, 5, 5, 0.2)', 'rgba(5, 5, 5, 0.75)', '#050505']}
            locations={[0, 0.5, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.heroContent}>
            <View style={styles.badgeRow}>
              <View style={styles.categoryBadge}>
                <Text style={styles.categoryBadgeText}>{category || 'Activity'}</Text>
              </View>
              <View style={styles.planCountBadge}>
                <Text style={styles.planCountBadgeText}>
                  {activities.length} plan{activities.length !== 1 ? 's' : ''} available
                </Text>
              </View>
            </View>

            <Text style={styles.heroTitle}>{hobbyName}</Text>
            <Text style={styles.heroDescription} numberOfLines={2}>
              {heroDescription}
            </Text>

            <TouchableOpacity
              style={styles.createCtaButton}
              onPress={() => setIsCreateModalVisible(true)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`Create ${hobbyName} plan`}
            >
              <Ionicons name="add" size={17} color="#050505" style={{ marginRight: 6 }} />
              <Text style={styles.createCtaText}>Create {hobbyName} Plan</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 3. Horizontal Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterPillsRow}
        >
          {FILTER_PILLS.map((pill) => {
            const isActive = activeFilter === pill.id;
            return (
              <TouchableOpacity
                key={pill.id}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
                onPress={() => setActiveFilter(pill.id)}
                activeOpacity={0.8}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
              >
                <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                  {pill.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* 4. Section Title & Results Count */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionHeading}>
            {hobbyName} Activities ({filteredActivities.length})
          </Text>
        </View>

        {/* 5. Activities Happening List */}
        {isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color="#A6BB58" />
            <Text style={styles.loadingText}>Loading {hobbyName.toLowerCase()} activities...</Text>
          </View>
        ) : filteredActivities.length === 0 ? (
          /* Empty State: No Mock Data. Clean CTA to create first plan */
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="calendar-outline" size={36} color="#8E8E93" />
            </View>
            <Text style={styles.emptyTitle}>
              {searchQuery.trim()
                ? `No matching ${hobbyName.toLowerCase()} plans`
                : `No ${hobbyName.toLowerCase()} activities scheduled yet`}
            </Text>
            <Text style={styles.emptySubtitle}>
              {searchQuery.trim()
                ? 'Try adjusting your search query or switching filters.'
                : `Be the first to organize a ${hobbyName.toLowerCase()} match, training session, or meetup on FORAY!`}
            </Text>

            <TouchableOpacity
              style={styles.emptyCreateBtn}
              onPress={() => setIsCreateModalVisible(true)}
              activeOpacity={0.85}
            >
              <Ionicons name="add" size={18} color="#050505" style={{ marginRight: 6 }} />
              <Text style={styles.emptyCreateBtnText}>Create {hobbyName} Meetup</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.eventsList}>
            {filteredActivities.map((act) => {
              const organizerName =
                `${act.creator?.first_name || ''} ${act.creator?.last_name || ''}`.trim() || 'Host';
              const organizerAvatar =
                act.creator?.avatar_url || getAvatarImageUrl(organizerName);

              const dateObj = new Date(act.scheduled_at);
              const dateStr = dateObj.toLocaleDateString(undefined, {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
              });
              const timeStr = dateObj.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

              const goingCount = (act.accepted_participants?.length || 0) + 1; // including creator
              const maxParticipants = act.max_participants || 10;
              const isJoined = !!act.is_user_joined;

              const eventImage =
                act.photo_url ||
                getHobbyImageUrl(hobbyName, act.title) ||
                coverImage;

              return (
                <TouchableOpacity
                  key={act.id}
                  style={styles.eventCard}
                  activeOpacity={0.85}
                  onPress={() => handleOpenPlan(act)}
                  accessibilityRole="button"
                  accessibilityLabel={`${act.title}, at ${act.location_name}`}
                >
                  {/* Top Image Banner */}
                  <View style={styles.cardImageWrapper}>
                    <Image source={{ uri: eventImage }} style={styles.cardImage} resizeMode="cover" />
                    <LinearGradient
                      colors={['rgba(8, 9, 12, 0.1)', 'rgba(8, 9, 12, 0.85)']}
                      locations={[0.4, 1]}
                      style={StyleSheet.absoluteFill}
                    />

                    {/* Skill level badge */}
                    <View style={styles.skillBadge}>
                      <Text style={styles.skillBadgeText}>
                        {act.skill_level === 'all_levels'
                          ? 'All skill levels'
                          : act.skill_level === 'beginner'
                          ? 'Beginner friendly'
                          : 'Intermediate+'}
                      </Text>
                    </View>

                    {/* Distance badge if available */}
                    {act.distance_km != null && (
                      <View style={styles.distanceBadge}>
                        <Ionicons name="navigate-outline" size={11} color="#A6BB58" style={{ marginRight: 3 }} />
                        <Text style={styles.distanceBadgeText}>{act.distance_km.toFixed(1)} km</Text>
                      </View>
                    )}
                  </View>

                  {/* Content Body */}
                  <View style={styles.cardBody}>
                    <Text style={styles.eventTitle} numberOfLines={1}>
                      {act.title}
                    </Text>

                    {/* Venue & Location */}
                    <View style={styles.metaRow}>
                      <Ionicons name="location-sharp" size={13} color="#A6BB58" style={styles.metaIcon} />
                      <Text style={styles.metaText} numberOfLines={1}>
                        {act.location_name}
                      </Text>
                    </View>

                    {/* Date and Time */}
                    <View style={styles.metaRow}>
                      <Ionicons name="calendar-outline" size={13} color="#8E8E93" style={styles.metaIcon} />
                      <Text style={styles.metaText}>
                        {dateStr} • {timeStr}
                      </Text>
                    </View>

                    {/* Bottom Row: Organiser info + RSVP badge + View Details */}
                    <View style={styles.cardBottomRow}>
                      <View style={styles.organizerRow}>
                        <Image source={{ uri: organizerAvatar }} style={styles.organizerAvatar} />
                        <View>
                          <Text style={styles.organizerLabel}>Organized by</Text>
                          <Text style={styles.organizerName} numberOfLines={1}>
                            {organizerName}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.rsvpActionWrap}>
                        <View style={styles.goingCountPill}>
                          <Ionicons name="people" size={12} color="#A6BB58" style={{ marginRight: 4 }} />
                          <Text style={styles.goingCountText}>
                            {goingCount}/{maxParticipants}
                          </Text>
                        </View>

                        <View style={[styles.viewDetailsBtn, isJoined && styles.viewDetailsBtnJoined]}>
                          <Text style={[styles.viewDetailsText, isJoined && styles.viewDetailsTextJoined]}>
                            {isJoined ? 'Joined' : 'View Plan'}
                          </Text>
                          <Ionicons
                            name={isJoined ? 'checkmark-circle' : 'chevron-forward'}
                            size={13}
                            color={isJoined ? '#050505' : '#A6BB58'}
                          />
                        </View>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Create Activity Modal */}
      <CreateActivityModal
        visible={isCreateModalVisible}
        hobbies={availableHobbies}
        currentUserId={user?.id || ''}
        onClose={() => setIsCreateModalVisible(false)}
        onCreated={() => {
          setIsCreateModalVisible(false);
          loadActivities(true);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#050505',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0C111A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 12,
  },
  headerIcon: {
    marginRight: 7,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0C111A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 6,
    paddingHorizontal: 14,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#FFFFFF',
    paddingVertical: 0,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  heroCard: {
    height: 190,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    position: 'relative',
    marginBottom: 16,
  },
  heroImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  heroContent: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 16,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  categoryBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: 'rgba(166, 187, 88, 0.18)',
    borderWidth: 1,
    borderColor: '#A6BB58',
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#A6BB58',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  planCountBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  planCountBadgeText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#CBD5E1',
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  heroDescription: {
    fontSize: 12.5,
    color: '#94A3B8',
    lineHeight: 17,
    marginBottom: 12,
  },
  createCtaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#A6BB58',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
  },
  createCtaText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#050505',
  },
  filterPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 14,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  filterChipActive: {
    backgroundColor: '#A6BB58',
    borderColor: '#A6BB58',
  },
  filterChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  filterChipTextActive: {
    color: '#050505',
    fontWeight: '700',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 12,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  loadingBox: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: '#8E8E93',
  },
  emptyContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#8E8E93',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 18,
  },
  emptyCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#A6BB58',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 22,
  },
  emptyCreateBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#050505',
  },
  eventsList: {
    gap: 14,
  },
  eventCard: {
    backgroundColor: '#0C111A',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  cardImageWrapper: {
    height: 125,
    width: '100%',
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  skillBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: 'rgba(5, 5, 5, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  skillBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  distanceBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: 'rgba(5, 5, 5, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  distanceBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#A6BB58',
  },
  cardBody: {
    padding: 14,
  },
  eventTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
    marginBottom: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },
  metaIcon: {
    marginRight: 6,
    width: 14,
  },
  metaText: {
    fontSize: 12.5,
    color: '#94A3B8',
    flex: 1,
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  organizerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  organizerAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#101722',
  },
  organizerLabel: {
    fontSize: 10,
    color: '#64748B',
  },
  organizerName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    maxWidth: 100,
  },
  rsvpActionWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  goingCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(166, 187, 88, 0.12)',
  },
  goingCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#A6BB58',
  },
  viewDetailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  viewDetailsBtnJoined: {
    backgroundColor: '#A6BB58',
    borderColor: '#A6BB58',
  },
  viewDetailsText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#A6BB58',
  },
  viewDetailsTextJoined: {
    color: '#050505',
    fontWeight: '700',
  },
});

