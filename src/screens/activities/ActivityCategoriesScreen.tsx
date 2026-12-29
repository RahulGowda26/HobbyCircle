// src/screens/activities/ActivityCategoriesScreen.tsx
// Complete "Browse Activities" Screen matching Screen 2 in locked design reference (media_1793508159096_1de95198.jpg)
// Features:
// 1. Header with back button at top-left and title "Activities" (NO FORAY logo/branding)
// 2. Search bar with placeholder "Search activities (e.g. Football, Yoga, Cycling)"
// 3. Horizontally scrollable Category Filter pills (All, Sports, Fitness, Outdoor, Wellness, Creative, Learn, Indoor) with neon-lime active state
// 4. Two-column photographic Activity Grid with cover photography, dark gradient scrim, activity icon, name, and count
// 5. Tapping any activity card opens the dedicated Activity-Specific Discovery Screen (e.g. Football discovery screen)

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
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../types/navigation';
import { useAuth } from '../../hooks/useAuth';
import { ActivityService } from '../../services/activity.service';
import { ProfileService } from '../../services/profile.service';
import type { HobbyRow } from '../../types/database';
import { getHobbyImageUrl } from '../../constants/images';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_GAP = 12;
const CARD_WIDTH = (SCREEN_WIDTH - 32 - GRID_GAP) / 2;

export type CategoryFilter =
  | 'All'
  | 'Sports'
  | 'Fitness'
  | 'Outdoor'
  | 'Wellness'
  | 'Creative'
  | 'Learn'
  | 'Indoor';

export const CATEGORY_TABS: CategoryFilter[] = [
  'All',
  'Sports',
  'Fitness',
  'Outdoor',
  'Wellness',
  'Creative',
  'Learn',
  'Indoor',
];

export interface CatalogueHobbyItem {
  id: string;
  name: string;
  categories: CategoryFilter[];
  primaryCategory: CategoryFilter;
  icon: keyof typeof Ionicons.glyphMap;
  imageUrl: string;
  count: number;
}

// Icon mapping per hobby
const HOBBY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  football: 'football-outline',
  badminton: 'tennisball-outline',
  tennis: 'tennisball-outline',
  cricket: 'baseball-outline',
  basketball: 'basketball-outline',
  volleyball: 'tennisball-outline',
  'table tennis': 'disc-outline',
  running: 'walk-outline',
  cycling: 'bicycle-outline',
  gym: 'barbell-outline',
  'gym / fitness': 'barbell-outline',
  fitness: 'barbell-outline',
  swimming: 'water-outline',
  hiking: 'trail-sign-outline',
  trekking: 'trail-sign-outline',
  camping: 'bonfire-outline',
  'rock climbing': 'trending-up-outline',
  yoga: 'body-outline',
  meditation: 'flower-outline',
  'breathing practice': 'pulse-outline',
  photography: 'camera-outline',
  painting: 'color-palette-outline',
  drawing: 'brush-outline',
  music: 'musical-notes-outline',
  dance: 'body-outline',
  dancing: 'body-outline',
  reading: 'book-outline',
  cooking: 'restaurant-outline',
  writing: 'pencil-outline',
  chess: 'grid-outline',
  'board games': 'game-controller-outline',
  gaming: 'game-controller-outline',
};

function getHobbyIcon(name: string): keyof typeof Ionicons.glyphMap {
  const norm = (name || '').toLowerCase().trim();
  for (const [key, icon] of Object.entries(HOBBY_ICONS)) {
    if (norm.includes(key) || key.includes(norm)) {
      return icon;
    }
  }
  return 'sparkles-outline';
}

/**
 * Authoritative category mapping adhering to FORAY activity catalogue architecture
 */
