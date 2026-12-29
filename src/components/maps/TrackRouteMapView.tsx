// src/components/maps/TrackRouteMapView.tsx
// MapLibre Native Route Map View for Live Tracking, Session Review & Activity History
// Supports multiple real map styles: Dark Streets, Light Streets, Outdoor, and Satellite Hybrid
// Guaranteed zero-interruption GPS tracking and safe style-swapping lifecycle

import React, { useRef, useMemo, useEffect, useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Map,
  Camera,
  GeoJSONSource,
  Layer,
  Marker,
  type CameraRef,
  type MapRef,
} from '@maplibre/maplibre-react-native';
import {
  DEFAULT_CENTER_COORDINATES,
  isValidCoordinate,
} from '../../services/maplibre.config';
import {
  mapStyleRegistry,
  MapStyleId,
  MapStyleDefinition,
  DEFAULT_MAP_STYLE_ID,
} from '../../services/map-style-registry.service';
import { MapAppearanceModal } from './MapAppearanceModal';
import type { RoutePoint, TrackedActivityType } from '../../types/tracker';
import { FontFamily } from '../../theme';

interface TrackRouteMapViewProps {
  coordinates?: [number, number][]; // [longitude, latitude]
  currentPoint?: RoutePoint | null;
  interactive?: boolean;
  isLive?: boolean;
  activityType?: TrackedActivityType;
  style?: StyleProp<ViewStyle>;
  showControls?: boolean;
  showLayerButton?: boolean;
  attributionBottom?: number;
  initialCenter?: [number, number];
  initialZoom?: number;
  onFollowModeChange?: (isFollowing: boolean) => void;
  styleId?: MapStyleId;
  onOpenStyleSelector?: () => void;
  routeColor?: string;
}

