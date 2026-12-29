// src/types/tracker.ts
// HobbyCircle Activity Tracker Types

export type TrackedActivityType = 'run' | 'walk' | 'cycle' | 'hike';

export type TrackingStatus =
  | 'idle'
  | 'requesting_permission'
  | 'acquiring_gps'
  | 'ready_to_start'
  | 'recording'
  | 'gps_lost'
  | 'paused'
  | 'finishing'
  | 'saving'
  | 'saved'
  | 'completed'
  | 'discarded'
  | 'recoverable_error'
  | 'finding_signal';

export type GPSQuality = 'none' | 'poor' | 'fair' | 'good' | 'excellent' | 'lost';

export type StreamIssueReason =
  | 'none'
  | 'no_callbacks_received'
  | 'inaccurate_samples'
  | 'services_disabled'
  | 'permission_revoked'
  | 'subscription_error'
  | 'background_unsupported';

export interface DiagnosticLogEntry {
  timestamp: string; // ISO string
  event: string;
  detail?: string;
}

export interface TrackerDiagnostics {
  // Permission & Service State
  foregroundPermission: string;
  foregroundAccuracy?: 'fine' | 'coarse' | 'full' | 'reduced' | 'none';
  backgroundPermission: string;
  locationServicesEnabled: boolean;
  activeWatcher: 'foreground' | 'background' | 'none';
  isSubscriptionActive: boolean;
  lastSubscriptionError: string | null;

  // Session & Lifecycle
  sessionStatus: TrackingStatus;
  appState: string; // 'active' | 'background' | 'inactive'
  watchdogAgeSeconds: number | null;
  streamIssueReason: StreamIssueReason | null;

  // Timing & Fix Ages
  lastRawCallbackTime: number | null;
  lastRawCallbackAgeSeconds: number | null;
  lastFixTimestamp: number | null;
  lastFixAgeSeconds: number | null;
  lastAcceptedFixAgeSeconds: number | null;

  // Fix Metrics
  lastFixAccuracy: number | null;
  lastFixLatitude: number | null;
  lastFixLongitude: number | null;
  lastFixSpeedKmh: number | null;
  lastFixAltitude: number | null;

  // Sample Counts & Quality
  totalRawSamples: number;
  acceptedSamplesCount: number;
  rejectedSamplesCount: number;
  lastRejectionReason?: string;
  totalRoutePoints: number;

  // Background & Persistence
  isBackgroundTrackingActive: boolean;
  offlineQueueCount: number;
  lastRouteUpdateTime: number | null;
  lastPersistenceUpdateTime: number | null;

  // Diagnostic Transition Logs (omitting exact coordinates for privacy)
  recentLogs?: DiagnosticLogEntry[];
}

export type ActivityVisibility = 'private' | 'followers' | 'community' | 'public';

export interface RoutePoint {
  latitude: number;
  longitude: number;
  altitude?: number | null;
  accuracy?: number | null;
  speed?: number | null;
  timestamp: number;
}

export interface RouteSummary {
  points: [number, number][]; // [longitude, latitude] for MapLibre/GeoJSON
  coordinates?: [number, number][]; // Alias for points
  startPoint?: [number, number];
  endPoint?: [number, number];
  bounds?: {
    minLng: number;
    maxLng: number;
    minLat: number;
    maxLat: number;
  };
  samples?: RoutePoint[]; // Detailed timestamped samples for high-fidelity replay
  pointCount?: number;
  bestPaceSecondsPerKm?: number | null;
  maxSpeedKmh?: number | null;
  pausedSeconds?: number;
  elevationReliable?: boolean;
}

export interface TrackedActivity {
  id: string;
  user_id: string;
  activity_type: TrackedActivityType;
  title: string;
  notes?: string | null;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  distance_meters: number;
  avg_pace_seconds_per_km?: number | null;
  avg_speed_kmh?: number | null;
  calories?: number;
  elevation_gain_meters?: number;
  location_name?: string | null;
  visibility: ActivityVisibility;
  community_id?: string | null;
  post_id?: string | null;
  route_storage_path?: string | null;
  route_summary?: RouteSummary;
  status: 'completed' | 'discarded';
  created_at: string;
  updated_at?: string;
  author?: {
    id: string;
    first_name: string;
    username?: string | null;
    avatar_url?: string | null;
  };
}

export interface LiveTrackingMetrics {
  durationSeconds: number;
  distanceMeters: number;
  currentSpeedKmh: number;
  avgPaceSecondsPerKm: number;
  avgSpeedKmh: number;
  calories: number;
  elevationGainMeters: number;
  gpsQuality: GPSQuality;
  currentPoint: RoutePoint | null;
  acceptedPoints: RoutePoint[];
  status: TrackingStatus;
  activityType: TrackedActivityType;
  startedAt: number | null;
  isPaused: boolean;
  streamIssueReason?: StreamIssueReason | null;
}

export interface WeeklyStats {
  totalDistanceKm: number;
  totalDurationSeconds: number;
  totalActivities: number;
  totalCalories: number;
  days: {
    day: string; // 'Mon', 'Tue', ...
    distanceKm: number;
    count: number;
  }[];
  byType: {
    type: TrackedActivityType;
    percentage: number;
    distanceKm: number;
    count: number;
  }[];
}
