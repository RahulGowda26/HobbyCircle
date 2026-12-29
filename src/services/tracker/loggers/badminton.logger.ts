// src/services/tracker/loggers/badminton.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface BadmintonGameScore {
  gameNumber: number;
  myScore: number;
  opponentScore: number;
}

export interface BadmintonMetrics {
  sessionMode: 'singles' | 'doubles' | 'practice';
  matchResult: 'won' | 'lost' | 'draw' | 'practice';
  opponentName?: string;
  partnerName?: string;
  venueName?: string;
  durationMinutes: number;
  games: BadmintonGameScore[];
  skillFocus?: string[]; // e.g. ['Smashes', 'Net Play', 'Footwork']
  notes?: string;
  tags?: string[];
}

export const badmintonLogger: ActivityLoggerDefinition<BadmintonMetrics> = {
  id: 'badminton',
  name: 'Badminton',
  category: 'sports',
  icon: 'tennisball',
  coverImage: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track badminton matches, set scores, opponents, and drills',
  trackingSummary: 'Track games, sets, score',
  supportedModes: ['match', 'timer', 'manual'],
  recommendedMode: 'match',
  defaultValues: {
    sessionMode: 'singles',
    matchResult: 'won',
    opponentName: 'Vikram S',
    partnerName: '',
    venueName: 'PlayArena Court 3',
    durationMinutes: 60,
    games: [
      { gameNumber: 1, myScore: 21, opponentScore: 17 },
      { gameNumber: 2, myScore: 19, opponentScore: 21 },
      { gameNumber: 3, myScore: 21, opponentScore: 15 },
    ],
    skillFocus: ['Smashes', 'Footwork'],
    notes: 'Intense 3-set rubber match with solid smashes.',
    tags: ['Singles Match', 'Court 3'],
  },
  calculateMetrics: (input) => {
    let gamesWon = 0;
    let gamesLost = 0;
    let totalMyPoints = 0;
    let totalOppPoints = 0;

    (input.games || []).forEach((g) => {
      totalMyPoints += g.myScore || 0;
      totalOppPoints += g.opponentScore || 0;
      if (g.myScore > g.opponentScore) gamesWon++;
      else if (g.opponentScore > g.myScore) gamesLost++;
    });

    const setsScoreStr = (input.games || [])
      .map((g) => `${g.myScore}-${g.opponentScore}`)
      .join(', ');

    const calories = Math.round((input.durationMinutes || 60) * 7.5);

    return {
      session_mode: input.sessionMode,
      match_result: input.matchResult,
      opponent_name: input.opponentName,
      partner_name: input.partnerName,
      venue_name: input.venueName,
      duration_seconds: (input.durationMinutes || 0) * 60,
      games_won: gamesWon,
      games_lost: gamesLost,
      sets_score: setsScoreStr,
      total_points_scored: totalMyPoints,
      point_differential: totalMyPoints - totalOppPoints,
      skill_focus: input.skillFocus,
      calories,
    };
  },
  validate: (input) => {
    if (input.sessionMode !== 'practice' && (!input.games || input.games.length === 0)) {
      return { isValid: false, error: 'Please enter at least one game score' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const sets = session.metrics_payload?.sets_score || 'Completed';
    const res = (session.metrics_payload?.match_result || 'match').toUpperCase();
    const durMins = Math.round((session.duration_seconds || 0) / 60);
    return {
      primaryMetric: res,
      primaryLabel: 'Result',
      secondaryMetric: sets,
      secondaryLabel: 'Game Scores',
      tertiaryMetric: `${durMins} min`,
      tertiaryLabel: 'Court Time',
      detailBadge: session.metrics_payload?.session_mode
        ? `${session.metrics_payload.session_mode.toUpperCase()}`
        : 'BADMINTON',
    };
  },
  getPersonalRecords: (sessions) => {
    let matchesPlayed = 0;
    let matchesWon = 0;
    sessions.forEach((s) => {
      if (s.metrics_payload?.match_result === 'won') matchesWon++;
      if (['won', 'lost', 'draw'].includes(s.metrics_payload?.match_result)) matchesPlayed++;
    });
    const winRate = matchesPlayed > 0 ? `${Math.round((matchesWon / matchesPlayed) * 100)}%` : '--';
    return [
      { id: 'win_rate', label: 'Match Win Rate', value: winRate },
      { id: 'matches_won', label: 'Total Matches Won', value: `${matchesWon}` },
    ];
  },
};

