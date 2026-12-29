// NearbyActivityMapCard — Native MapLibre preview card for Nearby Activities
// Renders native vector map with real activity markers and location badges

import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import {
  NativeMapLibreView,
  type NativeMapMarkerItem,
} from '../../../components/maps/NativeMapLibreView';
import { isValidCoordinate } from '../../../services/maplibre.config';
import type { ActivityWithDetails } from '../../../types/database';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface NearbyActivityMapCardProps {
  activities: ActivityWithDetails[];
  selectedActivityId?: string | null;
  onSelectActivity: (activity: ActivityWithDetails) => void;
  userCity?: string;
}

export function NearbyActivityMapCard({
  activities,
  selectedActivityId,
  onSelectActivity,
  userCity = 'Bengaluru',
}: NearbyActivityMapCardProps) {
  const validActivities = useMemo(() => {
    return activities.filter((a) => isValidCoordinate(a.latitude, a.longitude));
  }, [activities]);

  const mapMarkers = useMemo<NativeMapMarkerItem[]>(() => {
    return validActivities.map((act) => ({
      id: act.id,
      latitude: act.latitude!,
      longitude: act.longitude!,
      title: act.title,
      subtitle: act.location_name || act.hobby?.name || undefined,
      type: 'activity' as const,
      attendeeCount: act.max_participants || undefined,
      rawItem: act,
    }));
  }, [validActivities]);

  const initialCenter = useMemo<[number, number]>(() => {
    if (validActivities.length > 0) {
      return [validActivities[0].longitude!, validActivities[0].latitude!];
    }
    return [77.5946, 12.9716];
  }, [validActivities]);

  return (
    <View style={styles.container}>
      <NativeMapLibreView
        markers={mapMarkers}
        selectedMarkerId={selectedActivityId}
        onSelectMarker={(m) => {
          const act = activities.find((a) => a.id === m.id);
          if (act) onSelectActivity(act);
        }}
        initialCenterCoordinates={initialCenter}
        initialZoom={12}
        showUserLocation={true}
        showRecenterButton={false}
        showCompassButton={false}
        showLayerToggle={false}
      />

      {/* Floating City & Radius Pill */}
      <View style={styles.topInfoPill}>
        <Ionicons name="location-sharp" size={12} color="#F5F7FA" style={{ marginRight: 4 }} />
        <Text style={styles.topInfoText}>{userCity} • Live Map</Text>
      </View>

      {/* Bottom Floating Stats */}
      <View style={styles.bottomStatsRow}>
        <View style={styles.pulseIndicator} />
        <Text style={styles.bottomStatsText}>
          {activities.length} sessions nearby • Tap marker to preview
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 190,
    borderRadius: 20,
    backgroundColor: '#0C1017',
    borderWidth: 1,
    borderColor: '#1E2330',
    overflow: 'hidden',
    position: 'relative',
    marginBottom: Spacing.md,
  },
  topInfoPill: {
    position: 'absolute',
    top: 10,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(17, 24, 35, 0.9)',
    borderWidth: 1,
    borderColor: '#1E2330',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  topInfoText: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: '#F5F7FA',
  },
  bottomStatsRow: {
    position: 'absolute',
    bottom: 8,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(17, 24, 35, 0.75)',
    paddingVertical: 4,
  },
  pulseIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  bottomStatsText: {
    fontFamily: FontFamily.regular,
    fontSize: 10.5,
    color: '#A4AFBF',
  },
});
