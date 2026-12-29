// src/services/tracker/activity-tracker.service.ts
// Production GPS Activity Tracking Engine for HobbyCircle
// Handles live location sampling, filtering, pause/resume, metric calculations, and local persistence

import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../../lib/supabase';
import { ProfileService } from '../profile.service';
import { locationManager } from './location-manager.service';
import type {
  TrackedActivityType,
  TrackingStatus,
  GPSQuality,
  StreamIssueReason,
  RoutePoint,
  LiveTrackingMetrics,
  TrackedActivity,
  ActivityVisibility,
} from '../../types/tracker';
import {
  calculateDistanceMeters,
  calculateAvgPaceSecondsPerKm,
  calculateSpeedKmh,
  estimateCalories,
  isValidGpsSample,
  computeRouteSummary,
} from './gps-math';

const ACTIVE_SESSION_STORAGE_KEY = '@hobbicircle_active_tracking_session';
const HISTORY_STORAGE_KEY = '@hobbicircle_local_tracked_activities';

type MetricsListener = (metrics: LiveTrackingMetrics) => void;

class ActivityTrackerService {
  private status: TrackingStatus = 'idle';
  private activityType: TrackedActivityType = 'run';
  private startedAt: number | null = null;
  private pausedAt: number | null = null;
  private totalPausedDurationMs: number = 0;
  private durationSeconds: number = 0;
  private distanceMeters: number = 0;
  private elevationGainMeters: number = 0;
  private acceptedPoints: RoutePoint[] = [];
  private currentPoint: RoutePoint | null = null;
  private gpsQuality: GPSQuality = 'none';
  private streamIssueReason: StreamIssueReason | null = null;

  private timerInterval: any = null;
  private locationSubscription: Location.LocationSubscription | null = null;
  private listeners: Set<MetricsListener> = new Set();

