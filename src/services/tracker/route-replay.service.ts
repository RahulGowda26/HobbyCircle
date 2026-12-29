// src/services/tracker/route-replay.service.ts
// HobbyCircle Route Replay Engine — Replay Data Preparation, Frame Interpolation,
// Route Privacy Redaction, and Video Export Management

import { Share, Platform } from 'react-native';
import {
  calculateDistanceMeters,
  calculateSpeedKmh,
  calculateAvgPaceSecondsPerKm,
} from './gps-math';
import type { RoutePoint, RouteSummary } from '../../types/tracker';
import type { HobbySession } from '../../types/hobby-session';

export interface ReplayPointData {
  coordinate: [number, number]; // [longitude, latitude]
  distanceMeters: number;
  durationSeconds: number;
  speedKmh?: number;
  paceSecondsPerKm?: number;
  altitudeMeters?: number;
  timestamp?: number;
}

export interface ReplayData {
  activityId: string;
  activityTitle: string;
  activityType: string;
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  avgSpeedKmh: number;
  avgPaceSecondsPerKm: number;
  elevationGainMeters: number;
  points: ReplayPointData[];
  fullCoordinates: [number, number][];
  bounds: {
    minLng: number;
    maxLng: number;
    minLat: number;
    maxLat: number;
  };
  startPoint: [number, number];
  endPoint: [number, number];
  hasElevations: boolean;
  hasSpeeds: boolean;
}

export interface ReplayTelemetry {
  currentIndex: number;
  currentCoordinate: [number, number];
  animatedCoordinates: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
  currentSpeedKmh: number;
  currentPaceSecondsPerKm: number;
  currentAltitudeMeters?: number;
  progress: number; // 0.0 to 1.0
}

export type ReplayExportStatus = 'idle' | 'preparing' | 'rendering' | 'ready' | 'failed' | 'dependency_required';

export interface ReplayExportResult {
  status: ReplayExportStatus;
  progress: number; // 0 to 100
  videoUrl?: string;
  errorMessage?: string;
}

class RouteReplayService {
  /**
   * Prepares canonical replay data from any saved GPS session or activity record.
   * Works with both detailed RoutePoint arrays and compact RouteSummary coordinates.
   * Returns null if session has no meaningful GPS route (e.g. non-GPS hobbies).
   */
  prepareReplayData(session: Partial<HobbySession> & { id: string; title: string; route_summary?: any }): ReplayData | null {
    if (!session || !session.route_summary) return null;

    const rawCoords: [number, number][] =
      session.route_summary.coordinates || session.route_summary.points || [];

    if (!Array.isArray(rawCoords) || rawCoords.length < 2) {
      return null;
    }

    // Filter valid coordinates
    const fullCoordinates = rawCoords.filter(
      ([lng, lat]) =>
        typeof lng === 'number' &&
        typeof lat === 'number' &&
        !isNaN(lng) &&
        !isNaN(lat) &&
        Math.abs(lat) <= 90 &&
        Math.abs(lng) <= 180 &&
        !(lat === 0 && lng === 0)
    );

    if (fullCoordinates.length < 2) return null;

    let minLng = Infinity;
    let maxLng = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;

    for (const [lng, lat] of fullCoordinates) {
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }

    const totalDurationSeconds = Math.max(1, session.duration_seconds || 1);
    const totalDistanceMeters = session.distance_meters || 0;

    // Build cumulative replay points
    let cumulativeDistance = 0;
    const points: ReplayPointData[] = [];
    const detailedSamples: RoutePoint[] = session.route_summary.samples || [];
    let hasElevations = false;
    let hasSpeeds = false;

    for (let i = 0; i < fullCoordinates.length; i++) {
      const coord = fullCoordinates[i];
      if (i > 0) {
        const prev = fullCoordinates[i - 1];
        const segDist = calculateDistanceMeters(prev[1], prev[0], coord[1], coord[0]);
        cumulativeDistance += segDist;
      }

      // Elapsed duration: use real timestamps if available, else proportional
      let elapsedSeconds = 0;
      let speedKmh = 0;
      let altitudeMeters: number | undefined;

      if (detailedSamples.length === fullCoordinates.length && detailedSamples[i]) {
        const sample = detailedSamples[i];
        if (i > 0 && sample.timestamp && detailedSamples[0].timestamp) {
          elapsedSeconds = Math.max(0, (sample.timestamp - detailedSamples[0].timestamp) / 1000);
        } else {
          elapsedSeconds = (i / (fullCoordinates.length - 1)) * totalDurationSeconds;
        }

        if (sample.speed != null && sample.speed >= 0) {
          speedKmh = Math.round(sample.speed * 3.6 * 10) / 10;
          hasSpeeds = true;
        }

        if (sample.altitude != null) {
          altitudeMeters = Math.round(sample.altitude);
          hasElevations = true;
        }
      } else {
        elapsedSeconds = (i / (fullCoordinates.length - 1)) * totalDurationSeconds;
      }

      const paceSec =
        cumulativeDistance > 10 && elapsedSeconds > 0
          ? calculateAvgPaceSecondsPerKm(elapsedSeconds, cumulativeDistance)
          : session.avg_pace_seconds_per_km || 0;

      if (!speedKmh && cumulativeDistance > 10 && elapsedSeconds > 0) {
        speedKmh = calculateSpeedKmh(cumulativeDistance, elapsedSeconds);
      }

      points.push({
        coordinate: coord,
        distanceMeters: Math.round(cumulativeDistance),
        durationSeconds: Math.round(elapsedSeconds),
        speedKmh: speedKmh || session.avg_speed_kmh || 0,
        paceSecondsPerKm: paceSec,
        altitudeMeters,
      });
    }

    return {
      activityId: session.id,
      activityTitle: session.title || `${session.hobby_name || 'GPS'} Activity`,
      activityType: session.category || (session as any).activity_type || 'run',
      totalDistanceMeters: Math.max(totalDistanceMeters, cumulativeDistance),
      totalDurationSeconds,
      avgSpeedKmh: session.avg_speed_kmh || calculateSpeedKmh(totalDistanceMeters, totalDurationSeconds),
      avgPaceSecondsPerKm: session.avg_pace_seconds_per_km || calculateAvgPaceSecondsPerKm(totalDurationSeconds, totalDistanceMeters),
      elevationGainMeters: session.elevation_gain_meters || 0,
      points,
      fullCoordinates,
      bounds: { minLng, maxLng, minLat, maxLat },
      startPoint: fullCoordinates[0],
      endPoint: fullCoordinates[fullCoordinates.length - 1],
      hasElevations,
      hasSpeeds,
    };
  }

