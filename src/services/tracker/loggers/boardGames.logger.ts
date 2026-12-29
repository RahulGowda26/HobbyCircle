// src/services/tracker/loggers/boardGames.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface BoardGamesMetrics {
  gameTitle: string;
  playersCount: number;
  durationMinutes: number;
  winnerName?: string;
  isWinnerMe: boolean;
  finalScorePoints?: number;
  isCooperative: boolean;
  notes?: string;
  tags?: string[];
}

export const boardGamesLogger: ActivityLoggerDefinition<BoardGamesMetrics> = {
  id: 'board_games',
  name: 'Board Games',
  category: 'social',
  icon: 'dice-outline',
  coverImage: 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track tabletop game nights, victory points, players, and winning streaks',
  trackingSummary: 'Track title, players, victory points',
  supportedModes: ['timer', 'manual'],
  recommendedMode: 'manual',
  defaultValues: {
    gameTitle: 'Catan',
    playersCount: 4,
    durationMinutes: 75,
    winnerName: 'Me',
    isWinnerMe: true,
    finalScorePoints: 10,
    isCooperative: false,
    notes: 'Longest road secured in final turn with 2 settlements.',
    tags: ['Tabletop Night', 'Catan Winner'],
  },
  calculateMetrics: (input) => {
    return {
      game_title: input.gameTitle,
      players_count: input.playersCount || 2,
      duration_seconds: (input.durationMinutes || 0) * 60,
      winner_name: input.winnerName,
      is_winner_me: input.isWinnerMe,
      final_score_points: input.finalScorePoints,
      is_cooperative: input.isCooperative,
    };
  },
  validate: (input) => {
    if (!input.gameTitle || !input.gameTitle.trim()) {
      return { isValid: false, error: 'Please enter board game title' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const title = session.metrics_payload?.game_title || 'Board Game';
    const won = session.metrics_payload?.is_winner_me ? 'VICTORY 🏆' : 'PLAYED';
    const pts = session.metrics_payload?.final_score_points ? `${session.metrics_payload.final_score_points} pts` : '';
    const players = session.metrics_payload?.players_count ? `${session.metrics_payload.players_count} players` : '';
    return {
      primaryMetric: won,
      primaryLabel: 'Outcome',
      secondaryMetric: title,
      secondaryLabel: pts || players || 'Tabletop',
      tertiaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      tertiaryLabel: 'Game Length',
      detailBadge: 'BOARD GAMES',
    };
  },
};

