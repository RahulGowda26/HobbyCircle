// src/services/tracker/location-manager.service.ts
// HobbyCircle Production Location Manager Service
// Interacts with Expo Location APIs (Expo SDK v57) to provide reliable GPS fixes,
// continuous foreground and background tracking, multi-state watchdog monitoring,
// subscription lifecycle recovery, and live developer diagnostics telemetry.

import * as Location from 'expo-location';
import { Platform, Linking, AppState, AppStateStatus } from 'react-native';
import {
  BACKGROUND_LOCATION_TASK_NAME,
  setBackgroundLocationHandler,
} from './background-location.task';
import type {
  RoutePoint,
  GPSQuality,
  TrackerDiagnostics,
  TrackingStatus,
  StreamIssueReason,
  DiagnosticLogEntry,
} from '../../types/tracker';

export interface LocationPermissionState {
  status: 'granted' | 'denied' | 'undetermined';
  canAskAgain: boolean;
  accuracy: 'fine' | 'coarse' | 'full' | 'reduced' | 'none';
}

export type LocationFixCallback = (point: RoutePoint, quality: GPSQuality) => void;
export type GpsStatusCallback = (quality: GPSQuality, issueReason?: StreamIssueReason, message?: string) => void;

class LocationManagerService {
  private watcherSubscription: Location.LocationSubscription | null = null;
  private isBackgroundActive = false;
  private isSubscriptionActive = false;
  private lastSubscriptionError: string | null = null;

  // Timestamps & Fixes
  private lastRawCallbackTime: number | null = null; // Time when JS received callback
  private lastRawFix: RoutePoint | null = null;
  private lastRawFixTimestamp: number | null = null; // Hardware satellite fix timestamp
  private lastAcceptedFix: RoutePoint | null = null;
  private lastAcceptedFixTime: number | null = null;
  private lastFixQuality: GPSQuality = 'none';
  private streamIssueReason: StreamIssueReason | null = null;

  // Watchdog & Lifecycle
  private signalWatchdogTimer: any = null;
  private isPaused = false;
  private currentAppState: AppStateStatus = AppState.currentState || 'active';
  private appStateSubscription: any = null;
  private recoveryAttempts = 0;

  // Telemetry & Diagnostics
  private totalRawSamples = 0;
  private acceptedSamplesCount = 0;
  private rejectedSamplesCount = 0;
  private lastRejectionReason = '';
  private currentSessionStatus: TrackingStatus = 'idle';
  private locationServicesEnabled = false;
  private lastRouteUpdateTime: number | null = null;
  private lastPersistenceUpdateTime: number | null = null;
  private diagnosticLogs: DiagnosticLogEntry[] = [];

  private onFixListeners: Set<LocationFixCallback> = new Set();
  private onStatusListeners: Set<GpsStatusCallback> = new Set();

  constructor() {
    this.checkServicesEnabled();
    this.setupAppStateListener();
  }

  private setupAppStateListener(): void {
    try {
      this.appStateSubscription = AppState.addEventListener('change', (nextState) => {
        const prev = this.currentAppState;
        this.currentAppState = nextState;
        this.logDiagnosticEvent('APP_STATE_CHANGE', `${prev} -> ${nextState}`);
      });
    } catch {}
  }

