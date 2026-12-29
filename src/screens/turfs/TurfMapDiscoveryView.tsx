// TurfMapDiscoveryView — Map and List Discovery View
// Conforms to Screen 2 in reference design:
// Header, Search, Map/List toggle, interactive map with markers & cards, sort and filter controls

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Image,
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeMapLibreView, type NativeMapMarkerItem } from '../../components/maps/NativeMapLibreView';
import { isValidCoordinate } from '../../services/maplibre.config';
import type { EnrichedVenue, TurfFilterCriteria } from './TurfTypes';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// STRICT MONOCHROME PALETTE
const BG_COLOR = '#090A0B';
const CARD_BG = '#141618';
const CARD_BORDER = '#202428';
const TEXT_PRIMARY = '#FFFFFF';
const TEXT_SECONDARY = '#94A3B8';
const TEXT_MUTED = '#64748B';
const PILL_ACTIVE_BG = '#FFFFFF';
const PILL_ACTIVE_TEXT = '#090A0B';

interface TurfMapDiscoveryViewProps {
  venues: EnrichedVenue[];
  userCity?: string;
  filters: TurfFilterCriteria;
  onBack: () => void;
  onOpenFilters: () => void;
  onSelectVenue: (venueId: string) => void;
  onToggleFavorite: (venueId: string) => void;
  favorites: Record<string, boolean>;
}

type SortOption = 'distance' | 'rating' | 'price_low' | 'price_high';

