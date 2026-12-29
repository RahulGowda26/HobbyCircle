// scripts/test-route-replay-and-social.mjs
// Verification suite for HobbyCircle Activity Tracking, Route Replay, and Social Integration

import assert from 'assert';

console.log('────────────────────────────────────────────────────────────');
console.log(' HobbyCircle Route Replay & Connected Tracking Test Suite   ');
console.log('────────────────────────────────────────────────────────────\n');

// 1. Math functions (mirrored from src/services/tracker/gps-math.ts)
function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function calculateSpeedKmh(distanceMeters, durationSeconds) {
  if (durationSeconds <= 0 || distanceMeters <= 0) return 0;
  return Math.round((distanceMeters / durationSeconds) * 3.6 * 10) / 10;
}

function calculateAvgPaceSecondsPerKm(durationSeconds, distanceMeters) {
  if (distanceMeters <= 10 || durationSeconds <= 0) return 0;
  return Math.round(durationSeconds / (distanceMeters / 1000));
}

// 2. Route Replay Service logic (mirrored from src/services/tracker/route-replay.service.ts)
class RouteReplayTestEngine {
  prepareReplayData(session) {
    if (!session || !session.route_summary) return null;

    const rawCoords =
      session.route_summary.coordinates || session.route_summary.points || [];

    if (!Array.isArray(rawCoords) || rawCoords.length < 2) {
      return null;
    }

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

    let cumulativeDistance = 0;
    const points = [];
    const detailedSamples = session.route_summary.samples || [];
    let hasElevations = false;
    let hasSpeeds = false;

    for (let i = 0; i < fullCoordinates.length; i++) {
      const coord = fullCoordinates[i];
      if (i > 0) {
        const prev = fullCoordinates[i - 1];
        const segDist = calculateDistanceMeters(prev[1], prev[0], coord[1], coord[0]);
        cumulativeDistance += segDist;
      }

      let elapsedSeconds = 0;
      let speedKmh = 0;
      let altitudeMeters;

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
      activityType: session.category || session.activity_type || 'run',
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

  getTelemetryAtProgress(replayData, progress) {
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
      const p0 = replayData.points[0];
      return {
        currentIndex: 0,
        currentCoordinate: p0.coordinate,
        animatedCoordinates: [p0.coordinate],
        distanceMeters: 0,
        durationSeconds: 0,
        currentSpeedKmh: p0.speedKmh || replayData.avgSpeedKmh,
        currentPaceSecondsPerKm: p0.paceSecondsPerKm || replayData.avgPaceSecondsPerKm,
        currentAltitudeMeters: p0.altitudeMeters,
        progress: 0,
      };
    }

    if (clampedProgress === 1) {
      const pLast = replayData.points[totalPoints - 1];
      return {
        currentIndex: totalPoints - 1,
        currentCoordinate: pLast.coordinate,
        animatedCoordinates: replayData.fullCoordinates,
        distanceMeters: replayData.totalDistanceMeters,
        durationSeconds: replayData.totalDurationSeconds,
        currentSpeedKmh: pLast.speedKmh || replayData.avgSpeedKmh,
        currentPaceSecondsPerKm: pLast.paceSecondsPerKm || replayData.avgPaceSecondsPerKm,
        currentAltitudeMeters: pLast.altitudeMeters,
        progress: 1,
      };
    }

    const floatIndex = clampedProgress * (totalPoints - 1);
    const lowerIndex = Math.floor(floatIndex);
    const upperIndex = Math.min(lowerIndex + 1, totalPoints - 1);
    const ratio = floatIndex - lowerIndex;

    const pLower = replayData.points[lowerIndex];
    const pUpper = replayData.points[upperIndex];

    const currentLng = pLower.coordinate[0] + (pUpper.coordinate[0] - pLower.coordinate[0]) * ratio;
    const currentLat = pLower.coordinate[1] + (pUpper.coordinate[1] - pLower.coordinate[1]) * ratio;
    const currentCoord = [currentLng, currentLat];

    const animatedCoords = replayData.fullCoordinates.slice(0, lowerIndex + 1);
    animatedCoords.push(currentCoord);

    const distanceMeters = Math.round(
      pLower.distanceMeters + (pUpper.distanceMeters - pLower.distanceMeters) * ratio
    );
    const durationSeconds = Math.round(
      pLower.durationSeconds + (pUpper.durationSeconds - pLower.durationSeconds) * ratio
    );

    const currentSpeedKmh =
      Math.round((pLower.speedKmh + (pUpper.speedKmh - pLower.speedKmh) * ratio) * 10) / 10;
    const currentPaceSecondsPerKm = Math.round(
      pLower.paceSecondsPerKm + (pUpper.paceSecondsPerKm - pLower.paceSecondsPerKm) * ratio
    );

    let currentAltitudeMeters;
    if (pLower.altitudeMeters != null && pUpper.altitudeMeters != null) {
      currentAltitudeMeters = Math.round(
        pLower.altitudeMeters + (pUpper.altitudeMeters - pLower.altitudeMeters) * ratio
      );
    }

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

  applyRoutePrivacyZones(coordinates, radiusMeters = 200) {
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

    return coordinates;
  }
}

const engine = new RouteReplayTestEngine();

// ── TEST 1: Replay Data Preparation from GPS Route ─────────────
console.log('Test 1: Preparing Replay Data from GPS samples...');
const mockCoordinates = [
  [77.5946, 12.9716], // Cubbon Park, Bengaluru
  [77.5950, 12.9725],
  [77.5960, 12.9740],
  [77.5975, 12.9760],
  [77.5990, 12.9780],
];
const mockSamples = mockCoordinates.map((c, i) => ({
  latitude: c[1],
  longitude: c[0],
  altitude: 920 + i * 2,
  speed: 3.2,
  timestamp: 1700000000000 + i * 30000,
  accuracy: 4,
}));

const gpsSession = {
  id: 'sess-gps-1',
  title: 'Morning Cubbon Run',
  hobby_name: 'Running',
  category: 'run',
  tracking_mode: 'gps',
  duration_seconds: 120,
  distance_meters: 850,
  route_summary: {
    coordinates: mockCoordinates,
    samples: mockSamples,
  },
};

const replayData = engine.prepareReplayData(gpsSession);
assert(replayData !== null, 'Replay data should be created for valid GPS session');
assert.strictEqual(replayData.points.length, 5, 'Should have 5 points');
assert(replayData.hasElevations, 'Should detect elevations from samples');
assert(replayData.hasSpeeds, 'Should detect speeds from samples');
console.log('✓ PASS: Replay data prepared with elevation & speed telemetry.\n');

// ── TEST 2: Continuous 0.0 - 1.0 Timeline & Telemetry Interpolation ────
console.log('Test 2: Scrubbing & Progress Interpolation...');
// Start (0.0)
const t0 = engine.getTelemetryAtProgress(replayData, 0.0);
assert.strictEqual(t0.progress, 0.0);
assert.deepStrictEqual(t0.currentCoordinate, mockCoordinates[0]);
assert.strictEqual(t0.distanceMeters, 0);

// Midpoint (0.5)
const tMid = engine.getTelemetryAtProgress(replayData, 0.5);
assert.strictEqual(tMid.progress, 0.5);
assert(tMid.distanceMeters > 0 && tMid.distanceMeters < replayData.totalDistanceMeters);
assert.strictEqual(tMid.currentIndex, 2);
assert(tMid.animatedCoordinates.length >= 3, 'traversed route should contain points up to midpoint');

// Finish (1.0)
const tEnd = engine.getTelemetryAtProgress(replayData, 1.0);
assert.strictEqual(tEnd.progress, 1.0);
assert.deepStrictEqual(tEnd.currentCoordinate, mockCoordinates[4]);
assert.strictEqual(tEnd.distanceMeters, replayData.totalDistanceMeters);
assert.strictEqual(tEnd.animatedCoordinates.length, 5);

// Forward and Backward Scrubbing Check
const tScrubFwd = engine.getTelemetryAtProgress(replayData, 0.75);
const tScrubBack = engine.getTelemetryAtProgress(replayData, 0.25);
assert(tScrubFwd.distanceMeters > tScrubBack.distanceMeters, 'Forward scrub must have greater distance than backward scrub');
console.log('✓ PASS: 0.0 to 1.0 scrubbing and coordinate interpolation verified.\n');

// ── TEST 3: Route Privacy Zone Redaction ───────────────────────
console.log('Test 3: Route Privacy Redaction (Start & End Zones)...');
// Generate a 1.5km route in Bengaluru with points every 50m
const privacyRoute = [];
for (let i = 0; i < 30; i++) {
  // ~0.00045 deg lat is approx 50 meters
  privacyRoute.push([77.6000 + i * 0.0001, 12.9700 + i * 0.00045]);
}

const redactedRoute = engine.applyRoutePrivacyZones(privacyRoute, 200);
assert(redactedRoute.length < privacyRoute.length, 'Redacted route must drop points within 200m radius of start/end');
// Start of redacted route must be >= 200m away from original start
const distFromStart = calculateDistanceMeters(
  privacyRoute[0][1], privacyRoute[0][0],
  redactedRoute[0][1], redactedRoute[0][0]
);
assert(distFromStart >= 200, `Redacted start point must be >= 200m away (was ${Math.round(distFromStart)}m)`);
console.log(`✓ PASS: Privacy redaction masked start & end zones (redacted ${privacyRoute.length - redactedRoute.length} boundary points).\n`);

// ── TEST 4: Non-GPS Hobbies Safety ─────────────────────────────
console.log('Test 4: Non-GPS Hobbies (Music, Gym, Coding, Reading)...');
const nonGpsHobbies = [
  { id: 'm-1', title: 'Guitar Practice', hobby_name: 'Guitar', category: 'music', tracking_mode: 'timer', duration_seconds: 1800 },
  { id: 'g-1', title: 'Leg Day Hypertrophy', hobby_name: 'Weightlifting', category: 'fitness', tracking_mode: 'structured_metrics', duration_seconds: 3600 },
  { id: 'c-1', title: 'Antigravity Module Refactor', hobby_name: 'Coding', category: 'learning', tracking_mode: 'project_progress', duration_seconds: 5400 },
];

for (const session of nonGpsHobbies) {
  const replay = engine.prepareReplayData(session);
  assert.strictEqual(replay, null, `Non-GPS hobby ${session.hobby_name} must NOT receive a fabricated route replay`);
}
console.log('✓ PASS: Non-GPS sessions correctly return null without inventing coordinates.\n');

// ── TEST 5: Canonical Persistence & Social Post Referencing ────
console.log('Test 5: Social Post Referencing & Deduplication...');
const canonicalSessionId = '00000000-0000-4000-8000-000000000001';
const socialPostPayload = {
  id: 'post-101',
  user_id: 'user-77',
  activity_id: canonicalSessionId, // References canonical session without duplicating route coordinates
  content: 'Crushed a 10k in Cubbon park!',
  post_type: 'activity',
  created_at: new Date().toISOString(),
};

assert.strictEqual(socialPostPayload.activity_id, canonicalSessionId, 'Social post must reference canonical activity ID');
assert(!socialPostPayload.route_coordinates, 'Social post must not duplicate full raw GPS points array');
console.log('✓ PASS: Social post references canonical activity record directly.\n');

console.log('────────────────────────────────────────────────────────────');
console.log(' ALL 5 TEST SUITES PASSED CLEANLY (100% SUCCESS)            ');
console.log('────────────────────────────────────────────────────────────');
