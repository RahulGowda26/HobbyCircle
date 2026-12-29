// src/services/tracker/loggers/music.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface MusicMetrics {
  instrument: 'guitar' | 'piano' | 'drums' | 'violin' | 'vocals' | 'bass' | 'flute' | 'other';
  pieceTitle?: string;
  artistComposer?: string;
  durationMinutes: number;
  targetBpm?: number;
  drillFocus: 'scales' | 'arpeggios' | 'sight_reading' | 'repertoire' | 'improvisation';
  notes?: string;
  tags?: string[];
}

export const musicLogger: ActivityLoggerDefinition<MusicMetrics> = {
  id: 'music',
  name: 'Music Practice',
  category: 'creative',
  icon: 'musical-notes-outline',
  coverImage: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track instrument sessions, metronome BPM tempo, pieces, and drills',
  trackingSummary: 'Track instrument, tempo BPM, piece',
  supportedModes: ['timer', 'manual'],
  recommendedMode: 'timer',
  defaultValues: {
    instrument: 'guitar',
    pieceTitle: 'Little Wing',
    artistComposer: 'Jimi Hendrix',
    durationMinutes: 45,
    targetBpm: 72,
    drillFocus: 'repertoire',
    notes: 'Clean thumb-over-neck chord embellishments and double stops.',
    tags: ['Electric Guitar', 'Hendrix Chords'],
  },
  calculateMetrics: (input) => {
    return {
      instrument: input.instrument,
      piece_title: input.pieceTitle,
      artist_composer: input.artistComposer,
      duration_seconds: (input.durationMinutes || 0) * 60,
      target_bpm: input.targetBpm,
      drill_focus: input.drillFocus,
    };
  },
  validate: (input) => {
    if (!input.durationMinutes || input.durationMinutes <= 0) {
      return { isValid: false, error: 'Please enter practice time in minutes' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const inst = (session.metrics_payload?.instrument || 'Instrument').toUpperCase();
    const piece = session.metrics_payload?.piece_title || 'Drills & Warmups';
    const bpm = session.metrics_payload?.target_bpm ? `${session.metrics_payload.target_bpm} BPM` : '';
    return {
      primaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      primaryLabel: 'Practice Time',
      secondaryMetric: piece,
      secondaryLabel: bpm ? `${bpm} Tempo` : 'Repertoire',
      tertiaryMetric: inst,
      tertiaryLabel: 'Instrument',
      detailBadge: 'MUSIC',
    };
  },
};