export const TrackRouteMapView = React.memo(function TrackRouteMapView({
  coordinates = [],
  currentPoint,
  interactive = true,
  isLive = false,
  activityType = 'run',
  style,
  showControls = true,
  showLayerButton = true,
  attributionBottom = 6,
  initialCenter,
  initialZoom = 15,
  onFollowModeChange,
  styleId: propStyleId,
  onOpenStyleSelector,
  routeColor: propRouteColor,
}: TrackRouteMapViewProps) {
  const mapRef = useRef<MapRef>(null);
  const cameraRef = useRef<CameraRef>(null);

  // Active map style state
  const [currentStyleId, setCurrentStyleId] = useState<MapStyleId>(
    propStyleId || mapStyleRegistry.getCurrentStyleId()
  );
  const [styleDef, setStyleDef] = useState<MapStyleDefinition>(
    mapStyleRegistry.getStyleDefinition(currentStyleId)
  );
  const [styleLoadedVersion, setStyleLoadedVersion] = useState(0);
  const [isStyleLoading, setIsStyleLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isFollowingUser, setIsFollowingUser] = useState<boolean>(isLive);

  // Sync with registry subscriptions or prop updates
  useEffect(() => {
    if (propStyleId && propStyleId !== currentStyleId) {
      setCurrentStyleId(propStyleId);
      setStyleDef(mapStyleRegistry.getStyleDefinition(propStyleId));
      setIsStyleLoading(true);
    }
  }, [propStyleId, currentStyleId]);

  useEffect(() => {
    const unsubscribe = mapStyleRegistry.subscribe((newStyleId, newDef) => {
      setCurrentStyleId(newStyleId);
      setStyleDef(newDef);
      setIsStyleLoading(true);
    });
    return unsubscribe;
  }, []);

  // Failsafe timer so loading indicator disappears even if network tile delay occurs
  useEffect(() => {
    if (isStyleLoading) {
      const timer = setTimeout(() => {
        setIsStyleLoading(false);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [isStyleLoading]);

  // Filter valid route coordinates
  const validCoordinates = useMemo(() => {
    return coordinates.filter(([lng, lat]) => isValidCoordinate(lat, lng));
  }, [coordinates]);

  const effectiveRouteColor =
    propRouteColor || (currentStyleId === 'dark_streets' ? '#FFFFFF' : styleDef.routeColor);

  // Determine camera center coordinates
  const centerCoords: [number, number] = useMemo(() => {
    if (currentPoint && isValidCoordinate(currentPoint.latitude, currentPoint.longitude)) {
      return [currentPoint.longitude, currentPoint.latitude];
    }
    if (validCoordinates.length > 0) {
      return validCoordinates[validCoordinates.length - 1];
    }
    return initialCenter || DEFAULT_CENTER_COORDINATES;
  }, [currentPoint, validCoordinates, initialCenter]);

  // Fit bounds automatically for static completed route previews & detail views
  useEffect(() => {
    if (isLive || validCoordinates.length < 2 || !cameraRef.current) return;
    let minLng = Infinity;
    let maxLng = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const [lng, lat] of validCoordinates) {
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
    if (minLng < maxLng || minLat < maxLat) {
      cameraRef.current.fitBounds(
        [minLng, minLat, maxLng, maxLat],
        {
          padding: { top: 42, right: 42, bottom: 42, left: 42 },
          duration: 0,
        }
      );
    }
  }, [isLive, validCoordinates, styleLoadedVersion]);

  // GeoJSON LineString feature for the route
  const geojson = useMemo(() => {
    if (validCoordinates.length < 2) {
      return {
        type: 'FeatureCollection' as const,
        features: [],
      };
    }
    return {
      type: 'FeatureCollection' as const,
      features: [
        {
          type: 'Feature' as const,
          properties: {},
          geometry: {
            type: 'LineString' as const,
            coordinates: validCoordinates,
          },
        },
      ],
    };
  }, [validCoordinates]);

  // Follow camera in live mode if user has not panned away
  useEffect(() => {
    if (
      isLive &&
      isFollowingUser &&
      currentPoint &&
      isValidCoordinate(currentPoint.latitude, currentPoint.longitude) &&
      cameraRef.current
    ) {
      cameraRef.current.easeTo({
        center: [currentPoint.longitude, currentPoint.latitude],
        zoom: 16.5,
        duration: 800,
      });
    }
  }, [isLive, isFollowingUser, currentPoint]);

  // Handle user interaction (pan / pinch / zoom)
  const handleRegionWillChange = useCallback(
    (e: any) => {
      if (e?.nativeEvent?.userInteraction) {
        setIsFollowingUser(false);
        onFollowModeChange?.(false);
      }
    },
    [onFollowModeChange]
  );

  // Recenter button
  const handleRecenter = useCallback(() => {
    setIsFollowingUser(true);
    onFollowModeChange?.(true);

    const targetCoord: [number, number] =
      currentPoint && isValidCoordinate(currentPoint.latitude, currentPoint.longitude)
        ? [currentPoint.longitude, currentPoint.latitude]
        : centerCoords;

    if (cameraRef.current) {
      cameraRef.current.flyTo({
        center: targetCoord,
        zoom: 16.5,
        duration: 600,
      });
    }
  }, [currentPoint, centerCoords, onFollowModeChange]);

  // Style loaded callback - safely triggers route layer re-attachment
  const handleStyleLoaded = useCallback(() => {
    setIsStyleLoading(false);
    setStyleLoadedVersion((v) => v + 1);
  }, []);

  // Start & End markers
  const startMarkerCoord = validCoordinates.length > 0 ? validCoordinates[0] : null;
  const endMarkerCoord =
    !isLive && validCoordinates.length > 1
      ? validCoordinates[validCoordinates.length - 1]
      : null;

  return (
    <View style={[styles.container, style]}>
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
        onDidFinishLoadingStyle={handleStyleLoaded}
        onDidFinishLoadingMap={handleStyleLoaded}
        onRegionWillChange={handleRegionWillChange}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{
            center: centerCoords,
            zoom: initialZoom,
          }}
        />

        {/* Route Line Layer: key forces clean re-registration on newly loaded style */}
        {validCoordinates.length >= 2 ? (
          <GeoJSONSource
            id="routePolylineSource"
            key={`routeSource-${currentStyleId}-${styleLoadedVersion}`}
            data={geojson as any}
          >
            {/* Outline / Casing Layer for high contrast on all styles */}
            <Layer
              id="routeLineOutline"
              type="line"
              layout={{
                'line-cap': 'round',
                'line-join': 'round',
              }}
              paint={{
                'line-color': styleDef.casingColor,
                'line-width': 7.5,
                'line-opacity': 0.85,
              }}
            />
            {/* Vibrant route line with style-specific contrast color */}
            <Layer
              id="routeLineInner"
              type="line"
              layout={{
                'line-cap': 'round',
                'line-join': 'round',
              }}
              paint={{
                'line-color': effectiveRouteColor,
                'line-width': 4,
              }}
            />
          </GeoJSONSource>
        ) : null}

        {/* Start Point Marker */}
        {startMarkerCoord ? (
          <Marker
            id="startPin"
            key={`startPin-${currentStyleId}-${styleLoadedVersion}`}
            lngLat={startMarkerCoord}
          >
            <View style={styles.startMarker}>
              <View style={styles.startMarkerInner} />
            </View>
          </Marker>
        ) : null}

        {/* End Point Marker (completed session) */}
        {endMarkerCoord ? (
          <Marker
            id="endPin"
            key={`endPin-${currentStyleId}-${styleLoadedVersion}`}
            lngLat={endMarkerCoord}
          >
            <View style={styles.endMarker}>
              <Ionicons name="flag" size={11} color="#050505" />
            </View>
          </Marker>
        ) : null}

        {/* Current Live Location Puck */}
        {isLive && currentPoint && isValidCoordinate(currentPoint.latitude, currentPoint.longitude) ? (
          <Marker
            id="livePuck"
            key={`livePuck-${currentStyleId}-${styleLoadedVersion}`}
            lngLat={[currentPoint.longitude, currentPoint.latitude]}
          >
            <View style={[styles.puckOuterRing, { borderColor: effectiveRouteColor }]}>
              <View style={[styles.puckDot, { backgroundColor: effectiveRouteColor }]} />
            </View>
          </Marker>
        ) : null}
      </Map>

      {/* Floating Action Controls (Stacked Vertically on Right) */}
      {showControls && interactive ? (
        <View style={styles.controlsWrap} pointerEvents="box-none">
          {/* Layer Style Selector Button */}
          {showLayerButton ? (
            <TouchableOpacity
              style={styles.floatingBtn}
              onPress={() => {
                if (onOpenStyleSelector) {
                  onOpenStyleSelector();
                } else {
                  setIsModalVisible(true);
                }
              }}
              activeOpacity={0.8}
              accessibilityLabel="Change map style appearance"
            >
              <Ionicons name="layers-outline" size={20} color="#E5E7EB" />
            </TouchableOpacity>
          ) : null}

          {/* Recenter Button */}
          <TouchableOpacity
            style={[
              styles.floatingBtn,
              isFollowingUser && styles.recenterBtnActive,
            ]}
            onPress={handleRecenter}
            activeOpacity={0.8}
            accessibilityLabel="Recenter location"
          >
            <Ionicons
              name="locate"
              size={20}
              color={isFollowingUser ? '#FFFFFF' : '#9CA3AF'}
            />
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Restrained Style Loading Pill */}
      {isStyleLoading ? (
        <View style={styles.loadingPill} pointerEvents="none">
          <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 6 }} />
          <Text style={styles.loadingPillText}>Updating {styleDef.name}...</Text>
        </View>
      ) : null}

      {/* Attribution Badge */}
      <View style={[styles.attributionBadge, { bottom: attributionBottom }]}>
        <Text style={styles.attributionText}>{styleDef.attribution}</Text>
      </View>

      {/* Map Appearance Modal */}
      <MapAppearanceModal
        visible={isModalVisible}
        onClose={() => setIsModalVisible(false)}
        onSelectStyle={(newId) => {
          setCurrentStyleId(newId);
          setStyleDef(mapStyleRegistry.getStyleDefinition(newId));
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
    overflow: 'hidden',
    position: 'relative',
  },
  controlsWrap: {
    position: 'absolute',
    right: 16,
    bottom: 24,
    gap: 10,
    zIndex: 10,
  },
  floatingBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recenterBtnActive: {
    borderColor: '#FFFFFF',
    backgroundColor: '#141923',
  },
  loadingPill: {
    position: 'absolute',
    top: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(12, 17, 26, 0.92)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    zIndex: 15,
  },
  loadingPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#F1F5F9',
  },
  startMarker: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#050505',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  startMarkerInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  endMarker: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#050505',
    alignItems: 'center',
    justifyContent: 'center',
  },
  puckOuterRing: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  puckDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  attributionBadge: {
    position: 'absolute',
    left: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    zIndex: 5,
    maxWidth: '75%',
  },
  attributionText: {
    fontSize: 8.5,
    color: '#94A3B8',
  },
});
