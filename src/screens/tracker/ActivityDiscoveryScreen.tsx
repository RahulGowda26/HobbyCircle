// src/screens/tracker/ActivityDiscoveryScreen.tsx
// Screen 1 & Screen 3: Choose an Activity (Discovery & Search State)
// Features:
// 1. Header: Close button, "Choose an Activity"
// 2. Search bar with instant real-time filtering & clear button
// 3. Category filters: Recent, Sports, Fitness, Outdoor, Creative, Learning, Tech, Lifestyle
// 4. "Create Your Own Activity" prominent banner with neon lime icon
// 5. "Recent Activities": Compact square photographic cards (Running, Gym, Reading, Badminton)
// 6. "Popular Activities": 2-column image cards with tracking summaries (Running, Cycling, Gym, Badminton, Walking, Yoga)
// 7. "Explore by Category": Compact square category tiles (Sports, Fitness, Outdoor, Creative, Learning, Lifestyle)
// 8. Search active state: Displays results count, SearchResultRows, "Can't find what you're looking for?" CTA, and Suggestions row

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { FontFamily, FontSize, useAppTheme } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import {
  EXTENDED_TEMPLATE_CATALOG,
  type ActivityTemplateItemExtended,
} from '../../services/tracker/activity-catalog.data';
import { userActivityService } from '../../services/tracker/user-activity.service';
import { hobbySessionService } from '../../services/tracker/hobby-session.service';
import { RecentActivityCard } from './components/RecentActivityCard';
import { PopularActivityCard } from './components/PopularActivityCard';
import { CategoryTileButton } from './components/CategoryTileButton';
import { SearchResultRow } from './components/SearchResultRow';

const CATEGORY_TABS = [
  { id: 'recent', label: 'Recent' },
  { id: 'sports', label: 'Sports' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'outdoor', label: 'Outdoor' },
  { id: 'indoor', label: 'Indoor' },
];

const SEARCH_CATEGORY_TABS = [
  { id: 'all', label: 'All' },
  { id: 'sports', label: 'Sports' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'outdoor', label: 'Outdoor' },
  { id: 'indoor', label: 'Indoor' },
];

const CATEGORY_TILES = [
  { id: 'sports', label: 'Sports', icon: 'football-outline', color: '#C7E64A', bg: 'rgba(199, 230, 74, 0.15)' },
  { id: 'fitness', label: 'Fitness', icon: 'barbell-outline', color: '#A78BFA', bg: 'rgba(167, 139, 250, 0.15)' },
  { id: 'outdoor', label: 'Outdoor', icon: 'compass-outline', color: '#F97316', bg: 'rgba(249, 115, 22, 0.15)' },
  { id: 'indoor', label: 'Indoor', icon: 'home-outline', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.15)' },
];

