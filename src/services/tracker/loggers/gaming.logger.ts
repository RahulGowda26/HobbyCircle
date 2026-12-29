// src/services/tracker/loggers/gaming.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface GamingMetrics {
  gameTitle: string;
  platform: 'pc' | 'playstation' | 'xbox' | 'mobile' | 'switch';
  gameMode: 'ranked' | 'casual' | 'tournament' | 'campaign';
  matchResult: 'won' | 'lost' | 'draw' | 'campaign';
  finalScore?: string; // e.g. "13 - 9"
  rankTier?: string; // e.g. "Diamond II", "Gold 3"
  roleCharacter?: string; // e.g. "Jett (Duelist)", "Mid Lane"
  durationMinutes: number;
  notes?: string;
  tags?: string[];
}

export const gamingLogger: ActivityLoggerDefinition<GamingMetrics> = {
  id: 'gaming',
  name: 'Gaming / Esports',
  category: 'social',
  icon: 'game-controller-outline',
  coverImage: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track esports matches, competitive ranks, KDA, and win streaks',
  trackingSummary: 'Track game, rank tier, match score',
  supportedModes: ['match', 'timer', 'manual'],
  recommendedMode: 'match',
  defaultValues: {
    gameTitle: 'Valorant',
    platform: 'pc',
    gameMode: 'ranked',
    matchResult: 'won',
    finalScore: '13 - 11',
    rankTier: 'Ascendant 1',
    roleCharacter: 'Omen (Controller)',
    durationMinutes: 40,
    notes: 'Clutched 1v2 defusal on B site in round 23.',
    tags: ['Competitive Ranked', 'Ascendant'],
  },
  calculateMetrics: (input) => {
    return {
      game_title: input.gameTitle,
      platform: input.platform,
      game_mode: input.gameMode,
      match_result: input.matchResult,
      final_score: input.finalScore,
      rank_tier: input.rankTier,
      role_character: input.roleCharacter,
      duration_seconds: (input.durationMinutes || 0) * 60,
    };
  },
  validate: (input) => {
    if (!input.gameTitle || !input.gameTitle.trim()) {
      return { isValid: false, error: 'Please enter game title' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const game = session.metrics_payload?.game_title || 'Game';
    const res = (session.metrics_payload?.match_result || 'match').toUpperCase();
    const rank = session.metrics_payload?.rank_tier || session.metrics_payload?.final_score || '';
    return {
      primaryMetric: res,
      primaryLabel: 'Result',
      secondaryMetric: game,
      secondaryLabel: rank || 'Match',
      tertiaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      tertiaryLabel: 'Duration',
      detailBadge: 'GAMING',
    };
  },
};

