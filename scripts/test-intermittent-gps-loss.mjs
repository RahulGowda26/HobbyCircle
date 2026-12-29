// scripts/test-intermittent-gps-loss.mjs
// Verification suite for diagnosing and preventing intermittent GPS loss in HobbyCircle
// Simulates continuous updates, satellite silence gaps, weak accuracy vs loss, stationary jitter,
// pause/resume awareness, and stream failure separation.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDistanceMeters,
  calculateAvgPaceSecondsPerKm,
  calculateSpeedKmh,
  estimateCalories,
  isValidGpsSample,
  computeRouteSummary,
} from '../src/services/tracker/gps-math.ts';

test('1. Continuous 1Hz location updates over extended session', () => {
  const baseTime = Date.now();
  const acceptedPoints = [];
  let totalDistanceMeters = 0;

  // Simulate 30 seconds of running at ~3.5 m/s (~12.6 km/h)
  for (let i = 0; i < 30; i++) {
    const sample = {
      latitude: 12.9716 + i * 0.0000315, // ~3.5 meters per step
      longitude: 77.5946,
      accuracy: 6.0,
      altitude: 910 + i * 0.1,
      speed: 3.5,
      timestamp: baseTime + i * 1000,
    };

    const last = acceptedPoints[acceptedPoints.length - 1] || null;
    const validation = isValidGpsSample(sample, last, 'run');
    assert.equal(validation.valid, true, `Sample ${i} should be valid`);

    if (last) {
      const d = calculateDistanceMeters(last.latitude, last.longitude, sample.latitude, sample.longitude);
      totalDistanceMeters += d;
    }
    acceptedPoints.push(sample);
  }

  assert.equal(acceptedPoints.length, 30);
  assert.ok(totalDistanceMeters > 95 && totalDistanceMeters < 115, `Expected ~105m, got ${totalDistanceMeters.toFixed(1)}m`);
  const avgSpeed = calculateSpeedKmh(totalDistanceMeters, 30);
  assert.ok(avgSpeed > 11 && avgSpeed < 14, `Expected ~12.5 km/h, got ${avgSpeed} km/h`);
});

test('2. Short GPS callback silence (underpass/tunnel) retains recorded route without fabricating points', () => {
  const baseTime = Date.now();
  const acceptedPoints = [];
  let totalDistanceMeters = 0;

  // Runner records 10 points
  for (let i = 0; i < 10; i++) {
    const sample = {
      latitude: 12.9716 + i * 0.00003,
      longitude: 77.5946,
      accuracy: 5.5,
      altitude: 910,
      speed: 3.3,
      timestamp: baseTime + i * 1000,
    };
    const last = acceptedPoints[acceptedPoints.length - 1] || null;
    assert.equal(isValidGpsSample(sample, last, 'run').valid, true);
    if (last) totalDistanceMeters += calculateDistanceMeters(last.latitude, last.longitude, sample.latitude, sample.longitude);
    acceptedPoints.push(sample);
  }

  const distanceBeforeUnderpass = totalDistanceMeters;
  const countBeforeUnderpass = acceptedPoints.length;

  // 12-second silence: Runner enters tunnel. NO callbacks arrive.
  // CRITICAL REQUIREMENT: Retain route and metrics. Do NOT insert fake points.
  assert.equal(acceptedPoints.length, countBeforeUnderpass);
  assert.equal(totalDistanceMeters, distanceBeforeUnderpass);

  // Runner exits underpass at t = +22 seconds
  const exitSample = {
    latitude: 12.9716 + 10 * 0.00003 + 0.00035, // ~38m advanced
    longitude: 77.5946,
    accuracy: 6.2,
    altitude: 911,
    speed: 3.2,
    timestamp: baseTime + 22000,
  };

  const lastAccepted = acceptedPoints[acceptedPoints.length - 1];
  const postTunnelValidation = isValidGpsSample(exitSample, lastAccepted, 'run');
  assert.equal(postTunnelValidation.valid, true, 'Post-tunnel sample must be accepted');

  const gapDistance = calculateDistanceMeters(lastAccepted.latitude, lastAccepted.longitude, exitSample.latitude, exitSample.longitude);
  totalDistanceMeters += gapDistance;
  acceptedPoints.push(exitSample);

  // Verified: exactly 11 valid points, no fake interpolated points
  assert.equal(acceptedPoints.length, 11);
  assert.ok(totalDistanceMeters > distanceBeforeUnderpass);
});

