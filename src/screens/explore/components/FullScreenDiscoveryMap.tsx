// FullScreenDiscoveryMap — Full-screen interactive map with bottom sheet
// Back action, search-in-area, category filters, photo markers, bottom preview.

import React, { useRef, useCallback, useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Dimensions,
  StatusBar,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Map,
  Camera,
  Marker,
  UserLocation,
  type CameraRef,
  type MapRef,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import {
  DEFAULT_MAP_STYLE,
  DEFAULT_CENTER_COORDINATES,
  MAP_ATTRIBUTION,
  isValidCoordinate,
} from '../../../services/maplibre.config';
import { EventPhotoMarker, UserLocationDot } from './EventPhotoMarker';
import { DiscoveryMapBottomSheet } from './DiscoveryMapBottomSheet';
import {
  DiscoveryPoiLayers,
  POI_CATEGORIES,
  POI_INTERACTIVE_LAYER_IDS,
  DEFAULT_POI_CATEGORIES,
  extractPoiFromFeature,
  type PoiCategory,
} from './DiscoveryPoiLayers';
import { FontFamily } from '../../../theme';
import type { RenderedMarker } from '../../../utils/mapClustering';
import type { BottomSheetItem, DiscoveryType } from '../DiscoverContext';
import type { ActivityWithDetails } from '../../../types/database';
import type { UserMatchProfile } from '../../../types/explore';
import type { CommunityWithDetails } from '../../../types/community';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const D = {
  bg: '#050505',
  surface: '#0C111A',
  border: 'rgba(255,255,255,0.08)',
  textPrimary: '#FFFFFF',
  textSecondary: '#9299A3',
  pill: 'rgba(12,17,26,0.9)',
};

const FILTER_TABS: { id: DiscoveryType; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'activities', label: 'Activities' },
  { id: 'people', label: 'People' },
  { id: 'communities', label: 'Communities' },
  { id: 'places', label: 'Places' },
];

interface FullScreenDiscoveryMapProps {
  centerCoordinates: [number, number];
  userCoordinates?: [number, number] | null;
  cameraTrigger?: number;
  markers: RenderedMarker[];
  communities?: CommunityWithDetails[];
  activePoiCategories?: PoiCategory[];
  onTogglePoiCategory?: (category: PoiCategory) => void;
  hasLocationPermission?: boolean;
  selectedItem: BottomSheetItem | null;
  activeType: DiscoveryType;
  onClose: () => void;
  onSelectMarker: (item: BottomSheetItem) => void;
  onSelectActivityFromStack?: (activity: ActivityWithDetails) => void;
  onDismissSelection: () => void;
  onViewDetails: (item: BottomSheetItem) => void;
  onChangeType: (type: DiscoveryType) => void;
  onSearchInArea: (center: [number, number], bounds?: [number, number, number, number]) => void;
  onZoomChange?: (zoom: number) => void;
  onBookmark?: (activityId: string) => void;
  isBookmarked?: (activityId: string) => boolean;
  onOpenFilters?: () => void;
  onRequestLocation?: () => Promise<[number, number] | null>;
  onSearchPress?: () => void;
  isLoading?: boolean;
}

