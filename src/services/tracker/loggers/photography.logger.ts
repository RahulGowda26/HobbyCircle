// src/services/tracker/loggers/photography.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface PhotographyMetrics {
  genre: 'street' | 'landscape' | 'portrait' | 'wildlife' | 'architecture' | 'macro';
  locationName: string;
  cameraBody?: string;
  lensUsed?: string;
  shutterClicksCount: number;
  keepersCount: number;
  durationMinutes: number;
  notes?: string;
  tags?: string[];
}

export const photographyLogger: ActivityLoggerDefinition<PhotographyMetrics> = {
  id: 'photography',
  name: 'Photography',
  category: 'creative',
  icon: 'camera-outline',
  coverImage: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track photowalks, shutter count, keepers rate, cameras, and lenses',
  trackingSummary: 'Track shots, keepers, genre',
  supportedModes: ['timer', 'manual'],
  recommendedMode: 'manual',
  defaultValues: {
    genre: 'street',
    locationName: 'Cubbon Park & KR Market',
    cameraBody: 'Sony A7 IV',
    lensUsed: '35mm f/1.4 GM',
    shutterClicksCount: 140,
    keepersCount: 22,
    durationMinutes: 120,
    notes: 'Golden hour street portraits with dramatic shadows near flower stalls.',
    tags: ['Street Photo', 'Golden Hour'],
  },
  calculateMetrics: (input) => {
    const totalShots = input.shutterClicksCount || 1;
    const keepers = input.keepersCount || 0;
    const keeperRate = Math.round((keepers / totalShots) * 100);

    return {
      genre: input.genre,
      location_name: input.locationName,
      camera_body: input.cameraBody,
      lens_used: input.lensUsed,
      shutter_clicks_count: totalShots,
      keepers_count: keepers,
      keeper_rate_pct: keeperRate,
      duration_seconds: (input.durationMinutes || 0) * 60,
    };
  },
  validate: (input) => {
    if (!input.locationName || !input.locationName.trim()) {
      return { isValid: false, error: 'Please enter photo shoot location' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const keepers = session.metrics_payload?.keepers_count ?? 0;
    const shots = session.metrics_payload?.shutter_clicks_count ?? 0;
    const rate = session.metrics_payload?.keeper_rate_pct ? `${session.metrics_payload.keeper_rate_pct}%` : '';
    const genre = (session.metrics_payload?.genre || 'Photo').toUpperCase();
    return {
      primaryMetric: `${keepers} Keepers`,
      primaryLabel: 'Selected Photos',
      secondaryMetric: `${shots} shots (${rate})`,
      secondaryLabel: 'Shutter Count',
      tertiaryMetric: genre,
      tertiaryLabel: 'Genre',
      detailBadge: 'PHOTOGRAPHY',
    };
  },
};