  /**
   * Computes the exact replay telemetry and visible route segment for a given progress ratio (0.0 to 1.0).
   */
  getTelemetryAtProgress(replayData: ReplayData, progress: number): ReplayTelemetry {
    const clampedProgress = Math.min(Math.max(progress, 0), 1);
    const totalPoints = replayData.points.length;

    if (totalPoints === 0) {
      return {
        currentIndex: 0,
        currentCoordinate: [0, 0],
        animatedCoordinates: [],
        distanceMeters: 0,
        durationSeconds: 0,
        currentSpeedKmh: 0,
        currentPaceSecondsPerKm: 0,
        progress: 0,
      };
    }

    if (clampedProgress === 0) {
      const first = replayData.points[0];
      return {
        currentIndex: 0,
        currentCoordinate: first.coordinate,
        animatedCoordinates: [first.coordinate],
        distanceMeters: 0,
        durationSeconds: 0,
        currentSpeedKmh: first.speedKmh || 0,
        currentPaceSecondsPerKm: first.paceSecondsPerKm || 0,
        currentAltitudeMeters: first.altitudeMeters,
        progress: 0,
      };
    }

    if (clampedProgress >= 1) {
      const last = replayData.points[totalPoints - 1];
      return {
        currentIndex: totalPoints - 1,
        currentCoordinate: last.coordinate,
        animatedCoordinates: replayData.fullCoordinates,
        distanceMeters: last.distanceMeters,
        durationSeconds: last.durationSeconds,
        currentSpeedKmh: last.speedKmh || replayData.avgSpeedKmh,
        currentPaceSecondsPerKm: last.paceSecondsPerKm || replayData.avgPaceSecondsPerKm,
        currentAltitudeMeters: last.altitudeMeters,
        progress: 1,
      };
    }

    const exactIndex = clampedProgress * (totalPoints - 1);
    const lowerIndex = Math.floor(exactIndex);
    const upperIndex = Math.min(lowerIndex + 1, totalPoints - 1);
    const ratio = exactIndex - lowerIndex;

    const p1 = replayData.points[lowerIndex];
    const p2 = replayData.points[upperIndex];

    // Linear coordinate interpolation between adjacent samples
    const currentLng = p1.coordinate[0] + (p2.coordinate[0] - p1.coordinate[0]) * ratio;
    const currentLat = p1.coordinate[1] + (p2.coordinate[1] - p1.coordinate[1]) * ratio;
    const currentCoord: [number, number] = [currentLng, currentLat];

    const distanceMeters = Math.round(p1.distanceMeters + (p2.distanceMeters - p1.distanceMeters) * ratio);
    const durationSeconds = Math.round(p1.durationSeconds + (p2.durationSeconds - p1.durationSeconds) * ratio);
    const currentSpeedKmh = Number((p1.speedKmh! + ((p2.speedKmh || p1.speedKmh!) - p1.speedKmh!) * ratio).toFixed(1));
    const currentPaceSecondsPerKm = Math.round(
      p1.paceSecondsPerKm! + ((p2.paceSecondsPerKm || p1.paceSecondsPerKm!) - p1.paceSecondsPerKm!) * ratio
    );

    let currentAltitudeMeters: number | undefined;
    if (p1.altitudeMeters != null && p2.altitudeMeters != null) {
      currentAltitudeMeters = Math.round(p1.altitudeMeters + (p2.altitudeMeters - p1.altitudeMeters) * ratio);
    }

    // Coordinates animated up to current position
    const animatedCoords = replayData.fullCoordinates.slice(0, lowerIndex + 1);
    animatedCoords.push(currentCoord);

    return {
      currentIndex: lowerIndex,
      currentCoordinate: currentCoord,
      animatedCoordinates: animatedCoords,
      distanceMeters,
      durationSeconds,
      currentSpeedKmh,
      currentPaceSecondsPerKm,
      currentAltitudeMeters,
      progress: clampedProgress,
    };
  }