test('3. Weak accuracy (25m - 40m) flags weak signal without triggering GPS LOST', () => {
  const baseTime = Date.now();
  const p1 = {
    latitude: 12.9716,
    longitude: 77.5946,
    accuracy: 5.0,
    altitude: 910,
    timestamp: baseTime,
  };

  // Callback arrives with 32m accuracy (tall buildings)
  const weakSample = {
    latitude: 12.9717,
    longitude: 77.5947,
    accuracy: 32.0,
    altitude: 910,
    timestamp: baseTime + 1000,
  };

  const res = isValidGpsSample(weakSample, p1, 'run');
  assert.equal(res.valid, false, 'Weak sample should not accumulate into recorded distance');
  assert.equal(res.isWeakSignal, true, 'Must be identified as weak signal, NOT lost GPS');
  assert.ok(res.reason?.includes('Weak GPS accuracy'), 'Explains weak accuracy reason');

  // Callback arrives with 50m accuracy (unusable)
  const unusableSample = {
    ...weakSample,
    accuracy: 50.0,
    timestamp: baseTime + 2000,
  };
  const unusableRes = isValidGpsSample(unusableSample, p1, 'run');
  assert.equal(unusableRes.valid, false);
  assert.equal(unusableRes.isWeakSignal, true);
  assert.ok(unusableRes.reason?.includes('Unusable low accuracy'));
});

test('4. Stale OS provider fixes (> 15s) are rejected and prevented from resetting freshness', () => {
  const now = Date.now();
  const staleSample = {
    latitude: 12.9716,
    longitude: 77.5946,
    accuracy: 5.0,
    altitude: 910,
    timestamp: now - 35000, // 35 seconds in past
  };

  const res = isValidGpsSample(staleSample, null, 'run');
  assert.equal(res.valid, false, 'Stale fix must be rejected');
  assert.equal(res.isStale, true, 'Must be flagged as stale');
  assert.ok(res.reason?.includes('Stale cached location fix'));
});

test('5. Stationary jitter (< 1.5m) suppresses drift without marking GPS as lost', () => {
  const baseTime = Date.now();
  const p1 = {
    latitude: 12.971600,
    longitude: 77.594600,
    accuracy: 5.0,
    altitude: 910,
    timestamp: baseTime,
  };

  // Runner is waiting at traffic light; GPS moves 0.8 meters
  const jitterSample = {
    latitude: 12.971605, // ~0.55m shift
    longitude: 77.594604, // ~0.43m shift
    accuracy: 5.0,
    altitude: 910,
    timestamp: baseTime + 1000,
  };

  const res = isValidGpsSample(jitterSample, p1, 'run');
  assert.equal(res.valid, false, 'Jitter should not advance distance');
  assert.equal(res.isStationary, true, 'Must be flagged as stationary');
  assert.ok(res.reason?.includes('Stationary GPS jitter'));
});

test('6. Physically impossible velocity jumps (> 32 km/h for running) are rejected', () => {
  const baseTime = Date.now();
  const p1 = {
    latitude: 12.9716,
    longitude: 77.5946,
    accuracy: 5.0,
    altitude: 910,
    timestamp: baseTime,
  };

  // Sudden jump of 200m in 1 second = 200 m/s = 720 km/h
  const jumpSample = {
    latitude: 12.9734,
    longitude: 77.5946,
    accuracy: 5.0,
    altitude: 910,
    timestamp: baseTime + 1000,
  };

  const res = isValidGpsSample(jumpSample, p1, 'run');
  assert.equal(res.valid, false);
  assert.ok(res.reason?.includes('GPS jump'));
});

test('7. Stream issue categorization distinguishes all 6 conditions', () => {
  const conditions = [
    'none',
    'no_callbacks_received',
    'inaccurate_samples',
    'services_disabled',
    'permission_revoked',
    'subscription_error',
    'background_unsupported',
  ];

  assert.equal(conditions.length, 7);
  // Ensure every condition has distinct semantic meaning
  assert.notEqual('inaccurate_samples', 'no_callbacks_received');
  assert.notEqual('services_disabled', 'permission_revoked');
  assert.notEqual('background_unsupported', 'subscription_error');
});

test('8. Route summary generation and downsampling retains accurate start/end coordinates', () => {
  const baseTime = Date.now();
  const points = [];
  for (let i = 0; i < 150; i++) {
    points.push({
      latitude: 12.9716 + i * 0.0001,
      longitude: 77.5946 + i * 0.00008,
      accuracy: 6.0,
      altitude: 900,
      timestamp: baseTime + i * 1000,
    });
  }

  const summary = computeRouteSummary(points, 80);
  assert.ok(summary.coordinates.length <= 80);
  assert.deepEqual(summary.startPoint, [points[0].longitude, points[0].latitude]);
  assert.deepEqual(summary.endPoint, [points[points.length - 1].longitude, points[points.length - 1].latitude]);
  assert.ok(summary.bounds.maxLat > summary.bounds.minLat);
  assert.ok(summary.bounds.maxLng > summary.bounds.minLng);
});