  logDiagnosticEvent(event: string, detail?: string): void {
    const entry: DiagnosticLogEntry = {
      timestamp: new Date().toISOString(),
      event,
      detail,
    };
    this.diagnosticLogs.unshift(entry);
    if (this.diagnosticLogs.length > 25) {
      this.diagnosticLogs.pop();
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 1. Permission & Services Checks
  // ─────────────────────────────────────────────────────────────────────────────

  async checkServicesEnabled(): Promise<boolean> {
    try {
      const enabled = await Location.hasServicesEnabledAsync();
      this.locationServicesEnabled = enabled;
      return enabled;
    } catch {
      this.locationServicesEnabled = false;
      return false;
    }
  }

  async getForegroundPermissionStatus(): Promise<LocationPermissionState> {
    try {
      const res = await Location.getForegroundPermissionsAsync();
      let accuracy: LocationPermissionState['accuracy'] = 'none';

      if (Platform.OS === 'android' && res.android) {
        accuracy = res.android.accuracy as any;
      } else if (Platform.OS === 'ios' && res.ios) {
        accuracy = res.ios.accuracy as any;
      }

      return {
        status: res.status as any,
        canAskAgain: res.canAskAgain,
        accuracy,
      };
    } catch {
      return { status: 'undetermined', canAskAgain: true, accuracy: 'none' };
    }
  }

  async requestForegroundPermission(): Promise<LocationPermissionState> {
    try {
      const existing = await this.getForegroundPermissionStatus();
      if (existing.status === 'granted') return existing;

      const res = await Location.requestForegroundPermissionsAsync();
      let accuracy: LocationPermissionState['accuracy'] = 'none';

      if (Platform.OS === 'android' && res.android) {
        accuracy = res.android.accuracy as any;
      } else if (Platform.OS === 'ios' && res.ios) {
        accuracy = res.ios.accuracy as any;
      }

      this.logDiagnosticEvent('FOREGROUND_PERMISSION_REQUESTED', `Result: ${res.status}`);

      return {
        status: res.status as any,
        canAskAgain: res.canAskAgain,
        accuracy,
      };
    } catch {
      return { status: 'denied', canAskAgain: false, accuracy: 'none' };
    }
  }

  async getBackgroundPermissionStatus(): Promise<LocationPermissionState> {
    try {
      const res = await Location.getBackgroundPermissionsAsync();
      return {
        status: res.status as any,
        canAskAgain: res.canAskAgain,
        accuracy: 'none',
      };
    } catch {
      return { status: 'undetermined', canAskAgain: true, accuracy: 'none' };
    }
  }

  async requestBackgroundPermission(): Promise<LocationPermissionState> {
    try {
      const fg = await this.getForegroundPermissionStatus();
      if (fg.status !== 'granted') {
        const reqFg = await this.requestForegroundPermission();
        if (reqFg.status !== 'granted') return reqFg;
      }

      const res = await Location.requestBackgroundPermissionsAsync();
      this.logDiagnosticEvent('BACKGROUND_PERMISSION_REQUESTED', `Result: ${res.status}`);
      return {
        status: res.status as any,
        canAskAgain: res.canAskAgain,
        accuracy: 'none',
      };
    } catch {
      return { status: 'denied', canAskAgain: false, accuracy: 'none' };
    }
  }

  openSettings(): void {
    if (Platform.OS === 'ios') {
      Linking.openURL('app-settings:');
    } else {
      Linking.openSettings();
    }
  }

  async promptEnableLocationServices(): Promise<boolean> {
    if (Platform.OS === 'android') {
      try {
        await Location.enableNetworkProviderAsync();
        const enabled = await this.checkServicesEnabled();
        this.logDiagnosticEvent('LOCATION_SERVICES_PROMPT', `Result: ${enabled ? 'enabled' : 'still disabled'}`);
        return enabled;
      } catch {
        this.openSettings();
        return false;
      }
    } else {
      this.openSettings();
      return false;
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. Initial Location Fix (GPS Warmup)
  // ─────────────────────────────────────────────────────────────────────────────

  async getCurrentFix(timeoutMs = 10000): Promise<{ point: RoutePoint | null; quality: GPSQuality; error?: string }> {
    const servicesOn = await this.checkServicesEnabled();
    if (!servicesOn) {
      this.streamIssueReason = 'services_disabled';
      return { point: null, quality: 'none', error: 'Location services disabled' };
    }

    const perm = await this.getForegroundPermissionStatus();
    if (perm.status !== 'granted') {
      this.streamIssueReason = 'permission_revoked';
      return { point: null, quality: 'none', error: 'Location permission not granted' };
    }

    try {
      const freshPromise = Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const timeoutPromise = new Promise<null>((resolve) => {
        setTimeout(() => resolve(null), Math.min(timeoutMs, 4000));
      });

      const raw = await Promise.race([freshPromise, timeoutPromise]);
      let locObj = raw;

      if (!locObj) {
        // Fallback to recent last-known fix (< 2 minutes old)
        const lastKnown = await Location.getLastKnownPositionAsync({
          maxAge: 120000,
        });
        if (lastKnown && lastKnown.timestamp && Date.now() - lastKnown.timestamp <= 120000) {
          locObj = lastKnown;
        }
      }

      if (!locObj || !locObj.coords) {
        return { point: null, quality: 'none', error: 'Could not obtain satellite GPS fix in time' };
      }

      const pt: RoutePoint = {
        latitude: locObj.coords.latitude,
        longitude: locObj.coords.longitude,
        altitude: locObj.coords.altitude,
        accuracy: locObj.coords.accuracy,
        speed: locObj.coords.speed,
        timestamp: locObj.timestamp || Date.now(),
      };

      const quality = this.classifyGpsQuality(pt.accuracy);
      this.lastRawFix = pt;
      this.lastRawFixTimestamp = pt.timestamp;
      this.lastFixQuality = quality;
      this.lastRawCallbackTime = Date.now();
      this.logDiagnosticEvent('INITIAL_GPS_FIX_ACQUIRED', `Accuracy: ±${Math.round(pt.accuracy || 0)}m, Quality: ${quality}`);

      return { point: pt, quality };
    } catch (err: any) {
      this.lastSubscriptionError = err?.message || 'GPS acquisition failed';
      return { point: null, quality: 'none', error: this.lastSubscriptionError || undefined };
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. Continuous Foreground Location Watcher
  // ─────────────────────────────────────────────────────────────────────────────

  async startForegroundTracking(): Promise<boolean> {
    this.stopForegroundTracking();

    const services = await this.checkServicesEnabled();
    if (!services) {
      this.streamIssueReason = 'services_disabled';
      this.lastSubscriptionError = 'Location services disabled in system settings';
      this.notifyStatus('lost', this.streamIssueReason, 'Location services are turned off');
      return false;
    }

    const perm = await this.getForegroundPermissionStatus();
    if (perm.status !== 'granted') {
      this.streamIssueReason = 'permission_revoked';
      this.lastSubscriptionError = 'Foreground location permission not granted';
      this.notifyStatus('lost', this.streamIssueReason, 'Location permission not granted');
      return false;
    }

    try {
      this.lastSubscriptionError = null;
      // CRITICAL FIX: Do NOT set distanceInterval > 0 here.
      // A distanceInterval > 0 tells Android FusedLocationProvider to suppress callbacks
      // when the user pauses or slows down, which causes false watchdog timeouts.
      // Time-based updates (1000ms) guarantee continuous stream delivery at 1Hz.
      this.watcherSubscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 1000,
        },
        (loc) => this.handleRawLocation(loc)
      );

      this.isSubscriptionActive = true;
      this.streamIssueReason = 'none';
      this.logDiagnosticEvent('FOREGROUND_WATCHER_STARTED', '1Hz continuous watchPositionAsync active');
      this.startSignalWatchdog();
      return true;
    } catch (e: any) {
      this.lastSubscriptionError = e?.message || 'watchPositionAsync failed';
      this.streamIssueReason = 'subscription_error';
      this.isSubscriptionActive = false;
      this.logDiagnosticEvent('FOREGROUND_WATCHER_ERROR', this.lastSubscriptionError || undefined);
      return false;
    }
  }

  stopForegroundTracking(): void {
    if (this.watcherSubscription) {
      try {
        this.watcherSubscription.remove();
      } catch {}
      this.watcherSubscription = null;
    }
    this.isSubscriptionActive = false;
    this.stopSignalWatchdog();
    this.logDiagnosticEvent('FOREGROUND_WATCHER_STOPPED');
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. Background Tracking (Expo TaskManager & Foreground Service)
  // ─────────────────────────────────────────────────────────────────────────────

  async getBackgroundCapability(): Promise<{
    supported: boolean;
    mode: 'background_service' | 'foreground_only' | 'unavailable';
    reason?: string;
  }> {
    const servicesOn = await this.checkServicesEnabled();
    if (!servicesOn) {
      return { supported: false, mode: 'unavailable', reason: 'Location services are disabled' };
    }

    const fgPerm = await this.getForegroundPermissionStatus();
    if (fgPerm.status !== 'granted') {
      return { supported: false, mode: 'unavailable', reason: 'Location permission is not granted' };
    }

    const isAvailable = await Location.isBackgroundLocationAvailableAsync().catch(() => false);
    if (!isAvailable) {
      return {
        supported: false,
        mode: 'foreground_only',
        reason: 'Device/OS restricts background location updates',
      };
    }

    if (Platform.OS === 'ios') {
      const bgPerm = await this.getBackgroundPermissionStatus();
      // iOS requires Always permission + UIBackgroundModes: location in Info.plist
      if (bgPerm.status !== 'granted') {
        return {
          supported: false,
          mode: 'foreground_only',
          reason: 'iOS build only permits foreground location while app is open',
        };
      }
    }

    return { supported: true, mode: 'background_service' };
  }

  async startBackgroundTracking(notificationTitle?: string, notificationBody?: string): Promise<boolean> {
    const capability = await this.getBackgroundCapability();
    if (!capability.supported) {
      this.isBackgroundActive = false;
      this.logDiagnosticEvent('BACKGROUND_UNAVAILABLE', capability.reason || 'Background location unavailable');
      return false;
    }

    try {
      const isAlreadyStarted = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK_NAME).catch(() => false);
      if (!isAlreadyStarted) {
        setBackgroundLocationHandler((locations) => {
          locations.forEach((loc) => this.handleRawLocation(loc));
        });

        // On Android, foregroundService with FOREGROUND_SERVICE_LOCATION runs reliably while screen-locked
        await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK_NAME, {
          accuracy: Location.Accuracy.High,
          timeInterval: 1500,
          foregroundService: {
            notificationTitle: notificationTitle || 'FORAY Active Tracking',
            notificationBody: notificationBody || 'Recording route and active distance',
            notificationColor: '#FFFFFF',
          },
          pausesUpdatesAutomatically: false,
          showsBackgroundLocationIndicator: true,
        });
        this.logDiagnosticEvent('BACKGROUND_TASK_STARTED', 'Background location updates active');
      }

      this.isBackgroundActive = true;
      return true;
    } catch (err: any) {
      this.isBackgroundActive = false;
      this.logDiagnosticEvent('BACKGROUND_TASK_ERROR', err?.message || 'startLocationUpdatesAsync failed');
      return false;
    }
  }

  async stopBackgroundTracking(): Promise<void> {
    try {
      const isStarted = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK_NAME).catch(() => false);
      if (isStarted) {
        await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK_NAME).catch(() => {});
      }
      setBackgroundLocationHandler(null);
      this.isBackgroundActive = false;
      this.logDiagnosticEvent('BACKGROUND_TASK_STOPPED');
    } catch (e: any) {
      this.logDiagnosticEvent('BACKGROUND_TASK_STOP_ERROR', e?.message);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 5. Raw Location Processing & Multi-State Watchdog
  // ─────────────────────────────────────────────────────────────────────────────

  private handleRawLocation(loc: Location.LocationObject): void {
    if (!loc || !loc.coords) return;
    this.totalRawSamples++;
    const now = Date.now();
    this.lastRawCallbackTime = now;
    this.recoveryAttempts = 0;

    // Reject stale cached fixes from the OS provider
    const fixAgeMs = now - (loc.timestamp || now);
    if (fixAgeMs > 15000) {
      this.recordSampleRejected(`Stale fix from OS (${(fixAgeMs / 1000).toFixed(1)}s old)`);
      return;
    }

    const coords = loc.coords;
    const pt: RoutePoint = {
      latitude: coords.latitude,
      longitude: coords.longitude,
      altitude: coords.altitude,
      accuracy: coords.accuracy,
      speed: coords.speed,
      timestamp: loc.timestamp || now,
    };

    // Deduplicate identical fixes emitted within 350ms (from simultaneous foreground/background updates)
    if (
      this.lastRawFix &&
      Math.abs(this.lastRawFix.timestamp - pt.timestamp) < 350 &&
      Math.abs(this.lastRawFix.latitude - pt.latitude) < 0.000001 &&
      Math.abs(this.lastRawFix.longitude - pt.longitude) < 0.000001
    ) {
      return;
    }

    this.lastRawFix = pt;
    this.lastRawFixTimestamp = pt.timestamp;
    const quality = this.classifyGpsQuality(pt.accuracy);
    this.lastFixQuality = quality;

    if (quality === 'poor') {
      this.streamIssueReason = 'inaccurate_samples';
    } else {
      this.streamIssueReason = 'none';
    }

    // Broadcast fix to listeners
    this.onFixListeners.forEach((fn) => {
      try {
        fn(pt, quality);
      } catch (e) {
        console.warn('[LocationManager] fix listener error:', e);
      }
    });

    this.notifyStatus(quality, this.streamIssueReason || undefined);
  }

  private startSignalWatchdog(): void {
    this.stopSignalWatchdog();
    this.signalWatchdogTimer = setInterval(async () => {
      // If workout is paused, the runner is intentionally stopped; do not trigger false GPS-lost
      if (this.isPaused) {
        return;
      }

      const now = Date.now();
      const timeSinceCallback = this.lastRawCallbackTime ? now - this.lastRawCallbackTime : 0;

      // If callbacks have stopped for > 15 seconds while actively tracking:
      if (this.lastRawCallbackTime && timeSinceCallback > 15000) {
        const services = await this.checkServicesEnabled();
        if (!services) {
          this.streamIssueReason = 'services_disabled';
          this.notifyStatus('lost', this.streamIssueReason, 'Location services turned off');
          return;
        }

        const perm = await this.getForegroundPermissionStatus();
        if (perm.status !== 'granted') {
          this.streamIssueReason = 'permission_revoked';
          this.notifyStatus('lost', this.streamIssueReason, 'Location permission revoked');
          return;
        }

        if (this.currentAppState === 'background' && !this.isBackgroundActive) {
          this.streamIssueReason = 'background_unsupported';
          this.notifyStatus('lost', this.streamIssueReason, 'App backgrounded without active background tracking');
          return;
        }

        // Callbacks stopped: GPS signal is genuinely lost or stream stalled
        this.streamIssueReason = 'no_callbacks_received';
        this.notifyStatus('lost', this.streamIssueReason, 'Searching for GPS signal... Retaining recorded route');

        // If stream stalled for > 20 seconds, attempt soft subscription recovery
        if (timeSinceCallback > 20000 && this.recoveryAttempts < 3) {
          this.recoveryAttempts++;
          this.attemptSubscriptionRecovery();
        }
      }
    }, 3000);
  }

  private stopSignalWatchdog(): void {
    if (this.signalWatchdogTimer) {
      clearInterval(this.signalWatchdogTimer);
      this.signalWatchdogTimer = null;
    }
  }

  private async attemptSubscriptionRecovery(): Promise<void> {
    this.logDiagnosticEvent('STREAM_RECOVERY_ATTEMPT', `Attempt ${this.recoveryAttempts}: restarting watcher`);
    try {
      if (this.watcherSubscription) {
        try {
          this.watcherSubscription.remove();
        } catch {}
        this.watcherSubscription = null;
      }

      this.watcherSubscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 1000,
        },
        (loc) => this.handleRawLocation(loc)
      );
      this.isSubscriptionActive = true;
      this.lastSubscriptionError = null;
      this.logDiagnosticEvent('STREAM_RECOVERY_SUCCESS', 'Recreated location subscription');
    } catch (err: any) {
      this.lastSubscriptionError = err?.message || 'Subscription recovery failed';
      this.streamIssueReason = 'subscription_error';
      this.logDiagnosticEvent('STREAM_RECOVERY_FAILED', this.lastSubscriptionError || undefined);
    }
  }

  classifyGpsQuality(accuracy: number | null | undefined): GPSQuality {
    if (accuracy == null || isNaN(accuracy)) return 'none';
    if (accuracy <= 6) return 'excellent';
    if (accuracy <= 12) return 'good';
    if (accuracy <= 22) return 'fair';
    return 'poor';
  }

  private notifyStatus(quality: GPSQuality, issueReason?: StreamIssueReason, message?: string): void {
    this.onStatusListeners.forEach((fn) => {
      try {
        fn(quality, issueReason, message);
      } catch {}
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 6. Subscriptions & Observers
  // ─────────────────────────────────────────────────────────────────────────────

  onLocationFix(callback: LocationFixCallback): () => void {
    this.onFixListeners.add(callback);
    return () => this.onFixListeners.delete(callback);
  }

  onGpsStatus(callback: GpsStatusCallback): () => void {
    this.onStatusListeners.add(callback);
    return () => this.onStatusListeners.delete(callback);
  }

  onSessionPaused(): void {
    this.isPaused = true;
    this.logDiagnosticEvent('SESSION_PAUSED', 'Watchdog timeout paused');
  }

  onSessionResumed(): void {
    this.isPaused = false;
    this.lastRawCallbackTime = Date.now();
    this.recoveryAttempts = 0;
    this.logDiagnosticEvent('SESSION_RESUMED', 'Watchdog reset to fresh timestamp');
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 7. Telemetry & Diagnostics
  // ─────────────────────────────────────────────────────────────────────────────

  recordSampleAccepted(point: RoutePoint): void {
    this.acceptedSamplesCount++;
    this.lastAcceptedFix = point;
    this.lastAcceptedFixTime = Date.now();
    this.lastRouteUpdateTime = Date.now();
  }

  recordSampleRejected(reason: string): void {
    this.rejectedSamplesCount++;
    this.lastRejectionReason = reason;
  }

  recordPersistenceUpdate(): void {
    this.lastPersistenceUpdateTime = Date.now();
  }

  setSessionStatus(status: TrackingStatus): void {
    this.currentSessionStatus = status;
  }

  async getDiagnostics(offlineQueueCount = 0): Promise<TrackerDiagnostics> {
    const fgPerm = await this.getForegroundPermissionStatus();
    const bgPerm = await this.getBackgroundPermissionStatus();
    const services = await this.checkServicesEnabled();

    const now = Date.now();
    const rawCallbackAgeSec = this.lastRawCallbackTime
      ? Math.max(0, Math.round((now - this.lastRawCallbackTime) / 1000))
      : null;

    const fixAgeSec = this.lastRawFixTimestamp
      ? Math.max(0, Math.round((now - this.lastRawFixTimestamp) / 1000))
      : null;

    const acceptedAgeSec = this.lastAcceptedFixTime
      ? Math.max(0, Math.round((now - this.lastAcceptedFixTime) / 1000))
      : null;

    let activeWatcher: TrackerDiagnostics['activeWatcher'] = 'none';
    if (this.isBackgroundActive) activeWatcher = 'background';
    else if (this.watcherSubscription) activeWatcher = 'foreground';

    return {
      foregroundPermission: fgPerm.status,
      foregroundAccuracy: fgPerm.accuracy,
      backgroundPermission: bgPerm.status,
      locationServicesEnabled: services,
      activeWatcher,
      isSubscriptionActive: this.isSubscriptionActive,
      lastSubscriptionError: this.lastSubscriptionError,

      sessionStatus: this.currentSessionStatus,
      appState: this.currentAppState,
      watchdogAgeSeconds: rawCallbackAgeSec,
      streamIssueReason: this.streamIssueReason,

      lastRawCallbackTime: this.lastRawCallbackTime,
      lastRawCallbackAgeSeconds: rawCallbackAgeSec,
      lastFixTimestamp: this.lastRawFixTimestamp,
      lastFixAgeSeconds: fixAgeSec,
      lastAcceptedFixAgeSeconds: acceptedAgeSec,

      lastFixAccuracy: this.lastRawFix?.accuracy != null ? Math.round(this.lastRawFix.accuracy * 10) / 10 : null,
      lastFixLatitude: this.lastRawFix?.latitude != null ? Number(this.lastRawFix.latitude.toFixed(6)) : null,
      lastFixLongitude: this.lastRawFix?.longitude != null ? Number(this.lastRawFix.longitude.toFixed(6)) : null,
      lastFixSpeedKmh: this.lastRawFix?.speed != null && this.lastRawFix.speed >= 0
        ? Math.round(this.lastRawFix.speed * 3.6 * 10) / 10
        : null,
      lastFixAltitude: this.lastRawFix?.altitude != null ? Math.round(this.lastRawFix.altitude) : null,

      totalRawSamples: this.totalRawSamples,
      acceptedSamplesCount: this.acceptedSamplesCount,
      rejectedSamplesCount: this.rejectedSamplesCount,
      lastRejectionReason: this.lastRejectionReason || undefined,
      totalRoutePoints: this.acceptedSamplesCount,

      isBackgroundTrackingActive: this.isBackgroundActive,
      offlineQueueCount,
      lastRouteUpdateTime: this.lastRouteUpdateTime,
      lastPersistenceUpdateTime: this.lastPersistenceUpdateTime,

      recentLogs: [...this.diagnosticLogs],
    };
  }

  getLastFix(): RoutePoint | null {
    return this.lastRawFix;
  }

  getLastFixQuality(): GPSQuality {
    return this.lastFixQuality;
  }

  getStreamIssueReason(): StreamIssueReason | null {
    return this.streamIssueReason;
  }

  resetTelemetry(): void {
    this.totalRawSamples = 0;
    this.acceptedSamplesCount = 0;
    this.rejectedSamplesCount = 0;
    this.lastRejectionReason = '';
    this.lastRawFix = null;
    this.lastRawFixTimestamp = null;
    this.lastAcceptedFix = null;
    this.lastAcceptedFixTime = null;
    this.lastFixQuality = 'none';
    this.lastRawCallbackTime = null;
    this.lastSubscriptionError = null;
    this.streamIssueReason = null;
    this.recoveryAttempts = 0;
    this.isPaused = false;
    this.diagnosticLogs = [];
  }
}

export const locationManager = new LocationManagerService();
