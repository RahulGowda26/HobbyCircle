// TurfsView — Turfs & Venues Experience matching locked FORAY Plan Details Design
// Screen 1: Turfs & Venues Home (FORAY header, search, quick filters, featured carousel, book by sport 4x2 grid, nearby venue card)
// Screen 2: Discover Venues Directory (Back arrow, search, filter pills, venues count, map toggle, vertical cards with [Book])
// Screen 3: Connected to TurfDetailModal (4-screen booking structure preserved, no pricing rows on overview)

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Image,
  Dimensions,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { FontFamily, FontSize, Radii, Spacing, useAppTheme } from '../../theme';
import { supabase } from '../../lib/supabase';
import {
  TurfFilterCriteria,
  DEFAULT_TURF_FILTERS,
  EnrichedVenue,
} from '../turfs/TurfTypes';
import { TurfFiltersModal } from '../turfs/TurfFiltersModal';
import { TurfMapDiscoveryView } from '../turfs/TurfMapDiscoveryView';
import { TurfDetailModal } from '../turfs/TurfDetailModal';
import { MyBookingsModal } from '../profile/MyBookingsModal';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// FORAY Global Design Tokens
const FORAY = {
  bg: '#050505',
  surface: '#0C111A',
  surfaceCard: '#0C111A',
  surfaceSubtle: '#101722',
  border: 'rgba(255, 255, 255, 0.08)',
  borderLight: 'rgba(255, 255, 255, 0.12)',
  accent: '#A6BB58',
  accentDark: '#849B42',
  textPrimary: '#FFFFFF',
  textSecondary: '#C0C5CC',
  textMuted: '#9299A3',
  white: '#FFFFFF',
  black: '#050505',
};

// 8 Book by Sport Tiles for 4x2 Grid
const BOOK_BY_SPORT_ITEMS = [
  { id: 'football', name: 'Football', icon: 'football-outline' as const },
  { id: 'badminton', name: 'Badminton', icon: 'tennisball-outline' as const },
  { id: 'cricket', name: 'Cricket', icon: 'baseball-outline' as const },
  { id: 'basketball', name: 'Basketball', icon: 'basketball-outline' as const },
  { id: 'tennis', name: 'Tennis', icon: 'fitness-outline' as const },
  { id: 'table_tennis', name: 'Table Tennis', icon: 'radio-button-on-outline' as const },
  { id: 'gym', name: 'Gym', icon: 'barbell-outline' as const },
  { id: 'more', name: 'More', icon: 'grid-outline' as const },
];

interface TurfsViewProps {
  userCity?: string;
  onBackToDiscover?: () => void;
  onOpenTurfDetail?: (turfId: string) => void;
  onOpenNotificationModal?: () => void;
}