  /**
   * Applies privacy redaction to start and end points of a public route.
   * Points within `radiusMeters` of the start or end coordinate are masked/redacted.
   * Original private route remains intact.
   */
  applyRoutePrivacyZones(coordinates: [number, number][], radiusMeters = 200): [number, number][] {
    if (!coordinates || coordinates.length < 5) return coordinates;

    const startCoord = coordinates[0];
    const endCoord = coordinates[coordinates.length - 1];

    let startIndex = 0;
    for (let i = 0; i < coordinates.length; i++) {
      const d = calculateDistanceMeters(startCoord[1], startCoord[0], coordinates[i][1], coordinates[i][0]);
      if (d >= radiusMeters) {
        startIndex = i;
        break;
      }
    }

    let endIndex = coordinates.length - 1;
    for (let i = coordinates.length - 1; i >= 0; i--) {
      const d = calculateDistanceMeters(endCoord[1], endCoord[0], coordinates[i][1], coordinates[i][0]);
      if (d >= radiusMeters) {
        endIndex = i;
        break;
      }
    }

    if (startIndex < endIndex && endIndex - startIndex >= 2) {
      return coordinates.slice(startIndex, endIndex + 1);
    }

    // If route is very short, keep original to prevent empty route
    return coordinates;
  }

  /**
   * Share activity via native OS share sheet.
   */
  async shareActivityReplay(session: Partial<HobbySession>): Promise<boolean> {
    try {
      const distKm = session.distance_meters ? (session.distance_meters / 1000).toFixed(2) : '0';
      const durationMins = Math.round((session.duration_seconds || 0) / 60);

      const message = `Check out my ${session.title || 'GPS Activity'} on FORAY! 🏃💨\nDistance: ${distKm} km | Time: ${durationMins} mins\nJoin FORAY to watch my route replay.`;

      await Share.share({
        title: session.title || 'FORAY Activity Replay',
        message,
      });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Inspects native video-encoding pipeline availability and handles replay video export.
   * In the absence of a compiled native video muxer (FFmpeg/MediaCodec) or external cloud worker,
   * accurately reports 'dependency_required' without fabricating fake video files.
   */
  async checkVideoExportCapability(): Promise<{ isAvailable: boolean; reason: string }> {
    // Check if an external rendering worker or native video muxer is registered
    const hasNativeMuxer = false; // No FFmpeg / MediaCodec native module installed in current dependencies
    if (!hasNativeMuxer) {
      return {
        isAvailable: false,
        reason: 'Native MP4 video encoding requires an on-device FFmpeg/MediaCodec native module or dedicated cloud rendering worker.',
      };
    }
    return { isAvailable: true, reason: 'Native video encoding available' };
  }
}

export const routeReplayService = new RouteReplayService();
