// CompactDiscoveryMap — 190dp interactive map preview on Discover home
// Uses existing MapLibre + OpenFreeMap dark tiles + photo markers.
// Tapping "Open Map" transitions to full-screen map experience.

import React, { useRef, useCallback, useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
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
import { DEFAULT_MAP_STYLE, DEFAULT_CENTER_COORDINATES, isValidCoordinate } from '../../../services/maplibre.config';
import { EventPhotoMarker, UserLocationDot } from './EventPhotoMarker';
import {
  DiscoveryPoiLayers,
  POI_INTERACTIVE_LAYER_IDS,
  DEFAULT_POI_CATEGORIES,
  extractPoiFromFeature,
  type PoiCategory,
} from './DiscoveryPoiLayers';
import { FontFamily, FontSize } from '../../../theme';
import type { RenderedMarker } from '../../../utils/mapClustering';
import type { BottomSheetItem } from '../DiscoverContext';
import type { CommunityWithDetails } from '../../../types/community';

const MAP_HEIGHT = 190;

const D = {
  bg: '#0C111A',
  border: 'rgba(255,255,255,0.08)',
  textPrimary: '#FFFFFF',
  textSecondary: '#9299A3',
  pill: 'rgba(12,17,26,0.85)',
};

interface CompactDiscoveryMapProps {
  centerCoordinates: [number, number]; // [lng, lat]
  userCoordinates?: [number, number] | null; // real GPS [lng, lat] when permitted
  cameraTrigger?: number;
  markers: RenderedMarker[];
  communities?: CommunityWithDetails[];
  activePoiCategories?: PoiCategory[];
  selectedId?: string | null;
  hasLocationPermission?: boolean;
  onOpenFullMap: () => void;
  onSelectMarker: (item: BottomSheetItem) => void;
  onZoomChange?: (zoom: number) => void;
  isLoading?: boolean;
}

export const CompactDiscoveryMap = React.memo(function CompactDiscoveryMap({
  centerCoordinates,
  userCoordinates = null,
  cameraTrigger = 0,
  markers,
  communities = [],
  activePoiCategories = DEFAULT_POI_CATEGORIES,
  selectedId,
  hasLocationPermission = false,
  onOpenFullMap,
  onSelectMarker,
  onZoomChange,
  isLoading = false,
}: CompactDiscoveryMapProps) {
  const mapRef = useRef<MapRef>(null);
  const cameraRef = useRef<CameraRef>(null);
  const [mapError, setMapError] = useState(false);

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

  const previewMarkers = useMemo(() => markers.slice(0, 18), [markers]);
  const previewCommunities = useMemo(
    () => communities.filter((c) => isValidCoordinate(c.latitude, c.longitude)).slice(0, 10),
    [communities]
  );

  // Only fly camera when explicit location/recenter trigger fires (never fight user pan)
  useEffect(() => {
    if (cameraTrigger > 0 && cameraRef.current) {
      cameraRef.current.flyTo({
        center: safeCenter,
        zoom: 13,
        duration: 550,
      });
    }
  }, [cameraTrigger, safeCenter]);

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
        onZoomChange?.(15.5);
        if (cameraRef.current) {
          cameraRef.current.flyTo({
            center: [marker.longitude, marker.latitude],
            zoom: 15.5,
            duration: 550,
          });
        }
      }
    },
    [onSelectMarker, onZoomChange]
  );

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
          }
        }
      } catch {}
    },
    [onSelectMarker]
  );

  return (
    <View style={styles.container}>
      {/* Map canvas */}
      <View style={styles.mapCanvas}>
        <Map
          ref={mapRef}
          mapStyle={DEFAULT_MAP_STYLE}
          style={StyleSheet.absoluteFill}
          dragPan={true}
          touchZoom={true}
          doubleTapZoom={true}
          touchRotate={false}
          touchPitch={false}
          compass={false}
          logo={false}
          attribution={false}
          onPress={handleMapPress}
          onDidFinishLoadingMap={() => setMapError(false)}
          onDidFailLoadingMap={() => setMapError(true)}
        >
          <DiscoveryPoiLayers activeCategories={activePoiCategories} compact />
          <Camera
            ref={cameraRef}
            initialViewState={{
              center: safeCenter,
              zoom: 12.5,
            }}
          />

          {hasLocationPermission && userCoordinates && (
            <Marker id="user-location-dot" lngLat={userCoordinates}>
              <UserLocationDot />
            </Marker>
          )}

          {previewMarkers.map((m) => {
            if (!isValidCoordinate(m.latitude, m.longitude)) return null;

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
                    isSelected={selectedId === m.id}
                    onPress={() => handleMarkerPress(m)}
                    accessibilityLabel={`${m.count} activities`}
                  />
                </Marker>
              );
            }

            if (m.kind === 'venue') {
              const isSelected = selectedId === m.venue.venueId;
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
              const isSelected = selectedId === m.activity.id;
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

          {previewCommunities.map((c) => {
            if (!isValidCoordinate(c.latitude, c.longitude)) return null;
            return (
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
            );
          })}
        </Map>

        {/* Bottom bar: Explore nearby + View Map pill */}
        <View style={styles.labelBar}>
          <View style={styles.labelCopy}>
            <Text style={styles.labelText}>Explore nearby</Text>
            <Text style={styles.labelSub}>Activities · People · Communities · Places</Text>
          </View>
          <TouchableOpacity
            style={styles.viewMapPill}
            onPress={onOpenFullMap}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="View full screen map"
          >
            <Ionicons name="map-outline" size={14} color="#FFFFFF" />
            <Text style={styles.viewMapText}>View Map</Text>
            <Ionicons name="arrow-forward" size={13} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {isLoading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="small" color="#FFFFFF" />
          </View>
        )}

        {mapError && !isLoading && (
          <View style={styles.loadingOverlay}>
            <Text style={styles.labelSub}>Map unavailable</Text>
          </View>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: D.border,
  },
  mapCanvas: {
    height: MAP_HEIGHT,
    backgroundColor: '#080D14',
  },
  labelBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(5,5,5,0.78)',
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  labelCopy: {
    flex: 1,
    gap: 2,
  },
  labelText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: D.textPrimary,
    letterSpacing: -0.2,
  },
  labelSub: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: D.textSecondary,
  },
  viewMapPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(20,28,40,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  viewMapText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  centerAnchor: {
    position: 'absolute',
    top: '42%',
    left: '50%',
    marginLeft: -16,
    marginTop: -16,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerAnchorHalo: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  centerAnchorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8,13,20,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
