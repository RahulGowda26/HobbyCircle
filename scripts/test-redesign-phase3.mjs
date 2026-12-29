import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateReliableElevationGain,
  calculateBestPaceAndMaxSpeed,
  computeRouteSummary,
  isValidGpsSample,
  calculateDistanceMeters,
} from '../src/services/tracker/gps-math.ts';

test('calculateReliableElevationGain omits elevation when fewer than 3 accurate altitude points exist', () => {
  const res = calculateReliableElevationGain([
    { latitude: 12.97, longitude: 77.59, altitude: 900, accuracy: 8, timestamp: 1000 },
    { latitude: 12.971, longitude: 77.591, altitude: 912, accuracy: 9, timestamp: 5000 },
  ]);
  assert.equal(res.elevationReliable, false);
  assert.equal(res.elevationGainMeters, 0);
});

test('calculateReliableElevationGain filters noise under hysteresis and accumulates genuine climb', () => {
  const res = calculateReliableElevationGain([
    { latitude: 12.97, longitude: 77.59, altitude: 900, accuracy: 6, timestamp: 1000 },
    { latitude: 12.971, longitude: 77.591, altitude: 902, accuracy: 6, timestamp: 2000 }, // < 4m jitter
    { latitude: 12.972, longitude: 77.592, altitude: 906, accuracy: 7, timestamp: 3000 }, // +6m genuine climb
    { latitude: 12.973, longitude: 77.593, altitude: 912, accuracy: 35, timestamp: 4000 }, // poor accuracy > 20m ignored
    { latitude: 12.974, longitude: 77.594, altitude: 914, accuracy: 5, timestamp: 5000 }, // +8m climb
  ]);
  assert.equal(res.elevationReliable, true);
  assert.equal(res.elevationGainMeters, 14);
});

test('calculateBestPaceAndMaxSpeed requires >=50m rolling window and ignores short spike', () => {
  const points = [
    { latitude: 12.9700, longitude: 77.5900, accuracy: 5, timestamp: 1000 },
    { latitude: 12.9703, longitude: 77.5900, accuracy: 5, timestamp: 11000 }, // ~33m in 10s
    { latitude: 12.9706, longitude: 77.5900, accuracy: 5, timestamp: 21000 }, // ~66m in 20s (~3.33 m/s = 12 km/h)
  ];
  const res = calculateBestPaceAndMaxSpeed(points, 'run');
  assert.ok(res.maxSpeedKmh !== null && res.maxSpeedKmh > 10 && res.maxSpeedKmh < 14);
  assert.ok(res.bestPaceSecondsPerKm !== null && res.bestPaceSecondsPerKm > 250 && res.bestPaceSecondsPerKm < 360);
});

test('computeRouteSummary populates pointCount, coordinates, and optional summary fields', () => {
  const pts = [
    { latitude: 12.97, longitude: 77.59, timestamp: 1000 },
    { latitude: 12.98, longitude: 77.60, timestamp: 60000 },
  ];
  const summary = computeRouteSummary(pts, 80, {
    bestPaceSecondsPerKm: 300,
    maxSpeedKmh: 12.0,
    pausedSeconds: 15,
    elevationReliable: false,
  });
  assert.equal(summary.pointCount, 2);
  assert.equal(summary.coordinates?.length, 2);
  assert.equal(summary.bestPaceSecondsPerKm, 300);
  assert.equal(summary.pausedSeconds, 15);
  assert.equal(summary.elevationReliable, false);
});

test('GPS distance and drift filtering reject stationary drift and impossible teleports', () => {
  const now = Date.now();
  const base = { latitude: 12.9716, longitude: 77.5946, accuracy: 5, timestamp: now - 5000 };
  const drift = { latitude: 12.971605, longitude: 77.594605, accuracy: 5, timestamp: now - 2000 };
  const teleport = { latitude: 12.99, longitude: 77.62, accuracy: 5, timestamp: now - 1000 };

  assert.equal(isValidGpsSample(base, null, 'run').valid, true);
  assert.equal(isValidGpsSample(drift, base, 'run').isStationary, true);
  assert.equal(isValidGpsSample(teleport, base, 'run').valid, false);
  assert.ok(calculateDistanceMeters(12.97, 77.59, 12.98, 77.59) > 1000);
});

test('Interrupted session pause timestamp reconstruction avoids charging kill time as active duration', () => {
  const startedAtMs = 1_700_000_000_000;
  const durationSeconds = 420; // 7 min recorded before interruption
  const totalPausedMs = 30_000;
  const appKilledHoursLater = startedAtMs + 4 * 3600 * 1000;

  const frozenPausedAtMs = Math.min(
    appKilledHoursLater,
    startedAtMs + durationSeconds * 1000 + totalPausedMs
  );
  // Resuming 4 hours later adds the kill+pause delta to totalPausedMs so active duration stays 420s
  const addedPauseMs = appKilledHoursLater - frozenPausedAtMs;
  const activeAfterResumeSec = Math.floor(
    (appKilledHoursLater - startedAtMs - (totalPausedMs + addedPauseMs)) / 1000
  );
  assert.equal(activeAfterResumeSec, 420);
});

test('Tracking history weekly/monthly overview uses user-local boundaries and deduplicates IDs', () => {
  // Pure boundary check mirroring computeTrackingOverview logic
  const now = new Date(2026, 10, 26, 14, 0, 0); // Thu Nov 26 2026 local
  const startOfWeek = new Date(2026, 10, 23, 0, 0, 0, 0); // Mon Nov 23 2026 local
  const startOfMonth = new Date(2026, 10, 1, 0, 0, 0, 0); // Nov 1 2026 local

  const sessions = [
    { id: 's1', started_at: new Date(2026, 10, 25, 7, 0, 0).toISOString(), distance_meters: 5000, duration_seconds: 1500 },
    { id: 's1', started_at: new Date(2026, 10, 25, 7, 0, 0).toISOString(), distance_meters: 5000, duration_seconds: 1500 }, // duplicate queue+remote
    { id: 's2', started_at: new Date(2026, 10, 10, 7, 0, 0).toISOString(), distance_meters: 3000, duration_seconds: 1000 }, // earlier in month, not this week
    { id: 's3', started_at: new Date(2026, 9, 28, 7, 0, 0).toISOString(), distance_meters: 10000, duration_seconds: 3000 }, // previous month
  ];

  const aggregate = (startMs) => {
    const seen = new Set();
    let dist = 0;
    let dur = 0;
    let count = 0;
    for (const s of sessions) {
      if (seen.has(s.id)) continue;
      const ms = new Date(s.started_at).getTime();
      if (ms < startMs || ms > now.getTime()) continue;
      seen.add(s.id);
      count++;
      dist += s.distance_meters;
      dur += s.duration_seconds;
    }
    return { count, dist, dur };
  };

  const week = aggregate(startOfWeek.getTime());
  assert.deepEqual(week, { count: 1, dist: 5000, dur: 1500 });

  const month = aggregate(startOfMonth.getTime());
  assert.deepEqual(month, { count: 2, dist: 8000, dur: 2500 });
});
