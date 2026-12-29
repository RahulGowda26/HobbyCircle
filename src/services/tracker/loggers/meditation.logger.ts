// src/services/tracker/loggers/meditation.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface MeditationMetrics {
  durationMinutes: number;
  technique: 'breathwork' | 'vipassana' | 'body_scan' | 'guided' | 'loving_kindness';
  posture: 'seated_cushion' | 'chair' | 'lying_down';
  mentalClarityRating: number; // 1 to 5
  ambientSound?: 'silence' | 'singing_bowls' | 'rain' | 'white_noise';
  notes?: string;
  tags?: string[];
}

export const meditationLogger: ActivityLoggerDefinition<MeditationMetrics> = {
  id: 'meditation',
  name: 'Meditation & Breathwork',
  category: 'fitness',
  icon: 'leaf-outline',
  coverImage: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track mindful breathing, meditation sits, mental clarity, and stillness',
  trackingSummary: 'Track mindful sits, breathwork, calm',
  supportedModes: ['timer', 'manual'],
  recommendedMode: 'timer',
  defaultValues: {
    durationMinutes: 20,
    technique: 'breathwork',
    posture: 'seated_cushion',
    mentalClarityRating: 5,
    ambientSound: 'singing_bowls',
    notes: '20 minutes of coherent 4-7-8 breathing followed by quiet awareness.',
    tags: ['Mindfulness', 'Morning Sit'],
  },
  calculateMetrics: (input) => {
    return {
      duration_seconds: (input.durationMinutes || 0) * 60,
      technique: input.technique,
      posture: input.posture,
      mental_clarity_rating: input.mentalClarityRating || 5,
      ambient_sound: input.ambientSound,
    };
  },
  validate: (input) => {
    if (!input.durationMinutes || input.durationMinutes <= 0) {
      return { isValid: false, error: 'Please enter meditation duration in minutes' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const tech = (session.metrics_payload?.technique || 'Meditation').replace('_', ' ').toUpperCase();
    const rating = session.metrics_payload?.mental_clarity_rating
      ? `${'✨'.repeat(session.metrics_payload.mental_clarity_rating)}`
      : 'Clarity 5/5';
    return {
      primaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      primaryLabel: 'Stillness Sit',
      secondaryMetric: tech,
      secondaryLabel: rating,
      tertiaryMetric: 'ZEN',
      tertiaryLabel: 'Mind State',
      detailBadge: 'MEDITATION',
    };
  },
  getPersonalRecords: (sessions) => {
    let longestSit = 0;
    sessions.forEach((s) => {
      const mins = Math.round((s.duration_seconds || 0) / 60);
      if (mins > longestSit) longestSit = mins;
    });
    return [
      { id: 'longest_sit', label: 'Longest Mindful Sit', value: `${longestSit} min` },
    ];
  },
};

