// src/screens/tracker/UniversalLiveSessionScreen.tsx
// FORAY — Tracking Screens B & C: Live GPS Tracking & Paused Session
// Minimal dark MapLibre map centerpiece, adaptive monochrome telemetry hierarchy,
// accurate pause/resume controls, honest GPS/background status, and safe session protection.

import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily } from '../../theme';
import type {
  LiveSessionState,
  HobbySession,
} from '../../types/hobby-session';
import type { TrackedActivityType } from '../../types/tracker';
import { hobbySessionService } from '../../services/tracker/hobby-session.service';
import { locationManager } from '../../services/tracker/location-manager.service';
import { formatDuration, formatPace } from '../../services/tracker/gps-math';
import { TrackRouteMapView } from '../../components/maps/TrackRouteMapView';
import { useAuth } from '../../hooks/useAuth';
import { AppDialog } from '../../components/ui';

interface UniversalLiveSessionScreenProps {
  visible: boolean;
  onClose: () => void;
  onFinishToReview: (session: HobbySession) => void;
}

export function UniversalLiveSessionScreen({
  visible,
  onClose,
  onFinishToReview,
}: UniversalLiveSessionScreenProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [sessionState, setSessionState] = useState<LiveSessionState>(
    hobbySessionService.getState()
  );
  const [bgCapMode, setBgCapMode] = useState<'background_service' | 'foreground_only' | 'unavailable'>('foreground_only');

  // Structured non-GPS session inputs
  const [exerciseInput, setExerciseInput] = useState('');
  const [weightInput, setWeightInput] = useState('');
  const [repsInput, setRepsInput] = useState('');
  const [scoreUs, setScoreUs] = useState(0);
  const [scoreThem, setScoreThem] = useState(0);
  const [opponentInput, setOpponentInput] = useState('');
  const [projectNote, setProjectNote] = useState('');
  const [milestoneTitle, setMilestoneTitle] = useState('');

  useEffect(() => {
    const unsubscribe = hobbySessionService.subscribe((next) => {
      setSessionState(next);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!visible) return;
    const current = hobbySessionService.getState();
    setSessionState(current);

    if (current.status === 'idle' && current.template?.id) {
      hobbySessionService.startLiveSession(current.template, current.trackingMode);
    }

    locationManager
      .getBackgroundCapability()
      .then((cap) => setBgCapMode(cap.mode))
      .catch(() => setBgCapMode('foreground_only'));
  }, [visible]);

  const {
    template,
    trackingMode,
    status,
    durationSeconds,
    distanceMeters,
    avgPaceSecondsPerKm,
    avgSpeedKmh,
    currentSpeedKmh,
    currentPoint,
    acceptedPoints,
    gpsQuality,
    errorReason,
    structuredData,
    isBackgroundActive,
  } = sessionState;

  const isPaused = status === 'paused';
  const isPrepState =
    status === 'requesting_permission' ||
    status === 'acquiring_gps' ||
    status === 'ready_to_start' ||
    status === 'recoverable_error';

  const activityId = (template?.id || '').toLowerCase();
  const isCycling =
    activityId === 'cycling' || (template?.hobbyName || '').toLowerCase().includes('cycl');

  const trackedType: TrackedActivityType = useMemo(() => {
    if (isCycling) return 'cycle';
    if (activityId === 'hiking') return 'hike';
    if (activityId === 'walking') return 'walk';
    return 'run';
  }, [isCycling, activityId]);

  const routeCoordinates = useMemo<[number, number][]>(
    () => acceptedPoints.map((p) => [p.longitude, p.latitude]),
    [acceptedPoints]
  );

  if (!visible) return null;

  const durationStr = formatDuration(durationSeconds);
  const distanceKmStr = (distanceMeters / 1000).toFixed(2);

  // GPS status pill copy
  const getGpsStatusText = () => {
    if (isPaused) return 'Paused';
    if (status === 'gps_lost') return 'Signal Lost · Route Kept';
    if (gpsQuality === 'poor') {
      return `Weak Signal${currentPoint?.accuracy ? ` ±${Math.round(currentPoint.accuracy)}m` : ''}`;
    }
    if (currentPoint?.accuracy != null) {
      return `GPS ±${Math.round(currentPoint.accuracy)}m`;
    }
    return 'GPS Active';
  };

  const handleTogglePause = () => {
    if (isPaused) {
      hobbySessionService.resumeSession();
    } else {
      hobbySessionService.pauseSession();
    }
  };

  const handleFinish = () => {
    AppDialog.confirm({
      title: 'Finish Activity?',
      message: `Complete this ${template.hobbyName} session and review your summary?`,
      confirmText: 'Finish',
      cancelText: 'Keep Going',
      onConfirm: async () => {
        if (projectNote.trim()) {
          hobbySessionService.setMetricValue('focus_summary', projectNote.trim());
        }
        const completed = await hobbySessionService.finishLiveSession(
          user?.id || 'anonymous_user'
        );
        onFinishToReview(completed);
      },
    });
  };

  const handleSafeDismiss = () => {
    if (status === 'recording' || status === 'paused' || status === 'gps_lost') {
      AppDialog.confirm({
        title: 'Minimize Session?',
        message: 'Your active session stays safely saved so you can resume from Home anytime.',
        confirmText: 'Minimize',
        cancelText: 'Discard Session',
        onConfirm: () => onClose(),
      });
      return;
    }
    hobbySessionService.discardSession();
    onClose();
  };

  const handleDiscard = () => {
    AppDialog.confirm({
      title: 'Discard Session?',
      message: 'This recorded session will not be saved.',
      confirmText: 'Discard',
      cancelText: 'Cancel',
      isDestructive: true,
      onConfirm: async () => {
        await hobbySessionService.discardSession();
        onClose();
      },
    });
  };

  const handleAddSet = () => {
    const reps = parseInt(repsInput, 10) || 0;
    const weightKg = parseFloat(weightInput) || 0;
    if (reps <= 0) return;
    hobbySessionService.addWorkoutSet({
      exercise: exerciseInput.trim() || 'Set',
      weightKg,
      reps,
      isCompleted: true,
    });
    setRepsInput('');
  };

  const handleScore = (side: 'us' | 'them', delta: number) => {
    if (side === 'us') {
      const next = Math.max(0, scoreUs + delta);
      setScoreUs(next);
      hobbySessionService.updateMatchDetails({ scoreUs: next, opponentName: opponentInput });
    } else {
      const next = Math.max(0, scoreThem + delta);
      setScoreThem(next);
      hobbySessionService.updateMatchDetails({ scoreThem: next, opponentName: opponentInput });
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={handleSafeDismiss}
    >
      <View style={styles.root}>
        <StatusBar barStyle="light-content" backgroundColor="#050505" />

        {trackingMode === 'gps' ? (
          /* ─── GPS TRACKING CANVAS (MAP-FIRST) ───────────────────────────── */
          <View style={styles.mapScreen}>
            <TrackRouteMapView
              coordinates={routeCoordinates}
              currentPoint={currentPoint}
              interactive={true}
              isLive={!isPaused}
              activityType={trackedType}
              showControls={true}
              showLayerButton={false}
              routeColor="#FFFFFF"
              attributionBottom={isPaused ? 236 : 212}
            />

            {/* Top Floating Monochrome Bar */}
            <View style={[styles.topOverlay, { top: insets.top + 10 }]} pointerEvents="box-none">
              <TouchableOpacity
                style={styles.topCircleBtn}
                onPress={handleSafeDismiss}
                accessibilityLabel="Minimize tracking"
              >
                <Ionicons name="chevron-down" size={20} color="#FFFFFF" />
              </TouchableOpacity>

              <View style={styles.topStatusPill}>
                <View style={[styles.signalDot, isPaused && styles.signalDotPaused]} />
                <Text style={styles.topStatusText} numberOfLines={1}>
                  {template.hobbyName} · {getGpsStatusText()}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.topCircleBtn}
                onPress={handleDiscard}
                accessibilityLabel="Discard session"
              >
                <Ionicons name="trash-outline" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            </View>

            {/* Honest background tracking indicator banner if active without background service */}
            {!isPrepState && !isBackgroundActive && bgCapMode === 'foreground_only' && (
              <View style={[styles.fgNoticeBar, { top: insets.top + 60 }]} pointerEvents="none">
                <Text style={styles.fgNoticeText}>
                  Foreground GPS active · keep app open for continuous updates
                </Text>
              </View>
            )}

            {/* Pre-start / Recovery Overlay inside Map Screen */}
            {isPrepState && (
              <View style={[styles.prepSheet, { paddingBottom: insets.bottom + 18 }]}>
                {status === 'requesting_permission' || status === 'acquiring_gps' ? (
                  <>
                    <View style={styles.prepHeaderRow}>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                      <Text style={styles.prepTitle}>
                        {status === 'requesting_permission'
                          ? 'Checking Location Access...'
                          : 'Acquiring GPS Signal...'}
                      </Text>
                    </View>
                    <Text style={styles.prepSub}>
                      Route recording waits until a valid GPS signal is locked.
                    </Text>
                    <TouchableOpacity
                      style={styles.secondaryBtn}
                      onPress={() => hobbySessionService.switchToTimerOnly()}
                    >
                      <Text style={styles.secondaryBtnText}>Switch to Timer Only</Text>
                    </TouchableOpacity>
                  </>
                ) : status === 'ready_to_start' ? (
                  <>
                    <Text style={styles.prepTitle}>
                      GPS Ready
                      {currentPoint?.accuracy != null
                        ? ` (±${Math.round(currentPoint.accuracy)}m)`
                        : ''}
                    </Text>
                    <Text style={styles.prepSub}>
                      Tap Start to begin recording active time and route coordinates.
                    </Text>
                    <TouchableOpacity
                      style={styles.primaryBtn}
                      onPress={() => hobbySessionService.beginRecording()}
                    >
                      <Ionicons name="play" size={16} color="#050505" />
                      <Text style={styles.primaryBtnText}>Start Recording</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <Text style={styles.prepTitle}>
                      {errorReason === 'location_disabled'
                        ? 'Location Services Disabled'
                        : 'Location Permission Needed'}
                    </Text>
                    <Text style={styles.prepSub}>
                      {errorReason === 'location_disabled'
                        ? 'Turn on device Location Services to record a GPS route.'
                        : 'Grant location permission or continue in Timer Only mode.'}
                    </Text>
                    <View style={styles.twoColBtns}>
                      <TouchableOpacity
                        style={[styles.primaryBtn, { flex: 1 }]}
                        onPress={() => hobbySessionService.retryLocating()}
                      >
                        <Text style={styles.primaryBtnText}>Retry GPS</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.secondaryBtn, { flex: 1 }]}
                        onPress={() => hobbySessionService.switchToTimerOnly()}
                      >
                        <Text style={styles.secondaryBtnText}>Timer Only</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </View>
            )}

            {/* Bottom Live / Paused HUD */}
            {!isPrepState && (
              <View style={[styles.hudSheet, { paddingBottom: Math.max(18, insets.bottom + 10) }]}>
                {isPaused && (
                  <View style={styles.pausedBanner}>
                    <Ionicons name="pause-circle" size={15} color="#FFFFFF" />
                    <Text style={styles.pausedBannerText}>
                      Session Paused · Route & Time Preserved
                    </Text>
                  </View>
                )}

                {/* Primary Metrics: Duration + Distance */}
                <View style={styles.primaryMetricsRow}>
                  <View style={styles.metricBlock}>
                    <Text style={styles.metricLabel}>DURATION</Text>
                    <Text style={styles.primaryMetricVal}>{durationStr}</Text>
                  </View>
                  <View style={styles.metricDivider} />
                  <View style={styles.metricBlock}>
                    <Text style={styles.metricLabel}>DISTANCE</Text>
                    <Text style={styles.primaryMetricVal}>
                      {distanceKmStr} <Text style={styles.metricUnit}>km</Text>
                    </Text>
                  </View>
                </View>

                {/* Secondary Adaptive Metrics */}
                <View style={styles.secondaryMetricsRow}>
                  {isCycling ? (
                    <>
                      <View style={styles.secMetricItem}>
                        <Text style={styles.secLabel}>CURRENT SPEED</Text>
                        <Text style={styles.secVal}>{currentSpeedKmh.toFixed(1)} km/h</Text>
                      </View>
                      <View style={styles.secMetricItem}>
                        <Text style={styles.secLabel}>AVG SPEED</Text>
                        <Text style={styles.secVal}>{avgSpeedKmh.toFixed(1)} km/h</Text>
                      </View>
                    </>
                  ) : (
                    <>
                      <View style={styles.secMetricItem}>
                        <Text style={styles.secLabel}>AVG PACE</Text>
                        <Text style={styles.secVal}>{formatPace(avgPaceSecondsPerKm)} /km</Text>
                      </View>
                      <View style={styles.secMetricItem}>
                        <Text style={styles.secLabel}>AVG SPEED</Text>
                        <Text style={styles.secVal}>{avgSpeedKmh.toFixed(1)} km/h</Text>
                      </View>
                    </>
                  )}
                </View>

                {/* Simple 2-Button Controls: Pause/Resume & Finish */}
                <View style={styles.controlsRow}>
                  <TouchableOpacity
                    style={[styles.controlBtn, isPaused ? styles.primaryBtn : styles.secondaryBtn]}
                    onPress={handleTogglePause}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name={isPaused ? 'play' : 'pause'}
                      size={17}
                      color={isPaused ? '#050505' : '#FFFFFF'}
                    />
                    <Text style={isPaused ? styles.primaryBtnText : styles.secondaryBtnText}>
                      {isPaused ? 'Resume' : 'Pause'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.controlBtn, isPaused ? styles.secondaryBtn : styles.primaryBtn]}
                    onPress={handleFinish}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name="stop"
                      size={16}
                      color={isPaused ? '#FFFFFF' : '#050505'}
                    />
                    <Text style={isPaused ? styles.secondaryBtnText : styles.primaryBtnText}>
                      Finish
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        ) : (
          /* ─── NON-GPS TRACKING MODES (TIMER / SETS / MATCH / PROJECT) ─── */
          <View style={[styles.nonGpsRoot, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
            <View style={styles.nonGpsHeader}>
              <TouchableOpacity style={styles.topCircleBtn} onPress={handleSafeDismiss}>
                <Ionicons name="chevron-down" size={20} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.nonGpsTitle}>{template.hobbyName}</Text>
              <TouchableOpacity style={styles.topCircleBtn} onPress={handleDiscard}>
                <Ionicons name="trash-outline" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={styles.nonGpsBody}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.timerCard}>
                <Text style={styles.metricLabel}>
                  {isPaused ? 'PAUSED' : 'ACTIVE DURATION'}
                </Text>
                <Text style={styles.heroTimer}>{durationStr}</Text>
              </View>

              {trackingMode === 'structured_metrics' && (
                <View style={styles.moduleCard}>
                  <Text style={styles.moduleTitle}>Log Set</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Exercise or movement"
                    placeholderTextColor="#71717A"
                    value={exerciseInput}
                    onChangeText={setExerciseInput}
                  />
                  <View style={styles.twoColBtns}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      placeholder="Weight (kg)"
                      placeholderTextColor="#71717A"
                      keyboardType="numeric"
                      value={weightInput}
                      onChangeText={setWeightInput}
                    />
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      placeholder="Reps"
                      placeholderTextColor="#71717A"
                      keyboardType="numeric"
                      value={repsInput}
                      onChangeText={setRepsInput}
                    />
                  </View>
                  <TouchableOpacity style={styles.primaryBtn} onPress={handleAddSet}>
                    <Text style={styles.primaryBtnText}>Add Set</Text>
                  </TouchableOpacity>

                  {structuredData.sets.length > 0 && (
                    <View style={styles.setsList}>
                      {structuredData.sets.map((s, idx) => (
                        <View key={s.id} style={styles.setRow}>
                          <Text style={styles.setRowText}>
                            {idx + 1}. {s.exercise} — {s.weightKg || 0} kg × {s.reps || 0} reps
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              )}

              {trackingMode === 'match_result' && (
                <View style={styles.moduleCard}>
                  <Text style={styles.moduleTitle}>Match Score</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Opponent / Partner (optional)"
                    placeholderTextColor="#71717A"
                    value={opponentInput}
                    onChangeText={setOpponentInput}
                  />
                  <View style={styles.scoreBoard}>
                    <View style={styles.scoreCol}>
                      <Text style={styles.metricLabel}>US</Text>
                      <Text style={styles.scoreVal}>{scoreUs}</Text>
                      <View style={styles.scoreBtns}>
                        <TouchableOpacity style={styles.stepBtn} onPress={() => handleScore('us', -1)}>
                          <Text style={styles.stepText}>-</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.stepBtn} onPress={() => handleScore('us', 1)}>
                          <Text style={styles.stepText}>+</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                    <View style={styles.scoreCol}>
                      <Text style={styles.metricLabel}>THEM</Text>
                      <Text style={styles.scoreVal}>{scoreThem}</Text>
                      <View style={styles.scoreBtns}>
                        <TouchableOpacity style={styles.stepBtn} onPress={() => handleScore('them', -1)}>
                          <Text style={styles.stepText}>-</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.stepBtn} onPress={() => handleScore('them', 1)}>
                          <Text style={styles.stepText}>+</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </View>
              )}

              {(trackingMode === 'project_progress' || trackingMode === 'timer') && (
                <View style={styles.moduleCard}>
                  <Text style={styles.moduleTitle}>Session Notes</Text>
                  {trackingMode === 'project_progress' && (
                    <TextInput
                      style={styles.input}
                      placeholder="Milestone or project name"
                      placeholderTextColor="#71717A"
                      value={milestoneTitle}
                      onChangeText={(txt) => {
                        setMilestoneTitle(txt);
                        hobbySessionService.updateProjectDetails({ milestone: txt });
                      }}
                    />
                  )}
                  <TextInput
                    style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
                    placeholder="Notes on this session..."
                    placeholderTextColor="#71717A"
                    multiline
                    value={projectNote}
                    onChangeText={setProjectNote}
                  />
                </View>
              )}
            </ScrollView>

            <View style={styles.nonGpsFooter}>
              <TouchableOpacity
                style={[styles.controlBtn, isPaused ? styles.primaryBtn : styles.secondaryBtn]}
                onPress={handleTogglePause}
              >
                <Ionicons
                  name={isPaused ? 'play' : 'pause'}
                  size={17}
                  color={isPaused ? '#050505' : '#FFFFFF'}
                />
                <Text style={isPaused ? styles.primaryBtnText : styles.secondaryBtnText}>
                  {isPaused ? 'Resume' : 'Pause'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.controlBtn, isPaused ? styles.secondaryBtn : styles.primaryBtn]}
                onPress={handleFinish}
              >
                <Ionicons name="stop" size={16} color={isPaused ? '#FFFFFF' : '#050505'} />
                <Text style={isPaused ? styles.secondaryBtnText : styles.primaryBtnText}>
                  Finish
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#050505',
  },
  mapScreen: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#050505',
  },
  topOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    zIndex: 20,
  },
  topCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(12, 17, 26, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topStatusPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: 'rgba(12, 17, 26, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  signalDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  signalDotPaused: {
    backgroundColor: '#71717A',
  },
  topStatusText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#F9FAFB',
    flexShrink: 1,
  },
  fgNoticeBar: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: 'rgba(12, 17, 26, 0.88)',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    zIndex: 18,
  },
  fgNoticeText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#9CA3AF',
  },
  prepSheet: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 20,
    backgroundColor: '#0C111A',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    padding: 18,
    gap: 10,
    zIndex: 25,
  },
  prepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  prepTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#F9FAFB',
  },
  prepSub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
    color: '#9CA3AF',
  },
  hudSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#050505',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 14,
    zIndex: 25,
  },
  pausedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 999,
    paddingVertical: 6,
  },
  pausedBannerText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#F9FAFB',
  },
  primaryMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricBlock: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  metricDivider: {
    width: 1,
    height: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  metricLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10.5,
    letterSpacing: 1.2,
    color: '#71717A',
  },
  primaryMetricVal: {
    fontFamily: FontFamily.extraBold,
    fontSize: 30,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  metricUnit: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: '#9CA3AF',
  },
  secondaryMetricsRow: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    paddingTop: 10,
  },
  secMetricItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  secLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    letterSpacing: 0.9,
    color: '#71717A',
  },
  secVal: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#E5E7EB',
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  controlBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 14,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    color: '#050505',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  secondaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  twoColBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  nonGpsRoot: {
    flex: 1,
    backgroundColor: '#050505',
  },
  nonGpsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  nonGpsTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#F9FAFB',
  },
  nonGpsBody: {
    padding: 20,
    gap: 16,
  },
  timerCard: {
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 28,
    alignItems: 'center',
    gap: 6,
  },
  heroTimer: {
    fontFamily: FontFamily.extraBold,
    fontSize: 44,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  moduleCard: {
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 16,
    gap: 12,
  },
  moduleTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#F9FAFB',
  },
  input: {
    backgroundColor: '#050505',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#F9FAFB',
    fontFamily: FontFamily.regular,
    fontSize: 14,
  },
  setsList: {
    gap: 6,
    marginTop: 4,
  },
  setRow: {
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  setRowText: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    color: '#E5E7EB',
  },
  scoreBoard: {
    flexDirection: 'row',
    gap: 16,
  },
  scoreCol: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  scoreVal: {
    fontFamily: FontFamily.extraBold,
    fontSize: 32,
    color: '#FFFFFF',
  },
  scoreBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  stepBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#141923',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
  },
  nonGpsFooter: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
});

export default UniversalLiveSessionScreen;
