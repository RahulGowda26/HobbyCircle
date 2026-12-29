// src/services/tracker/loggers/reading.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface ReadingMetrics {
  bookTitle: string;
  author?: string;
  startPage: number;
  endPage: number;
  totalBookPages?: number;
  durationMinutes: number;
  format: 'physical' | 'kindle' | 'audiobook';
  keyTakeaway?: string;
  notes?: string;
  tags?: string[];
}

export const readingLogger: ActivityLoggerDefinition<ReadingMetrics> = {
  id: 'reading',
  name: 'Reading',
  category: 'learning',
  icon: 'book-outline',
  coverImage: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track book pages read, reading velocity, chapters, and insights',
  trackingSummary: 'Track pages read, reading speed',
  supportedModes: ['pages', 'timer', 'manual'],
  recommendedMode: 'pages',
  defaultValues: {
    bookTitle: 'Atomic Habits',
    author: 'James Clear',
    startPage: 45,
    endPage: 82,
    totalBookPages: 320,
    durationMinutes: 45,
    format: 'physical',
    keyTakeaway: 'Make good habits obvious and attractive, bad habits invisible.',
    notes: 'Chapter 4: The Man Who Did Not Look Right. Powerful insights on cue awareness.',
    tags: ['Self Improvement', 'Habits'],
  },
  calculateMetrics: (input) => {
    const pagesRead = Math.max(0, (input.endPage || 0) - (input.startPage || 0));
    const durMins = input.durationMinutes || 45;
    const velocity = durMins > 0 ? Math.round((pagesRead / durMins) * 60) : 0;
    const progressPct =
      input.totalBookPages && input.totalBookPages > 0
        ? Math.round(((input.endPage || 0) / input.totalBookPages) * 100)
        : null;

    return {
      book_title: input.bookTitle,
      author: input.author,
      start_page: input.startPage,
      end_page: input.endPage,
      pages_read: pagesRead,
      total_book_pages: input.totalBookPages,
      duration_seconds: durMins * 60,
      reading_velocity_pages_per_hour: velocity,
      book_progress_pct: progressPct,
      format: input.format,
      key_takeaway: input.keyTakeaway,
    };
  },
  validate: (input) => {
    if (!input.bookTitle || !input.bookTitle.trim()) {
      return { isValid: false, error: 'Please enter the book title' };
    }
    if ((input.endPage || 0) < (input.startPage || 0)) {
      return { isValid: false, error: 'End page cannot be less than start page' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const pages = session.metrics_payload?.pages_read ?? 0;
    const book = session.metrics_payload?.book_title || 'Book';
    const vel = session.metrics_payload?.reading_velocity_pages_per_hour
      ? `${session.metrics_payload.reading_velocity_pages_per_hour} p/hr`
      : `${Math.round((session.duration_seconds || 0) / 60)} min`;
    const pct = session.metrics_payload?.book_progress_pct
      ? `${session.metrics_payload.book_progress_pct}% Done`
      : `p. ${session.metrics_payload?.end_page || pages}`;
    return {
      primaryMetric: `${pages} Pages`,
      primaryLabel: 'Pages Read',
      secondaryMetric: book,
      secondaryLabel: pct,
      tertiaryMetric: vel,
      tertiaryLabel: 'Velocity',
      detailBadge: 'READING',
    };
  },
  getPersonalRecords: (sessions) => {
    let mostPages = 0;
    let booksRead: Set<string> = new Set();
    sessions.forEach((s) => {
      const p = s.metrics_payload?.pages_read || 0;
      if (p > mostPages) mostPages = p;
      if (s.metrics_payload?.book_title) booksRead.add(s.metrics_payload.book_title);
    });
    return [
      { id: 'most_pages', label: 'Most Pages in a Session', value: `${mostPages} pages` },
      { id: 'books_count', label: 'Books Active / Read', value: `${booksRead.size} books` },
    ];
  },
};

