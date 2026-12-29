// src/screens/home/components/HomeMapPreviewCard.tsx
// FORAY — Section 7: Explore Nearby Compact Map Preview
// Conforms strictly to requirements:
// - ONLY a compact map preview (no cards below, no venue lists, no large descriptions)
// - Real vector map tiles (MapLibre OpenFreeMap/Carto Dark)
// - Actual nearby activity locations with smart clustering & venue markers
// - Subtle user location beacon
// - Small activity count label: "12 activities nearby"
// - Tapping anywhere on preview opens the full Explore Nearby map

import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing } from '../../../theme';
import { ForayExploreMapView } from '../../../components/maps/ForayExploreMapView';
import {
  computeClusteredMarkers,
  toExploreActivityItem,
  type ExploreActivityItem,
} from '../../../utils/mapClustering';
import type { ActivityWithDetails } from '../../../types/database';

interface HomeMapPreviewCardProps {
  currentCity?: string;
  activities?: ActivityWithDetails[];
  activitiesCount?: number;
  onOpenMap: () => void;
}

export const HomeMapPreviewCard = React.memo(function HomeMapPreviewCard({
  currentCity = 'Bengaluru',
  activities = [],
  activitiesCount = 12,
  onOpenMap,
}: HomeMapPreviewCardProps) {
  // Convert DB activities only — zero mock injection
  const allExploreItems = useMemo<ExploreActivityItem[]>(() => {
    return activities
      .map((a) => toExploreActivityItem(a))
      .filter((it): it is ExploreActivityItem => it !== null);
  }, [activities]);

  // Compute clustered & venue markers for preview zoom level (12.2)
  const { markers, totalActivitiesCount } = useMemo(() => {
    return computeClusteredMarkers(allExploreItems, 12.2, 'All');
  }, [allExploreItems]);

  const displayCount = activities.length ?? totalActivitiesCount ?? 0;

  return (
    <View style={styles.container}>
      {/* Header Block */}
      <View style={styles.headerBlock}>
        <Text style={styles.sectionTitle}>Explore Nearby</Text>
        <Text style={styles.sectionSubtitle}>
          Discover activities happening around you
        </Text>
      </View>

      {/* Full-width Compact Native Map Card */}
      <TouchableOpacity
        style={styles.mapCard}
        onPress={onOpenMap}
        activeOpacity={0.92}
        accessibilityRole="button"
        accessibilityLabel={`Explore nearby map with ${displayCount} activities`}
      >
        {/* Real Native Map (pointerEvents="none" ensures card touch is intercepted by TouchableOpacity) */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <ForayExploreMapView
            markers={markers}
            zoomLevel={12.2}
            centerCoordinates={[77.6150, 13.0450]}
            interactive={false}
            showControls={false}
            showUserLocation={true}
          />
        </View>

        {/* Top-Right Floating Navigation / Compass Button */}
        <TouchableOpacity
          style={styles.compassButton}
          onPress={onOpenMap}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Open full map"
        >
          <Ionicons name="navigate" size={16} color="#FFFFFF" />
        </TouchableOpacity>

        {/* Bottom Floating Pill: "12 activities nearby" */}
        <View style={styles.bottomPillContainer}>
          <TouchableOpacity
            style={styles.countPill}
            onPress={onOpenMap}
            activeOpacity={0.85}
          >
            <View style={styles.pulseDot} />
            <Text style={styles.countPillText}>
              {displayCount === 0
                ? 'No activities nearby'
                : `${displayCount} ${displayCount === 1 ? 'activity' : 'activities'} nearby`}
            </Text>
            <Ionicons name="chevron-forward" size={13} color="#9BA1A6" style={{ marginLeft: 3 }} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[5],
  },
  headerBlock: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8C93A0',
    marginTop: 2,
  },
  mapCard: {
    width: '100%',
    height: 172,
    borderRadius: 18,
    backgroundColor: '#050505',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
    position: 'relative',
  },
  compassButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(18, 20, 26, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 4,
  },
  bottomPillContainer: {
    position: 'absolute',
    bottom: 12,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  countPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 20, 26, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 6,
  },
  pulseDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#A6BB58',
    marginRight: 7,
  },
  countPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
});
