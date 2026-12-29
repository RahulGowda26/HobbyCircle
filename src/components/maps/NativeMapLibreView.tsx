// NativeMapLibreView — High-performance Native MapLibre map component for HobbyCircle
// Production-grade native vector map rendering for Android & iOS via MapLibre Native SDK
// Strict Monochrome aesthetic with real OSM OpenFreeMap Dark tiles
// Real data markers, selection, floating recenter/compass, and camera controls

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  ViewStyle,
  StyleProp,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Map,
  Camera,
  Marker,
  UserLocation,
  type CameraRef,
  type MapRef,
} from '@maplibre/maplibre-react-native';
import {
  DEFAULT_MAP_STYLE,
  MAP_PROVIDERS,
  MAP_ATTRIBUTION,
  DEFAULT_CENTER_COORDINATES,
  DEFAULT_ZOOM_LEVEL,
  isValidCoordinate,
  requestForegroundLocationPermission,
} from '../../services/maplibre.config';
import {
  mapStyleRegistry,
  MapStyleId,
  MapStyleDefinition,
} from '../../services/map-style-registry.service';
import { MapAppearanceModal } from './MapAppearanceModal';
import { FontFamily, FontSize, Radii } from '../../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface MapItem {
  id: string;
  title: string;
  type: 'activity' | 'turf' | 'community' | 'person';
  category?: string;
  latitude: number;
  longitude: number;
  subtitle?: string;
  rating?: number;
  posterUrl?: string;
  avatarUrl?: string;
  attendeeCount?: number;
  price?: number;
  distanceKm?: number;
  rawItem?: any;
}

export type NativeMapMarkerItem = MapItem;

interface NativeMapLibreViewProps {
  items?: MapItem[];
  markers?: MapItem[];
  selectedItemId?: string | null;
  selectedMarkerId?: string | null;
  onSelectItem?: (item: MapItem) => void;
  onSelectMarker?: (item: MapItem) => void;
  centerCoordinates?: [number, number]; // [lng, lat]
  initialCenterCoordinates?: [number, number]; // [lng, lat]
  zoomLevel?: number;
  initialZoom?: number;
  showUserLocation?: boolean;
  showControls?: boolean;
  showRecenterButton?: boolean;
  showCompassButton?: boolean;
  showLayerToggle?: boolean;
  interactive?: boolean;
  style?: StyleProp<ViewStyle>;
  headerOverlay?: React.ReactNode;
  bottomOverlay?: React.ReactNode;
  onCameraChange?: (center: [number, number], zoom: number) => void;
  onMapPress?: (coords: [number, number]) => void;
}

