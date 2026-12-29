// src/services/tracker/loggers/volleyball.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface VolleyballMetrics {
  format: 'indoor_6v6' | 'beach_2v2' | 'casual';
  durationMinutes: number;
  result: 'won' | 'lost' | 'practice';
  setsScore: string; // e.g. "25-22, 21-25, 15-13"
  position?: 'setter' | 'outside_hitter' | 'libero' | 'middle_blocker' | 'opposite';
  kills?: number;
  blocks?: number;
  aces?: number;
  notes?: string;
  tags?: string[];
}

export const volleyballLogger: ActivityLoggerDefinition<VolleyballMetrics> = {
  id: 'volleyball',
  name: 'Volleyball',
  category: 'sports',
  icon: 'radio-button-on-outline',
  coverImage: 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track volleyball sets, spikes, blocks, and beach matches',
  trackingSummary: 'Track sets to 25, spikes, blocks',
  supportedModes: ['match', 'timer', 'manual'],
  recommendedMode: 'match',
  defaultValues: {
    format: 'indoor_6v6',
    durationMinutes: 65,
    result: 'won',
    setsScore: '25-21, 25-19',
    position: 'outside_hitter',
    kills: 9,
    blocks: 3,
    aces: 2,
    notes: 'Great setting rhythm and strong crosscourt spikes.',
    tags: ['Indoor 6v6', 'Match'],
  },
  calculateMetrics: (input) => {
    const totalPoints = (input.kills || 0) + (input.blocks || 0) + (input.aces || 0);
    const calories = Math.round((input.durationMinutes || 65) * 7.5);
    return {
      format: input.format,
      duration_seconds: (input.durationMinutes || 0) * 60,
      result: input.result,
      sets_score: input.setsScore,
      position: input.position,
      kills: input.kills || 0,
      blocks: input.blocks || 0,
      aces: input.aces || 0,
      total_points_contributed: totalPoints,
      calories,
    };
  },
  validate: (input) => {
    if (!input.durationMinutes || input.durationMinutes <= 0) {
      return { isValid: false, error: 'Please enter match duration in minutes' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const kills = session.metrics_payload?.kills ?? 0;
    const blocks = session.metrics_payload?.blocks ?? 0;
    const score = session.metrics_payload?.sets_score || 'Completed';
    return {
      primaryMetric: `${kills} Kills, ${blocks} Blk`,
      primaryLabel: 'Attack & Defense',
      secondaryMetric: score,
      secondaryLabel: 'Set Scores',
      tertiaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      tertiaryLabel: 'Court Time',
      detailBadge: 'VOLLEYBALL',
    };
  },
};

