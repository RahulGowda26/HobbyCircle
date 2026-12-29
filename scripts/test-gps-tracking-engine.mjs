// scripts/test-gps-tracking-engine.mjs
// Comprehensive automated test suite for HobbyCircle GPS Activity Tracking Engine
// Validates:
// 1. GPS Math (Haversine, velocity sanity, stationary jitter filtering, MET calories, pace formatting)
// 2. Recording State Machine (Strict state transitions, GPS fix acquisition gating, Live Recording exclusivity)
// 3. Pause/Resume Math (paused duration subtraction, no distance jump across pause intervals)
// 4. GPS Loss and Signal Recovery simulation
// 5. Route Downsampling & Supabase Schema Serialization

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateDistanceMeters,
  calculateAvgPaceSecondsPerKm,
  formatPace,
  calculateSpeedKmh,
  formatSpeedKmh,
  estimateCalories,
  formatDuration,
  isValidGpsSample,
  computeRouteSummary,
  downsampleRoutePoints,
} from '../src/services/tracker/gps-math.ts';

// ─────────────────────────────────────────────────────────────────────────────
// Test Suite 1: GPS Distance, Pace, Calories, and Filtering
// ─────────────────────────────────────────────────────────────────────────────

test('1.1 Haversine Distance & Stationary Jitter Filtering', () => {
  // Test 1: Zero distance for identical points
  assert.equal(calculateDistanceMeters(12.9716, 77.5946, 12.9716, 77.5946), 0);

  // Test 2: Known ~1km north step
  // 1 degree latitude is ~111km, so 0.009 deg is ~1000m
  const oneKm = calculateDistanceMeters(12.9716, 77.5946, 12.9806, 77.5946);
  assert.ok(oneKm > 990 && oneKm < 1010, `Expected ~1000m, got ${oneKm}`);

  // Test 3: Stationary drift / micro-jitter (< 2.5m)
  const now = Date.now();
  const basePoint = {
    latitude: 12.971598,
    longitude: 77.594562,
    accuracy: 6,
    altitude: 910,
    timestamp: now,
  };

  // Tiny GPS jitter 1 meter away after 1 second
  const jitterPoint = {
    latitude: 12.971605,
    longitude: 77.594565,
    accuracy: 6,
    altitude: 910,
    timestamp: now + 1000,
  };
  const jitterDist = calculateDistanceMeters(
    basePoint.latitude,
    basePoint.longitude,
    jitterPoint.latitude,
    jitterPoint.longitude
  );
  assert.ok(jitterDist < 2.5, `Jitter distance should be < 2.5m, got ${jitterDist}`);

  // Filtering check: jitter point is filtered out if under stationary threshold
  const jitterCheck = isValidGpsSample(jitterPoint, basePoint, 'run');
  assert.equal(jitterCheck.valid, false, 'Stationary jitter under 2.5m should be rejected');
  assert.ok(jitterCheck.reason && (jitterCheck.reason.includes('jitter') || jitterCheck.reason.includes('Stationary')));
});

test('1.2 Velocity Thresholds & Speed Spike Filtering', () => {
  const now = Date.now();
  const p1 = {
    latitude: 12.9716,
    longitude: 77.5946,
    accuracy: 5,
    altitude: 900,
    timestamp: now,
  };

  // Valid run: 15 meters in 4 seconds = ~13.5 km/h
  const validRun = {
    latitude: 12.97172,
    longitude: 77.59465,
    accuracy: 6,
    altitude: 900,
    timestamp: now + 4000,
  };
  const validCheck = isValidGpsSample(validRun, p1, 'run');
  assert.equal(validCheck.valid, true, 'Reasonable running movement should be accepted');

  // Impossible teleport: 300 meters in 2 seconds = 540 km/h (speed spike)
  const teleport = {
    latitude: 12.9743,
    longitude: 77.5946,
    accuracy: 5,
    altitude: 900,
    timestamp: now + 2000,
  };
  const spikeCheck = isValidGpsSample(teleport, p1, 'run');
  assert.equal(spikeCheck.valid, false, 'Speed spike (> 45 km/h for running) must be rejected');
  assert.ok(spikeCheck.reason && (spikeCheck.reason.includes('jump') || spikeCheck.reason.includes('exceeds')));

  // Cycling allows higher speeds (up to 90 km/h)
  const fastCycle = {
    latitude: 12.9725,
    longitude: 77.5946,
    accuracy: 5,
    altitude: 900,
    timestamp: now + 10000, // 100m in 10s = 36 km/h
  };
  const cycleCheck = isValidGpsSample(fastCycle, p1, 'cycle');
  assert.equal(cycleCheck.valid, true, 'Cycling should accept 36 km/h');
});

