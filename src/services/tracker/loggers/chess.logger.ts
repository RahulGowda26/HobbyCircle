// src/services/tracker/loggers/chess.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface ChessMetrics {
  timeControl: 'bullet_1m' | 'blitz_3m' | 'rapid_10m' | 'classical_30m' | 'puzzle_rush';
  result: 'won' | 'lost' | 'draw' | 'puzzles';
  opponentName?: string;
  opponentRating?: number;
  playerRating?: number;
  openingPlayed?: string; // e.g. "Sicilian Defense: Najdorf"
  winMethod?: 'checkmate' | 'resignation' | 'timeout' | 'draw_agreement';
  accuracyPct?: number;
  movesCount?: number;
  notes?: string;
  tags?: string[];
}

export const chessLogger: ActivityLoggerDefinition<ChessMetrics> = {
  id: 'chess',
  name: 'Chess',
  category: 'learning',
  icon: 'grid-outline',
  coverImage: 'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track chess rating changes, openings, accuracy, and tactical victories',
  trackingSummary: 'Track opening, rating, accuracy %',
  supportedModes: ['match', 'timer', 'manual'],
  recommendedMode: 'match',
  defaultValues: {
    timeControl: 'rapid_10m',
    result: 'won',
    opponentName: 'Alexander_92',
    opponentRating: 1680,
    playerRating: 1695,
    openingPlayed: 'Queen’s Gambit Declined',
    winMethod: 'resignation',
    accuracyPct: 88,
    movesCount: 36,
    notes: 'Tactical knight sacrifice on e6 forced queen infiltration and resignation.',
    tags: ['Rapid 10+0', 'Queens Gambit'],
  },
  calculateMetrics: (input) => {
    return {
      time_control: input.timeControl,
      result: input.result,
      opponent_name: input.opponentName,
      opponent_rating: input.opponentRating,
      player_rating: input.playerRating,
      opening_played: input.openingPlayed,
      win_method: input.winMethod,
      accuracy_pct: input.accuracyPct,
      moves_count: input.movesCount,
      duration_seconds: input.timeControl === 'blitz_3m' ? 360 : input.timeControl === 'bullet_1m' ? 120 : 1200,
    };
  },
  validate: (input) => {
    if (!input.result) {
      return { isValid: false, error: 'Please specify the game result' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const res = (session.metrics_payload?.result || 'game').toUpperCase();
    const opening = session.metrics_payload?.opening_played || 'Chess Game';
    const acc = session.metrics_payload?.accuracy_pct ? `${session.metrics_payload.accuracy_pct}% Acc` : '';
    const rating = session.metrics_payload?.playerRating ? `Rating: ${session.metrics_payload.playerRating}` : '';
    return {
      primaryMetric: res,
      primaryLabel: 'Result',
      secondaryMetric: opening,
      secondaryLabel: acc || rating || 'Opening',
      tertiaryMetric: session.metrics_payload?.time_control?.replace('_', ' ').toUpperCase() || 'CHESS',
      tertiaryLabel: 'Clock',
      detailBadge: 'CHESS',
    };
  },
  getPersonalRecords: (sessions) => {
    let bestRating = 0;
    let highestAcc = 0;
    sessions.forEach((s) => {
      const r = s.metrics_payload?.player_rating || 0;
      const acc = s.metrics_payload?.accuracy_pct || 0;
      if (r > bestRating) bestRating = r;
      if (acc > highestAcc) highestAcc = acc;
    });
    return [
      { id: 'peak_rating', label: 'Peak Chess Rating', value: bestRating > 0 ? `${bestRating}` : '--' },
      { id: 'best_accuracy', label: 'Highest Accuracy', value: highestAcc > 0 ? `${highestAcc}%` : '--' },
    ];
  },
};