export const TurfMapDiscoveryView = React.memo(function TurfMapDiscoveryView({
  venues,
  userCity = 'Bengaluru',
  filters,
  onBack,
  onOpenFilters,
  onSelectVenue,
  onToggleFavorite,
  favorites,
}: TurfMapDiscoveryViewProps) {
  const insets = useSafeAreaInsets();
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('distance');
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [selectedVenueId, setSelectedVenueId] = useState<string>(
    venues[0]?.id || ''
  );

  // Filtered & sorted venues
  const displayedVenues = useMemo(() => {
    let list = [...venues];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (v) =>
          v.venue_name.toLowerCase().includes(q) ||
          v.address?.toLowerCase().includes(q) ||
          v.area_name?.toLowerCase().includes(q) ||
          v.sports?.some((s) => s.toLowerCase().includes(q))
      );
    }

    if (sortBy === 'distance') {
      list.sort((a, b) => a.distance_km - b.distance_km);
    } else if (sortBy === 'rating') {
      list.sort((a, b) => b.rating - a.rating);
    } else if (sortBy === 'price_low') {
      list.sort((a, b) => a.starting_price - b.starting_price);
    } else if (sortBy === 'price_high') {
      list.sort((a, b) => b.starting_price - a.starting_price);
    }

    return list;
  }, [venues, searchQuery, sortBy]);

  const activeVenue = useMemo(() => {
    return (
      displayedVenues.find((v) => v.id === selectedVenueId) ||
      displayedVenues[0] ||
      null
    );
  }, [displayedVenues, selectedVenueId]);

  const mapMarkers = useMemo<NativeMapMarkerItem[]>(() => {
    return displayedVenues
      .filter((v): v is typeof v & { id: string } => !!v.id && isValidCoordinate(v.latitude, v.longitude))
      .map((venue) => ({
        id: venue.id,
        latitude: venue.latitude,
        longitude: venue.longitude,
        title: venue.venue_name,
        subtitle: `₹${venue.starting_price}/hr`,
        type: 'turf' as const,
        rating: venue.rating,
        posterUrl: venue.photos?.[0],
        rawItem: venue,
      }));
  }, [displayedVenues]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* 1. Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.navBtn}
          onPress={onBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={22} color={TEXT_PRIMARY} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Turfs & Venues</Text>

        <View style={styles.locationChip}>
          <Ionicons name="location-sharp" size={13} color={TEXT_PRIMARY} />
          <Text style={styles.locationChipText}>{userCity}</Text>
          <Ionicons name="chevron-down" size={12} color={TEXT_SECONDARY} />
        </View>
      </View>

      {/* 2. Search & Filter Bar */}
      <View style={styles.searchRow}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={17} color={TEXT_MUTED} style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search in this area..."
            placeholderTextColor={TEXT_MUTED}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color={TEXT_MUTED} />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={styles.filterBtn}
          onPress={onOpenFilters}
          activeOpacity={0.8}
        >
          <Ionicons name="options-outline" size={20} color={TEXT_PRIMARY} />
        </TouchableOpacity>
      </View>

      {/* 3. Map / List Segmented Toggle */}
      <View style={styles.toggleRow}>
        <View style={styles.segmentedToggle}>
          <TouchableOpacity
            style={[styles.toggleBtn, viewMode === 'map' && styles.toggleBtnActive]}
            onPress={() => setViewMode('map')}
            activeOpacity={0.8}
          >
            <Text style={[styles.toggleBtnText, viewMode === 'map' && styles.toggleBtnTextActive]}>
              Map
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, viewMode === 'list' && styles.toggleBtnActive]}
            onPress={() => setViewMode('list')}
            activeOpacity={0.8}
          >
            <Text style={[styles.toggleBtnText, viewMode === 'list' && styles.toggleBtnTextActive]}>
              List
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 4. Main Body: Map Mode vs List Mode */}
      {viewMode === 'map' ? (
        <View style={styles.mapContainer}>
          {/* Genuine Native MapLibre Vector Map Surface */}
          <View style={styles.mapCanvas}>
            <NativeMapLibreView
              markers={mapMarkers}
              selectedMarkerId={selectedVenueId}
              onSelectMarker={(m) => setSelectedVenueId(m.id)}
              initialCenterCoordinates={
                activeVenue && isValidCoordinate(activeVenue.latitude, activeVenue.longitude)
                  ? [activeVenue.longitude, activeVenue.latitude]
                  : [77.5963, 13.1007]
              }
              initialZoom={13}
              showUserLocation={true}
              showRecenterButton={true}
              showCompassButton={true}
              showLayerToggle={true}
            />
          </View>

          {/* Bottom Sheet List in Map View */}
          <View style={styles.mapBottomSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Turfs Near You</Text>
              <TouchableOpacity
                style={styles.sortBtn}
                onPress={() => setShowSortDropdown(!showSortDropdown)}
                activeOpacity={0.8}
              >
                <Ionicons name="swap-vertical" size={14} color={TEXT_PRIMARY} />
                <Text style={styles.sortBtnText}>Sort</Text>
              </TouchableOpacity>
            </View>

            {/* Sort Dropdown Popup */}
            {showSortDropdown && (
              <View style={styles.sortDropdown}>
                {[
                  { id: 'distance', label: 'Distance: Nearest first' },
                  { id: 'rating', label: 'Rating: Highest first' },
                  { id: 'price_low', label: 'Price: Low to High' },
                  { id: 'price_high', label: 'Price: High to Low' },
                ].map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    style={styles.sortOptionRow}
                    onPress={() => {
                      setSortBy(s.id as any);
                      setShowSortDropdown(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.sortOptionText,
                        sortBy === s.id && styles.sortOptionTextActive,
                      ]}
                    >
                      {s.label}
                    </Text>
                    {sortBy === s.id && (
                      <Ionicons name="checkmark" size={15} color="#FFFFFF" />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Scrollable list of compact cards */}
            <ScrollView
              style={styles.sheetCardsScroll}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 140 }}
            >
              {displayedVenues.map((venue) => {
                const isFav = !!favorites[venue.id || ''];
                const isSelected = venue.id === selectedVenueId;

                return (
                  <TouchableOpacity
                    key={venue.id}
                    style={[
                      styles.compactCard,
                      isSelected && styles.compactCardHighlighted,
                    ]}
                    onPress={() => {
                      setSelectedVenueId(venue.id || '');
                      onSelectVenue(venue.id || '');
                    }}
                    activeOpacity={0.9}
                  >
                    <Image
                      source={{
                        uri:
                          venue.photos?.[0] ||
                          'https://images.unsplash.com/photo-1529900245534-47fbf82a0336?w=600&auto=format&fit=crop&q=80',
                      }}
                      style={styles.compactThumb}
                      resizeMode="cover"
                    />

                    <View style={styles.compactDetails}>
                      <View style={styles.compactTopRow}>
                        <Text style={styles.compactName} numberOfLines={1}>
                          {venue.venue_name}
                        </Text>
                        <TouchableOpacity
                          onPress={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(venue.id || '');
                          }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons
                            name={isFav ? 'heart' : 'heart-outline'}
                            size={18}
                            color={isFav ? '#FFFFFF' : TEXT_MUTED}
                          />
                        </TouchableOpacity>
                      </View>

                      <View style={styles.compactMetaRow}>
                        <Ionicons name="star" size={13} color="#FFFFFF" />
                        <Text style={styles.compactRatingText}>
                          {venue.rating.toFixed(1)} ({venue.review_count})
                        </Text>
                        <Text style={styles.compactMetaDot}>•</Text>
                        <Text style={styles.compactDistanceText}>
                          {venue.distance_km} km
                        </Text>
                      </View>

                      <View style={styles.compactAddressRow}>
                        <Ionicons name="location-outline" size={12} color={TEXT_MUTED} />
                        <Text style={styles.compactAddressText} numberOfLines={1}>
                          {venue.area_name || venue.address}
                        </Text>
                      </View>

                      <View style={styles.compactTagsRow}>
                        {venue.format_tags.slice(0, 3).map((tag, tIdx) => (
                          <View key={tIdx} style={styles.compactTagBadge}>
                            <Text style={styles.compactTagText}>{tag}</Text>
                          </View>
                        ))}
                      </View>

                      <View style={styles.compactFooterRow}>
                        <Text style={styles.compactPriceText}>
                          ₹{venue.starting_price}{' '}
                          <Text style={styles.compactPriceUnit}>/ hour</Text>
                        </Text>
                        <TouchableOpacity
                          style={styles.compactBookBtn}
                          onPress={() => onSelectVenue(venue.id || '')}
                          activeOpacity={0.85}
                        >
                          <Text style={styles.compactBookBtnText}>Book</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      ) : (
        /* Full List Mode */
        <ScrollView
          style={styles.listScrollView}
          contentContainerStyle={[styles.listContent, { paddingBottom: 140 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.listHeaderRow}>
            <Text style={styles.listHeaderCount}>
              {displayedVenues.length} Turfs Found
            </Text>
            <TouchableOpacity
              style={styles.sortBtn}
              onPress={() => setShowSortDropdown(!showSortDropdown)}
              activeOpacity={0.8}
            >
              <Ionicons name="swap-vertical" size={14} color={TEXT_PRIMARY} />
              <Text style={styles.sortBtnText}>Sort</Text>
            </TouchableOpacity>
          </View>

          {showSortDropdown && (
            <View style={styles.sortDropdownList}>
              {[
                { id: 'distance', label: 'Distance: Nearest first' },
                { id: 'rating', label: 'Rating: Highest first' },
                { id: 'price_low', label: 'Price: Low to High' },
                { id: 'price_high', label: 'Price: High to Low' },
              ].map((s) => (
                <TouchableOpacity
                  key={s.id}
                  style={styles.sortOptionRow}
                  onPress={() => {
                    setSortBy(s.id as any);
                    setShowSortDropdown(false);
                  }}
                >
                  <Text
                    style={[
                      styles.sortOptionText,
                      sortBy === s.id && styles.sortOptionTextActive,
                    ]}
                  >
                    {s.label}
                  </Text>
                  {sortBy === s.id && (
                    <Ionicons name="checkmark" size={15} color="#FFFFFF" />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}

          {displayedVenues.map((venue) => {
            const isFav = !!favorites[venue.id || ''];
            return (
              <TouchableOpacity
                key={venue.id}
                style={styles.fullListCard}
                onPress={() => onSelectVenue(venue.id || '')}
                activeOpacity={0.92}
              >
                <View style={styles.fullListImageWrapper}>
                  <Image
                    source={{
                      uri:
                        venue.photos?.[0] ||
                        'https://images.unsplash.com/photo-1529900245534-47fbf82a0336?w=800&auto=format&fit=crop&q=80',
                    }}
                    style={styles.fullListImage}
                    resizeMode="cover"
                  />
                  <View style={styles.fullListDistBadge}>
                    <Ionicons name="location-sharp" size={11} color="#FFFFFF" />
                    <Text style={styles.fullListDistText}>
                      {venue.distance_km} km
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.fullListFavBtn}
                    onPress={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(venue.id || '');
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons
                      name={isFav ? 'heart' : 'heart-outline'}
                      size={18}
                      color={isFav ? '#FFFFFF' : '#FFFFFF'}
                    />
                  </TouchableOpacity>
                </View>

                <View style={styles.fullListDetails}>
                  <View style={styles.fullListTitleRow}>
                    <Text style={styles.fullListName} numberOfLines={1}>
                      {venue.venue_name}
                    </Text>
                    <View style={styles.fullListRatingBadge}>
                      <Ionicons name="star" size={12} color="#FFFFFF" />
                      <Text style={styles.fullListRatingText}>
                        {venue.rating.toFixed(1)} ({venue.review_count})
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                    <Ionicons name="location-outline" size={13} color={TEXT_MUTED} style={{ marginRight: 3 }} />
                    <Text style={styles.fullListAddressText} numberOfLines={1}>
                      {venue.area_name || venue.address}
                    </Text>
                  </View>

                  <View style={styles.fullListTagsRow}>
                    {venue.format_tags.map((tag, tIdx) => (
                      <View key={tIdx} style={styles.compactTagBadge}>
                        <Text style={styles.compactTagText}>{tag}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.fullListFooterRow}>
                    <Text style={styles.fullListPriceText}>
                      ₹{venue.starting_price}{' '}
                      <Text style={styles.compactPriceUnit}>/ hour</Text>
                    </Text>
                    <TouchableOpacity
                      style={styles.fullListBookBtn}
                      onPress={() => onSelectVenue(venue.id || '')}
                      activeOpacity={0.88}
                    >
                      <Text style={styles.fullListBookBtnText}>Book Now</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG_COLOR,
  },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  navBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    letterSpacing: -0.3,
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 16,
  },
  locationChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: TEXT_PRIMARY,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    marginTop: 8,
    marginBottom: 10,
  },
  searchBar: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    color: TEXT_PRIMARY,
    fontSize: 14,
  },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleRow: {
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  segmentedToggle: {
    flexDirection: 'row',
    backgroundColor: CARD_BG,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    padding: 3,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  toggleBtnActive: {
    backgroundColor: PILL_ACTIVE_BG,
  },
  toggleBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: TEXT_SECONDARY,
  },
  toggleBtnTextActive: {
    color: PILL_ACTIVE_TEXT,
    fontWeight: '700',
  },
  // Map Container
  mapContainer: {
    flex: 1,
  },
  mapCanvas: {
    height: 290,
    backgroundColor: '#0F1215',
    position: 'relative',
    overflow: 'hidden',
    borderBottomWidth: 1,
    borderBottomColor: CARD_BORDER,
  },
  mapGridLineH1: {
    position: 'absolute',
    top: 90,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: '#1E242B',
  },
  mapGridLineH2: {
    position: 'absolute',
    top: 200,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: '#1E242B',
  },
  mapGridLineV1: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: SCREEN_WIDTH * 0.35,
    width: 1,
    backgroundColor: '#1E242B',
  },
  mapGridLineV2: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: SCREEN_WIDTH * 0.28,
    width: 1,
    backgroundColor: '#1E242B',
  },
  mapHighwayLine: {
    position: 'absolute',
    top: -20,
    bottom: -20,
    left: SCREEN_WIDTH * 0.48,
    width: 3,
    backgroundColor: '#2A333E',
  },
  mapAreaLabel: {
    position: 'absolute',
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    letterSpacing: 0.5,
  },
  mapRoadBadge: {
    position: 'absolute',
    backgroundColor: '#1C232B',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 0.5,
    borderColor: '#374151',
  },
  mapRoadBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#94A3B8',
  },
  // Map Markers
  mapMarkerCard: {
    position: 'absolute',
    backgroundColor: 'rgba(20, 22, 24, 0.94)',
    borderWidth: 1,
    borderColor: CARD_BORDER,
    borderRadius: 10,
    padding: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 4,
  },
  mapMarkerCardSelected: {
    borderColor: '#FFFFFF',
    backgroundColor: '#1A1D21',
  },
  markerThumb: {
    width: 32,
    height: 32,
    borderRadius: 6,
  },
  markerInfo: {
    paddingRight: 6,
  },
  markerTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    maxWidth: 90,
  },
  markerPrice: {
    fontSize: 10,
    fontWeight: '600',
    color: TEXT_SECONDARY,
  },
  markerPinPointer: {
    position: 'absolute',
    bottom: -6,
    left: 20,
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#141618',
  },
  // Controls
  mapControls: {
    position: 'absolute',
    top: 14,
    right: 14,
    gap: 8,
  },
  mapControlBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(20, 22, 24, 0.9)',
    borderWidth: 1,
    borderColor: CARD_BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Map Bottom Sheet
  mapBottomSheet: {
    flex: 1,
    backgroundColor: BG_COLOR,
    paddingTop: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  sheetTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: TEXT_PRIMARY,
  },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  sortBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: TEXT_PRIMARY,
  },
  sortDropdown: {
    position: 'absolute',
    top: 44,
    right: 16,
    zIndex: 99,
    backgroundColor: '#1A1D20',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    paddingVertical: 6,
    minWidth: 200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 8,
  },
  sortDropdownList: {
    backgroundColor: '#1A1D20',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    paddingVertical: 6,
    marginBottom: 12,
  },
  sortOptionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  sortOptionText: {
    fontSize: 13,
    color: TEXT_SECONDARY,
  },
  sortOptionTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  sheetCardsScroll: {
    flex: 1,
    paddingHorizontal: 16,
  },
  // Compact Venue Card
  compactCard: {
    flexDirection: 'row',
    backgroundColor: CARD_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    padding: 10,
    marginBottom: 10,
    gap: 12,
  },
  compactCardHighlighted: {
    borderColor: '#FFFFFF',
  },
  compactThumb: {
    width: 90,
    height: 90,
    borderRadius: 10,
  },
  compactDetails: {
    flex: 1,
    justifyContent: 'space-between',
  },
  compactTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  compactName: {
    fontSize: 14,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    flex: 1,
    paddingRight: 6,
  },
  compactMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  compactRatingText: {
    fontSize: 12,
    fontWeight: '600',
    color: TEXT_PRIMARY,
  },
  compactMetaDot: {
    fontSize: 11,
    color: TEXT_MUTED,
  },
  compactDistanceText: {
    fontSize: 12,
    color: TEXT_SECONDARY,
  },
  compactAddressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  compactAddressText: {
    fontSize: 11,
    color: TEXT_MUTED,
  },
  compactTagsRow: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 5,
  },
  compactTagBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  compactTagText: {
    fontSize: 10,
    color: TEXT_SECONDARY,
    fontWeight: '500',
  },
  compactFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  compactPriceText: {
    fontSize: 13,
    fontWeight: '700',
    color: TEXT_PRIMARY,
  },
  compactPriceUnit: {
    fontSize: 11,
    fontWeight: '400',
    color: TEXT_SECONDARY,
  },
  compactBookBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  compactBookBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#090A0B',
  },
  // Full List Mode
  listScrollView: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  listHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  listHeaderCount: {
    fontSize: 14,
    fontWeight: '600',
    color: TEXT_SECONDARY,
  },
  fullListCard: {
    backgroundColor: CARD_BG,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    overflow: 'hidden',
    marginBottom: 14,
  },
  fullListImageWrapper: {
    height: 160,
    width: '100%',
    position: 'relative',
  },
  fullListImage: {
    width: '100%',
    height: '100%',
  },
  fullListDistBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(15, 17, 20, 0.85)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  fullListDistText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  fullListFavBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(15, 17, 20, 0.85)',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullListDetails: {
    padding: 14,
  },
  fullListTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fullListName: {
    fontSize: 16,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    flex: 1,
    paddingRight: 8,
  },
  fullListRatingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  fullListRatingText: {
    fontSize: 13,
    fontWeight: '600',
    color: TEXT_PRIMARY,
  },
  fullListAddressText: {
    fontSize: 12,
    color: TEXT_MUTED,
    marginTop: 4,
  },
  fullListTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  fullListFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: CARD_BORDER,
  },
  fullListPriceText: {
    fontSize: 15,
    fontWeight: '700',
    color: TEXT_PRIMARY,
  },
  fullListBookBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  fullListBookBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#090A0B',
  },
});
