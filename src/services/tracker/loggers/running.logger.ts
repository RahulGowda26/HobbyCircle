// src/services/tracker/loggers/running.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface RunningMetrics {
  runType: 'outdoor' | 'treadmill' | 'trail' | 'track';
  distanceKm: number;
  durationMinutes: number;
  durationSeconds: number;
  cadence?: number;
  heartRate?: number;
  elevationGainMeters?: number;
  shoes?: string;
  notes?: string;
  tags?: string[];
}

export const runningLogger: ActivityLoggerDefinition<RunningMetrics> = {
  id: 'running',
  name: 'Running',
  category: 'sports',
  icon: 'walk',
  coverImage: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track your runs, pace splits, and consistency',
  trackingSummary: 'Track distance, pace, time',
  supportedModes: ['gps', 'timer', 'manual'],
  recommendedMode: 'gps',
  defaultValues: {
    runType: 'outdoor',
    distanceKm: 5.0,
    durationMinutes: 28,
    durationSeconds: 30,
    cadence: 168,
    heartRate: 152,
    elevationGainMeters: 45,
    shoes: 'Nike Pegasus',
    notes: '',
    tags: ['Outdoor', 'Pace Run'],
  },
  calculateMetrics: (input) => {
    const totalSecs = (input.durationMinutes || 0) * 60 + (input.durationSeconds || 0);
    const distKm = input.distanceKm || 0;
    const paceSecs = distKm > 0 ? totalSecs / distKm : 0;
    const paceMin = Math.floor(paceSecs / 60);
    const paceRemainderSecs = Math.round(paceSecs % 60);
    const paceStr = `${paceMin}:${paceRemainderSecs < 10 ? '0' : ''}${paceRemainderSecs}/km`;
    const speedKmh = totalSecs > 0 ? Math.round((distKm / (totalSecs / 3600)) * 10) / 10 : 0;
    const calories = Math.round(distKm * 68 * 1.036);

    return {
      run_type: input.runType,
      distance_km: distKm,
      duration_seconds: totalSecs,
      avg_pace: paceStr,
      avg_pace_seconds_per_km: paceSecs,
      avg_speed_kmh: speedKmh,
      calories,
      cadence: input.cadence,
      heart_rate: input.heartRate,
      elevation_gain_meters: input.elevationGainMeters,
      shoes: input.shoes,
    };
  },
  validate: (input) => {
    if (!input.distanceKm || input.distanceKm <= 0) {
      return { isValid: false, error: 'Please enter a valid running distance in km' };
    }
    const totalSecs = (input.durationMinutes || 0) * 60 + (input.durationSeconds || 0);
    if (totalSecs <= 0) {
      return { isValid: false, error: 'Please specify the run duration' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const distKm = session.distance_meters
      ? (session.distance_meters / 1000).toFixed(2)
      : (session.metrics_payload?.distance_km || 0).toString();
    const pace = session.metrics_payload?.avg_pace || '--/km';
    const durMins = Math.round((session.duration_seconds || 0) / 60);
    return {
      primaryMetric: `${distKm} km`,
      primaryLabel: 'Distance',
      secondaryMetric: pace,
      secondaryLabel: 'Avg Pace',
      tertiaryMetric: `${durMins} min`,
      tertiaryLabel: 'Time',
      detailBadge: session.metrics_payload?.run_type
        ? `${session.metrics_payload.run_type.toUpperCase()} RUN`
        : 'RUN',
    };
  },
  getPersonalRecords: (sessions) => {
    let longestKm = 0;
    let fastestPaceSecs = Infinity;
    sessions.forEach((s) => {
      const dist = s.distance_meters ? s.distance_meters / 1000 : s.metrics_payload?.distance_km || 0;
      if (dist > longestKm) longestKm = dist;
      const paceSecs = s.avg_pace_seconds_per_km || s.metrics_payload?.avg_pace_seconds_per_km;
      if (dist >= 1 && paceSecs && paceSecs < fastestPaceSecs) fastestPaceSecs = paceSecs;
    });
    return [
      { id: 'longest_run', label: 'Longest Run', value: `${longestKm.toFixed(1)} km` },
      {
        id: 'fastest_pace',
        label: 'Best Pace (1km+)',
        value: fastestPaceSecs < Infinity ? `${Math.floor(fastestPaceSecs / 60)}:${String(Math.round(fastestPaceSecs % 60)).padStart(2, '0')}/km` : '--',
      },
    ];
  },
};

