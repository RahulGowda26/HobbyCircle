// src/services/tracker/gps-math.ts
// Testable pure functions for GPS filtering, distance, pace, speed, calories and route downsampling

import type { RoutePoint, TrackedActivityType, RouteSummary } from '../../types/tracker';

const EARTH_RADIUS_METERS = 6371000;

/**
 * Calculate Great-Circle distance between two points in meters using Haversine formula
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  if (lat1 === lat2 && lon1 === lon2) return 0;

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Maximum reasonable speed in meters/second per activity type (to filter GPS spikes/jumps)
 */
export const MAX_PLAUSIBLE_SPEED_MS: Record<TrackedActivityType, number> = {
  walk: 3.5, // ~12.6 km/h
  hike: 3.5, // ~12.6 km/h
  run: 9.0, // ~32.4 km/h (world record sprint pace is ~12 m/s, marathon ~5.7 m/s)
  cycle: 25.0, // ~90.0 km/h (steep downhill cycling)
};

export interface GpsValidationResult {
  valid: boolean;
  reason?: string;
  isStationary?: boolean;
  isWeakSignal?: boolean;
  isStale?: boolean;
}

/**
 * Filter GPS sample for validity, accuracy threshold, and realistic physical velocity
 */
export function isValidGpsSample(
  sample: RoutePoint,
  lastAcceptedPoint: RoutePoint | null,
  activityType: TrackedActivityType
): GpsValidationResult {
  // 1. Basic coordinate range check
  if (
    typeof sample.latitude !== 'number' ||
    typeof sample.longitude !== 'number' ||
    isNaN(sample.latitude) ||
    isNaN(sample.longitude) ||
    Math.abs(sample.latitude) > 90 ||
    Math.abs(sample.longitude) > 180
  ) {
    return { valid: false, reason: 'Invalid latitude or longitude numbers' };
  }

  // 2. Reject 0,0 island
  if (sample.latitude === 0 && sample.longitude === 0) {
    return { valid: false, reason: 'Null island (0, 0)' };
  }

  // 3. Stale fix check: fix must be recent (< 15 seconds old) and not in future
  const now = Date.now();
  if (!sample.timestamp || isNaN(sample.timestamp) || sample.timestamp <= 0 || sample.timestamp > now + 30000) {
    return { valid: false, isStale: true, reason: 'Invalid or future timestamp' };
  }
  if (now - sample.timestamp > 15000) {
    return { valid: false, isStale: true, reason: `Stale cached location fix (${((now - sample.timestamp) / 1000).toFixed(1)}s old)` };
  }

  // 4. Accuracy check:
  // - Accuracy > 40m: too inaccurate for live tracking
  // - Accuracy > 25m: weak accuracy (position can be shown on map, but distance does not accumulate)
  if (sample.accuracy != null && sample.accuracy > 40) {
    return { valid: false, isWeakSignal: true, reason: `Unusable low accuracy (${sample.accuracy.toFixed(1)}m > 40m)` };
  }
  if (sample.accuracy != null && sample.accuracy > 25) {
    return { valid: false, isWeakSignal: true, reason: `Weak GPS accuracy (${sample.accuracy.toFixed(1)}m > 25m)` };
  }

  // 5. If this is the first point, accept it
  if (!lastAcceptedPoint) {
    return { valid: true };
  }

  // 6. Time must be advancing
  const timeDeltaSec = (sample.timestamp - lastAcceptedPoint.timestamp) / 1000;
  if (timeDeltaSec <= 0.1) {
    return { valid: false, reason: 'Timestamp delta too small or non-monotonic' };
  }

  // 7. Jump / velocity filter
  const distMeters = calculateDistanceMeters(
    lastAcceptedPoint.latitude,
    lastAcceptedPoint.longitude,
    sample.latitude,
    sample.longitude
  );

  // If distance is less than 1.5 meters, it's GPS noise/drift while stationary
  if (distMeters < 1.5) {
    return { valid: false, isStationary: true, reason: 'Stationary GPS jitter (< 1.5m)' };
  }

  const speedMs = distMeters / timeDeltaSec;
  const maxAllowedSpeed = MAX_PLAUSIBLE_SPEED_MS[activityType] || 9.0;

  if (speedMs > maxAllowedSpeed) {
    return {
      valid: false,
      reason: `GPS jump: implied speed ${((speedMs * 3600) / 1000).toFixed(1)} km/h exceeds max allowed (${(
        (maxAllowedSpeed * 3600) /
        1000
      ).toFixed(1)} km/h)`,
    };
  }

  return { valid: true };
}