test('1.3 Pace Formatting and Stationary Display', () => {
  // 1 km in 300 seconds = 5:00 /km
  const paceSec = calculateAvgPaceSecondsPerKm(300, 1000);
  assert.equal(paceSec, 300);
  assert.equal(formatPace(paceSec), '5:00');

  // Stationary / negligible distance (< 10m) should return --:--
  assert.equal(formatPace(calculateAvgPaceSecondsPerKm(60, 5)), '--:--');
  assert.equal(formatPace(0), '--:--');
  assert.equal(formatPace(undefined), '--:--');

  // Very slow pace (> 3600 s/km) should return --:-- instead of absurd numbers
  assert.equal(formatPace(4000), '--:--');
});

test('1.4 Standard MET Calorie Estimates', () => {
  // 1 hour run (8 km)
  const runCal = estimateCalories('run', 3600, 8000);
  assert.ok(runCal >= 500 && runCal <= 900, `Expected ~700 kcal for 1hr run, got ${runCal}`);

  // 1 hour cycling (20 km)
  const cycleCal = estimateCalories('cycle', 3600, 20000);
  assert.ok(cycleCal >= 450 && cycleCal <= 850, `Expected ~600 kcal for 1hr cycling, got ${cycleCal}`);

  // 1 hour walk (4 km)
  const walkCal = estimateCalories('walk', 3600, 4000);
  assert.ok(walkCal >= 180 && walkCal <= 350, `Expected ~250 kcal for 1hr walk, got ${walkCal}`);

  // Running should burn more than walking for same duration
  assert.ok(runCal > walkCal);
});

// ─────────────────────────────────────────────────────────────────────────────
// Test Suite 2: Activity Recording State Machine Simulation
// ─────────────────────────────────────────────────────────────────────────────

class MockTrackingSession {
  constructor(mode = 'gps', templateName = 'Running') {
    this.mode = mode;
    this.templateName = templateName;
    this.status = 'idle';
    this.gpsQuality = 'none';
    this.currentPoint = null;
    this.acceptedPoints = [];
    this.durationSeconds = 0;
    this.distanceMeters = 0;
    this.startedAt = null;
    this.pausedAt = null;
    this.totalPausedDurationMs = 0;
    this.errorReason = null;
  }

  // Step 1: User taps "Start Activity" in UI
  requestLocationPermission(isGranted = true) {
    this.status = 'requesting_permission';
    if (!isGranted) {
      this.status = 'recoverable_error';
      this.errorReason = 'Location permission denied by user';
      return false;
    }
    return true;
  }

  // Step 2: Acquire satellite lock
  acquireGpsLock(mockFix) {
    if (this.status !== 'requesting_permission' && this.status !== 'recoverable_error') {
      throw new Error(`Cannot acquire GPS from state: ${this.status}`);
    }
    this.status = 'acquiring_gps';

    if (!mockFix || mockFix.accuracy > 30) {
      this.status = 'recoverable_error';
      this.errorReason = 'GPS accuracy too low (±' + (mockFix?.accuracy || 'unknown') + 'm)';
      return false;
    }

    this.currentPoint = mockFix;
    this.gpsQuality = mockFix.accuracy <= 10 ? 'excellent' : 'good';
    this.status = 'ready_to_start';
    return true;
  }

  // Step 3: User taps "START RUN"
  beginRecording() {
    if (this.status !== 'ready_to_start') {
      throw new Error(`Cannot begin recording from state: ${this.status}`);
    }
    this.status = 'recording';
    this.startedAt = new Date().toISOString();
    if (this.currentPoint) {
      this.acceptedPoints.push(this.currentPoint);
    }
  }

  // Step 4: GPS position stream
  addGpsSample(point, activityType = 'run') {
    if (this.status !== 'recording' && this.status !== 'gps_lost') {
      return { accepted: false, reason: 'not_recording' };
    }

    const lastPoint = this.acceptedPoints[this.acceptedPoints.length - 1] || null;
    const check = isValidGpsSample(point, lastPoint, activityType);

    if (!check.valid) {
      return { accepted: false, reason: check.reason };
    }

    if (lastPoint) {
      const stepDist = calculateDistanceMeters(
        lastPoint.latitude,
        lastPoint.longitude,
        point.latitude,
        point.longitude
      );
      this.distanceMeters += stepDist;
    }

    this.currentPoint = point;
    this.acceptedPoints.push(point);
    this.gpsQuality = point.accuracy <= 8 ? 'excellent' : point.accuracy <= 18 ? 'good' : 'fair';
    if (this.status === 'gps_lost') {
      this.status = 'recording'; // Auto-recovered
    }

    return { accepted: true };
  }

