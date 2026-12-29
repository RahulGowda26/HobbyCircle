// NearbyPeopleMapCard — Dark radar map preview for People discovery
// Displays user center beacon, profile avatar pins, and distance badges.

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import type { UserMatchProfile } from '../../../types/explore';
import { getAvatarImageUrl } from '../../../constants/images';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface NearbyPeopleMapCardProps {
  matches: UserMatchProfile[];
  selectedMatchId?: string | null;
  onSelectMatch: (match: UserMatchProfile) => void;
  userCity?: string;
}

export function NearbyPeopleMapCard({
  matches,
  selectedMatchId,
  onSelectMatch,
  userCity = 'Bengaluru',
}: NearbyPeopleMapCardProps) {
  const PIN_POSITIONS = [
    { top: 25, left: '22%' },
    { top: 38, right: '22%' },
    { bottom: 30, left: '26%' },
    { bottom: 45, right: '28%' },
    { top: 70, left: '55%' },
  ];

  return (
    <View style={styles.container}>
      {/* Dark Radar Map Grid */}
      <View style={styles.gridOverlay}>
        <View style={[styles.gridLineHorizontal, { top: '30%' }]} />
        <View style={[styles.gridLineHorizontal, { top: '65%' }]} />
        <View style={[styles.gridLineVertical, { left: '35%' }]} />
        <View style={[styles.gridLineVertical, { left: '70%' }]} />
        <View style={styles.radarRing1} />
        <View style={styles.radarRing2} />
      </View>

      {/* Center User Beacon */}
      <View style={styles.userBeacon}>
        <View style={styles.userBeaconPulse} />
        <View style={styles.userBeaconDot} />
      </View>

      {/* Top Floating Badge */}
      <View style={styles.topInfoPill}>
        <Ionicons name="location-sharp" size={11} color="#F5F7FA" style={{ marginRight: 4 }} />
        <Text style={styles.topInfoText}>{userCity} • People Radar Active</Text>
      </View>

      {/* People Profile Pins */}
      {matches.slice(0, 5).map((m, index) => {
        const coords = PIN_POSITIONS[index % PIN_POSITIONS.length];
        const isSelected = selectedMatchId === m.profile.id;
        const avatarUrl =
          m.profile.avatar_url || getAvatarImageUrl(m.profile.first_name || m.profile.id);
        const dist = m.distanceKm != null ? `${m.distanceKm.toFixed(1)} km` : 'Near';

        return (
          <TouchableOpacity
            key={m.profile.id}
            style={[
              styles.markerContainer,
              coords as any,
              isSelected && styles.markerContainerSelected,
            ]}
            onPress={() => onSelectMatch(m)}
            activeOpacity={0.85}
          >
            <View style={[styles.avatarBubble, isSelected && styles.avatarBubbleSelected]}>
              <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
            </View>
            <View style={[styles.distancePill, isSelected && styles.distancePillSelected]}>
              <Text style={[styles.distanceText, isSelected && styles.distanceTextSelected]}>
                {m.profile.first_name} • {dist}
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}

      {/* Bottom Floating Stats */}
      <View style={styles.bottomStatsRow}>
        <View style={styles.pulseIndicator} />
        <Text style={styles.bottomStatsText}>
          {matches.length} active buddies nearby • Tap pin to preview
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 180,
    backgroundColor: '#0B1017',
    borderRadius: Radii.lg,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  gridOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridLineHorizontal: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(48, 57, 71, 0.4)',
  },
  gridLineVertical: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(48, 57, 71, 0.4)',
  },
  radarRing1: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.15)',
  },
  radarRing2: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.08)',
  },
  userBeacon: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -10,
    marginTop: -10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  userBeaconPulse: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(59, 130, 246, 0.25)',
  },
  userBeaconDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#3B82F6',
    borderWidth: 1.5,
    borderColor: '#F5F7FA',
  },
  topInfoPill: {
    position: 'absolute',
    top: 10,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(17, 24, 35, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: '#1E2330',
    zIndex: 10,
  },
  topInfoText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: '#F5F7FA',
  },
  markerContainer: {
    position: 'absolute',
    alignItems: 'center',
    zIndex: 15,
  },
  markerContainerSelected: {
    transform: [{ scale: 1.1 }],
    zIndex: 20,
  },
  avatarBubble: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#1E2530',
    borderWidth: 1.5,
    borderColor: '#1E2330',
    overflow: 'hidden',
  },
  avatarBubbleSelected: {
    borderColor: '#3B82F6',
    borderWidth: 2,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  distancePill: {
    backgroundColor: '#12141C',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radii.xs,
    marginTop: 2,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  distancePillSelected: {
    backgroundColor: '#101722',
    borderColor: '#A6BB58',
  },
  distanceText: {
    fontFamily: FontFamily.regular,
    fontSize: 9,
    color: '#A4AFBF',
  },
  distanceTextSelected: {
    fontFamily: FontFamily.bold,
    color: '#F5F7FA',
  },
  bottomStatsRow: {
    position: 'absolute',
    bottom: 8,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(17, 24, 35, 0.9)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  pulseIndicator: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#22C55E',
    marginRight: 6,
  },
  bottomStatsText: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#A4AFBF',
  },
});
