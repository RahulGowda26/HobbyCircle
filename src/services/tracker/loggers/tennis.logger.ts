// src/services/tracker/loggers/tennis.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface TennisMetrics {
  sessionMode: 'singles' | 'doubles' | 'drills';
  surface: 'hard' | 'clay' | 'grass' | 'carpet';
  matchResult: 'won' | 'lost' | 'practice';
  opponentName?: string;
  partnerName?: string;
  venueName?: string;
  durationMinutes: number;
  setScores: string; // e.g. "6-4, 3-6, 7-6"
  aces?: number;
  doubleFaults?: number;
  firstServePercentage?: number;
  focusArea?: string; // e.g. "Forehand topspin, Slice serve"
  notes?: string;
  tags?: string[];
}

export const tennisLogger: ActivityLoggerDefinition<TennisMetrics> = {
  id: 'tennis',
  name: 'Tennis',
  category: 'sports',
  icon: 'tennisball-outline',
  coverImage: 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track tennis sets, court surfaces, aces, and serve stats',
  trackingSummary: 'Track sets, games, aces',
  supportedModes: ['match', 'timer', 'manual'],
  recommendedMode: 'match',
  defaultValues: {
    sessionMode: 'singles',
    surface: 'hard',
    matchResult: 'won',
    opponentName: 'Rohan M',
    partnerName: '',
    venueName: 'KSLTA Tennis Stadium',
    durationMinutes: 75,
    setScores: '6-4, 7-5',
    aces: 6,
    doubleFaults: 2,
    firstServePercentage: 64,
    focusArea: 'Crosscourt forehand and first serve',
    notes: 'Strong serve execution under pressure in second set.',
    tags: ['Singles', 'Hard Court'],
  },
  calculateMetrics: (input) => {
    const calories = Math.round((input.durationMinutes || 75) * 8.2);
    return {
      session_mode: input.sessionMode,
      surface: input.surface,
      match_result: input.matchResult,
      opponent_name: input.opponentName,
      partner_name: input.partnerName,
      venue_name: input.venueName,
      duration_seconds: (input.durationMinutes || 0) * 60,
      set_scores: input.setScores,
      aces: input.aces || 0,
      double_faults: input.doubleFaults || 0,
      first_serve_pct: input.firstServePercentage || 0,
      focus_area: input.focusArea,
      calories,
    };
  },
  validate: (input) => {
    if (input.sessionMode !== 'drills' && (!input.setScores || !input.setScores.trim())) {
      return { isValid: false, error: 'Please enter set scores (e.g. 6-4, 7-5)' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const scores = session.metrics_payload?.set_scores || 'Match Completed';
    const res = (session.metrics_payload?.match_result || 'match').toUpperCase();
    const surface = session.metrics_payload?.surface ? `${session.metrics_payload.surface} Court` : 'Court';
    return {
      primaryMetric: res,
      primaryLabel: 'Result',
      secondaryMetric: scores,
      secondaryLabel: 'Set Scores',
      tertiaryMetric: surface,
      tertiaryLabel: 'Surface',
      detailBadge: 'TENNIS',
    };
  },
  getPersonalRecords: (sessions) => {
    let maxAces = 0;
    let wins = 0;
    sessions.forEach((s) => {
      const a = s.metrics_payload?.aces || 0;
      if (a > maxAces) maxAces = a;
      if (s.metrics_payload?.match_result === 'won') wins++;
    });
    return [
      { id: 'max_aces', label: 'Most Aces in a Match', value: `${maxAces}` },
      { id: 'tennis_wins', label: 'Match Victories', value: `${wins}` },
    ];
  },
};

