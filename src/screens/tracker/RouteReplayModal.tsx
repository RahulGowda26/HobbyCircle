// src/screens/tracker/RouteReplayModal.tsx
// HobbyCircle Automatic Route Replay — Strava-Inspired Animated Route Playback Experience
// Features: Full-screen Dark Streets MapLibre vector map, progressive polyline animation,
// follow-camera tracking, scrubbable timeline, playback speed controls (1x, 2x, 4x, 8x),
// real telemetry readout at current progress, start/finish markers, and native share sheet export.

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Platform,
  StatusBar,
  PanResponder,
  ActivityIndicator,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  DEFAULT_MAP_STYLE,
  DEFAULT_CENTER_COORDINATES,
  MAP_ATTRIBUTION,
  isValidCoordinate,
} from '../../services/maplibre.config';
import { FontFamily, FontSize, Radii, Spacing } from '../../theme';
import {
  routeReplayService,
  type ReplayData,
  type ReplayTelemetry,
} from '../../services/tracker/route-replay.service';
import { formatDuration, formatPace } from '../../services/tracker/gps-math';
import type { HobbySession } from '../../types/hobby-session';
import type { TrackedActivity } from '../../types/tracker';
import { AppDialog } from '../../components/ui';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface RouteReplayModalProps {
  visible: boolean;
  session: Partial<HobbySession> | TrackedActivity | null;
  onClose: () => void;
}

type PlaybackSpeed = 1 | 2 | 4 | 8;
type CameraMode = 'follow' | 'overview';

