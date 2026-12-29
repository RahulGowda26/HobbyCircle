// src/services/tracker/hobby-session.service.ts
// HobbyCircle Universal Hobby Tracking Engine — Core Session Service
// Reusable canonical session engine supporting live recording, manual logs, drafts,
// durable recovery, offline synchronization queue, challenge deduplication, and social sharing.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { supabase } from '../../lib/supabase';
import { SyncService } from '../sync.service';
import { TaskService } from '../task.service';
import { ProfileService } from '../profile.service';
import { locationManager } from './location-manager.service';
import type {
  HobbySession,
  LiveSessionState,
  ManualSessionInput,
  TrackingMode,
  RecordingType,
  SessionStatus,
  WorkoutSet,
  MatchDetails,
  ProjectDetails,
  HobbyStatsSummary,
  HobbyTemplate,
} from '../../types/hobby-session';
import type { RoutePoint, GPSQuality, TrackedActivityType } from '../../types/tracker';
import {
  calculateDistanceMeters,
  calculateAvgPaceSecondsPerKm,
  calculateSpeedKmh,
  estimateCalories,
  isValidGpsSample,
  computeRouteSummary,
  calculateReliableElevationGain,
  calculateBestPaceAndMaxSpeed,
} from './gps-math';
import {
  getTemplateById,
  getTemplateForHobby,
  formatSessionTitle,
} from './hobby-templates';

const ACTIVE_SESSION_STORAGE_KEY = '@hobbicircle:active_hobby_session';
const COMPLETED_UNSAVED_SESSION_KEY = '@hobbicircle:completed_unsaved_hobby_session';
const HISTORY_STORAGE_KEY = '@hobbicircle:hobby_sessions_history';
const SYNC_QUEUE_STORAGE_KEY = '@hobbicircle:session_sync_queue';
const RECENT_HOBBIES_KEY = '@hobbicircle:recent_tracked_hobbies';

export interface SaveSessionResult {
  session: HobbySession;
  status: 'saved_remote' | 'queued_offline' | 'failed';
  error?: string;
}

export interface TrackingOverviewStats {
  period: 'week' | 'month';
  label: string;
  totalDistanceMeters: number;
  totalActiveSeconds: number;
  sessionCount: number;
}

type StateListener = (state: LiveSessionState) => void;

