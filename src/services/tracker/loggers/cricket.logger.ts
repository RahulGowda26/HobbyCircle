// src/services/tracker/loggers/cricket.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface CricketMetrics {
  sessionType: 'match' | 'nets_batting' | 'nets_bowling';
  format: 't20' | 'box_cricket' | 'one_day' | 'nets';
  runsScored?: number;
  ballsFaced?: number;
  foursCount?: number;
  sixesCount?: number;
  isNotOut?: boolean;
  oversBowled?: number;
  maidensBowled?: number;
  runsConceded?: number;
  wicketsTaken?: number;
  catchesTaken?: number;
  matchResult?: 'won' | 'lost' | 'tie' | 'practice';
  durationMinutes: number;
  groundName?: string;
  notes?: string;
  tags?: string[];
}

export const cricketLogger: ActivityLoggerDefinition<CricketMetrics> = {
  id: 'cricket',
  name: 'Cricket',
  category: 'sports',
  icon: 'baseball-outline',
  coverImage: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track batting runs, strike rate, wickets, overs, and box cricket',
  trackingSummary: 'Track batting, bowling, matches',
  supportedModes: ['match', 'timer', 'manual'],
  recommendedMode: 'match',
  defaultValues: {
    sessionType: 'match',
    format: 'box_cricket',
    runsScored: 34,
    ballsFaced: 19,
    foursCount: 4,
    sixesCount: 2,
    isNotOut: true,
    oversBowled: 2,
    maidensBowled: 0,
    runsConceded: 14,
    wicketsTaken: 2,
    catchesTaken: 1,
    matchResult: 'won',
    durationMinutes: 90,
    groundName: 'Yelahanka Turf Arena',
    notes: 'Aggressive finish in death overs. Clean yorkers in 2nd over.',
    tags: ['Box Cricket', 'Match Winner'],
  },
  calculateMetrics: (input) => {
    const balls = input.ballsFaced || 0;
    const runs = input.runsScored || 0;
    const strikeRate = balls > 0 ? Math.round((runs / balls) * 1000) / 10 : 0;

    const overs = input.oversBowled || 0;
    const runsConceded = input.runsConceded || 0;
    const economy = overs > 0 ? Math.round((runsConceded / overs) * 10) / 10 : 0;

    const calories = Math.round((input.durationMinutes || 90) * 6.0);

    return {
      session_type: input.sessionType,
      format: input.format,
      runs_scored: runs,
      balls_faced: balls,
      fours_count: input.foursCount || 0,
      sixes_count: input.sixesCount || 0,
      is_not_out: input.isNotOut || false,
      strike_rate: strikeRate,
      overs_bowled: overs,
      maidens_bowled: input.maidensBowled || 0,
      runs_conceded: runsConceded,
      wickets_taken: input.wicketsTaken || 0,
      economy_rate: economy,
      catches_taken: input.catchesTaken || 0,
      match_result: input.matchResult,
      ground_name: input.groundName,
      duration_seconds: (input.durationMinutes || 0) * 60,
      calories,
    };
  },
  validate: (input) => {
    if (!input.durationMinutes || input.durationMinutes <= 0) {
      return { isValid: false, error: 'Please enter match/practice duration in minutes' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const runs = session.metrics_payload?.runs_scored ?? 0;
    const balls = session.metrics_payload?.balls_faced ?? 0;
    const w = session.metrics_payload?.wickets_taken ?? 0;
    const overs = session.metrics_payload?.overs_bowled ?? 0;
    const runsC = session.metrics_payload?.runs_conceded ?? 0;

    let batStr = `${runs} (${balls}b)`;
    let bowlStr = overs > 0 ? `${w}/${runsC} (${overs} ov)` : '';

    return {
      primaryMetric: batStr,
      primaryLabel: 'Batting',
      secondaryMetric: bowlStr || (session.metrics_payload?.match_result || 'Played').toUpperCase(),
      secondaryLabel: bowlStr ? 'Bowling Figures' : 'Result',
      tertiaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      tertiaryLabel: 'Duration',
      detailBadge: 'CRICKET',
    };
  },
  getPersonalRecords: (sessions) => {
    let highScore = 0;
    let bestWickets = 0;
    sessions.forEach((s) => {
      const r = s.metrics_payload?.runs_scored || 0;
      const w = s.metrics_payload?.wickets_taken || 0;
      if (r > highScore) highScore = r;
      if (w > bestWickets) bestWickets = w;
    });
    return [
      { id: 'high_score', label: 'Highest Batting Score', value: `${highScore} runs` },
      { id: 'best_wickets', label: 'Best Wickets in a Match', value: `${bestWickets} wkts` },
    ];
  },
};

