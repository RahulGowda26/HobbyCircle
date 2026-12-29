// src/screens/tracker/LiveTrackingScreen.tsx
// Screen 3 & 4 in Reference: Live GPS Tracking Screen with MapLibre Native Map, Real-time Metrics, and Controls

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily, FontSize, Radii, Spacing } from '../../theme';
import type { TrackedActivityType, LiveTrackingMetrics } from '../../types/tracker';
import { trackerService } from '../../services/tracker/activity-tracker.service';
import { formatDuration, formatPace } from '../../services/tracker/gps-math';
import { TrackRouteMapView } from '../../components/maps/TrackRouteMapView';
import { MapAppearanceModal } from '../../components/maps/MapAppearanceModal';
import { AppDialog } from '../../components/ui';

interface LiveTrackingScreenProps {
  activityType: TrackedActivityType;
  onClose: () => void;
  onFinish: (metrics: LiveTrackingMetrics) => void;
  onOpenSettings?: () => void;
}

export function LiveTrackingScreen({
  activityType,
  onClose,
  onFinish,
  onOpenSettings,
}: LiveTrackingScreenProps) {
  const insets = useSafeAreaInsets();
  const [metrics, setMetrics] = useState<LiveTrackingMetrics>(trackerService.getMetrics());
  const [isLocked, setIsLocked] = useState(false);
  const [isMapAppearanceVisible, setIsMapAppearanceVisible] = useState(false);

  // Subscribe to live tracking updates from the engine
  useEffect(() => {
    if (trackerService.getStatus() === 'idle') {
      trackerService.startTracking(activityType).catch((err) => {
        console.warn('[LiveTrackingScreen] startTracking error:', err);
      });
    }
    const unsubscribe = trackerService.subscribe((updated) => {
      setMetrics(updated);
    });
    return () => {
      unsubscribe();
    };
  }, [activityType]);

  const isPaused = metrics.status === 'paused';
  const isFindingSignal =
    metrics.status === 'finding_signal' ||
    metrics.status === 'acquiring_gps' ||
    metrics.status === 'requesting_permission';
  const isGpsLost = metrics.status === 'gps_lost';
  const isRecording = metrics.status === 'recording';

  // Pause / Resume
  const handleTogglePause = useCallback(() => {
    if (isLocked) return;
    if (isPaused) {
      trackerService.resumeTracking();
    } else {
      trackerService.pauseTracking();
    }
  }, [isPaused, isLocked]);

  // Discard action with confirmation
  const handleDiscard = useCallback(() => {
    if (isLocked) return;
    Alert.alert(
      'Discard Activity?',
      'Your recorded route and metrics will not be saved.',
      [
        { text: 'Keep Recording', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: async () => {
            await trackerService.discardTracking();
            onClose();
          },
        },
      ]
    );
  }, [isLocked, onClose]);

  // Finish action
  const handleFinish = useCallback(() => {
    if (isLocked) return;
    if (metrics.distanceMeters < 50 && metrics.durationSeconds < 30) {
      Alert.alert(
        'Finish Activity?',
        'Your activity is very short (< 50m). Do you want to save or discard it?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Discard',
            style: 'destructive',
            onPress: async () => {
              await trackerService.discardTracking();
              onClose();
            },
          },
          {
            text: 'Save',
            onPress: () => {
              trackerService.pauseTracking();
              onFinish(metrics);
            },
          },
        ]
      );
      return;
    }

    trackerService.pauseTracking();
    onFinish(metrics);
  }, [isLocked, metrics, onFinish, onClose]);

  // GPS indicator dot color
  const getGpsDotColor = () => {
    if (metrics.status === 'gps_lost' || metrics.gpsQuality === 'none' || metrics.gpsQuality === 'lost') return '#FF3B30';
    if (metrics.gpsQuality === 'poor' || metrics.streamIssueReason === 'inaccurate_samples') return '#FFD54F';
    if (metrics.gpsQuality === 'excellent' || metrics.gpsQuality === 'good') return '#00E676';
    if (metrics.gpsQuality === 'fair') return '#FFD600';
    return '#FF3B30';
  };

  const distanceKmStr = (metrics.distanceMeters / 1000).toFixed(2);
  const durationStr = formatDuration(metrics.durationSeconds);
  const paceStr =
    activityType === 'cycle'
      ? `${metrics.avgSpeedKmh.toFixed(1)} km/h`
      : `${formatPace(metrics.avgPaceSecondsPerKm)} /km`;

  const routeCoordinates: [number, number][] = metrics.acceptedPoints.map((p) => [
    p.longitude,
    p.latitude,
  ]);

  return (
    <View style={styles.container}>
      {/* MapLibre Native Full-Screen Live Map */}
      <TrackRouteMapView
        coordinates={routeCoordinates}
        currentPoint={metrics.currentPoint}
        isLive={!isPaused}
        interactive={!isLocked}
        activityType={activityType}
        style={StyleSheet.absoluteFill}
        attributionBottom={320}
      />

      {/* Top Floating Header */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(
              insets.top,
              Platform.OS === 'android' ? StatusBar.currentHeight ?? 16 : 16
            ),
          },
        ]}
        pointerEvents="box-none"
      >
        <TouchableOpacity
          style={styles.headerCircleBtn}
          onPress={onClose}
          activeOpacity={0.8}
          accessibilityLabel="Minimize tracking"
        >
          <Ionicons name="chevron-down" size={22} color="#FFFFFF" />
        </TouchableOpacity>

        {/* Centered Activity Title & Status Banner */}
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerActivityName}>
            {activityType.charAt(0).toUpperCase() + activityType.slice(1)}
          </Text>
          {isPaused ? (
            <View style={styles.pausedBadge}>
              <Text style={styles.pausedBadgeText}>Paused</Text>
            </View>
          ) : isFindingSignal ? (
            <View style={styles.findingSignalBadge}>
              <Text style={styles.findingSignalText}>Acquiring GPS...</Text>
            </View>
          ) : isGpsLost ? (
            <View style={[styles.findingSignalBadge, { backgroundColor: '#FF3B30', borderColor: '#FF3B30' }]}>
              <Text style={[styles.findingSignalText, { color: '#FFFFFF' }]}>
                {metrics.streamIssueReason === 'services_disabled'
                  ? 'Location Services Off'
                  : metrics.streamIssueReason === 'permission_revoked'
                  ? 'Permission Revoked'
                  : 'GPS Signal Lost'}
              </Text>
            </View>
          ) : isRecording ? (
            metrics.gpsQuality === 'poor' || metrics.streamIssueReason === 'inaccurate_samples' ? (
              <View style={[styles.findingSignalBadge, { backgroundColor: 'rgba(255, 213, 79, 0.15)', borderColor: '#FFD54F' }]}>
                <Text style={[styles.findingSignalText, { color: '#FFD54F' }]}>Weak GPS Signal</Text>
              </View>
            ) : (
              <View style={[styles.findingSignalBadge, { backgroundColor: 'rgba(0, 230, 118, 0.15)', borderColor: '#00E676' }]}>
                <Text style={[styles.findingSignalText, { color: '#00E676' }]}>Live Recording</Text>
              </View>
            )
          ) : null}
        </View>

        {/* Settings button */}
        <TouchableOpacity
          style={styles.headerCircleBtn}
          onPress={() => {
            if (onOpenSettings) {
              onOpenSettings();
            } else {
              setIsMapAppearanceVisible(true);
            }
          }}
          activeOpacity={0.8}
          accessibilityLabel="Map appearance and settings"
        >
          <Ionicons name="settings-outline" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* GPS Quality Pill */}
      <View style={styles.gpsPillWrap} pointerEvents="none">
        <View style={[styles.gpsDot, { backgroundColor: getGpsDotColor() }]} />
        <Text style={styles.gpsText}>
          {metrics.status === 'gps_lost'
            ? metrics.streamIssueReason === 'services_disabled'
              ? 'GPS OFF'
              : metrics.streamIssueReason === 'permission_revoked'
              ? 'PERMISSION REVOKED'
              : 'GPS LOST'
            : metrics.gpsQuality === 'poor' || metrics.streamIssueReason === 'inaccurate_samples'
            ? `GPS WEAK (±${metrics.currentPoint?.accuracy ? Math.round(metrics.currentPoint.accuracy) : 35}m)`
            : isFindingSignal
            ? 'GPS SEARCHING'
            : `GPS ${metrics.gpsQuality.toUpperCase()}${
                metrics.currentPoint?.accuracy ? ` (±${Math.round(metrics.currentPoint.accuracy)}m)` : ''
              }`}
        </Text>
      </View>

      {/* Bottom Floating Stats & Controls Drawer */}
      <View
        style={[
          styles.bottomSheet,
          {
            paddingBottom: Math.max(insets.bottom, 20),
          },
        ]}
      >
        {/* Main Stats Grid */}
        <View style={styles.statsRow}>
          <View style={styles.statCol}>
            <Text style={styles.statLabel}>Time</Text>
            <Text style={styles.statValueLarge}>{durationStr}</Text>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.statCol}>
            <Text style={styles.statLabel}>Distance (km)</Text>
            <Text style={styles.statValueLarge}>{distanceKmStr}</Text>
          </View>
        </View>

        {/* Secondary Stats Row */}
        <View style={styles.secondaryStatsRow}>
          <View style={styles.secStatCol}>
            <Text style={styles.secStatLabel}>
              {activityType === 'cycle' ? 'Avg Speed' : 'Avg Pace'}
            </Text>
            <Text style={styles.secStatValue}>{paceStr}</Text>
          </View>

          <View style={styles.secStatCol}>
            <Text style={styles.secStatLabel}>Calories</Text>
            <Text style={styles.secStatValue}>{metrics.calories} kcal</Text>
          </View>

          <View style={styles.secStatCol}>
            <Text style={styles.secStatLabel}>Elevation</Text>
            <Text style={styles.secStatValue}>
              {Math.round(metrics.elevationGainMeters)} m
            </Text>
          </View>
        </View>

        {/* Controls Row */}
        <View style={styles.controlsRow}>
          {isPaused ? (
            /* Paused Controls: Discard, Resume, Finish */
            <>
              <TouchableOpacity
                style={styles.discardBtn}
                onPress={handleDiscard}
                activeOpacity={0.8}
                accessibilityLabel="Discard activity"
              >
                <Ionicons name="trash-outline" size={24} color="#FF3B30" />
                <Text style={styles.controlText}>Discard</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.resumeCircleBtn}
                onPress={handleTogglePause}
                activeOpacity={0.85}
                accessibilityLabel="Resume activity"
              >
                <Ionicons name="play" size={32} color="#050505" style={{ marginLeft: 3 }} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.finishBtn}
                onPress={handleFinish}
                activeOpacity={0.8}
                accessibilityLabel="Finish activity"
              >
                <Ionicons name="checkmark-done" size={24} color="#FFFFFF" />
                <Text style={[styles.controlText, { color: '#FFFFFF' }]}>Finish</Text>
              </TouchableOpacity>
            </>
          ) : (
            /* Recording Controls: Lock, Pause, Finish */
            <>
              <TouchableOpacity
                style={[styles.smallActionBtn, isLocked && styles.smallActionBtnActive]}
                onPress={() => setIsLocked(!isLocked)}
                activeOpacity={0.8}
                accessibilityLabel={isLocked ? 'Unlock controls' : 'Lock controls'}
              >
                <Ionicons
                  name={isLocked ? 'lock-closed' : 'lock-open-outline'}
                  size={22}
                  color={isLocked ? '#00E676' : '#8E8E93'}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.pauseCircleBtn}
                onPress={handleTogglePause}
                activeOpacity={0.85}
                disabled={isLocked}
                accessibilityLabel="Pause activity"
              >
                <Ionicons name="pause" size={32} color="#FFFFFF" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.stopCircleBtn}
                onPress={handleFinish}
                activeOpacity={0.85}
                disabled={isLocked}
                accessibilityLabel="Finish activity"
              >
                <Ionicons name="stop" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>

      {/* Map Appearance Modal */}
      <MapAppearanceModal
        visible={isMapAppearanceVisible}
        onClose={() => setIsMapAppearanceVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  headerCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(20, 20, 20, 0.85)',
    borderWidth: 1,
    borderColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    alignItems: 'center',
    gap: 4,
  },
  headerActivityName: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  pausedBadge: {
    backgroundColor: '#FF3B30',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 10,
  },
  pausedBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#FFFFFF',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  findingSignalBadge: {
    backgroundColor: '#FF9500',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 10,
  },
  findingSignalText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#050505',
  },
  gpsPillWrap: {
    position: 'absolute',
    top: 100,
    left: 16,
    zIndex: 15,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 18, 18, 0.85)',
    borderWidth: 1,
    borderColor: '#2E2E2E',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    gap: 6,
  },
  gpsDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  gpsText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#050505',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderTopColor: '#101722',
    paddingHorizontal: 24,
    paddingTop: 20,
    zIndex: 30,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 48,
    backgroundColor: '#262626',
  },
  statLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#8E8E93',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  statValueLarge: {
    fontFamily: FontFamily.bold,
    fontSize: 34,
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  secondaryStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#12141C',
    borderRadius: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#101722',
    marginBottom: 20,
  },
  secStatCol: {
    alignItems: 'center',
  },
  secStatLabel: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#8E8E93',
    marginBottom: 2,
  },
  secStatValue: {
    fontFamily: FontFamily.semiBold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 6,
  },
  smallActionBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallActionBtnActive: {
    borderColor: '#00E676',
    backgroundColor: 'rgba(0, 230, 118, 0.1)',
  },
  pauseCircleBtn: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: '#1C1C1E',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  stopCircleBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#E53935',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  discardBtn: {
    alignItems: 'center',
    gap: 4,
    minWidth: 60,
  },
  resumeCircleBtn: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#00E676',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  finishBtn: {
    alignItems: 'center',
    gap: 4,
    minWidth: 60,
  },
  controlText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#FF3B30',
  },
});