export const TurfsView = React.memo(function TurfsView({
  userCity = 'Bengaluru',
  onBackToDiscover,
  onOpenTurfDetail,
  onOpenNotificationModal,
}: TurfsViewProps) {
  const { colors, isDark } = useAppTheme();
  const navigation = useNavigation<any>();

  // Screen State: 'home' (Screen 1) or 'directory' (Screen 2)
  const [screenMode, setScreenMode] = useState<'home' | 'directory'>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<'nearby' | 'top_rated' | 'offers' | 'booked'>('nearby');

  // Venues data
  const [venues, setVenues] = useState<EnrichedVenue[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});

  // Filters Modal & Criteria
  const [filters, setFilters] = useState<TurfFilterCriteria>(DEFAULT_TURF_FILTERS);
  const [isFilterModalVisible, setIsFilterModalVisible] = useState(false);
  const [isMapDiscoveryVisible, setIsMapDiscoveryVisible] = useState(false);
  const [isMyBookingsVisible, setIsMyBookingsVisible] = useState(false);

  // Turf Detail Modal (Screen 3)
  const [selectedVenueId, setSelectedVenueId] = useState<string | null>(null);
  const [isTurfDetailVisible, setIsTurfDetailVisible] = useState(false);

  // Load venues from Supabase
  const loadVenues = useCallback(async (isRefresh = false) => {
    if (isRefresh) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const { data, error } = await supabase
        .from('reward_partners')
        .select('*')
        .eq('is_active', true)
        .order('venue_name', { ascending: true });

      if (data && data.length > 0) {
        const remoteEnriched: EnrichedVenue[] = data.map((p: any, idx: number) => {
          return {
            ...p,
            rating: Number((4.4 + (idx % 5) * 0.1).toFixed(1)),
            review_count: 120 + idx * 25,
            distance_km: Number((1.8 + (idx % 6) * 0.6).toFixed(1)),
            starting_price: 700 + (idx % 3) * 100,
            area_name: p.city ?? 'Bengaluru',
            latitude: p.latitude || 13.1007 + idx * 0.01,
            longitude: p.longitude || 77.5963 + idx * 0.01,
            format_tags: p.sports ? p.sports.slice(0, 3) : ['Football', 'Cricket'],
            photos:
              p.photos && p.photos.length > 0
                ? p.photos
                : ['https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&auto=format&fit=crop&q=80'],
            amenities: ['Showers', 'Changing Rooms', 'Seating Area', 'Cafe', 'Lockers'],
            description: p.description || 'Sports venue',
          };
        });
        setVenues(remoteEnriched);
      } else {
        setVenues([]);
      }
    } catch {
      setVenues([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadVenues();
  }, [loadVenues]);

  // Handle open venue details (Screen 3)
  const handleOpenVenue = (venueId?: string) => {
    if (!venueId) return;
    if (onOpenTurfDetail) {
      onOpenTurfDetail(venueId);
    } else {
      setSelectedVenueId(venueId);
      setIsTurfDetailVisible(true);
    }
  };

  const handleToggleFavorite = (venueId: string) => {
    setFavorites((prev) => ({
      ...prev,
      [venueId]: !prev[venueId],
    }));
  };

  // Filter application
  const filteredVenues = useMemo(() => {
    let list = [...venues];

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (v) =>
          v.venue_name.toLowerCase().includes(q) ||
          v.address?.toLowerCase().includes(q) ||
          v.area_name?.toLowerCase().includes(q) ||
          v.sports?.some((s) => s.toLowerCase().includes(q)) ||
          v.format_tags?.some((t) => t.toLowerCase().includes(q))
      );
    }

    // Sport filter
    if (filters.sport && filters.sport !== 'All') {
      const sp = filters.sport.toLowerCase();
      list = list.filter(
        (v) =>
          v.sports?.some((s) => s.toLowerCase().includes(sp)) ||
          v.format_tags?.some((t) => t.toLowerCase().includes(sp)) ||
          v.venue_name.toLowerCase().includes(sp)
      );
    }

    // Quick filter sorting / filtering
    if (quickFilter === 'top_rated') {
      list.sort((a, b) => b.rating - a.rating || b.review_count - a.review_count);
    } else if (quickFilter === 'nearby') {
      list.sort((a, b) => a.distance_km - b.distance_km);
    }

    return list;
  }, [venues, searchQuery, filters, quickFilter]);

  // Featured Venue
  const featuredVenue = useMemo(() => {
    return venues[0] || null;
  }, [venues]);

  // Nearby Single Venue
  const nearbyFeaturedVenue = useMemo(() => {
    return venues[1] || venues[0] || null;
  }, [venues]);

  // =========================================================================
  // RENDER SCREEN 2: DISCOVER VENUES (DIRECTORY)
  // =========================================================================
  const renderDirectoryScreen = () => {
    return (
      <View style={[styles.directoryContainer, { backgroundColor: colors.bg }]}>
        {/* Top Header: Back Arrow + "Turfs & Venues" */}
        <View style={styles.directoryHeader}>
          <TouchableOpacity
            style={[styles.backButtonCircle, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
            onPress={() => setScreenMode('home')}
            accessibilityLabel="Back to Turfs Home"
          >
            <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.directoryHeaderTitle, { color: colors.textPrimary }]}>Turfs & Venues</Text>
          <View style={{ width: 38 }} />
        </View>

        {/* Search Bar */}
        <View style={styles.directorySearchSection}>
          <View style={[styles.directorySearchPill, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
            <Ionicons name="search" size={17} color={colors.textMuted} style={{ marginRight: 8 }} />
            <TextInput
              style={[styles.directorySearchInput, { color: colors.textPrimary }]}
              placeholder="Search turfs or venues"
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Filters Row: Filter Icon + Pills (All, Sport, Distance, Rating) */}
        <View style={styles.filterPillsRow}>
          <TouchableOpacity
            style={[styles.filterIconButton, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
            onPress={() => setIsFilterModalVisible(true)}
            accessibilityLabel="Filter Options"
          >
            <Ionicons name="options-outline" size={18} color={colors.textPrimary} />
          </TouchableOpacity>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterPillsScroll}>
            {/* All Pill */}
            <TouchableOpacity
              style={[
                styles.filterPill,
                { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                filters.sport === 'All' && [styles.filterPillActive, { backgroundColor: colors.accent, borderColor: colors.accent }],
              ]}
              onPress={() => setFilters((prev) => ({ ...prev, sport: 'All' }))}
            >
              <Text
                style={[
                  styles.filterPillText,
                  { color: colors.textSecondary },
                  filters.sport === 'All' && [styles.filterPillTextActive, { color: isDark ? '#050505' : '#FFFFFF', fontWeight: '700' }],
                ]}
              >
                All
              </Text>
            </TouchableOpacity>

            {/* Sport Pill */}
            <TouchableOpacity
              style={[
                styles.filterPill,
                { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                filters.sport !== 'All' && [styles.filterPillActive, { backgroundColor: colors.accent, borderColor: colors.accent }],
              ]}
              onPress={() => setIsFilterModalVisible(true)}
            >
              <Text
                style={[
                  styles.filterPillText,
                  { color: colors.textSecondary },
                  filters.sport !== 'All' && [styles.filterPillTextActive, { color: isDark ? '#050505' : '#FFFFFF', fontWeight: '700' }],
                ]}
              >
                {filters.sport !== 'All' ? filters.sport : 'Sport'}
              </Text>
              <Ionicons
                name="chevron-down"
                size={13}
                color={filters.sport !== 'All' ? (isDark ? '#050505' : '#FFFFFF') : colors.textSecondary}
                style={{ marginLeft: 4 }}
              />
            </TouchableOpacity>

            {/* Distance Pill */}
            <TouchableOpacity
              style={[styles.filterPill, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
              onPress={() => {
                setQuickFilter('nearby');
              }}
            >
              <Text style={[styles.filterPillText, { color: colors.textSecondary }]}>Distance</Text>
              <Ionicons name="chevron-down" size={13} color={colors.textSecondary} style={{ marginLeft: 4 }} />
            </TouchableOpacity>

            {/* Rating Pill */}
            <TouchableOpacity
              style={[styles.filterPill, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
              onPress={() => {
                setQuickFilter((prev) => (prev === 'top_rated' ? 'nearby' : 'top_rated'));
              }}
            >
              <Text style={[styles.filterPillText, { color: colors.textSecondary }]}>Rating</Text>
              <Ionicons name="chevron-down" size={13} color={colors.textSecondary} style={{ marginLeft: 4 }} />
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Subheader: Venues Count & Map Toggle */}
        <View style={styles.countAndMapRow}>
          <Text style={[styles.venuesCountText, { color: colors.textSecondary }]}>
            {`${filteredVenues.length} ${filteredVenues.length === 1 ? 'venue' : 'venues'} found`}
          </Text>

          <TouchableOpacity
            style={[styles.mapToggleBtn, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
            onPress={() => setIsMapDiscoveryVisible(true)}
            activeOpacity={0.8}
          >
            <Text style={[styles.mapToggleText, { color: colors.accent }]}>Map</Text>
            <Ionicons name="map-outline" size={14} color={colors.accent} style={{ marginLeft: 5 }} />
          </TouchableOpacity>
        </View>

        {/* Vertical Venue List matching Screen 2 */}
        <ScrollView
          style={[styles.venuesScroll, { backgroundColor: colors.bg }]}
          contentContainerStyle={styles.venuesScrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => loadVenues(true)}
              tintColor={colors.accent}
              colors={[colors.accent]}
            />
          }
        >
          {filteredVenues.length === 0 && !isLoading ? (
            <View style={[styles.emptyVenuesCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <Ionicons name="football-outline" size={32} color={colors.accent} style={{ marginBottom: 8 }} />
              <Text style={[styles.emptyVenuesTitle, { color: colors.textPrimary }]}>No venues found</Text>
              <Text style={[styles.emptyVenuesSubtitle, { color: colors.textSecondary }]}>Try adjusting your filters or search terms.</Text>
            </View>
          ) : (
            filteredVenues.map((venue) => {
            const photo =
              venue.photos && venue.photos.length > 0
                ? venue.photos[0]
                : 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&auto=format&fit=crop&q=80';

            const tags = venue.format_tags || ['Football', 'Cricket', '+2'];

            return (
              <TouchableOpacity
                key={venue.id || venue.venue_name}
                style={[styles.directoryVenueCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
                onPress={() => handleOpenVenue(venue.id)}
                activeOpacity={0.88}
              >
                {/* Photo */}
                <Image source={{ uri: photo }} style={styles.directoryVenueThumb} resizeMode="cover" />

                {/* Details */}
                <View style={styles.directoryVenueInfo}>
                  <Text style={[styles.directoryVenueTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                    {venue.venue_name}
                  </Text>

                  {/* Rating & Distance */}
                  <View style={styles.directoryVenueMetaRow}>
                    <Ionicons name="star" size={13} color="#FBBF24" style={{ marginRight: 3 }} />
                    <Text style={[styles.directoryVenueRatingText, { color: colors.textSecondary }]}>
                      {venue.rating} ({venue.review_count})
                    </Text>
                    <Text style={[styles.directoryVenueDot, { color: colors.textSecondary }]}>•</Text>
                    <Text style={[styles.directoryVenueDistanceText, { color: colors.textSecondary }]}>{venue.distance_km} km</Text>
                  </View>

                  {/* Sport Tags */}
                  <View style={styles.directoryVenueTagsRow}>
                    {tags.map((tag, tIdx) => (
                      <View key={tIdx} style={[styles.directoryTagPill, { backgroundColor: isDark ? '#141820' : '#E5E7EB' }]}>
                        <Text style={[styles.directoryTagText, { color: colors.textSecondary }]}>{tag}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                {/* Book Action Button */}
                <TouchableOpacity
                  style={[styles.directoryBookBtn, { backgroundColor: colors.accent }]}
                  onPress={() => handleOpenVenue(venue.id)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.directoryBookBtnText, { color: isDark ? '#050505' : '#FFFFFF' }]}>Book</Text>
                </TouchableOpacity>
              </TouchableOpacity>
            );
          })
        )}

          <View style={{ height: 110 }} />
        </ScrollView>
      </View>
    );
  };

  // =========================================================================
  // RENDER SCREEN 1: TURFS & VENUES HOME
  // =========================================================================
  return (
    <View style={[styles.rootContainer, { backgroundColor: colors.bg }]}>
      {screenMode === 'directory' ? (
        renderDirectoryScreen()
      ) : (
        <ScrollView
          style={[styles.homeScrollView, { backgroundColor: colors.bg }]}
          contentContainerStyle={styles.homeScrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => loadVenues(true)}
              tintColor={colors.accent}
              colors={[colors.accent]}
            />
          }
        >
          {/* 1. Header Bar: FORAY Wordmark with illuminated O, Bell with dot, Profile Avatar */}
          <View style={styles.topHeader}>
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
              <Text style={[styles.brandTitle, { color: colors.textPrimary }]}>
                F<Text style={[styles.brandAccentO, { color: colors.accent }]}>O</Text>RAY
              </Text>
            </View>

            <View style={styles.headerRight}>
              <TouchableOpacity
                style={[styles.headerIconButton, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
                onPress={() => onOpenNotificationModal?.()}
                activeOpacity={0.7}
                accessibilityLabel="Notifications"
              >
                <Ionicons name="notifications-outline" size={22} color={colors.textPrimary} />
                <View style={[styles.unreadDot, { backgroundColor: colors.accent }]} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.avatarButton, { borderColor: colors.borderSubtle }]}
                onPress={() => navigation.navigate('MainTabs', { screen: 'Profile' } as any)}
                activeOpacity={0.8}
              >
                <Image
                  source={{
                    uri: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
                  }}
                  style={styles.avatarImage}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* 2. Main Title and Subtitle */}
          <View style={styles.titleSection}>
            <Text style={[styles.mainTitle, { color: colors.textPrimary }]}>Turfs & Venues</Text>
            <Text style={[styles.subTitle, { color: colors.textSecondary }]}>
              Discover, book and play at the best turfs and venues near you.
            </Text>
          </View>

          {/* 3. Search Bar */}
          <TouchableOpacity
            style={[styles.searchPill, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
            onPress={() => setScreenMode('directory')}
            activeOpacity={0.88}
          >
            <Ionicons name="search" size={18} color={colors.textMuted} style={{ marginRight: 10 }} />
            <Text style={[styles.searchPlaceholder, { color: colors.textMuted }]}>Search turfs, venues or sports</Text>
          </TouchableOpacity>

          {/* 4. Quick Filters Row: 📍 Nearby, ⭐ Top Rated, 🏷 Offers, 📅 Booked */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickFiltersScroll}
          >
            {/* Nearby */}
            <TouchableOpacity
              style={[
                styles.quickFilterChip,
                { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                quickFilter === 'nearby' && [styles.quickFilterChipActive, { backgroundColor: colors.accent, borderColor: colors.accent }],
              ]}
              onPress={() => setQuickFilter('nearby')}
              activeOpacity={0.75}
            >
              <Ionicons
                name="location-sharp"
                size={14}
                color={quickFilter === 'nearby' ? (isDark ? '#050505' : '#FFFFFF') : colors.textPrimary}
                style={{ marginRight: 4 }}
              />
              <Text
                style={[
                  styles.quickFilterChipText,
                  { color: colors.textPrimary },
                  quickFilter === 'nearby' && [styles.quickFilterChipTextActive, { color: isDark ? '#050505' : '#FFFFFF', fontWeight: '700' }],
                ]}
              >
                Nearby
              </Text>
            </TouchableOpacity>

            {/* Top Rated */}
            <TouchableOpacity
              style={[
                styles.quickFilterChip,
                { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                quickFilter === 'top_rated' && [styles.quickFilterChipActive, { backgroundColor: colors.accent, borderColor: colors.accent }],
              ]}
              onPress={() => setQuickFilter('top_rated')}
              activeOpacity={0.75}
            >
              <Ionicons
                name="star-outline"
                size={14}
                color={quickFilter === 'top_rated' ? (isDark ? '#050505' : '#FFFFFF') : colors.textPrimary}
                style={{ marginRight: 4 }}
              />
              <Text
                style={[
                  styles.quickFilterChipText,
                  { color: colors.textPrimary },
                  quickFilter === 'top_rated' && [styles.quickFilterChipTextActive, { color: isDark ? '#050505' : '#FFFFFF', fontWeight: '700' }],
                ]}
              >
                Top Rated
              </Text>
            </TouchableOpacity>

            {/* Offers */}
            <TouchableOpacity
              style={[
                styles.quickFilterChip,
                { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                quickFilter === 'offers' && [styles.quickFilterChipActive, { backgroundColor: colors.accent, borderColor: colors.accent }],
              ]}
              onPress={() => setQuickFilter('offers')}
              activeOpacity={0.75}
            >
              <Ionicons
                name="pricetag-outline"
                size={14}
                color={quickFilter === 'offers' ? (isDark ? '#050505' : '#FFFFFF') : colors.textPrimary}
                style={{ marginRight: 4 }}
              />
              <Text
                style={[
                  styles.quickFilterChipText,
                  { color: colors.textPrimary },
                  quickFilter === 'offers' && [styles.quickFilterChipTextActive, { color: isDark ? '#050505' : '#FFFFFF', fontWeight: '700' }],
                ]}
              >
                Offers
              </Text>
            </TouchableOpacity>

            {/* Booked */}
            <TouchableOpacity
              style={[
                styles.quickFilterChip,
                { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                quickFilter === 'booked' && [styles.quickFilterChipActive, { backgroundColor: colors.accent, borderColor: colors.accent }],
              ]}
              onPress={() => {
                setQuickFilter('booked');
                setIsMyBookingsVisible(true);
              }}
              activeOpacity={0.75}
            >
              <Ionicons
                name="calendar-outline"
                size={14}
                color={quickFilter === 'booked' ? (isDark ? '#050505' : '#FFFFFF') : colors.textPrimary}
                style={{ marginRight: 4 }}
              />
              <Text
                style={[
                  styles.quickFilterChipText,
                  { color: colors.textPrimary },
                  quickFilter === 'booked' && [styles.quickFilterChipTextActive, { color: isDark ? '#050505' : '#FFFFFF', fontWeight: '700' }],
                ]}
              >
                Booked
              </Text>
            </TouchableOpacity>
          </ScrollView>

          {/* 5. Featured Carousel Card */}
          {featuredVenue ? (
            <View style={styles.featuredSection}>
              <TouchableOpacity
                style={[styles.featuredCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
                onPress={() => handleOpenVenue(featuredVenue.id)}
                activeOpacity={0.9}
              >
                <Image
                  source={{
                    uri:
                      featuredVenue.photos?.[0] ||
                      'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=1000&auto=format&fit=crop&q=80',
                  }}
                  style={styles.featuredCardPhoto}
                  resizeMode="cover"
                />
                <View style={styles.featuredCardOverlay}>
                  {/* ⭐ Featured Badge */}
                  <View style={[styles.featuredBadge, { backgroundColor: colors.accent }]}>
                    <Ionicons name="star" size={12} color={isDark ? '#050505' : '#FFFFFF'} style={{ marginRight: 4 }} />
                    <Text style={[styles.featuredBadgeText, { color: isDark ? '#050505' : '#FFFFFF' }]}>Featured</Text>
                  </View>

                  {/* Bottom title & arrow row */}
                  <View style={styles.featuredCardBottomRow}>
                    <View style={{ flex: 1, marginRight: 12 }}>
                      <Text style={styles.featuredCardTitle}>{featuredVenue.venue_name}</Text>
                      <Text style={styles.featuredCardSubtitle}>
                        {featuredVenue.format_tags?.join(' • ') || featuredVenue.area_name || 'Sports Venue'}
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.featuredArrowBtn}
                      onPress={() => handleOpenVenue(featuredVenue.id)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>

              {/* Pagination Dots */}
              <View style={styles.paginationDotsRow}>
                <View style={[styles.paginationDot, styles.paginationDotActive, { backgroundColor: colors.accent }]} />
                <View style={[styles.paginationDot, { backgroundColor: isDark ? '#2D323A' : '#E5E7EB' }]} />
                <View style={[styles.paginationDot, { backgroundColor: isDark ? '#2D323A' : '#E5E7EB' }]} />
              </View>
            </View>
          ) : (
            <View style={[styles.emptyVenuesCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <Ionicons name="football-outline" size={32} color={colors.accent} style={{ marginBottom: 8 }} />
              <Text style={[styles.emptyVenuesTitle, { color: colors.textPrimary }]}>No venues available</Text>
              <Text style={[styles.emptyVenuesSubtitle, { color: colors.textSecondary }]}>No sports turfs or venues are currently listed in this area.</Text>
            </View>
          )}

          {/* 6. "Book by Sport" Section (4x2 Grid of 8 Compact Tiles) */}
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionHeaderTitle, { color: colors.textPrimary }]}>Book by Sport</Text>
            <TouchableOpacity onPress={() => setScreenMode('directory')}>
              <Text style={[styles.seeAllLink, { color: colors.accent }]}>See All &gt;</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.bookBySportGrid}>
            {BOOK_BY_SPORT_ITEMS.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.sportTile, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
                onPress={() => {
                  if (item.id === 'more') {
                    setIsFilterModalVisible(true);
                  } else {
                    setFilters((prev) => ({ ...prev, sport: item.name }));
                    setScreenMode('directory');
                  }
                }}
                activeOpacity={0.78}
              >
                <Ionicons name={item.icon} size={24} color={colors.textPrimary} style={styles.sportTileIcon} />
                <Text style={[styles.sportTileLabel, { color: colors.textPrimary }]} numberOfLines={1}>
                  {item.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* 7. "Nearby Venues" Section */}
          {nearbyFeaturedVenue ? (
            <>
              <View style={[styles.sectionHeaderRow, { marginTop: Spacing.lg }]}>
                <Text style={[styles.sectionHeaderTitle, { color: colors.textPrimary }]}>Nearby Venues</Text>
                <TouchableOpacity onPress={() => setScreenMode('directory')}>
                  <Text style={[styles.seeAllLink, { color: colors.accent }]}>See All &gt;</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.nearbyVenueCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
                onPress={() => handleOpenVenue(nearbyFeaturedVenue.id)}
                activeOpacity={0.88}
              >
                <Image
                  source={{
                    uri:
                      nearbyFeaturedVenue.photos?.[0] ||
                      'https://images.unsplash.com/photo-1529900245534-47fbf02a44dd?w=800&auto=format&fit=crop&q=80',
                  }}
                  style={styles.nearbyVenueThumb}
                  resizeMode="cover"
                />
                <View style={styles.nearbyVenueInfo}>
                  <Text style={[styles.nearbyVenueTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                    {nearbyFeaturedVenue.venue_name}
                  </Text>
                  <Text style={[styles.nearbyVenueSub, { color: colors.textSecondary }]} numberOfLines={1}>
                    {nearbyFeaturedVenue.area_name || 'Bengaluru'} • {nearbyFeaturedVenue.distance_km} km
                  </Text>
                  <View style={styles.nearbyVenueRatingRow}>
                    <Ionicons name="star" size={13} color="#FBBF24" style={{ marginRight: 3 }} />
                    <Text style={[styles.nearbyVenueRatingText, { color: colors.textSecondary }]}>
                      {nearbyFeaturedVenue.rating} ({nearbyFeaturedVenue.review_count})
                    </Text>
                  </View>
                </View>

                <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </>
          ) : null}

          <View style={{ height: 120 }} />
        </ScrollView>
      )}

      {/* Screen 3: Turf Booking Detail Modal */}
      <TurfDetailModal
        visible={isTurfDetailVisible}
        venueId={selectedVenueId}
        onClose={() => {
          setIsTurfDetailVisible(false);
          setSelectedVenueId(null);
        }}
        onOpenMyBookings={() => {
          setIsTurfDetailVisible(false);
          setIsMyBookingsVisible(true);
        }}
      />

      {/* Filters Modal */}
      <TurfFiltersModal
        visible={isFilterModalVisible}
        filters={filters}
        resultCount={filteredVenues.length}
        onClose={() => setIsFilterModalVisible(false)}
        onApply={(newFilters: TurfFilterCriteria) => {
          setFilters(newFilters);
          setIsFilterModalVisible(false);
        }}
        onReset={() => {
          setFilters(DEFAULT_TURF_FILTERS);
        }}
      />

      {/* Map Discovery Modal */}
      <Modal
        visible={isMapDiscoveryVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setIsMapDiscoveryVisible(false)}
      >
        <TurfMapDiscoveryView
          venues={filteredVenues}
          userCity={userCity}
          filters={filters}
          onBack={() => setIsMapDiscoveryVisible(false)}
          onOpenFilters={() => setIsFilterModalVisible(true)}
          onSelectVenue={(id) => handleOpenVenue(id)}
          onToggleFavorite={handleToggleFavorite}
          favorites={favorites}
        />
      </Modal>

      {/* My Bookings Modal */}
      <MyBookingsModal
        visible={isMyBookingsVisible}
        onClose={() => setIsMyBookingsVisible(false)}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: FORAY.bg,
  },

  // Top Header Bar
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandTitle: {
    color: FORAY.white,
    fontSize: 22,
    fontFamily: FontFamily.bold,
    letterSpacing: 1.5,
  },
  brandAccentO: {
    color: FORAY.accent,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: FORAY.surface,
    borderWidth: 1,
    borderColor: FORAY.border,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: FORAY.accent,
  },
  avatarButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: FORAY.border,
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },

  // Main Title & Subtitle (Screen 1)
  homeScrollView: {
    flex: 1,
  },
  homeScrollContent: {
    paddingTop: 4,
  },
  titleSection: {
    paddingHorizontal: 16,
    marginTop: 8,
    marginBottom: 16,
  },
  mainTitle: {
    color: FORAY.white,
    fontSize: 28,
    fontFamily: FontFamily.bold,
    marginBottom: 4,
  },
  subTitle: {
    color: FORAY.textSecondary,
    fontSize: 13.5,
    fontFamily: FontFamily.regular,
    lineHeight: 19,
  },

  // Search Bar (Screen 1)
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: FORAY.surface,
    borderWidth: 1,
    borderColor: FORAY.border,
    borderRadius: 22,
    height: 44,
    marginHorizontal: 16,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  searchPlaceholder: {
    color: FORAY.textMuted,
    fontSize: 13.5,
    fontFamily: FontFamily.regular,
  },

  // Quick Filters Row (Screen 1)
  quickFiltersScroll: {
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 18,
  },
  quickFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: FORAY.surface,
    borderWidth: 1,
    borderColor: FORAY.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  quickFilterChipActive: {
    backgroundColor: FORAY.accent,
    borderColor: FORAY.accent,
  },
  quickFilterChipText: {
    color: FORAY.white,
    fontSize: 12.5,
    fontFamily: FontFamily.medium,
  },
  quickFilterChipTextActive: {
    color: FORAY.black,
    fontFamily: FontFamily.bold,
  },

  // Featured Carousel Card (Screen 1)
  emptyVenuesCard: {
    marginHorizontal: 16,
    backgroundColor: FORAY.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: FORAY.border,
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyVenuesTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  emptyVenuesSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#8E96A4',
    textAlign: 'center',
  },
  featuredSection: {
    paddingHorizontal: 16,
    marginBottom: 22,
  },
  featuredCard: {
    height: 180,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: FORAY.surface,
    borderWidth: 1,
    borderColor: FORAY.border,
  },
  featuredCardPhoto: {
    width: '100%',
    height: '100%',
  },
  featuredCardOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8, 9, 12, 0.45)',
    padding: 16,
    justifyContent: 'space-between',
  },
  featuredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(18, 21, 29, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  featuredBadgeText: {
    color: FORAY.white,
    fontSize: 11,
    fontFamily: FontFamily.semiBold,
  },
  featuredCardBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  featuredCardTitle: {
    color: FORAY.white,
    fontSize: 20,
    fontFamily: FontFamily.bold,
    marginBottom: 2,
  },
  featuredCardSubtitle: {
    color: '#CBD5E1',
    fontSize: 12.5,
    fontFamily: FontFamily.regular,
  },
  featuredArrowBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(18, 21, 29, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paginationDotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  paginationDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#334155',
  },
  paginationDotActive: {
    width: 18,
    borderRadius: 3,
    backgroundColor: FORAY.accent,
  },

  // Section Headers
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionHeaderTitle: {
    color: FORAY.white,
    fontSize: 17,
    fontFamily: FontFamily.bold,
  },
  seeAllLink: {
    color: FORAY.accent,
    fontSize: 13,
    fontFamily: FontFamily.semiBold,
  },

  // Book by Sport Grid (4x2)
  bookBySportGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 10,
  },
  sportTile: {
    width: (SCREEN_WIDTH - 32 - 30) / 4,
    height: 76,
    backgroundColor: FORAY.surface,
    borderWidth: 1,
    borderColor: FORAY.border,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  sportTileIcon: {
    marginBottom: 6,
  },
  sportTileLabel: {
    color: FORAY.white,
    fontSize: 11,
    fontFamily: FontFamily.medium,
    textAlign: 'center',
  },

  // Nearby Venues Compact Card (Screen 1)
  nearbyVenueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: FORAY.surface,
    borderWidth: 1,
    borderColor: FORAY.border,
    borderRadius: 14,
    marginHorizontal: 16,
    padding: 12,
  },
  nearbyVenueThumb: {
    width: 68,
    height: 68,
    borderRadius: 10,
    marginRight: 12,
  },
  nearbyVenueInfo: {
    flex: 1,
    marginRight: 8,
  },
  nearbyVenueTitle: {
    color: FORAY.white,
    fontSize: 15,
    fontFamily: FontFamily.bold,
    marginBottom: 3,
  },
  nearbyVenueSub: {
    color: FORAY.textSecondary,
    fontSize: 12,
    fontFamily: FontFamily.regular,
    marginBottom: 4,
  },
  nearbyVenueRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nearbyVenueRatingText: {
    color: FORAY.white,
    fontSize: 11.5,
    fontFamily: FontFamily.semiBold,
  },

  // =========================================================================
  // SCREEN 2: DIRECTORY STYLES
  // =========================================================================
  directoryContainer: {
    flex: 1,
    backgroundColor: FORAY.bg,
  },
  directoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backButtonCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: FORAY.surface,
    borderWidth: 1,
    borderColor: FORAY.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  directoryHeaderTitle: {
    color: FORAY.white,
    fontSize: 17,
    fontFamily: FontFamily.bold,
  },
  directorySearchSection: {
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  directorySearchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: FORAY.surface,
    borderWidth: 1,
    borderColor: FORAY.border,
    borderRadius: 22,
    height: 44,
    paddingHorizontal: 14,
  },
  directorySearchInput: {
    flex: 1,
    color: FORAY.white,
    fontSize: 13.5,
    fontFamily: FontFamily.regular,
  },
  filterPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    marginBottom: 12,
  },
  filterIconButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: FORAY.surface,
    borderWidth: 1,
    borderColor: FORAY.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  filterPillsScroll: {
    paddingRight: 16,
    gap: 8,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: FORAY.surface,
    borderWidth: 1,
    borderColor: FORAY.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  filterPillActive: {
    backgroundColor: FORAY.accent,
    borderColor: FORAY.accent,
  },
  filterPillText: {
    color: FORAY.white,
    fontSize: 12.5,
    fontFamily: FontFamily.medium,
  },
  filterPillTextActive: {
    color: FORAY.black,
    fontFamily: FontFamily.bold,
  },
  countAndMapRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  venuesCountText: {
    color: FORAY.textSecondary,
    fontSize: 13,
    fontFamily: FontFamily.regular,
  },
  mapToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  mapToggleText: {
    color: FORAY.accent,
    fontSize: 13,
    fontFamily: FontFamily.semiBold,
  },
  venuesScroll: {
    flex: 1,
  },
  venuesScrollContent: {
    paddingHorizontal: 16,
    gap: 10,
  },
  directoryVenueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: FORAY.surface,
    borderWidth: 1,
    borderColor: FORAY.border,
    borderRadius: 14,
    padding: 10,
  },
  directoryVenueThumb: {
    width: 72,
    height: 72,
    borderRadius: 10,
    marginRight: 12,
  },
  directoryVenueInfo: {
    flex: 1,
    marginRight: 8,
  },
  directoryVenueTitle: {
    color: FORAY.white,
    fontSize: 14.5,
    fontFamily: FontFamily.bold,
    marginBottom: 3,
  },
  directoryVenueMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },
  directoryVenueRatingText: {
    color: FORAY.white,
    fontSize: 11.5,
    fontFamily: FontFamily.semiBold,
  },
  directoryVenueDot: {
    color: FORAY.textMuted,
    marginHorizontal: 5,
    fontSize: 11,
  },
  directoryVenueDistanceText: {
    color: FORAY.textSecondary,
    fontSize: 11.5,
    fontFamily: FontFamily.regular,
  },
  directoryVenueTagsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  directoryTagPill: {
    backgroundColor: FORAY.surfaceSubtle,
    borderWidth: 1,
    borderColor: FORAY.border,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  directoryTagText: {
    color: '#CBD5E1',
    fontSize: 10,
    fontFamily: FontFamily.medium,
  },
  directoryBookBtn: {
    backgroundColor: FORAY.surfaceSubtle,
    borderWidth: 1,
    borderColor: FORAY.accent,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  directoryBookBtnText: {
    color: FORAY.accent,
    fontSize: 12.5,
    fontFamily: FontFamily.bold,
  },
});