const POPULAR_ACTIVITIES_DEFAULT = [
  { id: 'running', name: 'Running', trackingSummary: 'Track distance, pace, time', icon: 'walk', coverImage: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=800&q=80', color: '#C7E64A' },
  { id: 'walking', name: 'Walking', trackingSummary: 'Track steps, distance, route', icon: 'footsteps', coverImage: 'https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=800&q=80', color: '#10B981' },
  { id: 'cycling', name: 'Cycling', trackingSummary: 'Track speed, distance, elevation', icon: 'bicycle', coverImage: 'https://images.unsplash.com/photo-1541625602330-2277a4c46182?auto=format&fit=crop&w=800&q=80', color: '#38BDF8' },
  { id: 'hiking', name: 'Hiking', trackingSummary: 'Track elevation, route, time', icon: 'trail-sign-outline', coverImage: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80', color: '#F97316' },
  { id: 'swimming', name: 'Swimming', trackingSummary: 'Track laps, strokes, pace', icon: 'water-outline', coverImage: 'https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=800&q=80', color: '#06B6D4' },
  { id: 'football', name: 'Football', trackingSummary: 'Track match duration & stats', icon: 'football-outline', coverImage: 'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=800&q=80', color: '#C7E64A' },
  { id: 'badminton', name: 'Badminton', trackingSummary: 'Track games & duration', icon: 'tennisball', coverImage: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=800&q=80', color: '#F59E0B' },
  { id: 'gym', name: 'Gym / Strength', trackingSummary: 'Track sets, reps, weight', icon: 'barbell', coverImage: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80', color: '#A78BFA' },
];

const RECENT_ACTIVITIES_DEFAULT = [
  { name: 'Running', icon: 'walk', coverImage: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=400&q=80', iconBg: 'rgba(199, 230, 74, 0.25)', iconColor: '#C7E64A' },
  { name: 'Walking', icon: 'footsteps', coverImage: 'https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=400&q=80', iconBg: 'rgba(16, 185, 129, 0.25)', iconColor: '#10B981' },
  { name: 'Cycling', icon: 'bicycle', coverImage: 'https://images.unsplash.com/photo-1541625602330-2277a4c46182?auto=format&fit=crop&w=400&q=80', iconBg: 'rgba(56, 189, 248, 0.25)', iconColor: '#38BDF8' },
  { name: 'Badminton', icon: 'tennisball', coverImage: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=400&q=80', iconBg: 'rgba(245, 158, 11, 0.25)', iconColor: '#F59E0B' },
];

export function ActivityDiscoveryScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { colors, isDark } = useAppTheme();
  const { user } = useAuth();
  const userId = user?.id || 'anonymous_user';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('recent');
  const [searchFilterCategory, setSearchFilterCategory] = useState<string>('all');
  const [recentActivities, setRecentActivities] = useState(RECENT_ACTIVITIES_DEFAULT);

  // Load real user recent activities if available
  useEffect(() => {
    hobbySessionService.getUserSessions(userId).then((sessions) => {
      if (sessions && sessions.length > 0) {
        const uniqueMap = new Map<string, any>();
        sessions.forEach((s) => {
          const name = s.hobby_name || 'Activity';
          if (!uniqueMap.has(name)) {
            uniqueMap.set(name, {
              name,
              icon: s.tracking_mode === 'gps' ? 'walk' : 'fitness',
              coverImage: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=400&q=80',
              iconBg: 'rgba(204, 255, 0, 0.25)',
              iconColor: '#A6BB58',
            });
          }
        });
        if (uniqueMap.size > 0) {
          setRecentActivities(Array.from(uniqueMap.values()).slice(0, 5));
        }
      }
    }).catch(() => {});
  }, [userId]);

  // Is Search Active?
  const isSearchActive = searchQuery.trim().length > 0;

  // Search Results
  const searchResults = useMemo(() => {
    if (!isSearchActive) return [];
    const q = searchQuery.toLowerCase().trim();
    return EXTENDED_TEMPLATE_CATALOG.filter((item) => {
      const matchCat =
        searchFilterCategory === 'all' || item.category === searchFilterCategory;
      const matchQuery =
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.trackingSummary.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [searchQuery, isSearchActive, searchFilterCategory]);

  const handleSelectActivity = async (item: ActivityTemplateItemExtended | { id: string; name: string }) => {
    try {
      const tmpl = EXTENDED_TEMPLATE_CATALOG.find((t) => t.id === item.id) || EXTENDED_TEMPLATE_CATALOG[0];
      const userActivity = await userActivityService.addActivityFromTemplate(userId, tmpl);
      navigation.navigate('TrackedActivityDetailScreen', {
        activityId: userActivity.id,
        activityName: userActivity.name,
        userActivity,
      });
    } catch {
      navigation.navigate('TrackedActivityDetailScreen', {
        activityName: item.name,
      });
    }
  };

  const handleOpenCategory = (catKey: string, catName: string) => {
    navigation.navigate('CategoryBrowsingScreen', {
      categoryKey: catKey,
      categoryName: catName,
    });
  };

  const handleCreateCustom = () => {
    navigation.navigate('CreateCustomActivityScreen');
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* ─── Header ─── */}
      <View style={styles.header}>
        <TouchableOpacity
          style={[styles.closeButton, { backgroundColor: isDark ? '#1C1F21' : colors.surface, borderColor: colors.border }]}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <Ionicons name="close" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Choose an Activity</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* ─── Search Bar ─── */}
      <View style={[styles.searchBarWrapper, { backgroundColor: isDark ? '#151719' : '#FFFFFF', borderColor: colors.border }]}>
        <Ionicons name="search-outline" size={18} color={colors.textSecondary} style={styles.searchIcon} />
        <TextInput
          style={[styles.searchInput, { color: colors.textPrimary }]}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search activities..."
          placeholderTextColor={colors.textSecondary}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
            <Ionicons name="close-circle" size={17} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* SCREEN 3: ACTIVE SEARCH STATE */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {isSearchActive ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Category filter pills for search */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.searchCategoryScroll}>
            {SEARCH_CATEGORY_TABS.map((cat) => {
              const isSelected = searchFilterCategory === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[styles.searchCatPill, isSelected && styles.searchCatPillSelected]}
                  onPress={() => setSearchFilterCategory(cat.id)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.searchCatPillText, isSelected && styles.searchCatPillTextSelected]}>
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Results count header */}
          <View style={styles.resultsCountRow}>
            <Text style={styles.resultsTitle}>Results</Text>
            <Text style={styles.resultsCountText}>{searchResults.length} found</Text>
          </View>

          {/* Results List */}
          {searchResults.length > 0 ? (
            searchResults.map((item) => (
              <SearchResultRow
                key={item.id}
                name={item.name}
                trackingSummary={item.trackingSummary}
                category={item.category}
                icon={item.icon}
                onPress={() => handleSelectActivity(item)}
              />
            ))
          ) : (
            <View style={styles.noResultsBox}>
              <Text style={styles.noResultsTitle}>No matching activities found</Text>
              <Text style={styles.noResultsSub}>Try a different query or create your own custom activity below.</Text>
            </View>
          )}

          {/* Can't find what you're looking for? */}
          <Text style={styles.cantFindTitle}>Can't find what you're looking for?</Text>
          <TouchableOpacity
            style={styles.createBanner}
            activeOpacity={0.88}
            onPress={handleCreateCustom}
          >
            <View style={styles.createIconCircle}>
              <Ionicons name="add" size={24} color="#050505" />
            </View>
            <View style={styles.createTextContainer}>
              <Text style={styles.createBannerTitle}>Create Your Own Activity</Text>
              <Text style={styles.createBannerSubtitle}>Track anything you love</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#64748B" />
          </TouchableOpacity>

          {/* Suggestions row */}
          <Text style={styles.suggestionsTitle}>Suggestions</Text>
          <View style={styles.suggestionsRow}>
            {[
              { label: 'gaming', icon: 'game-controller-outline', id: 'gaming' },
              { label: 'music', icon: 'musical-notes-outline', id: 'music' },
              { label: 'drawing', icon: 'brush-outline', id: 'drawing' },
              { label: 'photography', icon: 'camera-outline', id: 'photography' },
            ].map((sug) => (
              <TouchableOpacity
                key={sug.label}
                style={styles.suggestionPill}
                onPress={() => setSearchQuery(sug.label)}
                activeOpacity={0.8}
              >
                <Ionicons name={sug.icon as any} size={14} color="#38BDF8" style={{ marginRight: 6 }} />
                <Text style={styles.suggestionText}>{sug.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      ) : (
        /* ─────────────────────────────────────────────────────────────────── */
        /* SCREEN 1: MAIN ACTIVITY DISCOVERY STATE */
        /* ─────────────────────────────────────────────────────────────────── */
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Category Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryScroll}
          >
            {CATEGORY_TABS.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.categoryChip,
                    {
                      backgroundColor: isSelected
                        ? colors.accent
                        : isDark
                        ? '#151719'
                        : '#FFFFFF',
                      borderColor: isSelected ? colors.accent : colors.border,
                    },
                  ]}
                  onPress={() => {
                    setSelectedCategory(cat.id);
                    if (cat.id !== 'recent') {
                      handleOpenCategory(cat.id, cat.label);
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.categoryChipText,
                      {
                        color: isSelected
                          ? '#080909'
                          : colors.textSecondary,
                        fontFamily: isSelected ? FontFamily.bold : FontFamily.semiBold,
                      },
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Create Your Own Activity Banner */}
          <TouchableOpacity
            style={[
              styles.createBanner,
              {
                backgroundColor: isDark ? '#151719' : '#FFFFFF',
                borderColor: isDark ? colors.accent : colors.mint,
              },
            ]}
            activeOpacity={0.88}
            onPress={handleCreateCustom}
          >
            <View
              style={[
                styles.createIconCircle,
                { backgroundColor: isDark ? colors.accent : colors.mint },
              ]}
            >
              <Ionicons name="add" size={24} color="#080909" />
            </View>
            <View style={styles.createTextContainer}>
              <Text style={[styles.createBannerTitle, { color: colors.textPrimary }]}>
                Create Your Own Activity
              </Text>
              <Text style={[styles.createBannerSubtitle, { color: colors.textSecondary }]}>
                Track anything you love
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
          </TouchableOpacity>

          {/* Recent Activities Section */}
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Recent Activities</Text>
            <TouchableOpacity onPress={() => handleOpenCategory('sports', 'Sports')} activeOpacity={0.8}>
              <Text style={[styles.seeAllText, { color: isDark ? colors.accent : colors.mint }]}>See all &gt;</Text>
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentScroll}>
            {recentActivities.map((act) => (
              <RecentActivityCard
                key={act.name}
                name={act.name}
                icon={act.icon}
                coverImage={act.coverImage}
                iconBgColor={act.iconBg}
                iconColor={act.iconColor}
                onPress={() => handleSelectActivity({ id: act.name.toLowerCase(), name: act.name })}
              />
            ))}
          </ScrollView>

          {/* Popular Activities Section */}
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Popular Activities</Text>
          </View>

          <View style={styles.popularGrid}>
            {POPULAR_ACTIVITIES_DEFAULT.map((item) => (
              <PopularActivityCard
                key={item.id}
                name={item.name}
                trackingSummary={item.trackingSummary}
                icon={item.icon}
                coverImage={item.coverImage}
                iconColor={item.color}
                onPress={() => handleSelectActivity(item)}
              />
            ))}
          </View>

          {/* Explore by Category Section */}
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Explore by Category</Text>
            <TouchableOpacity onPress={() => handleOpenCategory('sports', 'Sports')} activeOpacity={0.8}>
              <Text style={[styles.seeAllText, { color: isDark ? colors.accent : colors.mint }]}>See all &gt;</Text>
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tilesScroll}>
            {CATEGORY_TILES.map((tile) => (
              <CategoryTileButton
                key={tile.id}
                label={tile.label}
                icon={tile.icon}
                accentColor={tile.color}
                bgColor={tile.bg}
                onPress={() => handleOpenCategory(tile.id, tile.label)}
              />
            ))}
          </ScrollView>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#050505',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#12141C',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginHorizontal: 16,
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 14,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontFamily: FontFamily.medium,
    fontSize: 14,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  categoryScroll: {
    paddingBottom: 14,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#12141C',
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  categoryChipSelected: {
    backgroundColor: '#A6BB58',
    borderColor: '#A6BB58',
  },
  categoryChipText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#94A3B8',
  },
  categoryChipTextSelected: {
    color: '#050505',
    fontFamily: FontFamily.bold,
  },
  createBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(204, 255, 0, 0.35)',
    padding: 14,
    marginBottom: 18,
  },
  createIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#A6BB58',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  createTextContainer: {
    flex: 1,
  },
  createBannerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  createBannerSubtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#94A3B8',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#A6BB58',
  },
  recentScroll: {
    paddingBottom: 16,
  },
  popularGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  tilesScroll: {
    paddingBottom: 24,
    paddingTop: 4,
  },
  searchCategoryScroll: {
    paddingBottom: 12,
  },
  searchCatPill: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#12141C',
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  searchCatPillSelected: {
    backgroundColor: '#A6BB58',
  },
  searchCatPillText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#94A3B8',
  },
  searchCatPillTextSelected: {
    color: '#050505',
    fontFamily: FontFamily.bold,
  },
  resultsCountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 6,
  },
  resultsTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  resultsCountText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#94A3B8',
  },
  noResultsBox: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  noResultsTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  noResultsSub: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
  },
  cantFindTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
    marginTop: 14,
    marginBottom: 10,
  },
  suggestionsTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
    marginTop: 6,
    marginBottom: 10,
  },
  suggestionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  suggestionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  suggestionText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#E2E8F0',
  },
});

