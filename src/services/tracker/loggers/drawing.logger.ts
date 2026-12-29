// src/services/tracker/loggers/drawing.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface DrawingMetrics {
  medium: 'graphite' | 'charcoal' | 'ink_pen' | 'colored_pencil' | 'digital';
  sketchesCount: number;
  durationMinutes: number;
  techniqueFocus?: string; // e.g. "Gesture drawing, Anatomy studies"
  subject?: string;
  notes?: string;
  tags?: string[];
}

export const drawingLogger: ActivityLoggerDefinition<DrawingMetrics> = {
  id: 'drawing',
  name: 'Drawing',
  category: 'creative',
  icon: 'brush-outline',
  coverImage: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track sketchbook studies, gesture drawings, pencil art, and anatomy',
  trackingSummary: 'Track sketches count, medium, technique',
  supportedModes: ['timer', 'manual'],
  recommendedMode: 'manual',
  defaultValues: {
    medium: 'graphite',
    sketchesCount: 6,
    durationMinutes: 45,
    techniqueFocus: 'Quick 2-minute gesture poses and hand construction',
    subject: 'Figure and anatomy studies',
    notes: 'Used 2B and 6B pencils for depth and shading values.',
    tags: ['Figure Drawing', 'Sketchbook'],
  },
  calculateMetrics: (input) => {
    return {
      medium: input.medium,
      sketches_count: input.sketchesCount || 1,
      duration_seconds: (input.durationMinutes || 0) * 60,
      technique_focus: input.techniqueFocus,
      subject: input.subject,
    };
  },
  validate: (input) => {
    if (!input.sketchesCount || input.sketchesCount <= 0) {
      return { isValid: false, error: 'Please enter sketches count' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const count = session.metrics_payload?.sketches_count || 1;
    const med = (session.metrics_payload?.medium || 'Drawing').replace('_', ' ').toUpperCase();
    return {
      primaryMetric: `${count} Sketches`,
      primaryLabel: 'Completed',
      secondaryMetric: med,
      secondaryLabel: 'Art Medium',
      tertiaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      tertiaryLabel: 'Studio Time',
      detailBadge: 'DRAWING',
    };
  },
};

