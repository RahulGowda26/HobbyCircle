// src/types/activity-tracker.ts
// Foray Universal Activity Tracker — Comprehensive Type System

export type MetricDataType =
  | 'integer'
  | 'decimal'
  | 'duration'
  | 'distance'
  | 'boolean'
  | 'rating'
  | 'text'
  | 'count'
  | 'weight'
  | 'repetitions';

export type ActivityCategoryType =
  | 'sports'
  | 'fitness'
  | 'creative'
  | 'tech'
  | 'music'
  | 'outdoor'
  | 'learning'
  | 'lifestyle'
  | 'other';

export interface MetricConfig {
  minValue?: number | null;
  maxValue?: number | null;
  targetValue?: number | null;
  defaultValue?: any;
  allowMultiple?: boolean;
}

export interface CustomMetricDefinition {
  id: string;
  activityId?: string;
  name: string;
  key: string;
  dataType: MetricDataType;
  unit?: string;
  isRequired: boolean;
  configuration?: MetricConfig;
  sortOrder: number;
}

export interface ActivityGoal {
  id: string;
  metricKey: string;
  targetValue: number;
  unit: string;
  period: 'daily' | 'weekly' | 'monthly' | 'session';
  currentValue?: number;
  startDate?: string;
  endDate?: string;
  isActive: boolean;
}

export interface ActivityReminder {
  id: string;
  title: string;
  time: string; // HH:mm format
  daysOfWeek: number[]; // 0 = Sunday, 1 = Monday, ...
  isEnabled: boolean;
}

export interface UserActivityConfiguration {
  supportsLiveTracking: boolean;
  supportsManualLogging: boolean;
  defaultUnits?: Record<string, string>;
  goals?: ActivityGoal[];
  reminders?: ActivityReminder[];
}

export interface UserActivity {
  id: string;
  userId: string;
  templateId?: string | null;
  name: string;
  description?: string | null;
  category: ActivityCategoryType;
  icon: string;
  coverImage?: string | null;
  configuration: UserActivityConfiguration;
  metrics: CustomMetricDefinition[];
  archivedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  // Computed / aggregated runtime fields
  sessionCountThisWeek?: number;
  totalDurationSeconds?: number;
  lastSessionAt?: string | null;
}

export interface ActivityTemplateItem {
  id: string;
  name: string;
  category: ActivityCategoryType;
  icon: string;
  coverImage: string;
  description: string;
  recommendedMode: 'gps' | 'timer' | 'structured' | 'manual';
  defaultMetrics: Omit<CustomMetricDefinition, 'id' | 'activityId'>[];
  supportsLiveTracking: boolean;
  supportsManualLogging: boolean;
}

export interface LoggedMetricValue {
  key: string;
  name: string;
  value: any;
  unit?: string;
  dataType: MetricDataType;
}

export interface ActivitySessionEntry {
  id: string;
  userId: string;
  activityId: string;
  activityName: string;
  activityCategory: ActivityCategoryType;
  activityIcon: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  distanceMeters?: number;
  avgPaceSecondsPerKm?: number;
  calories?: number;
  elevationGainMeters?: number;
  metrics: LoggedMetricValue[];
  notes?: string;
  photos?: string[];
  tags?: string[];
  routeStoragePath?: string;
  routeSummary?: any;
  status: 'completed' | 'discarded';
  createdAt: string;
}

export interface WeeklyDayProgress {
  dayName: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
  dayIndex: number; // 0 = Mon ... 6 = Sun
  dateStr: string;
  completedCount: number;
  totalMinutes: number;
  isToday: boolean;
}