export function mapHobbyToCategories(name: string, dbCategory?: string): CategoryFilter[] {
  const n = (name || '').toLowerCase().trim();
  const c = (dbCategory || '').toLowerCase().trim();
  const cats: CategoryFilter[] = ['All'];

  // 1. Sports: Football, Badminton, Cricket, Basketball, Tennis, Volleyball, Table Tennis, Swimming, Squash
  if (
    c.includes('sport') ||
    ['football', 'badminton', 'cricket', 'basketball', 'tennis', 'volleyball', 'table tennis', 'swimming', 'squash', 'rugby', 'hockey'].some((k) => n.includes(k))
  ) {
    cats.push('Sports');
  }

  // 2. Fitness: Gym, Running, Cycling, Strength Training, HIIT, Pilates, Swimming
  if (
    c.includes('fitness') ||
    ['gym', 'running', 'cycling', 'strength', 'hiit', 'pilates', 'swimming', 'workout', 'calisthenics', 'crossfit'].some((k) => n.includes(k))
  ) {
    cats.push('Fitness');
  }

  // 3. Outdoor: Hiking, Trekking, Camping, Cycling, Rock Climbing
  if (
    c.includes('outdoor') ||
    ['hiking', 'trekking', 'camping', 'rock climbing', 'cycling', 'trail', 'climbing', 'kayaking'].some((k) => n.includes(k))
  ) {
    cats.push('Outdoor');
  }

  // 4. Wellness: Yoga, Meditation, Breathing Practice, Pilates
  if (
    c.includes('wellness') ||
    c.includes('health') ||
    ['yoga', 'meditation', 'breathing', 'mindfulness', 'pilates', 'sound healing'].some((k) => n.includes(k))
  ) {
    cats.push('Wellness');
  }

  // 5. Creative: Photography, Painting, Drawing, Music, Dancing
  if (
    c.includes('creative') ||
    c.includes('art') ||
    ['photography', 'painting', 'drawing', 'music', 'dance', 'dancing', 'pottery', 'filmmaking', 'theatre'].some((k) => n.includes(k))
  ) {
    cats.push('Creative');
  }

  // 6. Learn: Reading, Cooking, Writing, Learning Instruments
  if (
    c.includes('learn') ||
    c.includes('education') ||
    ['reading', 'cooking', 'baking', 'writing', 'language', 'instrument', 'coding'].some((k) => n.includes(k))
  ) {
    cats.push('Learn');
  }

  // 7. Indoor: Chess, Board Games, Indoor Sports, Gaming, Table Tennis
  if (
    c.includes('indoor') ||
    c.includes('mind') ||
    c.includes('tech') ||
    ['chess', 'board games', 'gaming', 'table tennis', 'billiards', 'bowling', 'arcade'].some((k) => n.includes(k))
  ) {
    cats.push('Indoor');
  }

  return cats;
}

// Fallback canonical hobby list ensuring baseline catalogue entries exist
const BASELINE_HOBBIES: Array<{ name: string; category: CategoryFilter }> = [
  { name: 'Football', category: 'Sports' },
  { name: 'Badminton', category: 'Sports' },
  { name: 'Cricket', category: 'Sports' },
  { name: 'Basketball', category: 'Sports' },
  { name: 'Tennis', category: 'Sports' },
  { name: 'Volleyball', category: 'Sports' },
  { name: 'Table Tennis', category: 'Sports' },
  { name: 'Running', category: 'Fitness' },
  { name: 'Gym', category: 'Fitness' },
  { name: 'Cycling', category: 'Outdoor' },
  { name: 'Swimming', category: 'Fitness' },
  { name: 'Hiking', category: 'Outdoor' },
  { name: 'Yoga', category: 'Wellness' },
  { name: 'Meditation', category: 'Wellness' },
  { name: 'Photography', category: 'Creative' },
  { name: 'Painting', category: 'Creative' },
  { name: 'Music', category: 'Creative' },
  { name: 'Dancing', category: 'Creative' },
  { name: 'Reading', category: 'Learn' },
  { name: 'Cooking', category: 'Learn' },
  { name: 'Chess', category: 'Indoor' },
  { name: 'Board Games', category: 'Indoor' },
  { name: 'Gaming', category: 'Indoor' },
];

