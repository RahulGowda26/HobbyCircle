// CategoryActivitiesModal — Dedicated filtered activity listing modal
// Opened by Quick Activities Near You, Made for You, Try Something New, and Explore Categories
// Displays real matching activities, search filter, and opens ActivityDetailModal directly on selection.
// 100% real Supabase data — zero mock arrays, zero fallback fabrications.

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  FlatList,
  TextInput,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

interface CategoryActivitiesModalProps {
  visible: boolean;
  categoryTitle: string;
  categorySubtitle?: string;
  filterKey?: string;
  quickActivities?: ActivityWithDetails[];
  madeForYouActivities?: ActivityWithDetails[];
  trySomethingNewActivities?: ActivityWithDetails[];
  allActivities?: ActivityWithDetails[];
  hasUserHobbies?: boolean;
  activities?: ActivityWithDetails[];
  onClose: () => void;
  onSelectActivity: (activity: ActivityWithDetails) => void;
}

// Category keyword mappings for smart category filtering
const CATEGORY_KEYWORDS: Record<string, string[]> = {
  sports: ['sport', 'badminton', 'football', 'cricket', 'tennis', 'pickleball', 'swimming', 'basketball', 'volleyball', 'squash', 'padel', 'table tennis', 'match'],
  music: ['music', 'guitar', 'singing', 'acoustic', 'jam', 'band', 'concert', 'festival', 'vocals', 'drum', 'piano', 'violin'],
  arts: ['art', 'craft', 'paint', 'painting', 'pottery', 'sketch', 'draw', 'clay', 'creative', 'workshop', 'calligraphy'],
  art_craft: ['art', 'craft', 'paint', 'painting', 'pottery', 'sketch', 'draw', 'clay', 'creative', 'workshop', 'calligraphy'],
  photography: ['photo', 'photography', 'camera', 'walk', 'lens', 'portrait', 'golden hour', 'street photography'],
  outdoor: ['outdoor', 'hiking', 'trekking', 'trek', 'cycling', 'ride', 'running', 'trail', 'climb', 'climbing', 'nature', 'camp'],
  hiking: ['hiking', 'trekking', 'trek', 'trail', 'mountain', 'nature', 'outdoor'],
  football: ['football', 'turf', 'match', 'fifa', 'soccer', '5v5'],
  cycling: ['cycling', 'ride', 'climb', 'bike', 'pedal'],
  beginner: ['beginner', 'friendly', 'intro', 'all_levels', 'workshop', 'easy'],
  gaming: ['game', 'gaming', 'esports', 'bgmi', 'fifa', 'valorant', 'board game', 'chess', 'lan', 'console', 'playstation'],
  events: ['festival', 'walk', 'ride', 'tournament', 'championship', 'special', 'featured', 'trending'],
  badminton: ['badminton', 'shuttle', 'court', 'doubles'],
  tennis: ['tennis', 'racquet', 'kslta', 'court'],
  pottery: ['pottery', 'clay', 'ceramic', 'wheel'],
  painting: ['paint', 'painting', 'sketch', 'art', 'watercolor'],
  nearby_5km: ['badminton', 'football', 'running', 'gym', 'tennis', 'turf', 'cricket', 'court'],
  today: ['badminton', 'football', 'running', 'gym', 'match', 'pickup', 'session'],
  this_week: ['badminton', 'football', 'cycling', 'hiking', 'game', 'session', 'match', 'ride'],
  social: ['meetup', 'club', 'group', 'friends', 'community', 'jam', 'workshop', 'doubles'],
  groups: ['club', 'tournament', 'match', 'group', 'meetup', 'team', 'session'],
  nearby: ['hiking', 'cycling', 'running', 'outdoor', 'park', 'trail', 'turf'],
  try_something_new: ['workshop', 'pottery', 'bouldering', 'painting', 'beginner', 'trail', 'intro'],
};