function generateUUID(): string {
  // RFC4122 version 4 compliant client UUID generator
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

class HobbySessionService {
  private state: LiveSessionState = this.getInitialState();
  private timerInterval: any = null;
  private locationUnsubscribers: (() => void)[] = [];
  private appStateSubscription: any = null;
  private listeners: Set<StateListener> = new Set();
  private isSyncingQueue = false;
  private savingSessionIds: Set<string> = new Set();

  constructor() {
    this.restoreActiveSession();
    this.syncPendingSessions();
    this.setupAppStateListener();
  }

  private setupAppStateListener() {
    this.appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        if (this.state.status === 'recording' && this.state.startedAtMs) {
          const activeMs = Date.now() - this.state.startedAtMs - this.state.totalPausedMs;
          this.state.durationSeconds = Math.max(0, Math.floor(activeMs / 1000));
          this.emitState();
        }
      } else if (nextState === 'background') {
        this.persistActiveSession();
      }
    });
  }

  private getInitialState(): LiveSessionState {
    const defaultTemplate = getTemplateById('running');
    return {
      sessionId: null,
      status: 'idle',
      template: defaultTemplate,
      trackingMode: defaultTemplate.recommendedMode,
      recordingType: 'live',
      startedAtMs: null,
      pausedAtMs: null,
      totalPausedMs: 0,
      durationSeconds: 0,
      distanceMeters: 0,
      calories: 0,
      currentSpeedKmh: 0,
      avgSpeedKmh: 0,
      avgPaceSecondsPerKm: 0,
      elevationGainMeters: 0,
      gpsQuality: 'none',
      currentPoint: null,
      acceptedPoints: [],
      metricsPayload: {},
      structuredData: {
        sets: [],
        focusAreas: [],
      },
      isLocked: false,
      errorReason: null,
      isBackgroundActive: false,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Observation & State Accessors
  // ─────────────────────────────────────────────────────────────────────────────

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): LiveSessionState {
    return { ...this.state };
  }

  private emitState() {
    locationManager.setSessionStatus(this.state.status as any);
    const copy = this.getState();
    this.listeners.forEach((l) => {
      try {
        l(copy);
      } catch (e) {
        console.warn('[HobbySessionService] listener error:', e);
      }
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Session Lifecycle: Start, BeginRecording, Pause, Resume, Finish, Discard
  // ─────────────────────────────────────────────────────────────────────────────

  async startLiveSession(
    templateOrHobbyName: HobbyTemplate | string,
    mode?: TrackingMode
  ): Promise<void> {
    const template =
      typeof templateOrHobbyName === 'string'
        ? getTemplateForHobby(templateOrHobbyName)
        : templateOrHobbyName;

    const chosenMode = mode || template.recommendedMode;
    const now = Date.now();

    this.stopDurationTimer();
    this.stopLocationWatcher();
    locationManager.resetTelemetry();

    if (chosenMode === 'gps') {
      // 1. Initial GPS state: requesting permission
      this.state = {
        ...this.getInitialState(),
        sessionId: generateUUID(),
        status: 'requesting_permission',
        template,
        trackingMode: chosenMode,
        recordingType: 'live',
        startedAtMs: null,
        pausedAtMs: null,
        totalPausedMs: 0,
        durationSeconds: 0,
        distanceMeters: 0,
        calories: 0,
        errorReason: null,
      };
      this.emitState();

      // Check system location services (GPS hardware switch)
      const servicesOn = await locationManager.checkServicesEnabled();
      if (!servicesOn) {
        const enabled = await locationManager.promptEnableLocationServices();
        if (!enabled) {
          this.state.status = 'recoverable_error';
          this.state.errorReason = 'location_disabled';
          this.emitState();
          return;
        }
      }

      // Request foreground permission
      const perm = await locationManager.requestForegroundPermission();
      if (perm.status !== 'granted') {
        this.state.status = 'recoverable_error';
        this.state.errorReason = 'permission_denied';
        this.emitState();
        return;
      }

      // 2. Acquiring usable GPS fix
      this.state.status = 'acquiring_gps';
      this.emitState();

      // Setup continuous location stream
      this.setupLocationSubscriptions();
      await locationManager.startForegroundTracking();

      // Attempt to get initial GPS fix to center the map immediately
      const fixResult = await locationManager.getCurrentFix(4000);
      if (fixResult.point) {
        this.state.currentPoint = fixResult.point;
        this.state.gpsQuality = fixResult.quality;
        this.state.status = 'ready_to_start';
        this.emitState();
      }
      // If fixResult timed out, continuous watcher will transition to ready_to_start as soon as a sample arrives
    } else {
      // Non-GPS modes (Sets, Timer, Match, Project) start recording immediately
      this.state = {
        ...this.getInitialState(),
        sessionId: generateUUID(),
        status: 'recording',
        template,
        trackingMode: chosenMode,
        recordingType: 'live',
        startedAtMs: now,
        pausedAtMs: null,
        totalPausedMs: 0,
        durationSeconds: 0,
        distanceMeters: 0,
        calories: 0,
      };

      this.recordRecentHobby(template.hobbyName);
      this.startDurationTimer();
      await this.persistActiveSession();
      this.emitState();
    }
  }

  /**
   * Called when the user taps "Start Activity" once GPS is ready.
   * This is where LIVE RECORDING genuinely begins.
   */
  beginRecording(): void {
    if (this.state.status !== 'ready_to_start' && this.state.status !== 'acquiring_gps') return;
    const now = Date.now();
    this.state.status = 'recording';
    this.state.startedAtMs = now;
    this.recordRecentHobby(this.state.template.hobbyName);
    this.startDurationTimer();

    // Start background tracking if permitted
    locationManager.startBackgroundTracking(
      `FORAY ${this.state.template.hobbyName}`,
      'Live recording your workout route and distance'
    ).then((active) => {
      this.state.isBackgroundActive = active;
      this.emitState();
    }).catch(() => {});

    this.persistActiveSession();
    this.emitState();
  }

  /**
   * Retries permission and GPS fix acquisition after a recoverable error or timeout.
   */
  async retryLocating(): Promise<void> {
    if (this.state.trackingMode !== 'gps') return;
    this.state.status = 'requesting_permission';
    this.state.errorReason = null;
    this.emitState();

    const services = await locationManager.checkServicesEnabled();
    if (!services) {
      const enabled = await locationManager.promptEnableLocationServices();
      if (!enabled) {
        this.state.status = 'recoverable_error';
        this.state.errorReason = 'location_disabled';
        this.emitState();
        return;
      }
    }

    const perm = await locationManager.requestForegroundPermission();
    if (perm.status !== 'granted') {
      this.state.status = 'recoverable_error';
      this.state.errorReason = 'permission_denied';
      this.emitState();
      return;
    }

    this.state.status = 'acquiring_gps';
    this.emitState();

    this.setupLocationSubscriptions();
    await locationManager.startForegroundTracking();

    const fixResult = await locationManager.getCurrentFix(4000);
    if (fixResult.point) {
      this.state.currentPoint = fixResult.point;
      this.state.gpsQuality = fixResult.quality;
      this.state.status = 'ready_to_start';
      this.emitState();
    }
  }

  /**
   * If GPS is unavailable (e.g. indoors), user can cleanly switch to Timer-Only tracking
   * without fabricating fake GPS coordinates.
   */
  switchToTimerOnly(): void {
    this.stopLocationWatcher();
    this.state.trackingMode = 'timer';
    this.state.status = 'recording';
    this.state.startedAtMs = Date.now();
    this.state.durationSeconds = 0;
    this.state.distanceMeters = 0;
    this.state.calories = 0;
    this.state.acceptedPoints = [];
    this.state.currentPoint = null;
    this.state.gpsQuality = 'none';
    this.state.errorReason = null;
    this.startDurationTimer();
    this.persistActiveSession();
    this.emitState();
  }

  pauseSession() {
    if (this.state.status !== 'recording' && this.state.status !== 'gps_lost') return;
    this.stopDurationTimer();
    locationManager.onSessionPaused();

    this.state.status = 'paused';
    this.state.pausedAtMs = Date.now();
    this.persistActiveSession();
    this.emitState();
  }

  resumeSession() {
    if (this.state.status !== 'paused') return;

    if (this.state.pausedAtMs) {
      const pauseDuration = Math.max(0, Date.now() - this.state.pausedAtMs);
      this.state.totalPausedMs += pauseDuration;
      this.state.pausedAtMs = null;
    }

    locationManager.onSessionResumed();
    this.state.status = 'recording';
    this.startDurationTimer();

    // Ensure GPS watchers are active if this session was recovered after app termination
    if (this.state.trackingMode === 'gps') {
      if (this.locationUnsubscribers.length === 0) {
        this.setupLocationSubscriptions();
      }
      locationManager.startForegroundTracking().catch(() => {});
      locationManager
        .startBackgroundTracking(
          `FORAY ${this.state.template.hobbyName}`,
          'Recording route and active distance'
        )
        .then((active) => {
          this.state.isBackgroundActive = active;
          this.emitState();
        })
        .catch(() => {});
    }

    this.persistActiveSession();
    this.emitState();
  }

  async discardSession(): Promise<void> {
    this.stopDurationTimer();
    this.stopLocationWatcher();
    locationManager.resetTelemetry();
    this.state = this.getInitialState();
    await AsyncStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY).catch(() => {});
    await AsyncStorage.removeItem(COMPLETED_UNSAVED_SESSION_KEY).catch(() => {});
    this.emitState();
  }

  private getTrackedActivityType(): TrackedActivityType {
    const nameLower = (this.state.template.hobbyName || '').toLowerCase();
    const tmplId = (this.state.template.id || '').toLowerCase();
    if (tmplId === 'cycling' || nameLower.includes('cycl') || nameLower.includes('bike')) {
      return 'cycle';
    }
    if (tmplId === 'hiking' || nameLower.includes('hike')) {
      return 'hike';
    }
    if (tmplId === 'walking' || nameLower.includes('walk')) {
      return 'walk';
    }
    return 'run';
  }

  /**
   * Finalizes the current live recording and produces a canonical HobbySession object
   * without committing to server yet, while persisting locally against crashes until saved/discarded.
   */
  async finishLiveSession(userId: string): Promise<HobbySession> {
    const wasPaused = this.state.status === 'paused';
    const pausedAtMs = this.state.pausedAtMs;
    this.stopDurationTimer();
    this.stopLocationWatcher();

    const now = Date.now();
    const startedMs = this.state.startedAtMs || now;
    const effectiveEndMs = wasPaused && pausedAtMs ? pausedAtMs : now;
    const finalActiveDurationSeconds = Math.max(
      this.state.durationSeconds,
      Math.max(0, Math.floor((effectiveEndMs - startedMs - this.state.totalPausedMs) / 1000))
    );
    const totalPausedSeconds = Math.max(
      0,
      Math.floor(
        (this.state.totalPausedMs + (wasPaused && pausedAtMs ? Math.max(0, now - pausedAtMs) : 0)) / 1000
      )
    );

    const startedIso = new Date(startedMs).toISOString();
    const endedIso = new Date(now).toISOString();

    const title = formatSessionTitle(
      this.state.template,
      this.state.metricsPayload
    );

    const actType = this.getTrackedActivityType();
    const { elevationGainMeters, elevationReliable } = calculateReliableElevationGain(
      this.state.acceptedPoints
    );
    const { bestPaceSecondsPerKm, maxSpeedKmh } = calculateBestPaceAndMaxSpeed(
      this.state.acceptedPoints,
      actType
    );
    const finalAvgPace = calculateAvgPaceSecondsPerKm(
      finalActiveDurationSeconds,
      this.state.distanceMeters
    );
    const finalAvgSpeed = calculateSpeedKmh(
      this.state.distanceMeters,
      finalActiveDurationSeconds
    );

    const routeSummary =
      this.state.acceptedPoints.length > 0
        ? computeRouteSummary(this.state.acceptedPoints, 80, {
            bestPaceSecondsPerKm,
            maxSpeedKmh,
            pausedSeconds: totalPausedSeconds,
            elevationReliable,
          })
        : undefined;

    const session: HobbySession = {
      id: this.state.sessionId || generateUUID(),
      user_id: userId,
      hobby_name: this.state.template.hobbyName,
      category: this.state.template.category,
      tracking_mode: this.state.trackingMode,
      recording_type: 'live',
      template_id: this.state.template.id,
      template_version: this.state.template.version,
      title,
      notes: null,
      started_at: startedIso,
      ended_at: endedIso,
      duration_seconds: finalActiveDurationSeconds,
      distance_meters: this.state.distanceMeters,
      calories: 0,
      avg_pace_seconds_per_km: finalAvgPace > 0 ? finalAvgPace : null,
      avg_speed_kmh: finalAvgSpeed > 0 ? finalAvgSpeed : null,
      elevation_gain_meters: elevationReliable ? elevationGainMeters : 0,
      metrics_payload: {
        ...this.state.metricsPayload,
        ...(bestPaceSecondsPerKm ? { best_pace_seconds_per_km: bestPaceSecondsPerKm } : {}),
        ...(maxSpeedKmh ? { max_speed_kmh: maxSpeedKmh } : {}),
        paused_seconds: totalPausedSeconds,
        elevation_reliable: elevationReliable,
      },
      structured_data: {
        ...this.state.structuredData,
        sets: [...this.state.structuredData.sets],
        match: this.state.structuredData.match ? { ...this.state.structuredData.match } : undefined,
        project: this.state.structuredData.project ? { ...this.state.structuredData.project } : undefined,
        focusAreas: [...this.state.structuredData.focusAreas],
      },
      visibility: 'private',
      route_summary: routeSummary,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Persist finished-but-unsaved session locally so crashing on Summary does not lose it
    await AsyncStorage.setItem(COMPLETED_UNSAVED_SESSION_KEY, JSON.stringify(session)).catch(() => {});
    await AsyncStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY).catch(() => {});
    this.state = this.getInitialState();
    this.emitState();

    return session;
  }

  async getPendingUnsavedCompletedSession(userId?: string): Promise<HobbySession | null> {
    try {
      const raw = await AsyncStorage.getItem(COMPLETED_UNSAVED_SESSION_KEY);
      if (!raw) return null;
      const parsed: HobbySession = JSON.parse(raw);
      if (userId && parsed.user_id && parsed.user_id !== userId) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  async clearPendingUnsavedCompletedSession(): Promise<void> {
    await AsyncStorage.removeItem(COMPLETED_UNSAVED_SESSION_KEY).catch(() => {});
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Live Data Mutations (Sets, Scores, Milestones, Metrics)
  // ─────────────────────────────────────────────────────────────────────────────

  addWorkoutSet(set: Omit<WorkoutSet, 'id'>) {
    const newSet: WorkoutSet = {
      ...set,
      id: generateUUID(),
      isCompleted: set.isCompleted !== false,
    };
    this.state.structuredData.sets.push(newSet);

    // Compute total volume
    let totalVol = 0;
    this.state.structuredData.sets.forEach((s) => {
      if (s.isCompleted && s.weightKg && s.reps) {
        totalVol += s.weightKg * s.reps;
      }
    });
    this.state.metricsPayload['total_volume_kg'] = totalVol;
    this.state.metricsPayload['total_sets'] = this.state.structuredData.sets.filter((s) => s.isCompleted).length;

    this.persistActiveSession();
    this.emitState();
  }

  updateWorkoutSet(id: string, updates: Partial<WorkoutSet>) {
    const index = this.state.structuredData.sets.findIndex((s) => s.id === id);
    if (index >= 0) {
      this.state.structuredData.sets[index] = {
        ...this.state.structuredData.sets[index],
        ...updates,
      };

      let totalVol = 0;
      this.state.structuredData.sets.forEach((s) => {
        if (s.isCompleted && s.weightKg && s.reps) {
          totalVol += s.weightKg * s.reps;
        }
      });
      this.state.metricsPayload['total_volume_kg'] = totalVol;
      this.state.metricsPayload['total_sets'] = this.state.structuredData.sets.filter((s) => s.isCompleted).length;

      this.persistActiveSession();
      this.emitState();
    }
  }

  removeWorkoutSet(id: string) {
    this.state.structuredData.sets = this.state.structuredData.sets.filter((s) => s.id !== id);
    let totalVol = 0;
    this.state.structuredData.sets.forEach((s) => {
      if (s.isCompleted && s.weightKg && s.reps) {
        totalVol += s.weightKg * s.reps;
      }
    });
    this.state.metricsPayload['total_volume_kg'] = totalVol;
    this.state.metricsPayload['total_sets'] = this.state.structuredData.sets.filter((s) => s.isCompleted).length;

    this.persistActiveSession();
    this.emitState();
  }

  updateMatchDetails(match: Partial<MatchDetails>) {
    this.state.structuredData.match = {
      ...this.state.structuredData.match,
      ...match,
    };
    if (match.scoreUs !== undefined) this.state.metricsPayload['score_us'] = match.scoreUs;
    if (match.scoreThem !== undefined) this.state.metricsPayload['score_them'] = match.scoreThem;
    if (match.outcome !== undefined) this.state.metricsPayload['outcome'] = match.outcome;
    if (match.opponentName !== undefined) this.state.metricsPayload['opponent_name'] = match.opponentName;

    this.persistActiveSession();
    this.emitState();
  }

  updateProjectDetails(project: Partial<ProjectDetails>) {
    this.state.structuredData.project = {
      ...this.state.structuredData.project,
      ...project,
    };
    if (project.projectName !== undefined) this.state.metricsPayload['project_name'] = project.projectName;
    if (project.milestone !== undefined) this.state.metricsPayload['milestone'] = project.milestone;
    if (project.repoUrl !== undefined) this.state.metricsPayload['repo_url'] = project.repoUrl;

    this.persistActiveSession();
    this.emitState();
  }

  setMetricValue(key: string, value: any) {
    this.state.metricsPayload[key] = value;
    this.persistActiveSession();
    this.emitState();
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Manual Completed-Session Logging
  // ─────────────────────────────────────────────────────────────────────────────

  async logManualSession(input: ManualSessionInput): Promise<HobbySession> {
    const template = getTemplateById(input.templateId) || getTemplateForHobby(input.hobbyName);
    const durationSeconds = (input.durationMinutes || 0) * 60;
    const distanceMeters = (input.distanceKm || 0) * 1000;
    const calories =
      input.calories ||
      estimateCalories(
        input.trackingMode === 'gps' ? 'run' : 'walk',
        durationSeconds,
        distanceMeters
      );

    const title =
      input.title && input.title.trim()
        ? input.title.trim()
        : formatSessionTitle(template, input.metricsPayload);

    const session: HobbySession = {
      id: generateUUID(),
      user_id: input.userId,
      hobby_id: input.hobbyId || null,
      hobby_name: input.hobbyName,
      category: input.category || template.category,
      tracking_mode: input.trackingMode,
      recording_type: 'manual',
      template_id: template.id,
      template_version: template.version,
      title,
      notes: input.notes?.trim() || null,
      started_at: input.startedAt,
      ended_at: input.endedAt,
      duration_seconds: durationSeconds,
      distance_meters: distanceMeters,
      calories,
      avg_pace_seconds_per_km:
        distanceMeters > 0 && durationSeconds > 0
          ? calculateAvgPaceSecondsPerKm(durationSeconds, distanceMeters)
          : null,
      avg_speed_kmh:
        distanceMeters > 0 && durationSeconds > 0
          ? calculateSpeedKmh(distanceMeters, durationSeconds)
          : null,
      elevation_gain_meters: 0,
      metrics_payload: input.metricsPayload || {},
      structured_data: input.structuredData || {},
      media_urls: input.mediaUrls || [],
      location_name: input.locationName || null,
      visibility: input.visibility || 'private',
      community_id: input.communityId || null,
      task_id: input.taskId || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Save to canonical database and local cache
    return await this.saveCanonicalSession(session);
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Canonical Save, Offline Queue, Challenge Progress & Social Sharing
  // ─────────────────────────────────────────────────────────────────────────────

  async saveCanonicalSessionWithStatus(session: HobbySession): Promise<SaveSessionResult> {
    if (this.savingSessionIds.has(session.id)) {
      return { session, status: 'failed', error: 'Save already in progress' };
    }
    this.savingSessionIds.add(session.id);

    try {
      // 1. Immediately cache locally for instant UI responsiveness
      await this.saveToLocalHistory(session);

      // 2. Clear active/completed-unsaved session buffers
      if (this.state.sessionId === session.id) {
        await AsyncStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY).catch(() => {});
        this.state = this.getInitialState();
        this.emitState();
      }
      await this.clearPendingUnsavedCompletedSession();

      // Determine correct activity type from template or name
      let actType: 'run' | 'walk' | 'cycle' | 'hike' = 'run';
      const nameLower = (session.hobby_name || '').toLowerCase();
      const tmplId = (session.template_id || '').toLowerCase();
      if (tmplId === 'cycling' || nameLower.includes('cycl') || nameLower.includes('bike')) {
        actType = 'cycle';
      } else if (tmplId === 'hiking' || nameLower.includes('hike')) {
        actType = 'hike';
      } else if (tmplId === 'walking' || nameLower.includes('walk')) {
        actType = 'walk';
      }

      // 3. Persist to Supabase `tracked_activities`
      let persistedRemote = false;
      let saveErrorMsg: string | undefined;
      try {
        const payload: any = {
          id: session.id,
          user_id: session.user_id,
          activity_type: actType,
          title: session.title,
          notes: session.notes,
          started_at: session.started_at,
          ended_at: session.ended_at,
          duration_seconds: session.duration_seconds,
          distance_meters: session.distance_meters,
          avg_pace_seconds_per_km: session.avg_pace_seconds_per_km,
          avg_speed_kmh: session.avg_speed_kmh,
          calories: session.calories || 0,
          elevation_gain_meters: session.elevation_gain_meters || 0,
          location_name: session.location_name,
          visibility: session.visibility,
          community_id: session.community_id,
          route_summary: session.route_summary || {},
          status: 'completed',
        };

        const { data, error } = await supabase
          .from('tracked_activities')
          .upsert(payload, { onConflict: 'id' })
          .select()
          .single();

        if (!error && data) {
          persistedRemote = true;
          await this.removeFromSyncQueue(session.id);
        } else {
          saveErrorMsg = error?.message || 'Remote save failed';
          console.warn('[HobbySessionService] Supabase save warning, queueing offline:', saveErrorMsg);
          await this.enqueueSessionForSync(session);
        }
      } catch (err: any) {
        saveErrorMsg = err?.message || 'Network error while saving';
        console.warn('[HobbySessionService] Remote save network error, queueing offline:', saveErrorMsg);
        await this.enqueueSessionForSync(session);
      }

      // 4. Link & log Challenge Progress if task_id provided (Idempotent & Deduplicated)
      if (session.task_id) {
        await this.logChallengeProgress(session);
      }

      // 5. Reconcile active Goals (lazy import to prevent circular load)
      if (session.user_id) {
        import('../goal.service')
          .then(({ goalService }) => goalService.recalculateGoalProgress(session.user_id))
          .catch(() => {});
      }

      // 6. Notify system of activity change
      SyncService.emitActivitiesChanged({ action: 'create' });

      return {
        session,
        status: persistedRemote ? 'saved_remote' : 'queued_offline',
        error: persistedRemote ? undefined : saveErrorMsg,
      };
    } finally {
      this.savingSessionIds.delete(session.id);
    }
  }

  async saveCanonicalSession(session: HobbySession): Promise<HobbySession> {
    const res = await this.saveCanonicalSessionWithStatus(session);
    return res.session;
  }

  /**
   * Share a saved session as a social post into Circle Feed
   */
  async shareSessionToFeed(
    session: HobbySession,
    caption?: string,
    mediaUrl?: string
  ): Promise<string | null> {
    try {
      const postPayload = {
        user_id: session.user_id,
        media_url: mediaUrl || (session.media_urls && session.media_urls[0]) || null,
        media_type: 'tracked_activity',
        tracked_activity_id: session.id,
        caption: caption?.trim() || `Completed ${session.title}`,
        location_name: session.location_name || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from('posts')
        .insert(postPayload)
        .select('id')
        .single();

      if (!error && data?.id) {
        // Link post_id back to session
        session.post_id = data.id;
        session.visibility = 'followers';
        await this.saveToLocalHistory(session);
        await supabase
          .from('tracked_activities')
          .update({ post_id: data.id, visibility: 'followers' })
          .eq('id', session.id);

        SyncService.emit('posts_changed', { userId: session.user_id });
        return data.id;
      }
      return null;
    } catch (e) {
      console.warn('[HobbySessionService] shareSessionToFeed error:', e);
      return null;
    }
  }

  /**
   * Challenge / Habit Deduplication: Ensures a qualifying session counts only once
   */
  private async logChallengeProgress(session: HobbySession) {
    if (!session.task_id) return;
    try {
      // Determine appropriate completed value based on session metrics
      let completedVal = 1;
      if (session.distance_meters > 0) {
        completedVal = Math.round((session.distance_meters / 1000) * 10) / 10;
      } else if (session.duration_seconds > 0) {
        completedVal = Math.round(session.duration_seconds / 60);
      } else if (session.metrics_payload?.['pages_read']) {
        completedVal = Number(session.metrics_payload['pages_read']) || 1;
      } else if (session.metrics_payload?.['total_sets']) {
        completedVal = Number(session.metrics_payload['total_sets']) || 1;
      }

      await TaskService.logDailyTask(session.user_id, {
        task_id: session.task_id,
        completed_value: completedVal,
        notes: `Logged via Hobby Session: ${session.title}`,
      });
    } catch (e) {
      console.warn('[HobbySessionService] logChallengeProgress warning:', e);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Local History, Recents & Statistics Aggregator
  // ─────────────────────────────────────────────────────────────────────────────

  async getUserSessions(
    userId: string,
    filter?: { hobbyName?: string; category?: string }
  ): Promise<HobbySession[]> {
    let sessions: HobbySession[] = [];

    try {
      // 1. Fetch from Supabase
      const { data, error } = await supabase
        .from('tracked_activities')
        .select(`
          id,
          user_id,
          activity_type,
          title,
          notes,
          started_at,
          ended_at,
          duration_seconds,
          distance_meters,
          avg_pace_seconds_per_km,
          avg_speed_kmh,
          calories,
          elevation_gain_meters,
          location_name,
          visibility,
          community_id,
          post_id,
          route_storage_path,
          route_summary,
          status,
          created_at,
          updated_at
        `)
        .eq('user_id', userId)
        .order('started_at', { ascending: false });

      if (!error && data) {
        const authorMap = await ProfileService.getPublicProfilesMap([userId]);
        sessions = data.map((d: any) =>
          this.mapRowToHobbySession({
            ...d,
            author: authorMap[d.user_id] || null,
          })
        );
      } else {
        sessions = await this.getLocalHistory(userId);
      }
    } catch {
      sessions = await this.getLocalHistory(userId);
    }

    // Merge queued offline sessions not yet reflected on server (deduplicated by ID)
    try {
      const qRaw = await AsyncStorage.getItem(SYNC_QUEUE_STORAGE_KEY);
      if (qRaw) {
        const queued: HobbySession[] = JSON.parse(qRaw);
        const existingIds = new Set(sessions.map((s) => s.id));
        for (const qItem of queued) {
          if (qItem.user_id === userId && !existingIds.has(qItem.id)) {
            sessions.push(qItem);
            existingIds.add(qItem.id);
          }
        }
      }
    } catch {}

    sessions.sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime());

    // Apply filters
    if (filter?.hobbyName) {
      const q = filter.hobbyName.toLowerCase();
      sessions = sessions.filter((s) => s.hobby_name.toLowerCase().includes(q));
    }
    if (filter?.category && filter.category !== 'all') {
      sessions = sessions.filter((s) => s.category === filter.category);
    }

    return sessions;
  }

  /**
   * Computes compact user-local weekly or monthly performance overview strictly
   * from completed saved tracking sessions (no paused time, duplicates, or fake metrics).
   */
  computeTrackingOverview(
    sessions: HobbySession[],
    period: 'week' | 'month',
    now: Date = new Date()
  ): TrackingOverviewStats {
    const startBoundary = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    let label = 'This Month';
    if (period === 'week') {
      // Local week starting Monday 00:00
      const dayOfWeek = now.getDay(); // 0=Sun..6=Sat
      const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      startBoundary.setDate(startBoundary.getDate() - diffToMonday);
      label = 'This Week';
    } else {
      startBoundary.setDate(1);
      label = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }

    const startMs = startBoundary.getTime();
    const endMs = now.getTime();
    const seenIds = new Set<string>();
    let totalDistanceMeters = 0;
    let totalActiveSeconds = 0;
    let sessionCount = 0;

    for (const s of sessions) {
      if (!s?.id || seenIds.has(s.id)) continue;
      const startedMs = new Date(s.started_at).getTime();
      if (Number.isNaN(startedMs) || startedMs < startMs || startedMs > endMs) continue;
      seenIds.add(s.id);
      sessionCount += 1;
      totalDistanceMeters += Math.max(0, Number(s.distance_meters) || 0);
      totalActiveSeconds += Math.max(0, Number(s.duration_seconds) || 0);
    }

    return {
      period,
      label,
      totalDistanceMeters,
      totalActiveSeconds,
      sessionCount,
    };
  }

  async getHobbyStats(userId: string, hobbyName: string): Promise<HobbyStatsSummary> {
    const sessions = await this.getUserSessions(userId, { hobbyName });
    const template = getTemplateForHobby(hobbyName);

    let totalDurationSeconds = 0;
    let primaryTotal = 0;
    const primaryDef = template.metricDefinitions.find((m) => m.isPrimary);

    sessions.forEach((s) => {
      totalDurationSeconds += s.duration_seconds || 0;
      if (primaryDef) {
        if (primaryDef.key === 'distance_km') {
          primaryTotal += (s.distance_meters || 0) / 1000;
        } else if (primaryDef.key === 'duration_seconds') {
          primaryTotal += s.duration_seconds || 0;
        } else if (s.metrics_payload?.[primaryDef.key] != null) {
          primaryTotal += Number(s.metrics_payload[primaryDef.key]) || 0;
        }
      }
    });

    return {
      hobbyName: template.hobbyName,
      category: template.category,
      totalSessions: sessions.length,
      totalDurationSeconds,
      lastSessionAt: sessions[0]?.started_at || null,
      primaryMetricKey: primaryDef?.key,
      primaryMetricTotal: Math.round(primaryTotal * 10) / 10,
      primaryMetricUnit: primaryDef?.unit,
    };
  }

  async deleteSession(sessionId: string): Promise<boolean> {
    try {
      await supabase.from('tracked_activities').delete().eq('id', sessionId);
      const raw = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
      if (raw) {
        const list: HobbySession[] = JSON.parse(raw);
        const filtered = list.filter((s) => s.id !== sessionId);
        await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(filtered));
      }
      SyncService.emitActivitiesChanged({ action: 'delete' });
      return true;
    } catch {
      return false;
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Local Storage & Sync Queue
  // ─────────────────────────────────────────────────────────────────────────────

  private async saveToLocalHistory(session: HobbySession) {
    try {
      const raw = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
      const list: HobbySession[] = raw ? JSON.parse(raw) : [];
      const filtered = list.filter((s) => s.id !== session.id);
      filtered.unshift(session);
      await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(filtered.slice(0, 150)));
    } catch {}
  }

  async getLocalHistory(userId?: string): Promise<HobbySession[]> {
    try {
      const raw = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
      const list: HobbySession[] = raw ? JSON.parse(raw) : [];
      return userId ? list.filter((s) => s.user_id === userId) : list;
    } catch {
      return [];
    }
  }

  private async enqueueSessionForSync(session: HobbySession) {
    try {
      const raw = await AsyncStorage.getItem(SYNC_QUEUE_STORAGE_KEY);
      const queue: HobbySession[] = raw ? JSON.parse(raw) : [];
      const filtered = queue.filter((q) => q.id !== session.id);
      filtered.push(session);
      await AsyncStorage.setItem(SYNC_QUEUE_STORAGE_KEY, JSON.stringify(filtered));
    } catch {}
  }

  private async removeFromSyncQueue(sessionId: string) {
    try {
      const raw = await AsyncStorage.getItem(SYNC_QUEUE_STORAGE_KEY);
      if (!raw) return;
      const queue: HobbySession[] = JSON.parse(raw);
      const filtered = queue.filter((q) => q.id !== sessionId);
      await AsyncStorage.setItem(SYNC_QUEUE_STORAGE_KEY, JSON.stringify(filtered));
    } catch {}
  }

  async syncPendingSessions() {
    if (this.isSyncingQueue) return;
    this.isSyncingQueue = true;

    try {
      const raw = await AsyncStorage.getItem(SYNC_QUEUE_STORAGE_KEY);
      if (!raw) return;
      const queue: HobbySession[] = JSON.parse(raw);
      if (queue.length === 0) return;

      const remaining: HobbySession[] = [];
      for (const session of queue) {
        try {
          let actType: 'run' | 'walk' | 'cycle' | 'hike' = 'run';
          const nameLower = (session.hobby_name || '').toLowerCase();
          const tmplId = (session.template_id || '').toLowerCase();
          if (tmplId === 'cycling' || nameLower.includes('cycl') || nameLower.includes('bike')) {
            actType = 'cycle';
          } else if (tmplId === 'hiking' || nameLower.includes('hike')) {
            actType = 'hike';
          } else if (tmplId === 'walking' || nameLower.includes('walk')) {
            actType = 'walk';
          }

          const payload: any = {
            id: session.id,
            user_id: session.user_id,
            activity_type: actType,
            title: session.title,
            notes: session.notes,
            started_at: session.started_at,
            ended_at: session.ended_at,
            duration_seconds: session.duration_seconds,
            distance_meters: session.distance_meters,
            avg_pace_seconds_per_km: session.avg_pace_seconds_per_km,
            avg_speed_kmh: session.avg_speed_kmh,
            calories: session.calories,
            elevation_gain_meters: session.elevation_gain_meters,
            location_name: session.location_name,
            visibility: session.visibility,
            community_id: session.community_id,
            route_summary: session.route_summary || {},
            status: 'completed',
          };

          const { error } = await supabase
            .from('tracked_activities')
            .upsert(payload, { onConflict: 'id' });

          if (error) {
            remaining.push(session);
          }
        } catch {
          remaining.push(session);
        }
      }

      await AsyncStorage.setItem(SYNC_QUEUE_STORAGE_KEY, JSON.stringify(remaining));
    } catch {
    } finally {
      this.isSyncingQueue = false;
    }
  }

  private async recordRecentHobby(hobbyName: string) {
    try {
      const raw = await AsyncStorage.getItem(RECENT_HOBBIES_KEY);
      const list: string[] = raw ? JSON.parse(raw) : [];
      const updated = [hobbyName, ...list.filter((h) => h.toLowerCase() !== hobbyName.toLowerCase())].slice(0, 8);
      await AsyncStorage.setItem(RECENT_HOBBIES_KEY, JSON.stringify(updated));
    } catch {}
  }

  async getRecentHobbies(): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem(RECENT_HOBBIES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private async persistActiveSession() {
    try {
      if (this.state.status === 'recording' || this.state.status === 'paused') {
        await AsyncStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(this.state));
        locationManager.recordPersistenceUpdate();
      }
    } catch {}
  }

  private async restoreActiveSession() {
    try {
      const raw = await AsyncStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
      if (!raw) return;
      const data: LiveSessionState = JSON.parse(raw);

      // Only restore if started in the last 12 hours
      if (data.startedAtMs && Date.now() - data.startedAtMs < 12 * 3600 * 1000) {
        // Freeze pausedAtMs at exact last active timestamp so time while terminated does not inflate active duration
        const frozenPausedAtMs =
          data.status === 'paused' && data.pausedAtMs
            ? data.pausedAtMs
            : Math.min(
                Date.now(),
                data.startedAtMs + (data.durationSeconds || 0) * 1000 + (data.totalPausedMs || 0)
              );

        this.state = {
          ...data,
          status: 'paused',
          pausedAtMs: frozenPausedAtMs,
          isBackgroundActive: false,
        };
        this.emitState();
      } else {
        await AsyncStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      }
    } catch {}
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Internal Timer & GPS Watcher
  // ─────────────────────────────────────────────────────────────────────────────

  private startDurationTimer() {
    this.stopDurationTimer();
    this.timerInterval = setInterval(() => {
      if (this.state.status === 'recording' && this.state.startedAtMs) {
        const activeMs = Date.now() - this.state.startedAtMs - this.state.totalPausedMs;
        this.state.durationSeconds = Math.max(0, Math.floor(activeMs / 1000));

        // Periodically update active session
        if (this.state.durationSeconds % 10 === 0) {
          this.persistActiveSession();
        }
        this.emitState();
      }
    }, 1000);
  }

  private stopDurationTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  private setupLocationSubscriptions(): void {
    this.stopLocationWatcher();

    const unsubFix = locationManager.onLocationFix((sample, quality) => {
      this.handleLocationUpdate(sample, quality);
    });

    const unsubStatus = locationManager.onGpsStatus((quality, issueReason, message) => {
      if (this.state.status === 'recording' && quality === 'lost') {
        this.state.status = 'gps_lost';
        this.state.gpsQuality = 'lost';
        this.state.streamIssueReason = issueReason || 'no_callbacks_received';
        this.emitState();
      } else if (this.state.status === 'gps_lost' && quality !== 'lost' && quality !== 'none') {
        this.state.status = 'recording';
        this.state.gpsQuality = quality;
        this.state.streamIssueReason = 'none';
        this.emitState();
      } else if (
        this.state.gpsQuality !== quality ||
        (issueReason && this.state.streamIssueReason !== issueReason)
      ) {
        this.state.gpsQuality = quality;
        if (issueReason) this.state.streamIssueReason = issueReason;
        this.emitState();
      }
    });

    this.locationUnsubscribers = [unsubFix, unsubStatus];
  }

  private stopLocationWatcher(): void {
    locationManager.stopForegroundTracking();
    locationManager.stopBackgroundTracking().catch(() => {});
    if (this.locationUnsubscribers.length > 0) {
      this.locationUnsubscribers.forEach((unsub) => {
        try {
          unsub();
        } catch {}
      });
      this.locationUnsubscribers = [];
    }
  }

  private handleLocationUpdate(sample: RoutePoint, quality: GPSQuality) {
    this.state.currentPoint = sample;
    this.state.gpsQuality = quality;

    // In pre-recording states, track user position and transition to ready_to_start
    if (this.state.status === 'acquiring_gps') {
      if (quality !== 'none') {
        this.state.status = 'ready_to_start';
      }
      this.emitState();
      return;
    }

    if (this.state.status === 'ready_to_start') {
      this.emitState();
      return;
    }

    // Only accumulate route & metrics during active recording or gps_lost
    if (this.state.status !== 'recording' && this.state.status !== 'gps_lost') {
      return;
    }

    // Determine activity type for velocity thresholds
    let actType: TrackedActivityType = 'run';
    const nameLower = (this.state.template.hobbyName || '').toLowerCase();
    const tmplId = (this.state.template.id || '').toLowerCase();
    if (tmplId === 'cycling' || nameLower.includes('cycl') || nameLower.includes('bike')) {
      actType = 'cycle';
    } else if (tmplId === 'hiking' || nameLower.includes('hike')) {
      actType = 'hike';
    } else if (tmplId === 'walking' || nameLower.includes('walk')) {
      actType = 'walk';
    }

    const last = this.state.acceptedPoints[this.state.acceptedPoints.length - 1];
    const validation = isValidGpsSample(sample, last, actType);

    if (!validation.valid) {
      if (validation.isWeakSignal) {
        // Callback arrived, but accuracy is weak (> 25m)
        // Keep puck/current location updated on the map, mark quality poor, but do not accumulate distance or claim GPS is lost!
        this.state.currentPoint = sample;
        this.state.gpsQuality = 'poor';
        this.state.streamIssueReason = 'inaccurate_samples';
        locationManager.recordSampleRejected(validation.reason || 'Weak GPS accuracy');
        this.emitState();
        return;
      }

      if (validation.isStationary) {
        // Stationary jitter (< 1.5m)
        // Keep position updated, but do not increment distance or trigger GPS loss
        this.state.currentPoint = sample;
        locationManager.recordSampleAccepted(sample);
        this.emitState();
        return;
      }

      locationManager.recordSampleRejected(validation.reason || 'Invalid GPS sample');
      this.emitState();
      return;
    }

    locationManager.recordSampleAccepted(sample);

    // If recovering from GPS signal loss, restore active recording status
    if (this.state.status === 'gps_lost') {
      this.state.status = 'recording';
      this.state.streamIssueReason = 'none';
    }

    if (last) {
      const dMeters = calculateDistanceMeters(
        last.latitude,
        last.longitude,
        sample.latitude,
        sample.longitude
      );
      this.state.distanceMeters += dMeters;

      if (sample.altitude != null && last.altitude != null && sample.altitude > last.altitude) {
        this.state.elevationGainMeters += sample.altitude - last.altitude;
      }

      this.state.calories = estimateCalories(actType, this.state.durationSeconds, this.state.distanceMeters);
      this.state.avgPaceSecondsPerKm = calculateAvgPaceSecondsPerKm(this.state.durationSeconds, this.state.distanceMeters);
      this.state.avgSpeedKmh = calculateSpeedKmh(this.state.distanceMeters, this.state.durationSeconds);
      if (sample.speed != null && sample.speed >= 0) {
        this.state.currentSpeedKmh = Math.round(sample.speed * 3.6 * 10) / 10;
      }
    }

    this.state.acceptedPoints.push(sample);
    this.persistActiveSession();
    this.emitState();
  }

  async getDiagnostics() {
    const raw = await AsyncStorage.getItem(SYNC_QUEUE_STORAGE_KEY).catch(() => null);
    const queue = raw ? JSON.parse(raw) : [];
    return locationManager.getDiagnostics(queue.length);
  }


  private mapRowToHobbySession(row: any): HobbySession {
    const template = getTemplateForHobby(row.title || row.activity_type);
    const routePointsCount =
      row.route_summary?.pointCount ||
      row.route_summary?.coordinates?.length ||
      row.route_summary?.points?.length ||
      0;
    return {
      id: row.id,
      user_id: row.user_id,
      hobby_id: row.hobby_id || null,
      hobby_name: template.hobbyName,
      category: template.category,
      tracking_mode: routePointsCount > 0 ? 'gps' : 'timer',
      recording_type: 'live',
      template_id: template.id,
      template_version: template.version,
      title: row.title || `${template.hobbyName} Session`,
      notes: row.notes,
      started_at: row.started_at,
      ended_at: row.ended_at,
      duration_seconds: row.duration_seconds || 0,
      distance_meters: Number(row.distance_meters) || 0,
      calories: row.calories || 0,
      avg_pace_seconds_per_km: row.avg_pace_seconds_per_km,
      avg_speed_kmh: row.avg_speed_kmh,
      elevation_gain_meters: Number(row.elevation_gain_meters) || 0,
      metrics_payload: {},
      structured_data: {},
      media_urls: [],
      location_name: row.location_name,
      visibility: row.visibility || 'private',
      community_id: row.community_id,
      post_id: row.post_id,
      route_storage_path: row.route_storage_path,
      route_summary: row.route_summary,
      created_at: row.created_at,
      updated_at: row.updated_at,
      author: Array.isArray(row.author) ? row.author[0] : row.author,
    };
  }
}

export const hobbySessionService = new HobbySessionService();