/**
 * Format duration in seconds to HH:MM:SS or MM:SS
 */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;

  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

/**
 * Calculate average pace in seconds per kilometer
 * Returns 0 if distance is negligible
 */
export function calculateAvgPaceSecondsPerKm(
  durationSeconds: number,
  distanceMeters: number
): number {
  if (!durationSeconds || !distanceMeters || distanceMeters < 10 || durationSeconds <= 0) return 0;
  const distanceKm = distanceMeters / 1000;
  const pace = durationSeconds / distanceKm;
  if (!isFinite(pace) || pace <= 0) return 0;
  return pace;
}

/**
 * Format pace in seconds/km to "M:SS /km" or "M'SS\""
 */
export function formatPace(paceSecondsPerKm?: number | null): string {
  if (paceSecondsPerKm == null || !isFinite(paceSecondsPerKm) || paceSecondsPerKm <= 0 || paceSecondsPerKm > 3600) {
    return "--:--";
  }
  const capped = Math.min(paceSecondsPerKm, 3599);
  const mins = Math.floor(capped / 60);
  const secs = Math.floor(capped % 60);
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${mins}:${pad(secs)}`;
}

/**
 * Calculate speed in km/h from distance and duration
 */
export function calculateSpeedKmh(distanceMeters: number, durationSeconds: number): number {
  if (durationSeconds <= 0 || distanceMeters <= 0) return 0;
  const distanceKm = distanceMeters / 1000;
  const hours = durationSeconds / 3600;
  return distanceKm / hours;
}

/**
 * Format speed in km/h to string e.g. "21.4"
 */
export function formatSpeedKmh(speedKmh?: number | null): string {
  if (speedKmh == null || isNaN(speedKmh) || !isFinite(speedKmh) || speedKmh <= 0) {
    return '0.0';
  }
  return speedKmh.toFixed(1);
}

/**
 * Estimate calories burned based on activity METs, standard weight 70kg, and duration
 */
export function estimateCalories(
  activityType: TrackedActivityType,
  durationSeconds: number,
  distanceMeters: number,
  weightKg = 70
): number {
  if (durationSeconds <= 0 || distanceMeters < 10) return 0;

  // Metabolic Equivalent of Task values
  const MET_VALUES: Record<TrackedActivityType, number> = {
    walk: 3.8,
    hike: 6.0,
    run: 9.8,
    cycle: 7.5,
  };

  const met = MET_VALUES[activityType] || 5.0;
  // Calories = (MET * 3.5 * weightKg / 200) * (durationSeconds / 60)
  const caloriesPerMinute = (met * 3.5 * weightKg) / 200;
  const totalCalories = caloriesPerMinute * (durationSeconds / 60);

  return Math.round(totalCalories);
}

/**
 * Downsample an array of GPS points to a maximum count (e.g. 80 points) for lightweight preview storage
 */
export function downsampleRoutePoints(
  points: RoutePoint[],
  maxTarget = 80
): [number, number][] {
  if (!points || points.length === 0) return [];

  // Map to [longitude, latitude] for standard GeoJSON / MapLibre
  const coords: [number, number][] = points.map((p) => [p.longitude, p.latitude]);
  if (coords.length <= maxTarget) return coords;

  const step = (coords.length - 1) / (maxTarget - 1);
  const sampled: [number, number][] = [];

  for (let i = 0; i < maxTarget; i++) {
    const idx = Math.min(coords.length - 1, Math.round(i * step));
    sampled.push(coords[idx]);
  }

  // Ensure start and end points are strictly preserved
  sampled[0] = coords[0];
  sampled[sampled.length - 1] = coords[coords.length - 1];

  return sampled;
}

/**
 * Compute route summary with bounds, startPoint, endPoint, pointCount, and downsampled coordinates
 */
export function computeRouteSummary(
  points: RoutePoint[],
  maxTarget = 80,
  extra?: {
    bestPaceSecondsPerKm?: number | null;
    maxSpeedKmh?: number | null;
    pausedSeconds?: number;
    elevationReliable?: boolean;
  }
): RouteSummary {
  if (!points || points.length === 0) {
    return { points: [], coordinates: [], pointCount: 0 };
  }

  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (const p of points) {
    if (p.longitude < minLng) minLng = p.longitude;
    if (p.longitude > maxLng) maxLng = p.longitude;
    if (p.latitude < minLat) minLat = p.latitude;
    if (p.latitude > maxLat) maxLat = p.latitude;
  }

  const downsampled = downsampleRoutePoints(points, maxTarget);
  const startPoint: [number, number] = [points[0].longitude, points[0].latitude];
  const endPoint: [number, number] = [
    points[points.length - 1].longitude,
    points[points.length - 1].latitude,
  ];

  // Also preserve downsampled rich samples (up to 200) for high-fidelity replay
  let replaySamples: RoutePoint[] = points;
  if (points.length > 200) {
    const step = (points.length - 1) / 199;
    replaySamples = [];
    for (let i = 0; i < 200; i++) {
      const idx = Math.min(points.length - 1, Math.round(i * step));
      replaySamples.push(points[idx]);
    }
    replaySamples[0] = points[0];
    replaySamples[replaySamples.length - 1] = points[points.length - 1];
  }

  return {
    points: downsampled,
    coordinates: downsampled,
    startPoint,
    endPoint,
    bounds: { minLng, maxLng, minLat, maxLat },
    samples: replaySamples,
    pointCount: points.length,
    ...(extra || {}),
  };
}

/**
 * Computes elevation gain with hysteresis filtering so vertical GPS noise does not fabricate gain.
 */
export function calculateReliableElevationGain(points: RoutePoint[]): {
  elevationGainMeters: number;
  elevationReliable: boolean;
} {
  const validAltitudePoints = (points || []).filter(
    (p) =>
      typeof p.altitude === 'number' &&
      isFinite(p.altitude) &&
      (p.accuracy == null || p.accuracy <= 20)
  );

  if (validAltitudePoints.length < 3) {
    return { elevationGainMeters: 0, elevationReliable: false };
  }

  let gain = 0;
  let anchorAlt = validAltitudePoints[0].altitude as number;
  const HYSTERESIS_METERS = 4.0;
  const MAX_STEP_METERS = 60.0;

  for (let i = 1; i < validAltitudePoints.length; i++) {
    const alt = validAltitudePoints[i].altitude as number;
    const delta = alt - anchorAlt;
    if (delta >= HYSTERESIS_METERS && delta <= MAX_STEP_METERS) {
      gain += delta;
      anchorAlt = alt;
    } else if (delta <= -HYSTERESIS_METERS && Math.abs(delta) <= MAX_STEP_METERS) {
      anchorAlt = alt;
    }
  }

  return {
    elevationGainMeters: Math.round(gain),
    elevationReliable: true,
  };
}

/**
 * Computes best pace (sec/km) and peak speed (km/h) over minimum >= 50m rolling segments
 * to avoid unrealistic single-fix jitter spikes.
 */
export function calculateBestPaceAndMaxSpeed(
  points: RoutePoint[],
  activityType: TrackedActivityType
): { bestPaceSecondsPerKm: number | null; maxSpeedKmh: number | null } {
  if (!points || points.length < 3) {
    return { bestPaceSecondsPerKm: null, maxSpeedKmh: null };
  }

  const maxPlausibleSpeed = MAX_PLAUSIBLE_SPEED_MS[activityType] || 9.0;
  let maxSpeedMs = 0;
  let windowStart = 0;
  let windowDist = 0;

  for (let i = 1; i < points.length; i++) {
    const segDist = calculateDistanceMeters(
      points[i - 1].latitude,
      points[i - 1].longitude,
      points[i].latitude,
      points[i].longitude
    );
    windowDist += segDist;

    while (windowStart < i - 1 && windowDist > 80) {
      const trimDist = calculateDistanceMeters(
        points[windowStart].latitude,
        points[windowStart].longitude,
        points[windowStart + 1].latitude,
        points[windowStart + 1].longitude
      );
      if (windowDist - trimDist >= 50) {
        windowDist -= trimDist;
        windowStart += 1;
      } else {
        break;
      }
    }

    const dtSec = (points[i].timestamp - points[windowStart].timestamp) / 1000;
    if (windowDist >= 50 && dtSec >= 3) {
      const speedMs = windowDist / dtSec;
      if (speedMs <= maxPlausibleSpeed && speedMs > maxSpeedMs) {
        maxSpeedMs = speedMs;
      }
    }
  }

  if (maxSpeedMs <= 0.3) {
    return { bestPaceSecondsPerKm: null, maxSpeedKmh: null };
  }

  const maxSpeedKmh = Math.round(maxSpeedMs * 3.6 * 10) / 10;
  const bestPaceSecondsPerKm = Math.round(1000 / maxSpeedMs);
  return { bestPaceSecondsPerKm, maxSpeedKmh };
}
