// src/services/tracker/loggers/walking.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface WalkingMetrics {
  purpose: 'fitness' | 'commute' | 'trail' | 'casual';
  distanceKm: number;
  durationMinutes: number;
  stepsCount: number;
  surface?: 'paved' | 'dirt' | 'track' | 'treadmill';
  elevationGainMeters?: number;
  notes?: string;
  tags?: string[];
}

export const walkingLogger: ActivityLoggerDefinition<WalkingMetrics> = {
  id: 'walking',
  name: 'Walking',
  category: 'fitness',
  icon: 'walk-outline',
  coverImage: 'https://images.unsplash.com/photo-1502082553048-f009c37129b9?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track steps, walking distance, and daily movement',
  trackingSummary: 'Track steps, distance',
  supportedModes: ['gps', 'timer', 'manual'],
  recommendedMode: 'gps',
  defaultValues: {
    purpose: 'fitness',
    distanceKm: 3.5,
    durationMinutes: 42,
    stepsCount: 4550,
    surface: 'paved',
    elevationGainMeters: 15,
    notes: '',
    tags: ['Daily Steps', 'Outdoor'],
  },
  calculateMetrics: (input) => {
    const totalSecs = (input.durationMinutes || 0) * 60;
    const distKm = input.distanceKm || 0;
    const steps = input.stepsCount > 0 ? input.stepsCount : Math.round(distKm * 1300);
    const paceSecs = distKm > 0 ? totalSecs / distKm : 0;
    const paceMin = Math.floor(paceSecs / 60);
    const paceRem = Math.round(paceSecs % 60);
    const calories = Math.round(distKm * 65 * 0.75);

    return {
      purpose: input.purpose,
      distance_km: distKm,
      duration_seconds: totalSecs,
      steps_count: steps,
      avg_pace: `${paceMin}:${paceRem < 10 ? '0' : ''}${paceRem}/km`,
      surface: input.surface,
      calories,
      elevation_gain_meters: input.elevationGainMeters,
    };
  },
  validate: (input) => {
    if ((!input.distanceKm || input.distanceKm <= 0) && (!input.stepsCount || input.stepsCount <= 0)) {
      return { isValid: false, error: 'Please enter walking distance or step count' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const steps = session.metrics_payload?.steps_count || Math.round((session.distance_meters || 0) * 1.3);
    const distKm = session.distance_meters
      ? (session.distance_meters / 1000).toFixed(2)
      : (session.metrics_payload?.distance_km || 0).toString();
    return {
      primaryMetric: `${steps.toLocaleString()} steps`,
      primaryLabel: 'Steps',
      secondaryMetric: `${distKm} km`,
      secondaryLabel: 'Distance',
      tertiaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      tertiaryLabel: 'Time',
      detailBadge: session.metrics_payload?.purpose
        ? `${session.metrics_payload.purpose.toUpperCase()} WALK`
        : 'WALK',
    };
  },
  getPersonalRecords: (sessions) => {
    let maxSteps = 0;
    let longestDist = 0;
    sessions.forEach((s) => {
      const steps = s.metrics_payload?.steps_count || 0;
      if (steps > maxSteps) maxSteps = steps;
      const d = s.distance_meters ? s.distance_meters / 1000 : s.metrics_payload?.distance_km || 0;
      if (d > longestDist) longestDist = d;
    });
    return [
      { id: 'max_steps', label: 'Single Walk Steps PR', value: maxSteps > 0 ? `${maxSteps.toLocaleString()}` : '--' },
      { id: 'longest_walk', label: 'Longest Walk', value: longestDist > 0 ? `${longestDist.toFixed(1)} km` : '--' },
    ];
  },
};

