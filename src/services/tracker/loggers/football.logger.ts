// src/services/tracker/loggers/football.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface FootballMetrics {
  sessionType: 'turf_5v5' | 'turf_7v7' | 'match_11v11' | 'training';
  position: 'forward' | 'midfielder' | 'defender' | 'goalkeeper';
  durationMinutes: number;
  goalsScored: number;
  assists: number;
  shotsOnTarget: number;
  teamResult: 'won' | 'lost' | 'draw' | 'training';
  teamScore?: string; // e.g. "5 - 3"
  venueName?: string;
  notes?: string;
  tags?: string[];
}

export const footballLogger: ActivityLoggerDefinition<FootballMetrics> = {
  id: 'football',
  name: 'Football',
  category: 'sports',
  icon: 'football',
  coverImage: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track turf matches, 11v11 games, goals, assists, and positions',
  trackingSummary: 'Track matches, goals, assists',
  supportedModes: ['match', 'timer', 'manual'],
  recommendedMode: 'match',
  defaultValues: {
    sessionType: 'turf_5v5',
    position: 'forward',
    durationMinutes: 60,
    goalsScored: 2,
    assists: 1,
    shotsOnTarget: 4,
    teamResult: 'won',
    teamScore: '6 - 4',
    venueName: 'Kalyan Nagar Turf',
    notes: 'Good pressing and combination play on the left flank.',
    tags: ['Turf 5v5', 'Night Match'],
  },
  calculateMetrics: (input) => {
    const goalInvolvements = (input.goalsScored || 0) + (input.assists || 0);
    const calories = Math.round((input.durationMinutes || 60) * 9.5);
    return {
      session_type: input.sessionType,
      position: input.position,
      duration_seconds: (input.durationMinutes || 0) * 60,
      goals_scored: input.goalsScored || 0,
      assists: input.assists || 0,
      goal_involvements: goalInvolvements,
      shots_on_target: input.shotsOnTarget || 0,
      team_result: input.teamResult,
      team_score: input.teamScore,
      venue_name: input.venueName,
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
    const goals = session.metrics_payload?.goals_scored ?? 0;
    const assists = session.metrics_payload?.assists ?? 0;
    const score = session.metrics_payload?.team_score || `${goals}G ${assists}A`;
    return {
      primaryMetric: `${goals}G, ${assists}A`,
      primaryLabel: 'Impact',
      secondaryMetric: score,
      secondaryLabel: 'Match Score',
      tertiaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      tertiaryLabel: 'Time',
      detailBadge: session.metrics_payload?.session_type
        ? `${session.metrics_payload.session_type.replace('_', ' ').toUpperCase()}`
        : 'FOOTBALL',
    };
  },
  getPersonalRecords: (sessions) => {
    let mostGoals = 0;
    let mostAssists = 0;
    sessions.forEach((s) => {
      const g = s.metrics_payload?.goals_scored || 0;
      const a = s.metrics_payload?.assists || 0;
      if (g > mostGoals) mostGoals = g;
      if (a > mostAssists) mostAssists = a;
    });
    return [
      { id: 'most_goals', label: 'Most Goals in a Match', value: `${mostGoals}` },
      { id: 'most_assists', label: 'Most Assists in a Match', value: `${mostAssists}` },
    ];
  },
};