export const NativeMapLibreView = React.memo(function NativeMapLibreView({
  items = [],
  markers,
  selectedItemId,
  selectedMarkerId,
  onSelectItem,
  onSelectMarker,
  centerCoordinates = DEFAULT_CENTER_COORDINATES,
  initialCenterCoordinates,
  zoomLevel = DEFAULT_ZOOM_LEVEL,
  initialZoom,
  showUserLocation = true,
  showControls = true,
  showRecenterButton = true,
  showCompassButton = true,
  showLayerToggle = true,
  interactive = true,
  style,
  headerOverlay,
  bottomOverlay,
  onCameraChange,
  onMapPress,
}: NativeMapLibreViewProps) {
  const mapRef = useRef<MapRef>(null);
  const cameraRef = useRef<CameraRef>(null);

  const effectiveItems = markers ?? items;
  const effectiveSelectedId = selectedMarkerId !== undefined ? selectedMarkerId : selectedItemId;
  const effectiveSelectItem = onSelectMarker ?? onSelectItem;
  const effectiveCenter = initialCenterCoordinates ?? centerCoordinates ?? DEFAULT_CENTER_COORDINATES;
  const effectiveZoom = initialZoom ?? zoomLevel ?? DEFAULT_ZOOM_LEVEL;

  const [currentStyleId, setCurrentStyleId] = useState<MapStyleId>(
    mapStyleRegistry.getCurrentStyleId()
  );
  const [styleDef, setStyleDef] = useState<MapStyleDefinition>(
    mapStyleRegistry.getCurrentStyleDefinition()
  );
  const [isAppearanceModalVisible, setIsAppearanceModalVisible] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);
  const [hasLocationPermission, setHasLocationPermission] = useState(false);
  const [userLocationCoords, setUserLocationCoords] = useState<[number, number] | null>(null);

  // Sync with style registry changes
  useEffect(() => {
    const unsubscribe = mapStyleRegistry.subscribe((newId, newDef) => {
      setCurrentStyleId(newId);
      setStyleDef(newDef);
    });
    return unsubscribe;
  }, []);

  // Filter only items with strictly valid coordinates
  const validItems = useMemo(() => {
    return effectiveItems.filter((item) => isValidCoordinate(item.latitude, item.longitude));
  }, [effectiveItems]);

  // Request foreground permission on mount
  useEffect(() => {
    let isMounted = true;
    requestForegroundLocationPermission().then((granted) => {
      if (isMounted) setHasLocationPermission(granted);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Center camera when selected item changes
  useEffect(() => {
    if (effectiveSelectedId) {
      const selectedItem = validItems.find((it) => it.id === effectiveSelectedId);
      if (selectedItem && cameraRef.current) {
        cameraRef.current.flyTo({
          center: [selectedItem.longitude, selectedItem.latitude],
          zoom: 15,
          duration: 900,
        });
      }
    }
  }, [effectiveSelectedId, validItems]);

  // Recenter to user or default center
  const handleRecenter = useCallback(() => {
    if (cameraRef.current) {
      const target = userLocationCoords || effectiveCenter || DEFAULT_CENTER_COORDINATES;
      cameraRef.current.flyTo({
        center: target,
        zoom: 14.5,
        duration: 900,
      });
    }
  }, [userLocationCoords, effectiveCenter]);

  // Failsafe timer so map is never stuck behind loading spinner
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsMapReady(true);
    }, 600);
    return () => clearTimeout(timer);
  }, []);

  // Reset compass / north
  const handleResetNorth = useCallback(() => {
    if (cameraRef.current) {
      const target = userLocationCoords || effectiveCenter || DEFAULT_CENTER_COORDINATES;
      cameraRef.current.easeTo({
        center: target,
        bearing: 0,
        pitch: 0,
        duration: 500,
      });
    }
  }, [userLocationCoords, effectiveCenter]);

  // Open map style appearance selector
  const handleToggleStyle = useCallback(() => {
    setIsAppearanceModalVisible(true);
  }, []);

  // Icon selector per category
  const getCategoryIcon = (category?: string, type?: string): keyof typeof Ionicons.glyphMap => {
    if (type === 'turf') return 'football-outline';
    if (type === 'community') return 'people-outline';

    const cat = (category || '').toLowerCase();
    if (cat.includes('basket')) return 'basketball-outline';
    if (cat.includes('foot') || cat.includes('soccer')) return 'football-outline';
    if (cat.includes('tennis') || cat.includes('badminton') || cat.includes('squash')) return 'tennisball-outline';
    if (cat.includes('gym') || cat.includes('fitness') || cat.includes('weight')) return 'barbell-outline';
    if (cat.includes('run') || cat.includes('hike') || cat.includes('outdoor')) return 'walk-outline';
    if (cat.includes('game') || cat.includes('esport')) return 'game-controller-outline';
    if (cat.includes('music') || cat.includes('jam')) return 'musical-notes-outline';
    if (cat.includes('swim')) return 'water-outline';
    return 'sparkles-outline';
  };

  return (
    <View style={[styles.container, style]}>
      {/* MapLibre Native Native View */}
      <Map
        ref={mapRef}
        mapStyle={styleDef.styleSpec as any}
        style={StyleSheet.absoluteFill}
        dragPan={interactive}
        touchZoom={interactive}
        doubleTapZoom={interactive}
        touchRotate={interactive}
        touchPitch={interactive}
        compass={false}
        logo={false}
        attribution={false}
        onPress={(e: any) => {
          if (onMapPress && e?.geometry?.coordinates) {
            onMapPress(e.geometry.coordinates as [number, number]);
          }
        }}
        onDidFinishLoadingStyle={() => setIsMapReady(true)}
        onDidFinishLoadingMap={() => setIsMapReady(true)}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{
            center: centerCoordinates,
            zoom: zoomLevel,
          }}
        />

        {/* Real User Location Puck (Native Location Engine) */}
        {showUserLocation && hasLocationPermission ? (
          <UserLocation
            animated
            accuracy
            heading
            onPress={handleRecenter}
          />
        ) : null}

        {/* Real Markers with Genuine Coordinates */}
        {validItems.map((item) => {
          const isSelected = item.id === selectedItemId;
          const icon = getCategoryIcon(item.category, item.type);

          return (
            <Marker
              key={item.id}
              id={item.id}
              lngLat={[item.longitude, item.latitude]}
              onPress={() => onSelectItem?.(item)}
            >
              <View style={styles.markerWrapper}>
                <View
                  style={[
                    styles.markerBadge,
                    isSelected && styles.markerBadgeSelected,
                  ]}
                >
                  <Ionicons
                    name={icon}
                    size={16}
                    color={isSelected ? '#08090C' : '#FFFFFF'}
                  />
                  {item.attendeeCount && item.attendeeCount > 1 ? (
                    <View style={styles.countBubble}>
                      <Text style={styles.countBubbleText}>
                        {item.attendeeCount}
                      </Text>
                    </View>
                  ) : null}
                </View>
                {/* Pointer tip */}
                <View
                  style={[
                    styles.markerPointer,
                    isSelected && styles.markerPointerSelected,
                  ]}
                />
              </View>
            </Marker>
          );
        })}
      </Map>

      {/* Floating Header Overlay (e.g. Filter pills, search bar) */}
      {headerOverlay ? (
        <View style={styles.headerOverlayContainer} pointerEvents="box-none">
          {headerOverlay}
        </View>
      ) : null}

      {/* Floating Map Controls */}
      {showControls ? (
        <View style={styles.controlsCol} pointerEvents="box-none">
          {/* Compass / North button */}
          <TouchableOpacity
            style={styles.controlBtn}
            onPress={handleResetNorth}
            activeOpacity={0.8}
            accessibilityLabel="Reset north"
          >
            <Ionicons name="compass-outline" size={20} color="#FFFFFF" />
          </TouchableOpacity>

          {/* Recenter / Locate-me button */}
          <TouchableOpacity
            style={styles.controlBtn}
            onPress={handleRecenter}
            activeOpacity={0.8}
            accessibilityLabel="Current location"
          >
            <Ionicons name="locate-outline" size={20} color="#FFFFFF" />
          </TouchableOpacity>

          {/* Layers / Style Toggle */}
          <TouchableOpacity
            style={styles.controlBtn}
            onPress={handleToggleStyle}
            activeOpacity={0.8}
            accessibilityLabel="Toggle map style"
          >
            <Ionicons name="layers-outline" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Required Attribution Badge */}
      <View style={[styles.attributionBadge, bottomOverlay ? styles.attributionBadgeLifted : null]}>
        <Text style={styles.attributionText}>{styleDef.attribution}</Text>
      </View>

      {/* Bottom Overlay (e.g. Carousel, sheet preview) */}
      {bottomOverlay ? (
        <View style={styles.bottomOverlayContainer} pointerEvents="box-none">
          {bottomOverlay}
        </View>
      ) : null}

      {/* Loading Indicator while map tiles initialize */}
      {!isMapReady ? (
        <View style={styles.loadingBackdrop} pointerEvents="none">
          <ActivityIndicator size="small" color="#FFFFFF" />
        </View>
      ) : null}

      {/* Map Appearance Selector Modal */}
      <MapAppearanceModal
        visible={isAppearanceModalVisible}
        onClose={() => setIsAppearanceModalVisible(false)}
        onSelectStyle={(id) => {
          setCurrentStyleId(id);
          setStyleDef(mapStyleRegistry.getStyleDefinition(id));
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08090C',
    overflow: 'hidden',
    position: 'relative',
  },
  headerOverlayContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  bottomOverlayContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  controlsCol: {
    position: 'absolute',
    right: 16,
    top: 140,
    zIndex: 25,
    gap: 10,
  },
  controlBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(20, 20, 20, 0.85)',
    borderWidth: 1,
    borderColor: '#303030',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.35,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  markerWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#12141C',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.5,
        shadowRadius: 5,
      },
      android: {
        elevation: 5,
      },
    }),
  },
  markerBadgeSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
    transform: [{ scale: 1.15 }],
  },
  markerPointer: {
    width: 6,
    height: 6,
    backgroundColor: '#FFFFFF',
    transform: [{ rotate: '45deg' }],
    marginTop: -3,
  },
  markerPointerSelected: {
    backgroundColor: '#FFFFFF',
  },
  countBubble: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#08090C',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  countBubbleText: {
    fontFamily: FontFamily.bold,
    fontSize: 9,
    color: '#FFFFFF',
  },
  attributionBadge: {
    position: 'absolute',
    bottom: 6,
    left: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    zIndex: 10,
  },
  attributionBadgeLifted: {
    bottom: 220,
  },
  attributionText: {
    fontFamily: FontFamily.regular,
    fontSize: 9.5,
    color: '#8E8E93',
  },
  loadingBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#08090C',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 15,
  },
});
