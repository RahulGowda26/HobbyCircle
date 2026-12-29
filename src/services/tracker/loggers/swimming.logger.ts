// src/services/tracker/loggers/swimming.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface SwimmingMetrics {
  poolLengthMeters: 25 | 50 | 0; // 0 for open water
  totalLaps?: number;
  totalDistanceMeters: number;
  durationMinutes: number;
  durationSeconds: number;
  stroke: 'freestyle' | 'breaststroke' | 'backstroke' | 'butterfly' | 'medley';
  poolVenue?: string;
  notes?: string;
  tags?: string[];
}

export const swimmingLogger: ActivityLoggerDefinition<SwimmingMetrics> = {
  id: 'swimming',
  name: 'Swimming',
  category: 'sports',
  icon: 'water-outline',
  coverImage: 'https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track swimming laps, stroke styles, pool length, and split pace',
  trackingSummary: 'Track laps, stroke, pace /100m',
  supportedModes: ['timer', 'manual'],
  recommendedMode: 'manual',
  defaultValues: {
    poolLengthMeters: 50,
    totalLaps: 30,
    totalDistanceMeters: 1500,
    durationMinutes: 38,
    durationSeconds: 20,
    stroke: 'freestyle',
    poolVenue: 'Olympic Swim Centre',
    notes: 'Maintained steady 2-beat kick and clean bilateral breathing.',
    tags: ['Freestyle', '50m Pool'],
  },
  calculateMetrics: (input) => {
    const totalSecs = (input.durationMinutes || 0) * 60 + (input.durationSeconds || 0);
    const distMeters =
      input.totalDistanceMeters > 0
        ? input.totalDistanceMeters
        : (input.totalLaps || 0) * (input.poolLengthMeters || 50);

    const pacePer100Secs = distMeters > 0 ? (totalSecs / distMeters) * 100 : 0;
    const paceMin = Math.floor(pacePer100Secs / 60);
    const paceRem = Math.round(pacePer100Secs % 60);
    const paceStr = `${paceMin}:${paceRem < 10 ? '0' : ''}${paceRem}/100m`;
    const calories = Math.round((distMeters / 100) * 42);

    return {
      pool_length_meters: input.poolLengthMeters,
      total_laps: input.totalLaps || Math.round(distMeters / (input.poolLengthMeters || 50)),
      total_distance_meters: distMeters,
      distance_km: distMeters / 1000,
      duration_seconds: totalSecs,
      stroke: input.stroke,
      avg_pace_per_100m: paceStr,
      pool_venue: input.poolVenue,
      calories,
    };
  },
  validate: (input) => {
    const dist = input.totalDistanceMeters || (input.totalLaps || 0) * (input.poolLengthMeters || 25);
    if (dist <= 0) {
      return { isValid: false, error: 'Please enter total laps or distance in meters' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const distM = session.distance_meters || session.metrics_payload?.total_distance_meters || 0;
    const pace = session.metrics_payload?.avg_pace_per_100m || '--/100m';
    const stroke = (session.metrics_payload?.stroke || 'Swim').toUpperCase();
    return {
      primaryMetric: `${distM} m`,
      primaryLabel: 'Swim Distance',
      secondaryMetric: pace,
      secondaryLabel: 'Pace / 100m',
      tertiaryMetric: stroke,
      tertiaryLabel: 'Primary Stroke',
      detailBadge: 'SWIMMING',
    };
  },
  getPersonalRecords: (sessions) => {
    let longestSwimM = 0;
    let fastestPace = Infinity;
    sessions.forEach((s) => {
      const d = s.distance_meters || s.metrics_payload?.total_distance_meters || 0;
      if (d > longestSwimM) longestSwimM = d;
    });
    return [
      { id: 'longest_swim', label: 'Longest Swim Distance', value: longestSwimM > 0 ? `${longestSwimM} m` : '--' },
    ];
  },
};