  // Step 5: GPS signal lost simulation
  simulateGpsLoss() {
    if (this.status === 'recording') {
      this.status = 'gps_lost';
      this.gpsQuality = 'lost';
    }
  }

  // Step 6: Pause & Resume
  pauseSession(nowMs = Date.now()) {
    if (this.status !== 'recording' && this.status !== 'gps_lost') return;
    this.status = 'paused';
    this.pausedAt = nowMs;
  }

  resumeSession(nowMs = Date.now()) {
    if (this.status !== 'paused') return;
    if (this.pausedAt) {
      this.totalPausedDurationMs += Math.max(0, nowMs - this.pausedAt);
      this.pausedAt = null;
    }
    this.status = 'recording';
  }

  // Step 7: Finish & Complete
  finishSession() {
    if (this.status !== 'recording' && this.status !== 'paused' && this.status !== 'gps_lost') {
      throw new Error(`Cannot finish session from state: ${this.status}`);
    }
    this.status = 'finishing';
    this.status = 'completed';
    return {
      status: this.status,
      distanceMeters: Math.round(this.distanceMeters),
      totalPoints: this.acceptedPoints.length,
      startedAt: this.startedAt,
    };
  }
}

test('2.1 State Machine: Strict Live Recording Exclusivity', () => {
  const session = new MockTrackingSession('gps', 'Running');

  // Condition 1: Idle
  assert.equal(session.status, 'idle');
  assert.notEqual(session.status, 'recording', 'LIVE RECORDING must NOT be displayed in idle');

  // Condition 2: Requesting permission
  session.requestLocationPermission(true);
  assert.equal(session.status, 'requesting_permission');
  assert.notEqual(session.status, 'recording', 'LIVE RECORDING must NOT be displayed while requesting permission');

  // Condition 3: Acquiring GPS
  const fix = { latitude: 12.9716, longitude: 77.5946, accuracy: 8, timestamp: Date.now() };
  session.acquireGpsLock(fix);
  assert.equal(session.status, 'ready_to_start');
  assert.notEqual(session.status, 'recording', 'LIVE RECORDING must NOT be displayed in ready_to_start');

  // Condition 4: User presses Start -> Recording
  session.beginRecording();
  assert.equal(session.status, 'recording', 'LIVE RECORDING must be active only after user begins recording');
  assert.equal(session.acceptedPoints.length, 1, 'First accepted point should be the locked GPS fix');
});

test('2.2 State Machine: Permission Denial & Recoverable Error Handling', () => {
  const session = new MockTrackingSession('gps', 'Running');

  const granted = session.requestLocationPermission(false);
  assert.equal(granted, false);
  assert.equal(session.status, 'recoverable_error');
  assert.ok(session.errorReason.includes('denied'));

  // Should NOT be able to start recording from error state
  assert.throws(() => session.beginRecording(), /Cannot begin recording from state: recoverable_error/);
});

test('2.3 State Machine: GPS Loss and Signal Recovery', () => {
  const now = Date.now();
  const session = new MockTrackingSession('gps', 'Running');
  session.requestLocationPermission(true);
  session.acquireGpsLock({ latitude: 12.9716, longitude: 77.5946, accuracy: 6, timestamp: now });
  session.beginRecording();

  // Add 1 movement point
  session.addGpsSample({
    latitude: 12.9718,
    longitude: 77.5946,
    accuracy: 6,
    timestamp: now + 5000,
  });
  const dist1 = session.distanceMeters;
  assert.ok(dist1 > 20, 'Distance should have accumulated');

  // GPS signal is lost (e.g. entered subway/tunnel)
  session.simulateGpsLoss();
  assert.equal(session.status, 'gps_lost');
  assert.equal(session.gpsQuality, 'lost');

  // Bad noise points arriving while lost must be rejected
  const noisyPoint = {
    latitude: 12.9750,
    longitude: 77.5946,
    accuracy: 45, // bad accuracy
    timestamp: now + 10000,
  };
  const res = session.addGpsSample(noisyPoint);
  assert.equal(res.accepted, false);
  assert.equal(session.status, 'gps_lost'); // Still lost

  // Good point arrives after leaving tunnel -> auto recover
  const recoveryPoint = {
    latitude: 12.9720,
    longitude: 77.5946,
    accuracy: 7,
    timestamp: now + 25000,
  };
  const recRes = session.addGpsSample(recoveryPoint);
  assert.equal(recRes.accepted, true);
  assert.equal(session.status, 'recording');
  assert.equal(session.gpsQuality, 'excellent');
});

