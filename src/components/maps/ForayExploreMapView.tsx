// src/components/maps/ForayExploreMapView.tsx
// FORAY — Production Native Map Component for Explore Nearby
// Implements Case 1 (Smart Clustering) & Case 2 (Same-Venue Grouping)
// Locked Visual System:
// - Near-black dark smoked styling
// - Distinct venue marker (squircle + building icon + count badge + name pill)
// - Cluster marker (dark circular pin + bold count + green dot badge)
// - Single activity marker (photo circle + pointer pin + category dot)
// - User location beacon (blue center dot with glowing aura)
// - Smooth camera transitions

import React, { useRef, useCallback, useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  Platform,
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
  DEFAULT_CENTER_COORDINATES,
  DEFAULT_MAP_STYLE,
  DEFAULT_ZOOM_LEVEL,
  isValidCoordinate,
  requestForegroundLocationPermission,
} from '../../services/maplibre.config';
import {
  type RenderedMarker,
  type MapCluster,
  type VenueGroup,
  type ExploreActivityItem,
} from '../../utils/mapClustering';
import { FontFamily, FontSize } from '../../theme';

interface ForayExploreMapViewProps {
  markers: RenderedMarker[];
  zoomLevel?: number;
  centerCoordinates?: [number, number]; // [lng, lat]
  interactive?: boolean;
  showControls?: boolean;
  showRecenterButton?: boolean;
  showCompassButton?: boolean;
  showUserLocation?: boolean;
  activitiesCount?: number;
  onTapCluster?: (cluster: MapCluster) => void;
  onTapVenue?: (venue: VenueGroup) => void;
  onTapActivity?: (activity: ExploreActivityItem) => void;
  onTapPill?: () => void;
  onRegionChange?: (center: [number, number], zoom: number) => void;
  style?: any;
}

