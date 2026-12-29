// Shared monochrome tokens & helpers for FORAY Activity Detail Experience

import { Linking, Platform } from 'react-native';
import type { ActivityWithDetails } from '../../../types/database';

export const F = {
  bg: '#000000',
  surface: '#111216',
  surfaceElevated: '#191B20',
  surfacePressed: '#22252C',
  border: 'rgba(233, 228, 220, 0.09)',
  borderStrong: 'rgba(233, 228, 220, 0.16)',
  textPrimary: '#E9E4DC',
  textSecondary: '#9E9A93',
  textMuted: '#78756E',
  ctaBg: '#E5C49A',
  ctaText: '#000000',
  dangerText: '#873F37',
};

export const SKILL_LABELS: Record<string, string> = {
  all_levels: 'All Levels',
  new_to_it: 'New to it',
  beginner: 'Beginner',
  intermediate: 'Intermediate+',
  advanced: 'Advanced',
  expert: 'Expert',
};

export interface FormattedSchedule {
  dateLabel: string;
  timeRangeLabel: string;
  timezoneLabel: string;
  isMultiDay: boolean;
  startDate: Date;
  endDate: Date | null;
}

export function formatActivityDetailSchedule(
  scheduledAt: string,
  endAt?: string | null
): FormattedSchedule {
  const startDate = new Date(scheduledAt);
  const hasValidStart = !isNaN(startDate.getTime());
  if (!hasValidStart) {
    return {
      dateLabel: 'Date to be announced',
      timeRangeLabel: 'Time to be announced',
      timezoneLabel: '',
      isMultiDay: false,
      startDate: new Date(),
      endDate: null,
    };
  }

  const endDate = endAt ? new Date(endAt) : null;
  const hasValidEnd = Boolean(endDate && !isNaN(endDate.getTime()));
  const isMultiDay = Boolean(
    hasValidEnd && endDate!.toDateString() !== startDate.toDateString()
  );

  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);

  let dateLabel: string;
  if (isMultiDay) {
    const startStr = startDate.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    const endStr = endDate!.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    dateLabel = `${startStr} – ${endStr}`;
  } else if (startDate.toDateString() === now.toDateString()) {
    dateLabel = `Today, ${startDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  } else if (startDate.toDateString() === tomorrow.toDateString()) {
    dateLabel = `Tomorrow, ${startDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  } else {
    dateLabel = startDate.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: startDate.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
  }

  const startTime = startDate.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  const endTime = hasValidEnd
    ? endDate!.toLocaleTimeString(undefined, {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
    : null;

  const timeRangeLabel = endTime ? `${startTime} – ${endTime}` : `${startTime} onwards`;

  let timezoneLabel = '';
  try {
    const parts = Intl.DateTimeFormat(undefined, { timeZoneName: 'short' }).formatToParts(
      startDate
    );
    timezoneLabel = parts.find((p) => p.type === 'timeZoneName')?.value || '';
  } catch {
    timezoneLabel = '';
  }

  return {
    dateLabel,
    timeRangeLabel,
    timezoneLabel,
    isMultiDay,
    startDate,
    endDate: hasValidEnd ? endDate : null,
  };
}

export interface ActivityLifecycle {
  isDraft: boolean;
  isCancelled: boolean;
  isCompleted: boolean;
  isEnded: boolean;
  isNoLimit: boolean;
  maxSpots: number | null;
  spotsFilled: number;
  spotsLeft: number | null;
  isFull: boolean;
  isRegClosed: boolean;
  isRegClosingSoon: boolean;
  regClosesLabel: string | null;
  publicationStatusLabel: string;
  registrationLabel: string;
}

export function resolveActivityLifecycle(
  activity: ActivityWithDetails,
  acceptedCountOverride?: number
): ActivityLifecycle {
  const acceptedParticipants = (activity.participants ?? []).filter(
    (p) => p.status === 'accepted' || p.status === 'joined'
  );
  const spotsFilled = acceptedCountOverride ?? acceptedParticipants.length;
  const isNoLimit = activity.max_participants == null;
  const maxSpots = activity.max_participants ?? null;
  const spotsLeft = isNoLimit || maxSpots == null ? null : Math.max(0, maxSpots - spotsFilled);
  const isFull = Boolean(!isNoLimit && spotsLeft === 0) || activity.status === 'full';

  const startMs = new Date(activity.scheduled_at).getTime();
  const endMs = activity.end_at
    ? new Date(activity.end_at).getTime()
    : startMs + 60 * 60 * 1000;

  const isDraft = activity.approval_status === 'pending_approval';
  const isCancelled = activity.status === 'cancelled';
  const isCompleted = activity.status === 'completed';
  const isEnded = isCompleted || isCancelled || (!isNaN(endMs) && endMs <= Date.now());

  const regCloseDate = activity.registration_closes_at
    ? new Date(activity.registration_closes_at)
    : null;
  const regClosesMs = regCloseDate && !isNaN(regCloseDate.getTime()) ? regCloseDate.getTime() : null;
  const isRegClosed = Boolean(
    activity.requests_closed || (regClosesMs != null && regClosesMs <= Date.now())
  );
  const isRegClosingSoon = Boolean(
    !isRegClosed && regClosesMs != null && regClosesMs - Date.now() <= 24 * 60 * 60 * 1000
  );
  const regClosesLabel =
    regCloseDate && !isNaN(regCloseDate.getTime())
      ? regCloseDate.toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        })
      : null;

  let publicationStatusLabel = 'Published';
  if (isCancelled) publicationStatusLabel = 'Cancelled';
  else if (isCompleted) publicationStatusLabel = 'Completed';
  else if (isEnded) publicationStatusLabel = 'Ended';
  else if (isDraft) publicationStatusLabel = 'Pending Review';
  else if (isRegClosed) publicationStatusLabel = 'Registration Closed';
  else if (isFull) publicationStatusLabel = 'Full';

  let registrationLabel = 'Open registration';
  if (activity.who_can_join === 'invite_only') registrationLabel = 'Invitation only';
  else if (activity.registration_mode === 'application') registrationLabel = 'Application required';
  else if (activity.waitlist_enabled) registrationLabel = 'Approval · Waitlist available';
  else registrationLabel = 'Approval required';

  return {
    isDraft,
    isCancelled,
    isCompleted,
    isEnded,
    isNoLimit,
    maxSpots,
    spotsFilled,
    spotsLeft,
    isFull,
    isRegClosed,
    isRegClosingSoon,
    regClosesLabel,
    publicationStatusLabel,
    registrationLabel,
  };
}

export function openAddToCalendar(activity: ActivityWithDetails): void {
  const start = new Date(activity.scheduled_at);
  const end = activity.end_at
    ? new Date(activity.end_at)
    : new Date(start.getTime() + 60 * 60 * 1000);

  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const title = encodeURIComponent(activity.title || 'FORAY Activity');
  const details = encodeURIComponent(activity.description || '');
  const location = encodeURIComponent(activity.location_name || '');

  const googleCalUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${fmt(
    start
  )}/${fmt(end)}&details=${details}&location=${location}`;

  if (Platform.OS === 'ios') {
    Linking.openURL(googleCalUrl).catch(() => {});
  } else {
    Linking.openURL(googleCalUrl).catch(() => {});
  }
}

export function isConfirmedLocation(locationName?: string | null): boolean {
  const loc = (locationName || '').trim().toLowerCase();
  return Boolean(loc && loc !== 'decide later' && loc !== 'tbd' && loc !== 'to be announced');
}
