// src/services/tracker/loggers/types.ts
// FORAY Dedicated Activity Intelligence & Logging Architecture
// Defines individual logger contracts, metric definitions, calculations, and validators

export type ActivityTrackingMode =
  | 'gps'
  | 'timer'
  | 'manual'
  | 'match'
  | 'sets'
  | 'pages'
  | 'project'
  | 'rounds';

export interface PersonalRecordItem {
  id: string;
  label: string;
  value: string;
  date?: string;
}

export interface ActivitySummaryDisplay {
  primaryMetric: string;
  primaryLabel: string;
  secondaryMetric: string;
  secondaryLabel: string;
  tertiaryMetric?: string;
  tertiaryLabel?: string;
  detailBadge?: string;
}

export interface ActivityLoggerDefinition<TMetrics = any, TStructured = any> {
  id: string;
  name: string;
  category: string;
  icon: string;
  coverImage: string;
  tagline: string;
  trackingSummary: string;
  supportedModes: ActivityTrackingMode[];
  recommendedMode: ActivityTrackingMode;
  defaultValues: TMetrics & { notes?: string; tags?: string[] };
  calculateMetrics: (input: TMetrics, durationSeconds?: number) => Record<string, any>;
  validate: (input: TMetrics) => { isValid: boolean; error?: string };
  formatSummary: (session: {
    duration_seconds?: number;
    distance_meters?: number;
    metrics_payload?: Record<string, any>;
    structured_data?: Record<string, any>;
  }) => ActivitySummaryDisplay;
  getPersonalRecords?: (sessions: any[]) => PersonalRecordItem[];
}

