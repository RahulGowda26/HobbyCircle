// scripts/test-gps-math.mjs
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
  downsampleRoutePoints,
  computeRouteSummary,
} from '../src/services/tracker/gps-math.ts';

test('calculateDistanceMeters: known coordinates', () => {
  const dist = calculateDistanceMeters(12.9763, 77.5929, 12.9507, 77.5848);
  assert.ok(dist > 2800 && dist < 3100, `Expected ~2950m, got ${dist}`);
  assert.equal(calculateDistanceMeters(12.9763, 77.5929, 12.9763, 77.5929), 0);
});

test('formatDuration: formats HH:MM:SS and MM:SS correctly', () => {
  assert.equal(formatDuration(45), '00:45');
  assert.equal(formatDuration(125), '02:05');
  assert.equal(formatDuration(3665), '01:01:05');
});

test('calculateAvgPaceSecondsPerKm & formatPace', () => {
  const paceSec = calculateAvgPaceSecondsPerKm(1500, 5000); // 5km in 25 mins = 300s/km = 5:00/km
  assert.equal(paceSec, 300);
  assert.equal(formatPace(paceSec), '5:00');
  assert.equal(formatPace(calculateAvgPaceSecondsPerKm(60, 5)), '--:--');
});

test('calculateSpeedKmh for cycling', () => {
  const speed = calculateSpeedKmh(10000, 1800); // 10km in 30 mins = 20 km/h
  assert.equal(speed, 20);
  assert.equal(formatSpeedKmh(speed), '20.0');
});

test('estimateCalories for different activity types', () => {
  const runCalories = estimateCalories('run', 1800, 4000);
  const walkCalories = estimateCalories('walk', 1800, 2000);
  assert.ok(runCalories > walkCalories, 'Running should burn more than walking');
  assert.ok(runCalories > 200, 'Running 30 mins should burn > 200 kcal');
  assert.ok(walkCalories > 80, 'Walking 30 mins should burn > 80 kcal');
});

test('isValidGpsSample: filters noise, bad accuracy, and impossible spikes', () => {
  const now = Date.now();
  const p1 = {
    latitude: 12.9763,
    longitude: 77.5929,
    accuracy: 5,
    altitude: 900,
    timestamp: now,
  };

  assert.equal(isValidGpsSample(p1, null, 'run').valid, true);

  const badAcc = { ...p1, accuracy: 35, timestamp: now + 1000 };
  assert.equal(isValidGpsSample(badAcc, p1, 'run').valid, false);

  const normalMove = {
    latitude: 12.9764,
    longitude: 77.5930,
    accuracy: 6,
    altitude: 900,
    timestamp: now + 3000,
  };
  assert.equal(isValidGpsSample(normalMove, p1, 'run').valid, true);

  const teleport = {
    latitude: 13.05,
    longitude: 77.7,
    accuracy: 5,
    altitude: 900,
    timestamp: now + 1000,
  };
  assert.equal(isValidGpsSample(teleport, p1, 'run').valid, false);
});

test('computeRouteSummary downsamples long tracks safely', () => {
  const baseTime = Date.now();
  const points = [];
  for (let i = 0; i < 200; i++) {
    points.push({
      latitude: 12.9763 + i * 0.0001,
      longitude: 77.5929 + i * 0.0001,
      accuracy: 5,
      altitude: 900 + i * 0.2,
      timestamp: baseTime + i * 1000,
    });
  }

  const summary = computeRouteSummary(points, 80);
  assert.ok(summary.coordinates.length <= 80, `Expected <= 80 points, got ${summary.coordinates.length}`);
  assert.deepEqual(summary.startPoint, [points[0].longitude, points[0].latitude]);
  assert.deepEqual(summary.endPoint, [
    points[points.length - 1].longitude,
    points[points.length - 1].latitude,
  ]);
});
