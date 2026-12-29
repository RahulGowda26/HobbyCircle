// src/services/tracker/loggers/cycling.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface CyclingMetrics {
  rideType: 'road' | 'mtb' | 'commute' | 'gravel' | 'indoor';
  distanceKm: number;
  durationMinutes: number;
  elevationGainMeters?: number;
  avgSpeedKmh?: number;
  cadenceRpm?: number;
  bikeModel?: string;
  notes?: string;
  tags?: string[];
}

export const cyclingLogger: ActivityLoggerDefinition<CyclingMetrics> = {
  id: 'cycling',
  name: 'Cycling',
  category: 'sports',
  icon: 'bicycle',
  coverImage: 'https://images.unsplash.com/photo-1541625602330-2277a4c46182?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track bike rides, speed, cadence, elevation gain, and routes',
  trackingSummary: 'Track speed, distance, elevation',
  supportedModes: ['gps', 'timer', 'manual'],
  recommendedMode: 'gps',
  defaultValues: {
    rideType: 'road',
    distanceKm: 24.5,
    durationMinutes: 62,
    elevationGainMeters: 145,
    avgSpeedKmh: 23.7,
    cadenceRpm: 84,
    bikeModel: 'Trek Domane AL 3',
    notes: 'Smooth morning loop. Kept cadence high on rolling hills.',
    tags: ['Road Ride', 'Morning Tempo'],
  },
  calculateMetrics: (input) => {
    const totalSecs = (input.durationMinutes || 0) * 60;
    const distKm = input.distanceKm || 0;
    const speed =
      input.avgSpeedKmh && input.avgSpeedKmh > 0
        ? input.avgSpeedKmh
        : totalSecs > 0
        ? Math.round((distKm / (totalSecs / 3600)) * 10) / 10
        : 0;
    const calories = Math.round(distKm * 28);

    return {
      ride_type: input.rideType,
      distance_km: distKm,
      duration_seconds: totalSecs,
      avg_speed_kmh: speed,
      elevation_gain_meters: input.elevationGainMeters || 0,
      cadence_rpm: input.cadenceRpm,
      bike_model: input.bikeModel,
      calories,
    };
  },
  validate: (input) => {
    if (!input.distanceKm || input.distanceKm <= 0) {
      return { isValid: false, error: 'Please enter cycling distance in km' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const dist = session.distance_meters
      ? (session.distance_meters / 1000).toFixed(1)
      : (session.metrics_payload?.distance_km || 0).toString();
    const speed = session.metrics_payload?.avg_speed_kmh || 0;
    return {
      primaryMetric: `${dist} km`,
      primaryLabel: 'Ride Distance',
      secondaryMetric: `${speed} km/h`,
      secondaryLabel: 'Avg Speed',
      tertiaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      tertiaryLabel: 'Duration',
      detailBadge: 'CYCLING',
    };
  },
  getPersonalRecords: (sessions) => {
    let longestRide = 0;
    let fastestSpeed = 0;
    sessions.forEach((s) => {
      const d = s.distance_meters ? s.distance_meters / 1000 : s.metrics_payload?.distance_km || 0;
      const sp = s.avg_speed_kmh || s.metrics_payload?.avg_speed_kmh || 0;
      if (d > longestRide) longestRide = d;
      if (sp > fastestSpeed) fastestSpeed = sp;
    });
    return [
      { id: 'longest_ride', label: 'Longest Ride PR', value: `${longestRide.toFixed(1)} km` },
      { id: 'top_speed', label: 'Best Avg Speed', value: `${fastestSpeed.toFixed(1)} km/h` },
    ];
  },
};