export const ForayExploreMapView = React.memo(function ForayExploreMapView({
  markers,
  zoomLevel = 13,
  centerCoordinates = [77.6150, 13.0450], // Centered between Kalyan Nagar & Yelahanka
  interactive = true,
  showControls = true,
  showRecenterButton = true,
  showCompassButton = true,
  showUserLocation = true,
  activitiesCount,
  onTapCluster,
  onTapVenue,
  onTapActivity,
  onTapPill,
  onRegionChange,
  style,
}: ForayExploreMapViewProps) {
  const mapRef = useRef<MapRef>(null);
  const cameraRef = useRef<CameraRef>(null);

  const [hasLocationPermission, setHasLocationPermission] = useState(false);
  const [userCoords, setUserCoords] = useState<[number, number] | null>(null);

  useEffect(() => {
    let isMounted = true;
    requestForegroundLocationPermission().then((granted) => {
      if (isMounted) setHasLocationPermission(granted);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Recenter to user or initial center
  const handleRecenter = useCallback(() => {
    if (cameraRef.current) {
      const target = userCoords || centerCoordinates || DEFAULT_CENTER_COORDINATES;
      cameraRef.current.flyTo({
        center: target,
        zoom: 14.5,
        duration: 800,
      });
    }
  }, [userCoords, centerCoordinates]);

  // Reset compass north
  const handleResetNorth = useCallback(() => {
    if (cameraRef.current) {
      const target = userCoords || centerCoordinates || DEFAULT_CENTER_COORDINATES;
      cameraRef.current.easeTo({
        center: target,
        bearing: 0,
        pitch: 0,
        duration: 400,
      });
    }
  }, [userCoords, centerCoordinates]);

  // Smooth zoom to cluster
  const handleClusterPress = useCallback(
    (cluster: MapCluster) => {
      if (cameraRef.current) {
        cameraRef.current.flyTo({
          center: [cluster.longitude, cluster.latitude],
          zoom: Math.min(15.5, zoomLevel + 2.5),
          duration: 750,
        });
      }
      onTapCluster?.(cluster);
    },
    [zoomLevel, onTapCluster]
  );

  // Focus on venue
  const handleVenuePress = useCallback(
    (venue: VenueGroup) => {
      if (cameraRef.current) {
        cameraRef.current.flyTo({
          center: [venue.longitude, venue.latitude],
          zoom: 15,
          duration: 650,
        });
      }
      onTapVenue?.(venue);
    },
    [onTapVenue]
  );

  return (
    <View style={[styles.container, style]}>
      <Map
        ref={mapRef}
        mapStyle={DEFAULT_MAP_STYLE}
        style={StyleSheet.absoluteFill}
        dragPan={interactive}
        touchZoom={interactive}
        doubleTapZoom={interactive}
        touchRotate={interactive}
        touchPitch={interactive}
        compass={false}
        logo={false}
        attribution={false}
        onRegionDidChange={(e: any) => {
          if (e?.nativeEvent?.center && onRegionChange) {
            onRegionChange(e.nativeEvent.center, e.nativeEvent.zoom || zoomLevel);
          }
        }}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{
            center: centerCoordinates,
            zoom: zoomLevel,
          }}
        />

        {/* User Location */}
        {showUserLocation && hasLocationPermission ? (
          <UserLocation
            animated
            accuracy
            heading
            onPress={handleRecenter}
          />
        ) : null}

        {/* Rendered Markers (Clusters, Venues, Single Activities) */}
        {markers.map((m) => {
          if (!isValidCoordinate(m.latitude, m.longitude)) return null;

          if (m.kind === 'cluster') {
            return (
              <Marker
                key={m.id}
                id={m.id}
                lngLat={[m.longitude, m.latitude]}
                onPress={() => handleClusterPress(m.cluster)}
              >
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => handleClusterPress(m.cluster)}
                  style={styles.clusterMarkerContainer}
                  accessibilityRole="button"
                  accessibilityLabel={`Cluster with ${m.count} activities`}
                >
                  <View style={styles.clusterCircle}>
                    <Text style={styles.clusterCountText}>{m.count}</Text>
                    {/* Small vibrant green dot badge in top-right corner */}
                    <View style={styles.greenDotBadge} />
                  </View>
                  <View style={styles.markerPointerTip} />
                </TouchableOpacity>
              </Marker>
            );
          }

          if (m.kind === 'venue') {
            return (
              <Marker
                key={m.id}
                id={m.id}
                lngLat={[m.longitude, m.latitude]}
                onPress={() => handleVenuePress(m.venue)}
              >
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => handleVenuePress(m.venue)}
                  style={styles.venueMarkerContainer}
                  accessibilityRole="button"
                  accessibilityLabel={`Venue ${m.venue.venueName} with ${m.count} activities`}
                >
                  <View style={styles.venueSquircle}>
                    <Ionicons name="business" size={20} color="#A6BB58" />
                    {/* Activity count badge on top right */}
                    <View style={styles.venueCountBadge}>
                      <Text style={styles.venueCountBadgeText}>{m.count}</Text>
                    </View>
                  </View>
                  <View style={styles.venuePointerTip} />

                  {/* Dark smoked pill label below venue marker */}
                  <View style={styles.venueLabelPill}>
                    <Text style={styles.venueLabelTitle} numberOfLines={1}>
                      {m.venue.venueName}
                    </Text>
                    <Text style={styles.venueLabelSubtitle} numberOfLines={1}>
                      {m.count} activities today
                    </Text>
                  </View>
                </TouchableOpacity>
              </Marker>
            );
          }

          if (m.kind === 'single') {
            const act = m.activity;
            return (
              <Marker
                key={m.id}
                id={m.id}
                lngLat={[m.longitude, m.latitude]}
                onPress={() => onTapActivity?.(act)}
              >
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => onTapActivity?.(act)}
                  style={styles.singleMarkerContainer}
                  accessibilityRole="button"
                  accessibilityLabel={`Activity ${act.title}`}
                >
                  <View style={styles.singleThumbCircle}>
                    {act.photoUrl ? (
                      <Image source={{ uri: act.photoUrl }} style={styles.singleThumbImg} />
                    ) : (
                      <View style={styles.singleThumbFallback}>
                        <Ionicons name="fitness-outline" size={16} color="#FFFFFF" />
                      </View>
                    )}
                    {/* Small category dot badge */}
                    <View style={styles.categoryDotBadge} />
                  </View>
                  <View style={styles.singlePointerTip} />
                </TouchableOpacity>
              </Marker>
            );
          }

          return null;
        })}
      </Map>

      {/* Floating Action Controls (Compass & Recenter) */}
      {interactive && showControls && (
        <View style={styles.floatingControlsContainer}>
          {showCompassButton && (
            <TouchableOpacity
              style={styles.floatingControlBtn}
              onPress={handleResetNorth}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Reset compass north"
            >
              <Ionicons name="compass-outline" size={19} color="#FFFFFF" />
            </TouchableOpacity>
          )}

          {showRecenterButton && (
            <TouchableOpacity
              style={styles.floatingControlBtn}
              onPress={handleRecenter}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Recenter map"
            >
              <Ionicons name="locate" size={19} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Bottom Floating Pill: "12 activities nearby >" */}
      {activitiesCount !== undefined && activitiesCount > 0 && (
        <View style={styles.bottomPillAnchor}>
          <TouchableOpacity
            style={styles.bottomCountPill}
            onPress={onTapPill}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`${activitiesCount} activities nearby`}
          >
            {/* Pulsing wave / spark icon */}
            <View style={styles.pillIconCircle}>
              <Ionicons name="pulse" size={13} color="#A6BB58" />
            </View>
            <Text style={styles.bottomCountPillText}>
              {activitiesCount} activities nearby
            </Text>
            <Ionicons name="chevron-forward" size={14} color="#9BA1A6" style={{ marginLeft: 4 }} />
          </TouchableOpacity>
        </View>
      )}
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

  // ── CASE 1: CLUSTER MARKER ──
  clusterMarkerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  clusterCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#12141A',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 5,
    elevation: 6,
    position: 'relative',
  },
  clusterCountText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  greenDotBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#A6BB58',
    borderWidth: 1.5,
    borderColor: '#08090C',
  },
  markerPointerTip: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#FFFFFF',
    marginTop: -1,
  },

  // ── CASE 2: VENUE MARKER ──
  venueMarkerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  venueSquircle: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#10151B',
    borderWidth: 2,
    borderColor: '#2A363F',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.6,
    shadowRadius: 6,
    elevation: 7,
  },
  venueCountBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#A6BB58',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#08090C',
  },
  venueCountBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#08090C',
  },
  venuePointerTip: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#2A363F',
    marginTop: -1,
  },
  venueLabelPill: {
    marginTop: 4,
    backgroundColor: 'rgba(14, 18, 24, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignItems: 'center',
    maxWidth: 140,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 4,
  },
  venueLabelTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  venueLabelSubtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    color: '#9BA1A6',
    textAlign: 'center',
    marginTop: 1,
  },

  // ── SINGLE ACTIVITY MARKER ──
  singleMarkerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  singleThumbCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#12141A',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 5,
  },
  singleThumbImg: {
    width: '100%',
    height: '100%',
    borderRadius: 18,
  },
  singleThumbFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E232B',
  },
  categoryDotBadge: {
    position: 'absolute',
    top: 1,
    right: 1,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#A6BB58',
    borderWidth: 1,
    borderColor: '#08090C',
  },
  singlePointerTip: {
    width: 0,
    height: 0,
    borderLeftWidth: 4,
    borderRightWidth: 4,
    borderTopWidth: 5,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#FFFFFF',
    marginTop: -1,
  },

  // ── FLOATING CONTROLS ──
  floatingControlsContainer: {
    position: 'absolute',
    right: 16,
    bottom: 80,
    gap: 10,
    zIndex: 10,
  },
  floatingControlBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(18, 20, 26, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
    elevation: 6,
  },

  // ── BOTTOM FLOATING PILL ──
  bottomPillAnchor: {
    position: 'absolute',
    bottom: 24,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  bottomCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 20, 26, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  pillIconCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(204, 255, 0, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  bottomCountPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
});
