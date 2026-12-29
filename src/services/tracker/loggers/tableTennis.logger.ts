// src/services/tracker/loggers/tableTennis.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface TableTennisMetrics {
  sessionMode: 'singles' | 'doubles' | 'multiball';
  matchResult: 'won' | 'lost' | 'practice';
  opponentName?: string;
  gameScores: string; // e.g. "11-8, 11-9, 9-11, 11-7"
  durationMinutes: number;
  bladeRubber?: string;
  spinFocus?: string;
  notes?: string;
  tags?: string[];
}

export const tableTennisLogger: ActivityLoggerDefinition<TableTennisMetrics> = {
  id: 'table_tennis',
  name: 'Table Tennis',
  category: 'sports',
  icon: 'disc-outline',
  coverImage: 'https://images.unsplash.com/photo-1534158914592-062992fbe900?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track table tennis rubbers, spin variations, and game scores',
  trackingSummary: 'Track sets to 11, points',
  supportedModes: ['match', 'timer', 'manual'],
  recommendedMode: 'match',
  defaultValues: {
    sessionMode: 'singles',
    matchResult: 'won',
    opponentName: 'Sameer K',
    gameScores: '11-8, 9-11, 11-7, 11-9',
    durationMinutes: 45,
    bladeRubber: 'Butterfly Timo Boll ALC',
    spinFocus: 'Forehand topspin loop and backhand punch',
    notes: 'Good depth on third ball attacks.',
    tags: ['Singles', 'Table Tennis'],
  },
  calculateMetrics: (input) => {
    const calories = Math.round((input.durationMinutes || 45) * 6.5);
    return {
      session_mode: input.sessionMode,
      match_result: input.matchResult,
      opponent_name: input.opponentName,
      game_scores: input.gameScores,
      duration_seconds: (input.durationMinutes || 0) * 60,
      blade_rubber: input.bladeRubber,
      spin_focus: input.spinFocus,
      calories,
    };
  },
  validate: (input) => {
    if (input.sessionMode !== 'multiball' && (!input.gameScores || !input.gameScores.trim())) {
      return { isValid: false, error: 'Please enter game scores (e.g. 11-9, 11-8)' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    return {
      primaryMetric: (session.metrics_payload?.match_result || 'match').toUpperCase(),
      primaryLabel: 'Result',
      secondaryMetric: session.metrics_payload?.game_scores || 'Match Completed',
      secondaryLabel: 'Game Scores',
      tertiaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      tertiaryLabel: 'Table Time',
      detailBadge: 'TABLE TENNIS',
    };
  },
};