export const FullScreenDiscoveryMap = React.memo(function FullScreenDiscoveryMap({
  centerCoordinates,
  userCoordinates = null,
  cameraTrigger = 0,
  markers,
  communities = [],
  activePoiCategories = DEFAULT_POI_CATEGORIES,
  onTogglePoiCategory,
  hasLocationPermission = false,
  selectedItem,
  activeType,
  onClose,
  onSelectMarker,
  onSelectActivityFromStack,
  onDismissSelection,
  onViewDetails,
  onChangeType,
  onSearchInArea,
  onZoomChange,
  onBookmark,
  isBookmarked,
  onOpenFilters,
  onRequestLocation,
  onSearchPress,
  isLoading = false,
}: FullScreenDiscoveryMapProps) {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapRef>(null);
  const cameraRef = useRef<CameraRef>(null);
  const [currentCenter, setCurrentCenter] = useState<[number, number]>(centerCoordinates);
  const [currentZoom, setCurrentZoom] = useState<number>(13);
  const [currentBounds, setCurrentBounds] = useState<[number, number, number, number] | undefined>(undefined);
  const [showSearchHere, setShowSearchHere] = useState(false);
  const [mapError, setMapError] = useState(false);
  const regionDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const safeCenter = useMemo<[number, number]>(() => {
    if (
      Array.isArray(centerCoordinates) &&
      centerCoordinates.length === 2 &&
      isValidCoordinate(centerCoordinates[1], centerCoordinates[0])
    ) {
      return centerCoordinates;
    }
    return DEFAULT_CENTER_COORDINATES;
  }, [centerCoordinates]);

  useEffect(() => {
    return () => {
      if (regionDebounceRef.current) clearTimeout(regionDebounceRef.current);
    };
  }, []);

  useEffect(() => {
    if (cameraTrigger > 0 && cameraRef.current) {
      cameraRef.current.flyTo({
        center: safeCenter,
        zoom: 13,
        duration: 450,
      });
    }
  }, [cameraTrigger, safeCenter]);

  const handleRecenter = useCallback(async () => {
    let targetCenter = userCoordinates || centerCoordinates;
    if (onRequestLocation) {
      const freshCoords = await onRequestLocation();
      if (freshCoords) targetCenter = freshCoords;
    }
    if (cameraRef.current) {
      cameraRef.current.flyTo({
        center: targetCenter,
        zoom: 13.5,
        duration: 550,
      });
      setCurrentZoom(13.5);
      onZoomChange?.(13.5);
      setShowSearchHere(false);
    }
  }, [userCoordinates, centerCoordinates, onRequestLocation, onZoomChange]);

  const handleRegionChange = useCallback((e: { nativeEvent: ViewStateChangeEvent }) => {
    const { center, zoom, bounds, userInteraction } = e.nativeEvent || {};
    if (regionDebounceRef.current) clearTimeout(regionDebounceRef.current);
    regionDebounceRef.current = setTimeout(() => {
      if (center) setCurrentCenter(center);
      if (typeof zoom === 'number') {
        setCurrentZoom(zoom);
        onZoomChange?.(zoom);
      }
      if (bounds) setCurrentBounds(bounds as [number, number, number, number]);
      if (userInteraction) setShowSearchHere(true);
    }, 350);
  }, [onZoomChange]);

  const handleMarkerPress = useCallback(
    (marker: RenderedMarker) => {
      if (marker.kind === 'single') {
        const rawItem = marker.activity.rawItem;
        if (rawItem) {
          onSelectMarker({ kind: 'activity', data: rawItem });
        }
      } else if (marker.kind === 'venue') {
        onSelectMarker({ kind: 'venue', data: marker.venue });
      } else if (marker.kind === 'cluster') {
        const nextZoom = Math.min(16, Math.max(15, currentZoom + 2));
        setCurrentZoom(nextZoom);
        onZoomChange?.(nextZoom);
        if (cameraRef.current) {
          cameraRef.current.flyTo({
            center: [marker.longitude, marker.latitude],
            zoom: nextZoom,
            duration: 550,
          });
        }
      }
    },
    [onSelectMarker, onZoomChange, currentZoom]
  );

  const selectedId = useMemo(() => {
    if (!selectedItem) return null;
    if (selectedItem.kind === 'activity') return selectedItem.data.id;
    if (selectedItem.kind === 'venue') return selectedItem.data.venueId;
    if (selectedItem.kind === 'poi') return selectedItem.data.id;
    if (selectedItem.kind === 'community') return selectedItem.data.id;
    if (selectedItem.kind === 'person') return selectedItem.data.profile.id;
    return null;
  }, [selectedItem]);

  const handleMapPress = useCallback(
    async (e: any) => {
      const point = e?.nativeEvent?.point;
      const lngLat = e?.nativeEvent?.lngLat;
      if (!point || !mapRef.current) return;
      try {
        const features = await mapRef.current.queryRenderedFeatures(
          [
            [point[0] - 18, point[1] - 18],
            [point[0] + 18, point[1] + 18],
          ],
          { layers: POI_INTERACTIVE_LAYER_IDS }
        );
        if (features && features.length > 0) {
          const poi = extractPoiFromFeature(features[0], lngLat);
          if (poi) {
            onSelectMarker({ kind: 'poi', data: poi });
            return;
          }
        }
      } catch {}
    },
    [onSelectMarker]
  );

  const showActivities = activeType === 'all' || activeType === 'activities';
  const showCommunities = activeType === 'all' || activeType === 'communities';

  const visibleCommunities = useMemo(
    () =>
      showCommunities
        ? communities.filter((c) => isValidCoordinate(c.latitude, c.longitude))
        : [],
    [showCommunities, communities]
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* Map */}
      <Map
        ref={mapRef}
        mapStyle={DEFAULT_MAP_STYLE}
        style={StyleSheet.absoluteFill}
        compass={false}
        logo={false}
        attribution={false}
        onPress={handleMapPress}
        onRegionDidChange={handleRegionChange}
        onDidFinishLoadingMap={() => setMapError(false)}
        onDidFailLoadingMap={() => setMapError(true)}
      >
        <DiscoveryPoiLayers activeCategories={activePoiCategories} />
        <Camera
          ref={cameraRef}
          initialViewState={{
            center: safeCenter,
            zoom: 13,
          }}
        />

        {hasLocationPermission && userCoordinates && (
          <Marker id="full-user-location-dot" lngLat={userCoordinates}>
            <UserLocationDot />
          </Marker>
        )}

        {showActivities && markers.map((m) => {
          if (!isValidCoordinate(m.latitude, m.longitude)) return null;
          const isSelected = selectedId != null && (
            (m.kind === 'single' && m.activity.id === selectedId) ||
            (m.kind === 'venue' && m.venue.venueId === selectedId) ||
            (m.kind === 'cluster' && m.id === selectedId)
          );

          if (m.kind === 'cluster') {
            return (
              <Marker
                key={m.id}
                id={m.id}
                lngLat={[m.longitude, m.latitude]}
                onPress={() => handleMarkerPress(m)}
              >
                <EventPhotoMarker
                  kind="cluster"
                  count={m.count}
                  isSelected={isSelected}
                  onPress={() => handleMarkerPress(m)}
                />
              </Marker>
            );
          }

          if (m.kind === 'venue') {
            const stackPhotos = m.venue.activities
              .map((a) => a.photoUrl)
              .filter((u): u is string => Boolean(u));
            return (
              <Marker
                key={m.id}
                id={m.id}
                lngLat={[m.longitude, m.latitude]}
                onPress={() => handleMarkerPress(m)}
              >
                <EventPhotoMarker
                  kind="venue"
                  stackPhotos={stackPhotos}
                  photoUrl={m.venue.venueImage}
                  categoryName={m.venue.activities[0]?.category}
                  count={m.count}
                  isSelected={isSelected}
                  onPress={() => handleMarkerPress(m)}
                  accessibilityLabel={`${m.count} activities at ${m.venue.venueName}`}
                />
              </Marker>
            );
          }

          if (m.kind === 'single') {
            return (
              <Marker
                key={m.id}
                id={m.id}
                lngLat={[m.longitude, m.latitude]}
                onPress={() => handleMarkerPress(m)}
              >
                <EventPhotoMarker
                  kind="activity"
                  photoUrl={m.activity.photoUrl}
                  categoryName={m.activity.category}
                  isSelected={isSelected}
                  onPress={() => handleMarkerPress(m)}
                  accessibilityLabel={m.activity.title}
                />
              </Marker>
            );
          }

          return null;
        })}

        {visibleCommunities.map((c) => (
          <Marker
            key={`comm-${c.id}`}
            id={`comm-${c.id}`}
            lngLat={[Number(c.longitude), Number(c.latitude)]}
            onPress={() => onSelectMarker({ kind: 'community', data: c })}
          >
            <EventPhotoMarker
              kind="community"
              photoUrl={c.avatar_url || c.cover_url}
              categoryName="community"
              isSelected={selectedId === c.id}
              onPress={() => onSelectMarker({ kind: 'community', data: c })}
              accessibilityLabel={c.name}
            />
          </Marker>
        ))}
      </Map>

      {/* Top Controls */}
      <View style={[styles.topBar, { top: insets.top + 10 }]}>
        {/* Back + Search */}
        <View style={styles.searchRow}>
          <TouchableOpacity style={styles.backBtn} onPress={onClose} activeOpacity={0.8}>
            <Ionicons name="arrow-back" size={18} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.searchPill}
            onPress={onSearchPress}
            activeOpacity={0.85}
          >
            <Ionicons name="search-outline" size={15} color={D.textSecondary} />
            <Text style={styles.searchPlaceholder}>Search in this area</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.filterIconBtn}
            onPress={onOpenFilters}
            activeOpacity={0.8}
          >
            <Ionicons name="options-outline" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Category filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTER_TABS.map((tab) => {
            const isActive = activeType === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.filterTab, isActive && styles.filterTabActive]}
                onPress={() => onChangeType(tab.id)}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterTabText, isActive && styles.filterTabTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        {/* POI category multi-select filter strip */}
        {onTogglePoiCategory && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.poiFilterRow}
          >
            {POI_CATEGORIES.map((cat) => {
              const enabled = activePoiCategories.includes(cat.id);
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[styles.poiFilterChip, enabled && styles.poiFilterChipActive]}
                  onPress={() => onTogglePoiCategory(cat.id)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.poiDot, enabled && styles.poiDotActive]} />
                  <Text style={[styles.poiFilterText, enabled && styles.poiFilterTextActive]}>
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Search in area floating pill */}
      {showSearchHere && !selectedItem && (
        <TouchableOpacity
          style={[styles.searchHerePill, { top: insets.top + 162 }]}
          onPress={() => {
            setShowSearchHere(false);
            onSearchInArea(currentCenter, currentBounds);
          }}
          activeOpacity={0.85}
        >
          <Ionicons name="search-outline" size={13} color="#FFFFFF" />
          <Text style={styles.searchHereText}>Search in this area</Text>
        </TouchableOpacity>
      )}

      {/* Honest status pills for People privacy, Places availability, or Map error */}
      {activeType === 'people' && !selectedItem && (
        <View style={[styles.infoPill, { top: insets.top + 124 }]}>
          <Text style={styles.infoPillText}>
            Live user locations are private. Use Find your people on Discover home.
          </Text>
        </View>
      )}

      {activeType === 'places' && !selectedItem && (
        <View style={[styles.infoPill, { top: insets.top + 162 }]}>
          <Text style={styles.infoPillText}>
            Tap any place icon on the map to inspect details and directions.
          </Text>
        </View>
      )}

      {mapError && (
        <View style={[styles.infoPill, { top: insets.top + 170 }]}>
          <Text style={styles.infoPillText}>Map tiles unavailable. Check network connection.</Text>
        </View>
      )}

      {/* Map controls */}
      <View style={[styles.mapControls, { bottom: selectedItem ? 240 : 100 }]}>
        <TouchableOpacity style={styles.mapControlBtn} onPress={handleRecenter} activeOpacity={0.8}>
          <Ionicons name="locate-outline" size={18} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.mapControlDivider} />
        <TouchableOpacity
          style={styles.mapControlBtn}
          onPress={() => {
            const nextZoom = Math.min(18, currentZoom + 1.5);
            setCurrentZoom(nextZoom);
            if (cameraRef.current) {
              cameraRef.current.flyTo({ center: currentCenter, zoom: nextZoom, duration: 300 });
            }
          }}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.mapControlDivider} />
        <TouchableOpacity
          style={styles.mapControlBtn}
          onPress={() => {
            const nextZoom = Math.max(8, currentZoom - 1.5);
            setCurrentZoom(nextZoom);
            if (cameraRef.current) {
              cameraRef.current.flyTo({ center: currentCenter, zoom: nextZoom, duration: 300 });
            }
          }}
          activeOpacity={0.8}
        >
          <Ionicons name="remove" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Loading */}
      {isLoading && (
        <View style={[styles.loadingPill, { top: insets.top + 124 }]}>
          <ActivityIndicator size="small" color="#FFFFFF" />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      )}

      {/* Attribution */}
      {!selectedItem && (
        <Text style={[styles.attributionText, { bottom: Math.max(insets.bottom, 12) }]}>
          {MAP_ATTRIBUTION}
        </Text>
      )}

      {/* Bottom Sheet */}
      <DiscoveryMapBottomSheet
        item={selectedItem}
        onDismiss={onDismissSelection}
        onViewDetails={onViewDetails}
        onSelectActivityFromStack={onSelectActivityFromStack}
        onBookmark={onBookmark}
        isBookmarked={isBookmarked}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  topBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    gap: 10,
    paddingHorizontal: 14,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(12,17,26,0.9)',
    borderWidth: 1,
    borderColor: D.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(12,17,26,0.9)',
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: D.border,
  },
  searchPlaceholder: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: D.textSecondary,
  },
  filterIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(12,17,26,0.9)',
    borderWidth: 1,
    borderColor: D.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterRow: {
    gap: 8,
    paddingRight: 8,
  },
  filterTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(20,28,40,0.9)',
    borderWidth: 1,
    borderColor: D.border,
  },
  filterTabActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  filterTabText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: D.textSecondary,
  },
  filterTabTextActive: {
    color: '#000000',
  },
  poiFilterRow: {
    gap: 6,
    paddingRight: 8,
  },
  poiFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(12,17,26,0.86)',
    borderWidth: 1,
    borderColor: D.border,
  },
  poiFilterChipActive: {
    borderColor: 'rgba(255,255,255,0.32)',
    backgroundColor: 'rgba(20,28,40,0.95)',
  },
  poiDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4B5563',
  },
  poiDotActive: {
    backgroundColor: '#FFFFFF',
  },
  poiFilterText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: D.textSecondary,
  },
  poiFilterTextActive: {
    color: '#FFFFFF',
  },
  searchHerePill: {
    position: 'absolute',
    top: 140,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: 'rgba(12,17,26,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  searchHereText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  mapControls: {
    position: 'absolute',
    right: 14,
    backgroundColor: 'rgba(12,17,26,0.9)',
    borderWidth: 1,
    borderColor: D.border,
    borderRadius: 10,
    overflow: 'hidden',
  },
  mapControlBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapControlDivider: {
    height: 1,
    backgroundColor: D.border,
    marginHorizontal: 8,
  },
  loadingPill: {
    position: 'absolute',
    top: 150,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: 'rgba(12,17,26,0.92)',
    borderWidth: 1,
    borderColor: D.border,
  },
  loadingText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: D.textSecondary,
  },
  infoPill: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: SCREEN_WIDTH - 48,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 18,
    backgroundColor: 'rgba(12,17,26,0.92)',
    borderWidth: 1,
    borderColor: D.border,
  },
  infoPillText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: D.textSecondary,
    textAlign: 'center',
  },
  attributionText: {
    position: 'absolute',
    left: 14,
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: 'rgba(255,255,255,0.45)',
  },
});
