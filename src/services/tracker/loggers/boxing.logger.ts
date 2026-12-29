// src/services/tracker/loggers/boxing.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface BoxingMetrics {
  discipline: 'boxing' | 'muay_thai' | 'bjj' | 'mma' | 'kickboxing';
  roundsCompleted: number;
  roundDurationMinutes: number; // e.g. 3
  sessionType: 'sparring' | 'heavy_bag' | 'pads' | 'drills';
  intensityRpe?: number; // 1 to 10
  combosNotes?: string;
  notes?: string;
  tags?: string[];
}

export const boxingLogger: ActivityLoggerDefinition<BoxingMetrics> = {
  id: 'boxing',
  name: 'Boxing / Martial Arts',
  category: 'sports',
  icon: 'shield-outline',
  coverImage: 'https://images.unsplash.com/photo-1549719386-74dfcbf7dbed?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track boxing rounds, sparring time, pad work, and strike intensity',
  trackingSummary: 'Track rounds, sparring, intensity',
  supportedModes: ['rounds', 'timer', 'manual'],
  recommendedMode: 'rounds',
  defaultValues: {
    discipline: 'boxing',
    roundsCompleted: 6,
    roundDurationMinutes: 3,
    sessionType: 'sparring',
    intensityRpe: 9,
    combosNotes: 'Jab-Cross-Hook-Slip-Right cross combination.',
    notes: 'Good head movement and distance control against southpaw partner.',
    tags: ['Sparring', '6 Rounds'],
  },
  calculateMetrics: (input) => {
    const rounds = input.roundsCompleted || 1;
    const roundMins = input.roundDurationMinutes || 3;
    const activeMins = rounds * roundMins;
    const calories = Math.round(activeMins * 11.2);

    return {
      discipline: input.discipline,
      rounds_completed: rounds,
      round_duration_minutes: roundMins,
      session_type: input.sessionType,
      active_minutes: activeMins,
      duration_seconds: activeMins * 60,
      intensity_rpe: input.intensityRpe,
      combos_notes: input.combosNotes,
      calories,
    };
  },
  validate: (input) => {
    if (!input.roundsCompleted || input.roundsCompleted <= 0) {
      return { isValid: false, error: 'Please enter number of rounds completed' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const rounds = session.metrics_payload?.rounds_completed || 0;
    const rMins = session.metrics_payload?.round_duration_minutes || 3;
    const type = (session.metrics_payload?.session_type || 'Boxing').replace('_', ' ').toUpperCase();
    return {
      primaryMetric: `${rounds} Rounds`,
      primaryLabel: 'Completed',
      secondaryMetric: `${rounds * rMins} min ring time`,
      secondaryLabel: 'Active Work',
      tertiaryMetric: type,
      tertiaryLabel: 'Session Type',
      detailBadge: 'BOXING',
    };
  },
};

