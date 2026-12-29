// src/services/tracker/loggers/dance.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface DanceMetrics {
  danceStyle: 'hip_hop' | 'contemporary' | 'salsa_bachata' | 'classical' | 'urban' | 'freestyle';
  routineTitle?: string;
  durationMinutes: number;
  choreographyProgressPct: number; // 0 to 100
  sessionType: 'choreo_learning' | 'freestyle' | 'technique_drills' | 'rehearsal';
  notes?: string;
  tags?: string[];
}

export const danceLogger: ActivityLoggerDefinition<DanceMetrics> = {
  id: 'dance',
  name: 'Dance',
  category: 'creative',
  icon: 'walk-outline',
  coverImage: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track dance routines, choreographies, movement styles, and rehearsals',
  trackingSummary: 'Track routine, style, choreo %',
  supportedModes: ['timer', 'manual'],
  recommendedMode: 'timer',
  defaultValues: {
    danceStyle: 'hip_hop',
    routineTitle: 'Kendrick Lamar - Not Like Us Choreo',
    durationMinutes: 60,
    choreographyProgressPct: 80,
    sessionType: 'choreo_learning',
    notes: 'Nailed the 8-count syncopated floor transition and isolated popping.',
    tags: ['Hip-Hop Choreo', 'Studio Rehearsal'],
  },
  calculateMetrics: (input) => {
    const calories = Math.round((input.durationMinutes || 60) * 7.0);
    return {
      dance_style: input.danceStyle,
      routine_title: input.routineTitle,
      duration_seconds: (input.durationMinutes || 0) * 60,
      choreography_progress_pct: input.choreographyProgressPct,
      session_type: input.sessionType,
      calories,
    };
  },
  validate: (input) => {
    if (!input.durationMinutes || input.durationMinutes <= 0) {
      return { isValid: false, error: 'Please enter dance rehearsal duration in minutes' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const style = (session.metrics_payload?.dance_style || 'Dance').replace('_', ' ').toUpperCase();
    const routine = session.metrics_payload?.routine_title || 'Movement Session';
    const pct = session.metrics_payload?.choreography_progress_pct ? `${session.metrics_payload.choreography_progress_pct}%` : '';
    return {
      primaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      primaryLabel: 'Rehearsal Time',
      secondaryMetric: routine,
      secondaryLabel: pct ? `${pct} Choreo Complete` : 'Routine',
      tertiaryMetric: style,
      tertiaryLabel: 'Style',
      detailBadge: 'DANCE',
    };
  },
};

