// src/services/tracker/loggers/yoga.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface YogaMetrics {
  style: 'vinyasa' | 'hatha' | 'ashtanga' | 'yin' | 'power' | 'restorative';
  durationMinutes: number;
  posesHeld?: string[]; // e.g. ['Crow Pose', 'Warrior II', 'Pigeon Pose']
  focusArea?: 'flexibility' | 'balance' | 'strength' | 'spine_mobility';
  mindfulnessScore?: number; // 1 to 5
  instructorStudio?: string;
  notes?: string;
  tags?: string[];
}

export const yogaLogger: ActivityLoggerDefinition<YogaMetrics> = {
  id: 'yoga',
  name: 'Yoga',
  category: 'fitness',
  icon: 'body-outline',
  coverImage: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track mindful yoga flows, poses held, balance, and flexibility',
  trackingSummary: 'Track poses held, flow time',
  supportedModes: ['timer', 'manual'],
  recommendedMode: 'timer',
  defaultValues: {
    style: 'vinyasa',
    durationMinutes: 45,
    posesHeld: ['Crow Pose', 'Warrior II', 'Downward Dog', 'Pigeon Pose'],
    focusArea: 'balance',
    mindfulnessScore: 5,
    instructorStudio: 'MindBody Shala',
    notes: 'Held Bakasana (Crow Pose) for 20 seconds cleanly without wobbling.',
    tags: ['Vinyasa Flow', 'Morning Practice'],
  },
  calculateMetrics: (input) => {
    const calories = Math.round((input.durationMinutes || 45) * 4.2);
    return {
      style: input.style,
      duration_seconds: (input.durationMinutes || 0) * 60,
      poses_held_count: (input.posesHeld || []).length,
      poses_held: input.posesHeld,
      focus_area: input.focusArea,
      mindfulness_score: input.mindfulnessScore,
      instructor_studio: input.instructorStudio,
      calories,
    };
  },
  validate: (input) => {
    if (!input.durationMinutes || input.durationMinutes <= 0) {
      return { isValid: false, error: 'Please enter yoga session duration in minutes' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const style = (session.metrics_payload?.style || 'Yoga').toUpperCase();
    const poses = session.metrics_payload?.poses_held_count || 0;
    return {
      primaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      primaryLabel: 'Flow Duration',
      secondaryMetric: `${poses} Poses`,
      secondaryLabel: 'Poses Practiced',
      tertiaryMetric: style,
      tertiaryLabel: 'Style',
      detailBadge: 'YOGA',
    };
  },
};