export function ActivityCategoriesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const route = useRoute<RouteProp<AppStackParamList, 'ActivityCategories'>>();
  const { user } = useAuth();

  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>(
    (route.params?.selectedCategory as CategoryFilter) || 'All'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [hobbies, setHobbies] = useState<HobbyRow[]>([]);
  const [activityCounts, setActivityCounts] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Sync route param when screen is re-navigated with new category
  useEffect(() => {
    if (route.params?.selectedCategory) {
      setSelectedCategory(route.params.selectedCategory as CategoryFilter);
    }
  }, [route.params?.selectedCategory]);

  // Load authoritative catalogue from Supabase hobbies and activity counts
  const loadCatalogue = useCallback(async (isRefresh = false) => {
    if (isRefresh) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const [hobbiesData, countsData] = await Promise.all([
        ProfileService.getActiveHobbies(),
        ActivityService.getUpcomingActivityCountsByHobby(),
      ]);

      setHobbies(hobbiesData || []);
      setActivityCounts(countsData || {});
    } catch (err: any) {
      console.warn('[ActivityCategoriesScreen] load error:', err?.message);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadCatalogue();
  }, [loadCatalogue]);

  // Merge Supabase hobbies with baseline catalogue to ensure comprehensive coverage
  const allCatalogueItems = useMemo<CatalogueHobbyItem[]>(() => {
    const map = new Map<string, CatalogueHobbyItem>();

    // 1. Seed with baseline catalogue
    BASELINE_HOBBIES.forEach((base, idx) => {
      const norm = base.name.toLowerCase();
      map.set(norm, {
        id: `base-${idx}-${norm}`,
        name: base.name,
        categories: mapHobbyToCategories(base.name, base.category),
        primaryCategory: base.category,
        icon: getHobbyIcon(base.name),
        imageUrl: getHobbyImageUrl(base.name),
        count: 0,
      });
    });

    // 2. Overlay real Supabase hobbies with authoritative IDs and real counts
    hobbies.forEach((h) => {
      const norm = (h.name || '').toLowerCase().trim();
      const count = activityCounts[h.id] || 0;
      const cats = mapHobbyToCategories(h.name, h.category);
      const primaryCat = cats.find((c) => c !== 'All') || 'Sports';

      map.set(norm, {
        id: h.id,
        name: h.name,
        categories: cats,
        primaryCategory: primaryCat,
        icon: getHobbyIcon(h.name),
        imageUrl: h.image_url || getHobbyImageUrl(h.name),
        count,
      });
    });

    return Array.from(map.values());
  }, [hobbies, activityCounts]);

  // Filtered catalogue based on category tab and search query
  const filteredCatalogue = useMemo(() => {
    let list = [...allCatalogueItems];

    // Category filter
    if (selectedCategory !== 'All') {
      list = list.filter((item) => item.categories.includes(selectedCategory));
    }

    // Search query filter (scoped to selected category)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((item) => {
        return (
          item.name.toLowerCase().includes(q) ||
          item.primaryCategory.toLowerCase().includes(q)
        );
      });
    }

    return list;
  }, [allCatalogueItems, selectedCategory, searchQuery]);

  // Handle card tap: Open dedicated Activity-Specific Discovery Screen (Requirement 3 & 4)
  const handleItemPress = (item: CatalogueHobbyItem) => {
    navigation.navigate('ActivityEvents', {
      hobbyId: item.id,
      hobbyName: item.name,
      category: item.primaryCategory,
      icon: item.icon,
      imageUrl: item.imageUrl,
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor="#050505" />

      {/* 1. Header (No FORAY logo, Back button at top-left, title "Activities") */}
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
        <Text style={styles.headerTitle}>Activities</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadCatalogue(true)}
            tintColor="#A6BB58"
            colors={['#A6BB58']}
          />
        }
      >
        {/* 2. Search Input */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={19} color="#8E8E93" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search activities (e.g. Football, Yoga, Cycling)"
            placeholderTextColor="#8E8E93"
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close-circle" size={17} color="#8E8E93" />
            </TouchableOpacity>
          )}
        </View>

        {/* 3. Horizontal Category Filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryFiltersRow}
        >
          {CATEGORY_TABS.map((cat) => {
            const isActive = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.categoryFilterChip, isActive && styles.categoryFilterChipActive]}
                onPress={() => setSelectedCategory(cat)}
                activeOpacity={0.8}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
              >
                <Text style={[styles.categoryFilterText, isActive && styles.categoryFilterTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Section title & count */}
        <View style={styles.resultCountRow}>
          <Text style={styles.resultCountText}>
            {filteredCatalogue.length} {selectedCategory === 'All' ? 'activities' : `${selectedCategory.toLowerCase()} activities`}
          </Text>
        </View>

        {/* 4. Two-Column Activity Grid */}
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#A6BB58" />
            <Text style={styles.loadingText}>Loading catalogue...</Text>
          </View>
        ) : filteredCatalogue.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="search-outline" size={36} color="#8E8E93" />
            <Text style={styles.emptyTitle}>
              {selectedCategory !== 'All' ? `No activities in ${selectedCategory}` : 'No activities found'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {searchQuery.trim()
                ? `No results match "${searchQuery}". Try a different search term.`
                : `There are currently no activities in ${selectedCategory}.`}
            </Text>
            {selectedCategory !== 'All' && (
              <TouchableOpacity
                style={styles.emptyResetBtn}
                onPress={() => {
                  setSelectedCategory('All');
                  setSearchQuery('');
                }}
              >
                <Text style={styles.emptyResetBtnText}>View All Activities</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.gridContainer}>
            {filteredCatalogue.map((item) => {
              const countText =
                item.count > 0
                  ? `${item.count} activit${item.count === 1 ? 'y' : 'ies'}`
                  : 'Explore plans';

              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.gridCard, { width: CARD_WIDTH }]}
                  activeOpacity={0.85}
                  onPress={() => handleItemPress(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.name}, ${countText}`}
                >
                  {/* Photo cover */}
                  <Image source={{ uri: item.imageUrl }} style={styles.cardImage} resizeMode="cover" />

                  {/* Dark Scrim */}
                  <LinearGradient
                    colors={['transparent', 'rgba(5, 5, 5, 0.45)', 'rgba(5, 5, 5, 0.95)', '#050505']}
                    locations={[0, 0.35, 0.75, 1]}
                    style={styles.cardScrim}
                  >
                    <View style={styles.cardBottomRow}>
                      <View style={styles.cardIconWrap}>
                        <Ionicons name={item.icon} size={17} color="#FFFFFF" />
                      </View>

                      <View style={styles.cardTextCol}>
                        <Text style={styles.cardName} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Text style={styles.cardCount} numberOfLines={1}>
                          {countText}
                        </Text>
                      </View>
                    </View>
                  </LinearGradient>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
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
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0C111A',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 14,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#FFFFFF',
    paddingVertical: 0,
  },
  categoryFiltersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 14,
  },
  categoryFilterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  categoryFilterChipActive: {
    backgroundColor: '#A6BB58',
    borderColor: '#A6BB58',
  },
  categoryFilterText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  categoryFilterTextActive: {
    color: '#050505',
    fontWeight: '700',
  },
  resultCountRow: {
    marginBottom: 12,
  },
  resultCountText: {
    fontSize: 12.5,
    color: '#8E8E93',
    fontWeight: '500',
  },
  loadingContainer: {
    paddingVertical: 50,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: '#8E8E93',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  gridCard: {
    height: 155,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  cardScrim: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '70%',
    justifyContent: 'flex-end',
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  cardTextCol: {
    flex: 1,
  },
  cardName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
    marginBottom: 1,
  },
  cardCount: {
    fontSize: 11.5,
    color: '#CBD5E1',
    fontWeight: '400',
  },
  emptyContainer: {
    paddingVertical: 50,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#8E8E93',
    textAlign: 'center',
    paddingHorizontal: 20,
    lineHeight: 18,
  },
  emptyResetBtn: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: '#A6BB58',
  },
  emptyResetBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#A6BB58',
  },
});
