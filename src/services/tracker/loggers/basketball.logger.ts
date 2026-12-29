// src/services/tracker/loggers/basketball.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface BasketballMetrics {
  gameMode: 'full_court_5v5' | 'half_court_3v3' | 'shootaround';
  durationMinutes: number;
  points: number;
  rebounds: number;
  assists: number;
  steals?: number;
  blocks?: number;
  threePointersMade?: number;
  result: 'won' | 'lost' | 'practice';
  courtName?: string;
  notes?: string;
  tags?: string[];
}

export const basketballLogger: ActivityLoggerDefinition<BasketballMetrics> = {
  id: 'basketball',
  name: 'Basketball',
  category: 'sports',
  icon: 'basketball',
  coverImage: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track pickup runs, points, rebounds, assists, and 3-pointers',
  trackingSummary: 'Track points, rebounds, assists',
  supportedModes: ['match', 'timer', 'manual'],
  recommendedMode: 'match',
  defaultValues: {
    gameMode: 'full_court_5v5',
    durationMinutes: 50,
    points: 16,
    rebounds: 7,
    assists: 4,
    steals: 2,
    blocks: 1,
    threePointersMade: 3,
    result: 'won',
    courtName: 'EMS Ground Court 2',
    notes: 'Hot shooting from the wing. Good defensive transition.',
    tags: ['Full Court 5v5', 'Pickup'],
  },
  calculateMetrics: (input) => {
    const efficiency =
      (input.points || 0) +
      (input.rebounds || 0) +
      (input.assists || 0) +
      (input.steals || 0) +
      (input.blocks || 0);
    const calories = Math.round((input.durationMinutes || 50) * 8.8);
    return {
      game_mode: input.gameMode,
      duration_seconds: (input.durationMinutes || 0) * 60,
      points: input.points || 0,
      rebounds: input.rebounds || 0,
      assists: input.assists || 0,
      steals: input.steals || 0,
      blocks: input.blocks || 0,
      three_pointers_made: input.threePointersMade || 0,
      efficiency_rating: efficiency,
      result: input.result,
      court_name: input.courtName,
      calories,
    };
  },
  validate: (input) => {
    if (!input.durationMinutes || input.durationMinutes <= 0) {
      return { isValid: false, error: 'Please enter court time in minutes' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const pts = session.metrics_payload?.points ?? 0;
    const reb = session.metrics_payload?.rebounds ?? 0;
    const ast = session.metrics_payload?.assists ?? 0;
    return {
      primaryMetric: `${pts} PTS`,
      primaryLabel: 'Points',
      secondaryMetric: `${reb} REB, ${ast} AST`,
      secondaryLabel: 'Rebounds / Assists',
      tertiaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      tertiaryLabel: 'Court Time',
      detailBadge: 'BASKETBALL',
    };
  },
  getPersonalRecords: (sessions) => {
    let mostPoints = 0;
    let most3PM = 0;
    sessions.forEach((s) => {
      const p = s.metrics_payload?.points || 0;
      const th = s.metrics_payload?.three_pointers_made || 0;
      if (p > mostPoints) mostPoints = p;
      if (th > most3PM) most3PM = th;
    });
    return [
      { id: 'most_points', label: 'Single Game Points High', value: `${mostPoints} pts` },
      { id: 'most_3pm', label: 'Most 3-Pointers Made', value: `${most3PM} 3PM` },
    ];
  },
};

