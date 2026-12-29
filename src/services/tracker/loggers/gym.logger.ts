// src/services/tracker/loggers/gym.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface GymExerciseSet {
  setNumber: number;
  weightKg: number;
  reps: number;
  isWarmup?: boolean;
}

export interface GymExerciseEntry {
  id: string;
  name: string;
  muscleGroup: 'chest' | 'back' | 'legs' | 'shoulders' | 'arms' | 'core';
  sets: GymExerciseSet[];
}

export interface GymMetrics {
  workoutName: string;
  durationMinutes: number;
  exercises: GymExerciseEntry[];
  intensityRpe?: number; // 1 to 10
  notes?: string;
  tags?: string[];
}

export const gymLogger: ActivityLoggerDefinition<GymMetrics> = {
  id: 'gym',
  name: 'Gym / Strength',
  category: 'fitness',
  icon: 'barbell-outline',
  coverImage: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track workout volume, exercises, sets, reps, and 1RM personal records',
  trackingSummary: 'Track sets, reps, weight tonnage',
  supportedModes: ['sets', 'timer', 'manual'],
  recommendedMode: 'sets',
  defaultValues: {
    workoutName: 'Push Day (Chest & Shoulders)',
    durationMinutes: 55,
    exercises: [
      {
        id: 'ex_1',
        name: 'Barbell Bench Press',
        muscleGroup: 'chest',
        sets: [
          { setNumber: 1, weightKg: 60, reps: 12, isWarmup: true },
          { setNumber: 2, weightKg: 80, reps: 8 },
          { setNumber: 3, weightKg: 85, reps: 6 },
          { setNumber: 4, weightKg: 90, reps: 4 },
        ],
      },
      {
        id: 'ex_2',
        name: 'Overhead Dumbbell Press',
        muscleGroup: 'shoulders',
        sets: [
          { setNumber: 1, weightKg: 24, reps: 10 },
          { setNumber: 2, weightKg: 26, reps: 8 },
          { setNumber: 3, weightKg: 28, reps: 6 },
        ],
      },
    ],
    intensityRpe: 8,
    notes: 'Hit a clean 4 reps at 90kg on Bench Press.',
    tags: ['Push Day', 'Chest', 'Hypertrophy'],
  },
  calculateMetrics: (input) => {
    let totalVolumeKg = 0;
    let totalWorkingSets = 0;
    let totalReps = 0;
    let maxWeightLifted = 0;

    (input.exercises || []).forEach((ex) => {
      (ex.sets || []).forEach((s) => {
        totalReps += s.reps || 0;
        const w = s.weightKg || 0;
        if (w > maxWeightLifted) maxWeightLifted = w;
        if (!s.isWarmup) {
          totalWorkingSets++;
          totalVolumeKg += (s.reps || 0) * w;
        }
      });
    });

    const calories = Math.round((input.durationMinutes || 55) * 6.8);

    return {
      workout_name: input.workoutName,
      duration_seconds: (input.durationMinutes || 0) * 60,
      exercises_count: (input.exercises || []).length,
      total_volume_kg: totalVolumeKg,
      total_working_sets: totalWorkingSets,
      total_reps: totalReps,
      max_weight_lifted_kg: maxWeightLifted,
      intensity_rpe: input.intensityRpe,
      exercises_detail: input.exercises,
      calories,
    };
  },
  validate: (input) => {
    if (!input.exercises || input.exercises.length === 0) {
      return { isValid: false, error: 'Please add at least one exercise' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const vol = session.metrics_payload?.total_volume_kg || 0;
    const sets = session.metrics_payload?.total_working_sets || 0;
    const exCount = session.metrics_payload?.exercises_count || 0;
    return {
      primaryMetric: `${vol.toLocaleString()} kg`,
      primaryLabel: 'Total Volume Tonnage',
      secondaryMetric: `${sets} sets (${exCount} ex)`,
      secondaryLabel: 'Workout Sets',
      tertiaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      tertiaryLabel: 'Duration',
      detailBadge: 'STRENGTH',
    };
  },
  getPersonalRecords: (sessions) => {
    let maxVolume = 0;
    let maxWeight = 0;
    sessions.forEach((s) => {
      const v = s.metrics_payload?.total_volume_kg || 0;
      const w = s.metrics_payload?.max_weight_lifted_kg || 0;
      if (v > maxVolume) maxVolume = v;
      if (w > maxWeight) maxWeight = w;
    });
    return [
      { id: 'max_tonnage', label: 'Single Workout Volume PR', value: `${maxVolume.toLocaleString()} kg` },
      { id: 'max_weight', label: 'Heaviest Lift', value: `${maxWeight} kg` },
    ];
  },
};