export function RouteReplayModal({
  visible,
  session,
  onClose,
}: RouteReplayModalProps) {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapRef>(null);
  const cameraRef = useRef<CameraRef>(null);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<PlaybackSpeed>(2);
  const [cameraMode, setCameraMode] = useState<CameraMode>('follow');
  const [progress, setProgress] = useState(0.0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const animationFrameRef = useRef<any>(null);
  const lastTickTimeRef = useRef<number>(Date.now());

  // Prepare replay data
  const replayData: ReplayData | null = useMemo(() => {
    if (!visible || !session) return null;
    return routeReplayService.prepareReplayData(session as any);
  }, [visible, session]);

  // Current telemetry at progress
  const telemetry: ReplayTelemetry | null = useMemo(() => {
    if (!replayData) return null;
    return routeReplayService.getTelemetryAtProgress(replayData, progress);
  }, [replayData, progress]);

  // Full route background GeoJSON (faint outline)
  const fullRouteGeoJson = useMemo(() => {
    if (!replayData || replayData.fullCoordinates.length < 2) return null;
    return {
      type: 'FeatureCollection' as const,
      features: [
        {
          type: 'Feature' as const,
          properties: {},
          geometry: {
            type: 'LineString' as const,
            coordinates: replayData.fullCoordinates,
          },
        },
      ],
    };
  }, [replayData]);

  // Animated traversed route GeoJSON (vibrant electric green line)
  const animatedRouteGeoJson = useMemo(() => {
    if (!telemetry || telemetry.animatedCoordinates.length < 2) return null;
    return {
      type: 'FeatureCollection' as const,
      features: [
        {
          type: 'Feature' as const,
          properties: {},
          geometry: {
            type: 'LineString' as const,
            coordinates: telemetry.animatedCoordinates,
          },
        },
      ],
    };
  }, [telemetry]);

  // Reset and frame route on modal open
  useEffect(() => {
    if (visible && replayData) {
      setProgress(0.0);
      setIsPlaying(true);
      lastTickTimeRef.current = Date.now();

      // Initially fit complete route bounds
      setTimeout(() => {
        fitCompleteRouteBounds();
      }, 400);
    }
  }, [visible, replayData]);

  const fitCompleteRouteBounds = useCallback(() => {
    if (!replayData || !cameraRef.current) return;
    const { minLng, maxLng, minLat, maxLat } = replayData.bounds;
    if (minLng < maxLng && minLat < maxLat) {
      const ne: [number, number] = [maxLng, maxLat];
      const sw: [number, number] = [minLng, minLat];
      try {
        (cameraRef.current as any).fitBounds(ne, sw, [80, 40, 220, 40], 800);
      } catch {}
    }
  }, [replayData]);

  // Animation Loop: 18-second baseline loop scaled by playback speed
  useEffect(() => {
    if (!isPlaying || isScrubbing || !replayData) return;

    lastTickTimeRef.current = Date.now();
    const BASE_REPLAY_DURATION_MS = 16000; // 16 seconds at 1x
    const effectiveDurationMs = BASE_REPLAY_DURATION_MS / speed;

    const interval = setInterval(() => {
      const now = Date.now();
      const deltaMs = now - lastTickTimeRef.current;
      lastTickTimeRef.current = now;

      setProgress((prev) => {
        const next = prev + deltaMs / effectiveDurationMs;
        if (next >= 1.0) {
          setIsPlaying(false);
          return 1.0;
        }
        return next;
      });
    }, 40);

    return () => clearInterval(interval);
  }, [isPlaying, isScrubbing, speed, replayData]);

  // Follow camera updates
  useEffect(() => {
    if (cameraMode === 'follow' && telemetry && !isScrubbing && cameraRef.current) {
      const [lng, lat] = telemetry.currentCoordinate;
      if (isValidCoordinate(lat, lng)) {
        cameraRef.current.easeTo({
          center: [lng, lat],
          zoom: 16.2,
          duration: 350,
        });
      }
    }
  }, [cameraMode, telemetry?.currentCoordinate, isScrubbing]);

  const handleTogglePlay = () => {
    if (progress >= 1.0) {
      setProgress(0.0);
      setIsPlaying(true);
      lastTickTimeRef.current = Date.now();
      if (cameraMode === 'follow') {
        setTimeout(() => {
          if (telemetry && cameraRef.current) {
            cameraRef.current.easeTo({
              center: telemetry.currentCoordinate,
              zoom: 16.2,
              duration: 400,
            });
          }
        }, 100);
      }
      return;
    }
    setIsPlaying(!isPlaying);
    lastTickTimeRef.current = Date.now();
  };

  const handleRewind = () => {
    setProgress(0.0);
    setIsPlaying(true);
    lastTickTimeRef.current = Date.now();
    if (cameraMode === 'overview') {
      fitCompleteRouteBounds();
    }
  };

  const handleToggleCameraMode = () => {
    if (cameraMode === 'follow') {
      setCameraMode('overview');
      fitCompleteRouteBounds();
    } else {
      setCameraMode('follow');
      if (telemetry && cameraRef.current) {
        cameraRef.current.easeTo({
          center: telemetry.currentCoordinate,
          zoom: 16.2,
          duration: 600,
        });
      }
    }
  };

  const handleCycleSpeed = () => {
    const nextSpeedMap: Record<PlaybackSpeed, PlaybackSpeed> = { 1: 2, 2: 4, 4: 8, 8: 1 };
    setSpeed(nextSpeedMap[speed]);
  };

  // Timeline scrubber pan responder
  const progressBarWidth = SCREEN_WIDTH - Spacing.lg * 2;
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          setIsScrubbing(true);
          const touchX = evt.nativeEvent.locationX;
          const ratio = Math.min(Math.max(touchX / progressBarWidth, 0), 1);
          setProgress(ratio);
        },
        onPanResponderMove: (evt) => {
          const touchX = evt.nativeEvent.locationX;
          const ratio = Math.min(Math.max(touchX / progressBarWidth, 0), 1);
          setProgress(ratio);
        },
        onPanResponderRelease: () => {
          setIsScrubbing(false);
          lastTickTimeRef.current = Date.now();
        },
      }),
    [progressBarWidth]
  );

  const handleShareReplay = async () => {
    if (!session) return;
    await routeReplayService.shareActivityReplay(session as any);
  };

  const handleExportReplayVideo = async () => {
    setIsExporting(true);
    const capability = await routeReplayService.checkVideoExportCapability();
    setTimeout(() => {
      setIsExporting(false);
      if (!capability.isAvailable) {
        setExportNotice(
          'In-app interactive replay is 100% active. Standalone MP4 video file encoding requires on-device FFmpeg/MediaCodec or a dedicated cloud rendering worker.\n\nYou can share your interactive replay and activity statistics directly via the system share sheet.'
        );
      }
    }, 600);
  };

  if (!visible) return null;

  // Handle sessions without GPS routes (e.g. non-GPS hobbies like Gym, Music, Reading)
  if (!replayData) {
    return (
      <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
        <View style={[styles.container, styles.emptyContainer, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
          <StatusBar barStyle="light-content" backgroundColor="#050505" />
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.emptyCard}>
            <Ionicons name="map-outline" size={48} color="#8E8E93" style={{ marginBottom: 12 }} />
            <Text style={styles.emptyTitle}>Non-GPS Hobby Activity</Text>
            <Text style={styles.emptyDesc}>
              This session was recorded as a non-GPS activity ({(session as any)?.hobby_name || (session as any)?.activity_type || 'Workout'}). Route replays are
              natively available for real GPS outdoor routes (Run, Cycle, Walk, Hike).
            </Text>
            <TouchableOpacity style={styles.emptyBackBtn} onPress={onClose} activeOpacity={0.8}>
              <Text style={styles.emptyBackBtnText}>Back to Activity</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  }

  const currentDistKm = telemetry ? (telemetry.distanceMeters / 1000).toFixed(2) : '0.00';
  const totalDistKm = (replayData.totalDistanceMeters / 1000).toFixed(2);
  const currentDurationStr = telemetry ? formatDuration(telemetry.durationSeconds) : '00:00';
  const totalDurationStr = formatDuration(replayData.totalDurationSeconds);
  const isCycling = replayData.activityType === 'cycle';
  const paceOrSpeedStr = isCycling
    ? `${telemetry?.currentSpeedKmh || replayData.avgSpeedKmh.toFixed(1)} km/h`
    : `${formatPace(telemetry?.currentPaceSecondsPerKm || replayData.avgPaceSecondsPerKm)} /km`;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#050505" />

        {/* MapLibre Dark Streets Map */}
        <Map
          ref={mapRef}
          mapStyle={DEFAULT_MAP_STYLE}
          style={StyleSheet.absoluteFill}
          dragPan={true}
          touchZoom={true}
          doubleTapZoom={true}
          compass={false}
          logo={false}
          attribution={false}
        >
          <Camera
            ref={cameraRef}
            initialViewState={{
              center: replayData.startPoint,
              zoom: 15.5,
            }}
          />

          {/* Full Planned/Recorded Course Background Layer (faint outline) */}
          {fullRouteGeoJson ? (
            <GeoJSONSource id="fullRouteBackground" data={fullRouteGeoJson as any}>
              <Layer
                id="fullRouteLine"
                type="line"
                layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                paint={{
                  'line-color': '#FFFFFF',
                  'line-width': 4.5,
                  'line-opacity': 0.22,
                }}
              />
            </GeoJSONSource>
          ) : null}

          {/* Animated Traversed Route Layer (vibrant electric green line) */}
          {animatedRouteGeoJson ? (
            <GeoJSONSource id="animatedRouteTraversed" data={animatedRouteGeoJson as any}>
              {/* Outer Glow */}
              <Layer
                id="animatedRouteGlow"
                type="line"
                layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                paint={{
                  'line-color': '#00E676',
                  'line-width': 8,
                  'line-opacity': 0.35,
                }}
              />
              {/* Inner Solid Line */}
              <Layer
                id="animatedRouteInner"
                type="line"
                layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                paint={{
                  'line-color': '#00E676',
                  'line-width': 5,
                }}
              />
            </GeoJSONSource>
          ) : null}

          {/* Start Point Marker (Green Pin) */}
          <Marker id="replayStartPin" lngLat={replayData.startPoint}>
            <View style={styles.startMarker}>
              <View style={styles.startMarkerDot} />
            </View>
          </Marker>

          {/* Finish Point Marker (Checkered Flag) */}
          <Marker id="replayFinishPin" lngLat={replayData.endPoint}>
            <View style={styles.finishMarker}>
              <Ionicons name="flag" size={11} color="#FFFFFF" />
            </View>
          </Marker>

          {/* Moving Position Indicator Puck */}
          {telemetry && isValidCoordinate(telemetry.currentCoordinate[1], telemetry.currentCoordinate[0]) ? (
            <Marker id="replayMovingPuck" lngLat={telemetry.currentCoordinate}>
              <View style={styles.puckRing}>
                <View style={styles.puckCore} />
              </View>
            </Marker>
          ) : null}
        </Map>

        {/* Floating Top Header */}
        <View
          style={[
            styles.topHeader,
            {
              paddingTop: Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight ?? 16 : 16),
            },
          ]}
          pointerEvents="box-none"
        >
          <TouchableOpacity style={styles.headerCircleBtn} onPress={onClose} activeOpacity={0.8}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.headerTitleWrap} pointerEvents="none">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="play-circle" size={16} color="#00E676" />
              <Text style={styles.headerActivityTitle} numberOfLines={1}>
                {replayData.activityTitle}
              </Text>
            </View>
            <Text style={styles.headerSubtext}>Foray Route Replay</Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TouchableOpacity
              style={[styles.headerCircleBtn, cameraMode === 'overview' && { borderColor: '#00E676' }]}
              onPress={handleToggleCameraMode}
              activeOpacity={0.8}
              accessibilityLabel="Toggle Camera Mode"
            >
              <Ionicons
                name={cameraMode === 'follow' ? 'scan-outline' : 'locate-outline'}
                size={18}
                color={cameraMode === 'overview' ? '#00E676' : '#FFFFFF'}
              />
            </TouchableOpacity>

            <TouchableOpacity style={styles.headerCircleBtn} onPress={handleShareReplay} activeOpacity={0.8}>
              <Ionicons name="share-outline" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Telemetry HUD Overlay (Top-Left under header) */}
        <View style={styles.telemetryHud} pointerEvents="none">
          <View style={styles.hudStatItem}>
            <Text style={styles.hudLabel}>DISTANCE</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
              <Text style={styles.hudValueLarge}>{currentDistKm}</Text>
              <Text style={styles.hudUnit}>/ {totalDistKm} km</Text>
            </View>
          </View>

          <View style={styles.hudRow}>
            <View style={styles.hudSubStat}>
              <Text style={styles.hudLabel}>TIME</Text>
              <Text style={styles.hudValueSmall}>{currentDurationStr}</Text>
            </View>

            <View style={styles.hudSubStat}>
              <Text style={styles.hudLabel}>{isCycling ? 'SPEED' : 'PACE'}</Text>
              <Text style={styles.hudValueSmall}>{paceOrSpeedStr}</Text>
            </View>

            {replayData.elevationGainMeters > 0 && (
              <View style={styles.hudSubStat}>
                <Text style={styles.hudLabel}>ELEVATION</Text>
                <Text style={styles.hudValueSmall}>+{Math.round(replayData.elevationGainMeters)} m</Text>
              </View>
            )}
          </View>
        </View>

        {/* Map Attribution */}
        <View style={styles.attributionPill} pointerEvents="none">
          <Text style={styles.attributionText}>{MAP_ATTRIBUTION}</Text>
        </View>

        {/* Bottom Playback & Timeline Controls Drawer */}
        <View style={[styles.bottomControls, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          {/* Scrubbable Timeline Track */}
          <View style={styles.timelineContainer} {...panResponder.panHandlers}>
            <View style={styles.timelineTrack}>
              <View style={[styles.timelineProgress, { width: `${progress * 100}%` }]} />
              <View style={[styles.timelineScrubberHandle, { left: `${progress * 100}%` }]} />
            </View>
            <View style={styles.timelineTimeRow}>
              <Text style={styles.timelineTimeText}>{currentDurationStr}</Text>
              <Text style={styles.timelineTimeText}>{totalDurationStr}</Text>
            </View>
          </View>

          {/* Action Buttons Row */}
          <View style={styles.controlsRow}>
            {/* Rewind */}
            <TouchableOpacity style={styles.controlBtnSecondary} onPress={handleRewind} activeOpacity={0.8}>
              <Ionicons name="refresh" size={18} color="#FFFFFF" />
            </TouchableOpacity>

            {/* Play / Pause Primary Button */}
            <TouchableOpacity style={styles.playPauseBtn} onPress={handleTogglePlay} activeOpacity={0.85}>
              <Ionicons name={isPlaying ? 'pause' : 'play'} size={24} color="#050505" />
            </TouchableOpacity>

            {/* Playback Speed Chip */}
            <TouchableOpacity style={styles.speedChip} onPress={handleCycleSpeed} activeOpacity={0.8}>
              <Text style={styles.speedChipText}>{speed}x</Text>
            </TouchableOpacity>

            {/* Video Export Action */}
            <TouchableOpacity
              style={styles.exportBtn}
              onPress={handleExportReplayVideo}
              activeOpacity={0.8}
              disabled={isExporting}
            >
              {isExporting ? (
                <ActivityIndicator size="small" color="#00E676" />
              ) : (
                <>
                  <Ionicons name="videocam-outline" size={16} color="#00E676" />
                  <Text style={styles.exportBtnText}>Export MP4</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Video Export Dependency Notice Modal */}
        {exportNotice && (
          <View style={styles.noticeBackdrop}>
            <View style={styles.noticeCard}>
              <Ionicons name="film-outline" size={32} color="#00E676" style={{ marginBottom: 10 }} />
              <Text style={styles.noticeTitle}>Automatic Route Replay</Text>
              <Text style={styles.noticeBody}>{exportNotice}</Text>
              <View style={styles.noticeBtnRow}>
                <TouchableOpacity
                  style={styles.noticeSecondaryBtn}
                  onPress={() => setExportNotice(null)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.noticeSecondaryBtnText}>Dismiss</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.noticePrimaryBtn}
                  onPress={async () => {
                    setExportNotice(null);
                    await handleShareReplay();
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons name="share-outline" size={16} color="#050505" />
                  <Text style={styles.noticePrimaryBtnText}>Share Replay</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  topHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  headerCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(18, 18, 18, 0.85)',
    borderWidth: 1,
    borderColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: Spacing.sm,
  },
  headerActivityTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: '#FFFFFF',
  },
  headerSubtext: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#00E676',
    letterSpacing: 0.5,
  },
  telemetryHud: {
    position: 'absolute',
    top: 100,
    left: Spacing.lg,
    backgroundColor: 'rgba(14, 14, 14, 0.88)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#101722',
    padding: 14,
    minWidth: 180,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 8,
  },
  hudStatItem: {
    marginBottom: 8,
  },
  hudLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 9,
    color: '#8E8E93',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  hudValueLarge: {
    fontFamily: FontFamily.bold,
    fontSize: 26,
    color: '#FFFFFF',
    lineHeight: 30,
  },
  hudUnit: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: '#8E8E93',
  },
  hudRow: {
    flexDirection: 'row',
    gap: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#262626',
    paddingTop: 8,
  },
  hudSubStat: {
    alignItems: 'flex-start',
  },
  hudValueSmall: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xs,
    color: '#00E676',
  },
  attributionPill: {
    position: 'absolute',
    bottom: 160,
    left: Spacing.md,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  attributionText: {
    fontFamily: FontFamily.regular,
    fontSize: 9,
    color: '#666666',
  },
  bottomControls: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(12, 12, 12, 0.95)',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#101722',
    paddingHorizontal: Spacing.lg,
    paddingTop: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.6,
    shadowRadius: 14,
    elevation: 12,
  },
  timelineContainer: {
    width: '100%',
    paddingVertical: 8,
    marginBottom: 8,
  },
  timelineTrack: {
    height: 6,
    backgroundColor: '#101722',
    borderRadius: 3,
    position: 'relative',
    justifyContent: 'center',
  },
  timelineProgress: {
    height: 6,
    backgroundColor: '#00E676',
    borderRadius: 3,
  },
  timelineScrubberHandle: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#00E676',
    marginLeft: -8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 3,
    elevation: 4,
  },
  timelineTimeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  timelineTimeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#8E8E93',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  controlBtnSecondary: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: '#2C2C2C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPauseBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#00E676',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#00E676',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  speedChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: '#303030',
  },
  speedChipText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: '#00E676',
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#2C2C2C',
  },
  exportBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xs,
    color: '#00E676',
  },
  startMarker: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: 'rgba(0, 230, 118, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  startMarkerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#00E676',
  },
  finishMarker: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FF3B30',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  puckRing: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 230, 118, 0.25)',
    borderWidth: 1.5,
    borderColor: '#00E676',
    alignItems: 'center',
    justifyContent: 'center',
  },
  puckCore: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
  },
  emptyContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  closeBtn: {
    position: 'absolute',
    top: 48,
    left: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#101722',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: '#12141C',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#101722',
    padding: Spacing.xl,
    alignItems: 'center',
    maxWidth: 360,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    color: '#FFFFFF',
    marginBottom: 8,
  },
  emptyDesc: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#8E8E93',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  emptyBackBtn: {
    backgroundColor: '#00E676',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyBackBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: '#050505',
  },
  noticeBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
    zIndex: 50,
  },
  noticeCard: {
    backgroundColor: '#12141C',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#262626',
    padding: Spacing.xl,
    alignItems: 'center',
    maxWidth: 360,
  },
  noticeTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: '#FFFFFF',
    marginBottom: 8,
  },
  noticeBody: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#CCCCCC',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  noticeBtnRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  noticeSecondaryBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeSecondaryBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#FFFFFF',
  },
  noticePrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#00E676',
  },
  noticePrimaryBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xs,
    color: '#050505',
  },
});
