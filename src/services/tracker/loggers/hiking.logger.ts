// src/services/tracker/loggers/hiking.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface HikingMetrics {
  trailName: string;
  distanceKm: number;
  durationHours: number;
  durationMinutes: number;
  elevationGainMeters: number;
  difficulty: 'easy' | 'moderate' | 'strenuous' | 'expert';
  terrain: 'rocky' | 'forest' | 'ridge' | 'snow' | 'mixed';
  summitReached: boolean;
  packWeightKg?: number;
  notes?: string;
  tags?: string[];
}

export const hikingLogger: ActivityLoggerDefinition<HikingMetrics> = {
  id: 'hiking',
  name: 'Hiking',
  category: 'outdoor',
  icon: 'trail-sign-outline',
  coverImage: 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track trail distance, elevation gain, summits, and trek terrain',
  trackingSummary: 'Track elevation, distance, summits',
  supportedModes: ['gps', 'timer', 'manual'],
  recommendedMode: 'gps',
  defaultValues: {
    trailName: 'Nandi Hills Sunrise Trail',
    distanceKm: 8.4,
    durationHours: 3,
    durationMinutes: 15,
    elevationGainMeters: 480,
    difficulty: 'moderate',
    terrain: 'rocky',
    summitReached: true,
    packWeightKg: 6,
    notes: 'Reached summit right before sunrise. Crisp winds and clear visibility.',
    tags: ['Sunrise Trek', 'Summit'],
  },
  calculateMetrics: (input) => {
    const totalSecs = (input.durationHours || 0) * 3600 + (input.durationMinutes || 0) * 60;
    const distKm = input.distanceKm || 0;
    const elev = input.elevationGainMeters || 0;
    const elevGainPerHour = totalSecs > 0 ? Math.round((elev / (totalSecs / 3600))) : 0;
    const calories = Math.round(distKm * 75 * 1.2 + elev * 0.5);

    return {
      trail_name: input.trailName,
      distance_km: distKm,
      duration_seconds: totalSecs,
      elevation_gain_meters: elev,
      elevation_gain_per_hour: elevGainPerHour,
      difficulty: input.difficulty,
      terrain: input.terrain,
      summit_reached: input.summitReached,
      pack_weight_kg: input.packWeightKg,
      calories,
    };
  },
  validate: (input) => {
    if (!input.distanceKm || input.distanceKm <= 0) {
      return { isValid: false, error: 'Please enter trail distance in km' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const dist = session.distance_meters
      ? (session.distance_meters / 1000).toFixed(1)
      : (session.metrics_payload?.distance_km || 0).toString();
    const elev = session.metrics_payload?.elevation_gain_meters || 0;
    const summit = session.metrics_payload?.summit_reached ? 'Summit 🏔️' : 'Trail';
    return {
      primaryMetric: `${dist} km`,
      primaryLabel: 'Trail Distance',
      secondaryMetric: `+${elev} m`,
      secondaryLabel: 'Elevation Gain',
      tertiaryMetric: summit,
      tertiaryLabel: 'Goal',
      detailBadge: 'HIKE',
    };
  },
  getPersonalRecords: (sessions) => {
    let maxElevation = 0;
    let longestTrek = 0;
    sessions.forEach((s) => {
      const e = s.elevation_gain_meters || s.metrics_payload?.elevation_gain_meters || 0;
      const d = s.distance_meters ? s.distance_meters / 1000 : s.metrics_payload?.distance_km || 0;
      if (e > maxElevation) maxElevation = e;
      if (d > longestTrek) longestTrek = d;
    });
    return [
      { id: 'max_elev', label: 'Max Elevation Gain PR', value: `+${maxElevation} m` },
      { id: 'longest_trek', label: 'Longest Trek', value: `${longestTrek.toFixed(1)} km` },
    ];
  },
};