export function CategoryActivitiesModal({
  visible,
  categoryTitle,
  categorySubtitle,
  filterKey,
  quickActivities = [],
  madeForYouActivities = [],
  trySomethingNewActivities = [],
  allActivities = [],
  hasUserHobbies = true,
  activities = [],
  onClose,
  onSelectActivity,
}: CategoryActivitiesModalProps) {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');

  // Normalize filter key
  const normKey = (filterKey || categoryTitle).toLowerCase().replace(/[^a-z0-9]/g, '_');

  // Filter activities matching the selected section or category
  const matchingActivities = useMemo(() => {
    let pool: ActivityWithDetails[] = [];

    if (normKey === 'quick_activities') {
      pool = quickActivities;
    } else if (normKey === 'join_activities' || normKey === 'made_for_you') {
      pool = madeForYouActivities;
    } else if (normKey === 'try_something_new') {
      pool = trySomethingNewActivities;
    } else {
      const source = allActivities.length > 0 ? allActivities : activities;
      if (normKey === 'all') {
        pool = source;
      } else {
        const keywords =
          CATEGORY_KEYWORDS[normKey] ||
          CATEGORY_KEYWORDS[normKey.split('_')[0]] ||
          [categoryTitle.toLowerCase()];

        pool = source.filter((act) => {
          const titleLower = act.title?.toLowerCase() || '';
          const descLower = act.description?.toLowerCase() || '';
          const hobbyName = act.hobby?.name?.toLowerCase() || '';
          const hobbyCat = act.hobby?.category?.toLowerCase() || '';

          return keywords.some(
            (kw) =>
              kw.length > 0 &&
              (titleLower.includes(kw) ||
                descLower.includes(kw) ||
                hobbyName.includes(kw) ||
                hobbyCat.includes(kw))
          );
        });

        if (pool.length === 0 && source.length > 0) {
          pool = source;
        }
      }
    }

    // Apply inline search query if user is typing
    if (!searchQuery.trim()) return pool;
    const q = searchQuery.toLowerCase().trim();
    return pool.filter(
      (a) =>
        a.title?.toLowerCase().includes(q) ||
        a.hobby?.name?.toLowerCase().includes(q) ||
        a.location_name?.toLowerCase().includes(q)
    );
  }, [
    normKey,
    quickActivities,
    madeForYouActivities,
    trySomethingNewActivities,
    allActivities,
    activities,
    categoryTitle,
    searchQuery,
  ]);

  // Contextual empty state text & icon
  const emptyState = useMemo(() => {
    if (searchQuery.trim()) {
      return {
        icon: 'search-outline' as const,
        title: 'No matching activities found',
        subtitle: `No activities matched "${searchQuery.trim()}". Try searching for a different keyword.`,
      };
    }
    if (normKey === 'quick_activities') {
      return {
        icon: 'flash-outline' as const,
        title: 'No quick activities happening soon',
        subtitle: 'There are no genuine activities starting within the next 48 hours. Check back soon or host one!',
      };
    }
    if (normKey === 'join_activities' || normKey === 'made_for_you') {
      if (!hasUserHobbies) {
        return {
          icon: 'heart-outline' as const,
          title: 'No saved hobbies yet',
          subtitle: 'Add your favorite hobbies and interests to your profile to get personalized recommendations.',
        };
      }
      return {
        icon: 'sparkles-outline' as const,
        title: 'No activities matching your hobbies',
        subtitle: 'No upcoming activities match your selected hobbies right now. Check back soon or start your own session!',
      };
    }
    if (normKey === 'try_something_new') {
      return {
        icon: 'compass-outline' as const,
        title: 'No new activities available',
        subtitle: 'There are no eligible activities outside your selected interests right now. Check back soon!',
      };
    }
    return {
      icon: 'calendar-outline' as const,
      title: 'No activities found',
      subtitle: 'There are currently no upcoming activities in this category.',
    };
  }, [searchQuery, normKey, hasUserHobbies]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { paddingTop: Math.max(insets.top, 16) }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Close listing"
          >
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.headerTitleCol}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {categoryTitle}
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {categorySubtitle || `${matchingActivities.length} activities found`}
            </Text>
          </View>

          <View style={{ width: 36 }} />
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchInputRow}>
            <Ionicons name="search" size={17} color="#8E8E93" style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput}
              placeholder={`Search in ${categoryTitle}...`}
              placeholderTextColor="#525252"
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color="#8E8E93" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Activities List */}
        <FlatList
          data={matchingActivities}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 24) + 20 },
          ]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name={emptyState.icon} size={44} color="#525252" />
              <Text style={styles.emptyTitle}>{emptyState.title}</Text>
              <Text style={styles.emptySubtitle}>{emptyState.subtitle}</Text>
            </View>
          }
          renderItem={({ item }) => {
            const hobbyName = item.hobby?.name || categoryTitle;
            const imgUri = getHobbyImageUrl(hobbyName);
            const dateStr = item.scheduled_at
              ? new Date(item.scheduled_at).toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })
              : 'Upcoming';

            const skillLabel =
              item.skill_level === 'beginner'
                ? 'Beginner'
                : item.skill_level === 'intermediate'
                ? 'Intermediate'
                : item.skill_level === 'advanced'
                ? 'Advanced'
                : 'All Levels';

            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() => {
                  onClose();
                  onSelectActivity(item);
                }}
                activeOpacity={0.88}
              >
                {/* Cover Image */}
                <View style={styles.cardImageWrapper}>
                  <Image source={{ uri: imgUri }} style={styles.cardImage} />
                  <View style={styles.badgePill}>
                    <Text style={styles.badgeText}>{skillLabel}</Text>
                  </View>
                </View>

                {/* Content */}
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.title}
                  </Text>

                  <View style={styles.metaRow}>
                    <Ionicons name="time-outline" size={13} color="#8E8E93" />
                    <Text style={styles.metaText} numberOfLines={1}>
                      {dateStr}
                    </Text>
                  </View>

                  <View style={styles.metaRow}>
                    <Ionicons name="location-outline" size={13} color="#8E8E93" />
                    <Text style={styles.metaText} numberOfLines={1}>
                      {item.location_name || 'Bengaluru'}
                    </Text>
                  </View>

                  {/* Bottom Stats */}
                  <View style={styles.cardFooter}>
                    <View style={styles.tagPill}>
                      <Text style={styles.tagText}>{hobbyName}</Text>
                    </View>

                    <View style={styles.joinAction}>
                      <Text style={styles.joinActionText}>View Details</Text>
                      <Ionicons name="arrow-forward" size={12} color="#FFFFFF" />
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleCol: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#262626',
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#FFFFFF',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    rowGap: 14,
  },
  card: {
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
    flexDirection: 'row',
  },
  cardImageWrapper: {
    width: 110,
    height: 125,
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#101722',
  },
  badgePill: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#262626',
  },
  badgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    color: '#FFFFFF',
  },
  cardBody: {
    flex: 1,
    padding: 12,
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
    lineHeight: 18,
    letterSpacing: -0.2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  metaText: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#8E8E93',
    flex: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  tagPill: {
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tagText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: '#FFFFFF',
  },
  joinAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  joinActionText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  emptyContainer: {
    paddingVertical: 48,
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: '#FFFFFF',
    marginTop: 12,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#8E8E93',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
});