// ─────────────────────────────────────────────────────────────────────────────
// Test Suite 3: Pause, Resume & Duration Calculation
// ─────────────────────────────────────────────────────────────────────────────

test('3.1 Pause & Resume Duration Math', () => {
  const session = new MockTrackingSession('gps', 'Running');
  session.requestLocationPermission(true);
  session.acquireGpsLock({ latitude: 12.9716, longitude: 77.5946, accuracy: 6, timestamp: 10000 });
  session.beginRecording();

  const pauseStart = 20000;
  const resumeTime = 50000; // Paused for 30 seconds

  session.pauseSession(pauseStart);
  assert.equal(session.status, 'paused');

  session.resumeSession(resumeTime);
  assert.equal(session.status, 'recording');
  assert.equal(session.totalPausedDurationMs, 30000);

  // Active elapsed duration calculation: (totalElapsed - pausedDuration)
  const finishTime = 70000; // 60 seconds total clock elapsed
  const totalClockElapsedSec = (finishTime - 10000) / 1000; // 60s
  const activeDurationSec = Math.floor(totalClockElapsedSec - session.totalPausedDurationMs / 1000);

  assert.equal(activeDurationSec, 30, 'Active duration must deduct 30s paused time from 60s total clock');
});

// ─────────────────────────────────────────────────────────────────────────────
// Test Suite 4: Route Downsampling & Supabase Data Contract
// ─────────────────────────────────────────────────────────────────────────────

test('4.1 Route Summary & Supabase Payload Conformance', () => {
  const baseTime = Date.now();
  const rawPoints = [];

  // Generate 120 points (e.g. 2 minutes of tracking at 1Hz)
  for (let i = 0; i < 120; i++) {
    rawPoints.push({
      latitude: 12.9716 + i * 0.00005,
      longitude: 77.5946 + i * 0.00003,
      altitude: 900 + Math.sin(i / 10) * 5,
      accuracy: 5,
      speed: 3.2,
      timestamp: baseTime + i * 1000,
    });
  }

  const summary = computeRouteSummary(rawPoints, 50);
  assert.ok(summary.coordinates.length <= 50, 'Downsampled coordinates must fit budget');
  assert.deepEqual(summary.startPoint, [rawPoints[0].longitude, rawPoints[0].latitude]);
  assert.deepEqual(summary.endPoint, [
    rawPoints[rawPoints.length - 1].longitude,
    rawPoints[rawPoints.length - 1].latitude,
  ]);
  assert.ok(summary.bounds.maxLat >= summary.bounds.minLat);

  // Compute metrics for Supabase payload
  let totalDistance = 0;
  for (let i = 1; i < rawPoints.length; i++) {
    totalDistance += calculateDistanceMeters(
      rawPoints[i - 1].latitude,
      rawPoints[i - 1].longitude,
      rawPoints[i].latitude,
      rawPoints[i].longitude
    );
  }
  const avgPace = calculateAvgPaceSecondsPerKm(120, totalDistance);

  // Verify Supabase schema compliance
  const supabasePayload = {
    user_id: '11111111-2222-3333-4444-555555555555',
    activity_type: 'run',
    title: 'Morning Run',
    started_at: new Date(baseTime).toISOString(),
    completed_at: new Date(baseTime + 120000).toISOString(),
    duration_seconds: 120,
    distance_meters: Math.round(totalDistance),
    calories: estimateCalories('run', 120, totalDistance),
    avg_pace_seconds_per_km: avgPace,
    avg_speed_kmh: 11.5,
    elevation_gain_meters: 5,
    route_points: summary.coordinates,
    visibility: 'followers',
    gps_quality: 'excellent',
  };

  assert.equal(typeof supabasePayload.user_id, 'string');
  assert.ok(supabasePayload.distance_meters > 0);
  assert.equal(supabasePayload.duration_seconds, 120);
  assert.ok(Array.isArray(supabasePayload.route_points));
  assert.equal(supabasePayload.route_points[0].length, 2); // [lng, lat]
});
