// src/services/tracker/loggers/painting.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface PaintingMetrics {
  medium: 'oil' | 'acrylic' | 'watercolor' | 'gouache' | 'mixed_media';
  artworkTitle: string;
  canvasSize?: string; // e.g. "18x24 inches"
  sessionDurationMinutes: number;
  projectProgressPct: number; // 0 to 100
  stage: 'underpainting' | 'blocking' | 'details' | 'varnish' | 'complete';
  notes?: string;
  tags?: string[];
}

export const paintingLogger: ActivityLoggerDefinition<PaintingMetrics> = {
  id: 'painting',
  name: 'Painting',
  category: 'creative',
  icon: 'color-palette-outline',
  coverImage: 'https://images.unsplash.com/photo-1460661419201-fd4cecdf8a8b?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track painting mediums, canvas dimensions, artwork progress, and studio hours',
  trackingSummary: 'Track medium, canvas, progress %',
  supportedModes: ['project', 'timer', 'manual'],
  recommendedMode: 'project',
  defaultValues: {
    medium: 'oil',
    artworkTitle: 'Monsoon Sunset Over Hills',
    canvasSize: '20x24 in',
    sessionDurationMinutes: 90,
    projectProgressPct: 75,
    stage: 'details',
    notes: 'Worked on atmospheric perspective and warm sky glazes.',
    tags: ['Oil on Linen', 'Landscape Study'],
  },
  calculateMetrics: (input) => {
    return {
      medium: input.medium,
      artwork_title: input.artworkTitle,
      canvas_size: input.canvasSize,
      session_duration_minutes: input.sessionDurationMinutes,
      duration_seconds: (input.sessionDurationMinutes || 0) * 60,
      project_progress_pct: input.projectProgressPct,
      stage: input.stage,
    };
  },
  validate: (input) => {
    if (!input.artworkTitle || !input.artworkTitle.trim()) {
      return { isValid: false, error: 'Please enter artwork title' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const title = session.metrics_payload?.artwork_title || 'Artwork';
    const pct = session.metrics_payload?.project_progress_pct ?? 100;
    const medium = (session.metrics_payload?.medium || 'Painting').toUpperCase();
    return {
      primaryMetric: `${pct}% Complete`,
      primaryLabel: 'Project Progress',
      secondaryMetric: title,
      secondaryLabel: 'Canvas Title',
      tertiaryMetric: medium,
      tertiaryLabel: 'Medium',
      detailBadge: 'PAINTING',
    };
  },
};

