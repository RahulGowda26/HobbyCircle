// src/services/tracker/loggers/climbing.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface ClimbingMetrics {
  discipline: 'bouldering' | 'top_rope' | 'lead';
  locationType: 'indoor_gym' | 'outdoor_crag';
  highestGrade: string; // e.g. "V5" or "5.11b"
  attemptsCount: number;
  sendsCount: number;
  flashesCount?: number;
  wallAngle?: 'overhang' | 'slab' | 'roof' | 'vertical';
  cragGymName?: string;
  durationMinutes: number;
  notes?: string;
  tags?: string[];
}

export const climbingLogger: ActivityLoggerDefinition<ClimbingMetrics> = {
  id: 'climbing',
  name: 'Climbing',
  category: 'outdoor',
  icon: 'trending-up-outline',
  coverImage: 'https://images.unsplash.com/photo-1522163182402-834f871fd851?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track bouldering V-grades, sends, flashes, and crag pitches',
  trackingSummary: 'Track grade, sends, flashes',
  supportedModes: ['timer', 'manual'],
  recommendedMode: 'manual',
  defaultValues: {
    discipline: 'bouldering',
    locationType: 'indoor_gym',
    highestGrade: 'V5',
    attemptsCount: 14,
    sendsCount: 8,
    flashesCount: 3,
    wallAngle: 'overhang',
    cragGymName: 'Equilibrium Climbing Station',
    durationMinutes: 90,
    notes: 'Sent the yellow V5 crimp problem on 45-degree wall on 2nd try.',
    tags: ['Bouldering', 'V5 Sent'],
  },
  calculateMetrics: (input) => {
    const attempts = input.attemptsCount || 1;
    const sends = input.sendsCount || 0;
    const sendRate = Math.round((sends / attempts) * 100);
    const calories = Math.round((input.durationMinutes || 90) * 7.2);

    return {
      discipline: input.discipline,
      location_type: input.locationType,
      highest_grade: input.highestGrade,
      attempts_count: attempts,
      sends_count: sends,
      flashes_count: input.flashesCount || 0,
      send_rate_pct: sendRate,
      wall_angle: input.wallAngle,
      crag_gym_name: input.cragGymName,
      duration_seconds: (input.durationMinutes || 0) * 60,
      calories,
    };
  },
  validate: (input) => {
    if (!input.highestGrade || !input.highestGrade.trim()) {
      return { isValid: false, error: 'Please enter highest grade attempted/sent (e.g. V5)' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const grade = session.metrics_payload?.highest_grade || 'V-Grade';
    const sends = session.metrics_payload?.sends_count ?? 0;
    const flashes = session.metrics_payload?.flashes_count ?? 0;
    return {
      primaryMetric: `${grade} Sent`,
      primaryLabel: 'Max Grade',
      secondaryMetric: `${sends} Sends (${flashes}⚡)`,
      secondaryLabel: 'Sends / Flashes',
      tertiaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      tertiaryLabel: 'Session Time',
      detailBadge: 'CLIMBING',
    };
  },
  getPersonalRecords: (sessions) => {
    let topGrade = 'V0';
    sessions.forEach((s) => {
      const g = s.metrics_payload?.highest_grade;
      if (g && g > topGrade) topGrade = g;
    });
    return [
      { id: 'max_grade', label: 'Hardest Grade Sent', value: topGrade },
    ];
  },
};

