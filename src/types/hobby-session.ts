// src/types/hobby-session.ts
// HobbyCircle Universal Hobby Tracking Engine — Types & Interfaces

import type { RoutePoint, RouteSummary, GPSQuality, ActivityVisibility, StreamIssueReason } from './tracker';

export type TrackingMode =
  | 'gps'               // Live GPS navigation (running, cycling, hiking, walking)
  | 'timer'             // Timed practice sessions (music, meditation, study, general)
  | 'structured_metrics'// Structured metrics & sets (gym workout, swimming laps, reading pages)
  | 'project_progress'  // Project & milestone progress (art, photography, coding, cooking, gardening)
  | 'match_result';     // Match scores & participation (badminton, football, tennis, chess)

export type RecordingType = 'live' | 'manual';

export type SessionStatus =
  | 'idle'
  | 'requesting_permission'
  | 'acquiring_gps'
  | 'ready_to_start'
  | 'recording'
  | 'gps_lost'
  | 'paused'
  | 'finishing'
  | 'saving'
  | 'completed'
  | 'discarded'
  | 'recoverable_error';

export type HobbyCategory =
  | 'sports'
  | 'outdoor'
  | 'fitness'
  | 'music'
  | 'creative'
  | 'learning'
  | 'gaming'
  | 'lifestyle'
  | 'other';

export type MetricAggregationRule = 'sum' | 'max' | 'avg' | 'count' | 'latest';

export interface MetricDefinition {
  key: string;
  label: string;
  unit?: string;
  aggregation: MetricAggregationRule;
  isPrimary?: boolean;
}

export type TemplateFieldType =
  | 'number'
  | 'text'
  | 'textarea'
  | 'select'
  | 'sets_table'
  | 'match_score'
  | 'photo'
  | 'link';

export interface TemplateField {
  key: string;
  label: string;
  type: TemplateFieldType;
  unit?: string;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  defaultValue?: any;
  helpText?: string;
}

export interface HobbyTemplate {
  id: string;
  hobbyName: string;
  category: HobbyCategory;
  icon: string; // Ionicons name
  color: string;
  recommendedMode: TrackingMode;
  supportedModes: TrackingMode[];
  version: number;
  description: string;
  fields: TemplateField[];
  metricDefinitions: MetricDefinition[];
  defaultTitleTemplate: string; // e.g. '{timeOfDay} {hobbyName}'
}

// Structured Gym Exercise Set
export interface WorkoutSet {
  id: string;
  exercise: string;
  weightKg?: number;
  reps?: number;
  rpe?: number; // Rate of perceived exertion 1-10
  isCompleted?: boolean;
}

// Match Outcome & Score Details
export interface MatchDetails {
  matchType?: string; // 'Singles', 'Doubles', '5v5', 'Rapid 10+0', etc.
  opponentName?: string;
  partnerName?: string;
  scoreUs?: string | number;
  scoreThem?: string | number;
  outcome?: 'win' | 'loss' | 'draw' | 'friendly';
  tournamentName?: string;
}

// Project Progress & Coding/Art Details
export interface ProjectDetails {
  projectName?: string;
  milestone?: string;
  repoUrl?: string;
  materialsUsed?: string;
  recipeName?: string;
  plantName?: string;
  medium?: string;
}

// Canonical Hobby Session Record
export interface HobbySession {
  id: string;
  user_id: string;
  hobby_id?: string | null;
  hobby_name: string;
  category: HobbyCategory;
  tracking_mode: TrackingMode;
  recording_type: RecordingType;
  template_id: string;
  template_version: number;
  title: string;
  notes?: string | null;
  started_at: string; // ISO
  ended_at: string;   // ISO
  duration_seconds: number;
  distance_meters: number;
  calories?: number;
  avg_pace_seconds_per_km?: number | null;
  avg_speed_kmh?: number | null;
  elevation_gain_meters?: number;
  metrics_payload: Record<string, number | string | boolean>;
  structured_data?: {
    sets?: WorkoutSet[];
    match?: MatchDetails;
    project?: ProjectDetails;
    focusAreas?: string[];
    pieces?: string[];
    [key: string]: any;
  };
  media_urls?: string[];
  location_name?: string | null;
  visibility: ActivityVisibility;
  community_id?: string | null;
  post_id?: string | null;
  task_id?: string | null; // Challenge/Task contribution link
  route_storage_path?: string | null;
  route_summary?: RouteSummary;
  created_at: string;
  updated_at: string;
  author?: {
    id: string;
    first_name: string;
    username?: string | null;
    avatar_url?: string | null;
  };
}

// Live Session Runtime Metrics
export interface LiveSessionState {
  sessionId: string | null;
  status: SessionStatus;
  template: HobbyTemplate;
  trackingMode: TrackingMode;
  recordingType: RecordingType;
  startedAtMs: number | null;
  pausedAtMs: number | null;
  totalPausedMs: number;
  durationSeconds: number;
  distanceMeters: number;
  calories: number;
  currentSpeedKmh: number;
  avgSpeedKmh: number;
  avgPaceSecondsPerKm: number;
  elevationGainMeters: number;
  gpsQuality: GPSQuality;
  currentPoint: RoutePoint | null;
  acceptedPoints: RoutePoint[];
  metricsPayload: Record<string, any>;
  structuredData: {
    sets: WorkoutSet[];
    match?: MatchDetails;
    project?: ProjectDetails;
    focusAreas: string[];
    [key: string]: any;
  };
  isLocked: boolean;
  errorReason?: 'permission_denied' | 'location_disabled' | 'timeout' | null;
  streamIssueReason?: StreamIssueReason | null;
  isBackgroundActive?: boolean;
}

// Input DTO for Manual Completed Session
export interface ManualSessionInput {
  userId: string;
  hobbyId?: string | null;
  hobbyName: string;
  category?: HobbyCategory;
  trackingMode: TrackingMode;
  templateId: string;
  title?: string;
  notes?: string;
  startedAt: string;
  endedAt: string;
  durationMinutes?: number;
  distanceKm?: number;
  calories?: number;
  metricsPayload?: Record<string, any>;
  structuredData?: {
    sets?: WorkoutSet[];
    match?: MatchDetails;
    project?: ProjectDetails;
  };
  mediaUrls?: string[];
  locationName?: string;
  visibility?: ActivityVisibility;
  communityId?: string | null;
  taskId?: string | null;
}

// Aggregated Stats Summary for a Hobby
export interface HobbyStatsSummary {
  hobbyName: string;
  category: HobbyCategory;
  totalSessions: number;
  totalDurationSeconds: number;
  lastSessionAt: string | null;
  primaryMetricKey?: string;
  primaryMetricTotal?: number;
  primaryMetricUnit?: string;
}