  constructor() {
    this.restoreActiveSession();
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Permission APIs
  // ─────────────────────────────────────────────────────────────────────────────

  async checkPermissions(): Promise<{ foreground: boolean; background: boolean }> {
    try {
      const fg = await Location.getForegroundPermissionsAsync();
      const bg = await Location.getBackgroundPermissionsAsync();
      return {
        foreground: fg.granted,
        background: bg.granted,
      };
    } catch {
      return { foreground: false, background: false };
    }
  }

  async requestForegroundPermission(): Promise<boolean> {
    try {
      const existing = await Location.getForegroundPermissionsAsync();
      if (existing.status === 'granted') return true;
      const { status } = await Location.requestForegroundPermissionsAsync();
      return status === 'granted';
    } catch (e) {
      console.warn('[ActivityTrackerService] requestForegroundPermission error:', e);
      return false;
    }
  }

  async requestBackgroundPermission(): Promise<boolean> {
    try {
      const existing = await Location.getBackgroundPermissionsAsync();
      if (existing.status === 'granted') return true;
      const { status } = await Location.requestBackgroundPermissionsAsync();
      return status === 'granted';
    } catch (e) {
      console.warn('[ActivityTrackerService] requestBackgroundPermission error:', e);
      return false;
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Subscription & State Observation
  // ─────────────────────────────────────────────────────────────────────────────

  subscribe(listener: MetricsListener): () => void {
    this.listeners.add(listener);
    listener(this.getMetrics());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitMetrics() {
    const metrics = this.getMetrics();
    for (const listener of this.listeners) {
      listener(metrics);
    }
  }

  getMetrics(): LiveTrackingMetrics {
    const avgPace = calculateAvgPaceSecondsPerKm(this.durationSeconds, this.distanceMeters);
    const avgSpeed = calculateSpeedKmh(this.distanceMeters, this.durationSeconds);
    const calories = estimateCalories(
      this.activityType,
      this.durationSeconds,
      this.distanceMeters
    );

    return {
      durationSeconds: this.durationSeconds,
      distanceMeters: this.distanceMeters,
      currentSpeedKmh: this.currentPoint?.speed
        ? Math.max(0, (this.currentPoint.speed * 3600) / 1000)
        : 0,
      avgPaceSecondsPerKm: avgPace,
      avgSpeedKmh: avgSpeed,
      calories,
      elevationGainMeters: this.elevationGainMeters,
      gpsQuality: this.gpsQuality,
      currentPoint: this.currentPoint,
      acceptedPoints: [...this.acceptedPoints],
      status: this.status,
      activityType: this.activityType,
      startedAt: this.startedAt,
      isPaused: this.status === 'paused',
      streamIssueReason: this.streamIssueReason,
    };
  }

  getStatus(): TrackingStatus {
    return this.status;
  }

  getActivityType(): TrackedActivityType {
    return this.activityType;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Session Lifecycle: Start, BeginRecording, Pause, Resume, Stop, Discard
  // ─────────────────────────────────────────────────────────────────────────────

  private locationUnsubscribers: (() => void)[] = [];

  async startTracking(type: TrackedActivityType): Promise<boolean> {
    console.log('[ActivityTrackerService] startTracking called for type:', type);
    this.stopDurationTimer();
    this.stopLocationWatcher();
    locationManager.resetTelemetry();

    this.activityType = type;
    this.status = 'requesting_permission';
    this.startedAt = null;
    this.pausedAt = null;
    this.totalPausedDurationMs = 0;
    this.durationSeconds = 0;
    this.distanceMeters = 0;
    this.elevationGainMeters = 0;
    this.acceptedPoints = [];
    this.currentPoint = null;
    this.gpsQuality = 'none';
    this.emitMetrics();

    // Check system location services
    const servicesOn = await locationManager.checkServicesEnabled();
    if (!servicesOn) {
      this.status = 'recoverable_error';
      this.emitMetrics();
      return false;
    }

    // Verify foreground permission
    const perm = await locationManager.requestForegroundPermission();
    if (perm.status !== 'granted') {
      this.status = 'recoverable_error';
      this.emitMetrics();
      return false;
    }

    // Acquiring GPS fix
    this.status = 'acquiring_gps';
    this.emitMetrics();

    this.setupLocationSubscriptions();
    await locationManager.startForegroundTracking();

    const fixResult = await locationManager.getCurrentFix(8000);
    if (fixResult.point) {
      this.currentPoint = fixResult.point;
      this.gpsQuality = fixResult.quality;
      this.status = 'ready_to_start';
      this.emitMetrics();
    }

    return true;
  }

  beginRecording(): void {
    if (this.status !== 'ready_to_start' && this.status !== 'acquiring_gps') return;
    this.status = 'recording';
    this.startedAt = Date.now();
    this.startDurationTimer();

    locationManager.startBackgroundTracking(
      `FORAY ${this.activityType.toUpperCase()} Tracker`,
      'Live recording your workout route and distance'
    ).catch(() => {});

    this.persistActiveSession();
    this.emitMetrics();
  }

  async retryLocating(): Promise<void> {
    this.status = 'requesting_permission';
    this.emitMetrics();

    const services = await locationManager.checkServicesEnabled();
    if (!services) {
      const enabled = await locationManager.promptEnableLocationServices();
      if (!enabled) {
        this.status = 'recoverable_error';
        this.emitMetrics();
        return;
      }
    }

    const perm = await locationManager.requestForegroundPermission();
    if (perm.status !== 'granted') {
      this.status = 'recoverable_error';
      this.emitMetrics();
      return;
    }

    this.status = 'acquiring_gps';
    this.emitMetrics();

    this.setupLocationSubscriptions();
    await locationManager.startForegroundTracking();

    const fixResult = await locationManager.getCurrentFix(8000);
    if (fixResult.point) {
      this.currentPoint = fixResult.point;
      this.gpsQuality = fixResult.quality;
      this.status = 'ready_to_start';
      this.emitMetrics();
    }
  }

  pauseTracking(): void {
    if (this.status !== 'recording' && this.status !== 'gps_lost') return;

    this.status = 'paused';
    this.pausedAt = Date.now();
    this.stopDurationTimer();
    locationManager.onSessionPaused();
    this.emitMetrics();
    this.persistActiveSession();
  }

  resumeTracking(): void {
    if (this.status !== 'paused') return;

    if (this.pausedAt) {
      this.totalPausedDurationMs += Date.now() - this.pausedAt;
      this.pausedAt = null;
    }

    this.status = 'recording';
    this.startDurationTimer();
    locationManager.onSessionResumed();
    this.emitMetrics();
    this.persistActiveSession();
  }

  async discardTracking(): Promise<void> {
    this.stopDurationTimer();
    this.stopLocationWatcher();
    locationManager.resetTelemetry();

    this.status = 'discarded';
    this.emitMetrics();

    // Clear saved session
    await AsyncStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY).catch(() => {});

    // Reset
    this.status = 'idle';
    this.startedAt = null;
    this.pausedAt = null;
    this.durationSeconds = 0;
    this.distanceMeters = 0;
    this.elevationGainMeters = 0;
    this.acceptedPoints = [];
    this.currentPoint = null;
    this.gpsQuality = 'none';
    this.emitMetrics();
  }

  async finishTracking(params: {
    userId: string;
    title?: string;
    notes?: string;
    visibility?: ActivityVisibility;
    communityId?: string | null;
  }): Promise<TrackedActivity> {
    this.stopDurationTimer();
    this.stopLocationWatcher();

    this.status = 'saving';
    this.emitMetrics();

    const endedAtMs = Date.now();
    const startedAtMs = this.startedAt || endedAtMs - this.durationSeconds * 1000;

    const summary = computeRouteSummary(this.acceptedPoints);
    const avgPace = calculateAvgPaceSecondsPerKm(this.durationSeconds, this.distanceMeters);
    const avgSpeed = calculateSpeedKmh(this.distanceMeters, this.durationSeconds);
    const calories = estimateCalories(
      this.activityType,
      this.durationSeconds,
      this.distanceMeters
    );

    const defaultTitle = `${this.getTimeOfDayPrefix()} ${
      this.activityType.charAt(0).toUpperCase() + this.activityType.slice(1)
    }`;

    // RFC4122 v4 UUID
    const generatedId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });

    const newActivity: TrackedActivity = {
      id: generatedId,
      user_id: params.userId,
      activity_type: this.activityType,
      title: params.title?.trim() || defaultTitle,
      notes: params.notes?.trim() || null,
      started_at: new Date(startedAtMs).toISOString(),
      ended_at: new Date(endedAtMs).toISOString(),
      duration_seconds: Math.round(this.durationSeconds),
      distance_meters: Math.round(this.distanceMeters),
      avg_pace_seconds_per_km: avgPace ? Number(avgPace.toFixed(2)) : null,
      avg_speed_kmh: avgSpeed ? Number(avgSpeed.toFixed(2)) : null,
      calories,
      elevation_gain_meters: Math.round(this.elevationGainMeters),
      location_name: null,
      visibility: params.visibility || 'private',
      community_id: params.communityId || null,
      route_summary: summary,
      status: 'completed',
      created_at: new Date().toISOString(),
    };

    // 1. Save to Supabase `tracked_activities`
    try {
      const { data, error } = await supabase
        .from('tracked_activities')
        .insert({
          id: newActivity.id,
          user_id: newActivity.user_id,
          activity_type: newActivity.activity_type,
          title: newActivity.title,
          notes: newActivity.notes,
          started_at: newActivity.started_at,
          ended_at: newActivity.ended_at,
          duration_seconds: newActivity.duration_seconds,
          distance_meters: newActivity.distance_meters,
          avg_pace_seconds_per_km: newActivity.avg_pace_seconds_per_km,
          avg_speed_kmh: newActivity.avg_speed_kmh,
          calories: newActivity.calories,
          elevation_gain_meters: newActivity.elevation_gain_meters,
          location_name: newActivity.location_name,
          visibility: newActivity.visibility,
          community_id: newActivity.community_id,
          route_summary: newActivity.route_summary,
          status: 'completed',
        })
        .select()
        .single();

      if (!error && data) {
        newActivity.id = data.id;
      }
    } catch (err) {
      console.warn('[ActivityTrackerService] Supabase insert warning (offline fallback active):', err);
    }

    // 2. Save to local history cache
    await this.saveToLocalHistory(newActivity);

    // 3. Clear active session
    await AsyncStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY).catch(() => {});

    this.status = 'saved';
    this.emitMetrics();

    // Reset back to idle after short delay
    setTimeout(() => {
      this.status = 'idle';
      this.emitMetrics();
    }, 500);

    return newActivity;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Location Handling & Metric Calculations
  // ─────────────────────────────────────────────────────────────────────────────

  private setupLocationSubscriptions(): void {
    this.stopLocationWatcher();

    const unsubFix = locationManager.onLocationFix((sample, quality) => {
      this.handleLocationUpdate(sample, quality);
    });

    const unsubStatus = locationManager.onGpsStatus((quality, issueReason, message) => {
      if (this.status === 'recording' && quality === 'lost') {
        this.status = 'gps_lost';
        this.gpsQuality = 'lost';
        this.streamIssueReason = issueReason || 'no_callbacks_received';
        this.emitMetrics();
      } else if (this.status === 'gps_lost' && quality !== 'lost' && quality !== 'none') {
        this.status = 'recording';
        this.gpsQuality = quality;
        this.streamIssueReason = 'none';
        this.emitMetrics();
      } else if (
        this.gpsQuality !== quality ||
        (issueReason && this.streamIssueReason !== issueReason)
      ) {
        this.gpsQuality = quality;
        if (issueReason) this.streamIssueReason = issueReason;
        this.emitMetrics();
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
    this.currentPoint = sample;
    this.gpsQuality = quality;

    if (this.status === 'acquiring_gps') {
      if (quality !== 'none' && quality !== 'poor') {
        this.status = 'ready_to_start';
      }
      this.emitMetrics();
      return;
    }

    if (this.status === 'ready_to_start') {
      this.emitMetrics();
      return;
    }

    if (this.status !== 'recording' && this.status !== 'gps_lost') {
      this.emitMetrics();
      return;
    }

    const lastAccepted =
      this.acceptedPoints.length > 0
        ? this.acceptedPoints[this.acceptedPoints.length - 1]
        : null;

    const validation = isValidGpsSample(sample, lastAccepted, this.activityType);
    if (!validation.valid) {
      if (validation.isWeakSignal) {
        // Callback arrived, but accuracy is weak (> 25m)
        // Keep puck/current location updated on the map, mark quality poor, but do not accumulate distance or claim GPS is lost!
        this.currentPoint = sample;
        this.gpsQuality = 'poor';
        this.streamIssueReason = 'inaccurate_samples';
        locationManager.recordSampleRejected(validation.reason || 'Weak GPS accuracy');
        this.emitMetrics();
        return;
      }

      if (validation.isStationary) {
        // Stationary jitter (< 1.5m)
        // Keep position updated, but do not increment distance or trigger GPS loss
        this.currentPoint = sample;
        locationManager.recordSampleAccepted(sample);
        this.emitMetrics();
        return;
      }

      locationManager.recordSampleRejected(validation.reason || 'Invalid GPS sample');
      this.emitMetrics();
      return;
    }

    locationManager.recordSampleAccepted(sample);

    if (this.status === 'gps_lost') {
      this.status = 'recording';
      this.streamIssueReason = 'none';
    }

    if (lastAccepted) {
      const dMeters = calculateDistanceMeters(
        lastAccepted.latitude,
        lastAccepted.longitude,
        sample.latitude,
        sample.longitude
      );
      this.distanceMeters += dMeters;

      if (
        sample.altitude != null &&
        lastAccepted.altitude != null &&
        sample.altitude > lastAccepted.altitude
      ) {
        this.elevationGainMeters += sample.altitude - lastAccepted.altitude;
      }
    }

    this.acceptedPoints.push(sample);
    this.emitMetrics();
  }

  async getDiagnostics() {
    return locationManager.getDiagnostics();
  }

  private startDurationTimer() {
    this.stopDurationTimer();
    this.timerInterval = setInterval(() => {
      if (this.status === 'recording' && this.startedAt) {
        const now = Date.now();
        const activeMs = now - this.startedAt - this.totalPausedDurationMs;
        this.durationSeconds = Math.max(0, Math.floor(activeMs / 1000));
        this.emitMetrics();

        // Persist periodically every 10 seconds
        if (this.durationSeconds % 10 === 0) {
          this.persistActiveSession();
        }
      }
    }, 1000);
  }

  private stopDurationTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Persistence: Active Session & Local History
  // ─────────────────────────────────────────────────────────────────────────────

  private async persistActiveSession() {
    try {
      if (this.status === 'recording' || this.status === 'paused') {
        const payload = {
          status: this.status,
          activityType: this.activityType,
          startedAt: this.startedAt,
          pausedAt: this.pausedAt,
          totalPausedDurationMs: this.totalPausedDurationMs,
          durationSeconds: this.durationSeconds,
          distanceMeters: this.distanceMeters,
          elevationGainMeters: this.elevationGainMeters,
          acceptedPoints: this.acceptedPoints,
        };
        await AsyncStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(payload));
        locationManager.recordPersistenceUpdate();
      }
    } catch {}
  }

  private async restoreActiveSession() {
    try {
      const raw = await AsyncStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
      if (!raw) return;

      const data = JSON.parse(raw);
      // Only restore if not older than 12 hours
      if (data.startedAt && Date.now() - data.startedAt < 12 * 3600 * 1000) {
        this.status = 'paused'; // resume in paused state for user safety
        this.activityType = data.activityType || 'run';
        this.startedAt = data.startedAt;
        this.pausedAt = Date.now();
        this.totalPausedDurationMs = data.totalPausedDurationMs || 0;
        this.durationSeconds = data.durationSeconds || 0;
        this.distanceMeters = data.distanceMeters || 0;
        this.elevationGainMeters = data.elevationGainMeters || 0;
        this.acceptedPoints = data.acceptedPoints || [];
        this.emitMetrics();
      } else {
        await AsyncStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      }
    } catch {}
  }

  private async saveToLocalHistory(activity: TrackedActivity) {
    try {
      const raw = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
      const list: TrackedActivity[] = raw ? JSON.parse(raw) : [];
      // Deduplicate by ID
      const filtered = list.filter((a) => a.id !== activity.id);
      filtered.unshift(activity);
      await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(filtered.slice(0, 100)));
    } catch {}
  }

  async getLocalHistory(): Promise<TrackedActivity[]> {
    try {
      const raw = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async getUserActivities(userId: string): Promise<TrackedActivity[]> {
    try {
      // 1. Query Supabase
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
          created_at
        `)
        .eq('user_id', userId)
        .order('started_at', { ascending: false });

      if (!error && data && data.length > 0) {
        const authorMap = await ProfileService.getPublicProfilesMap([userId]);
        return data.map((d: any) => ({
          ...d,
          author: authorMap[d.user_id] || null,
        }));
      }

      // Fallback to local storage if offline or table pending
      const local = await this.getLocalHistory();
      return local.filter((a) => a.user_id === userId);
    } catch {
      const local = await this.getLocalHistory();
      return local.filter((a) => a.user_id === userId);
    }
  }

  async deleteActivity(activityId: string): Promise<boolean> {
    try {
      // 1. Delete from Supabase
      await supabase.from('tracked_activities').delete().eq('id', activityId);

      // 2. Delete from local cache
      const raw = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
      if (raw) {
        const list: TrackedActivity[] = JSON.parse(raw);
        const updated = list.filter((a) => a.id !== activityId);
        await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
      }
      return true;
    } catch {
      return false;
    }
  }

  async getActivityById(activityId: string): Promise<TrackedActivity | null> {
    try {
      // 1. Check local history first for instant response
      const local = await this.getLocalHistory();
      const foundLocal = local.find((a) => a.id === activityId);
      if (foundLocal) return foundLocal;

      // 2. Query Supabase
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
          created_at
        `)
        .eq('id', activityId)
        .maybeSingle();

      if (!error && data) {
        const authorMap = await ProfileService.getPublicProfilesMap([data.user_id]);
        return {
          ...data,
          author: authorMap[data.user_id] || null,
        } as any;
      }
      return null;
    } catch {
      return null;
    }
  }

  private getTimeOfDayPrefix(): string {
    const hr = new Date().getHours();
    if (hr < 12) return 'Morning';
    if (hr < 17) return 'Afternoon';
    return 'Evening';
  }
}

export const trackerService = new ActivityTrackerService();
