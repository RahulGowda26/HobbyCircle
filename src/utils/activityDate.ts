// src/utils/activityDate.ts
// FORAY — Authoritative Activity Date & Schedule Helper Utilities
// Date-aware filtering for Attending vs Past activities, robust fallback handling,
// timezone normalization, and end-of-event calculation.

export interface ActivityScheduleLike {
  scheduled_at?: string | null;
  end_at?: string | null;
  status?: string | null;
  [key: string]: any;
}

/**
 * Default fallback duration when `end_at` is missing, blank, or invalid.
 * Standard event duration is 2 hours (2 * 60 * 60 * 1000 ms).
 */
export const DEFAULT_ACTIVITY_DURATION_MS = 2 * 60 * 60 * 1000;

/**
 * Returns the authoritative epoch timestamp (ms) for when an activity ends.
 * - Uses `end_at` if present and valid.
 * - If `end_at` is missing, invalid, or precedes `scheduled_at`, falls back to
 *   `scheduled_at + DEFAULT_ACTIVITY_DURATION_MS`.
 * - If `scheduled_at` is also missing or invalid, returns NaN.
 */
export function getActivityEndTimeMs(activity: ActivityScheduleLike): number {
  if (!activity) return NaN;

  const startMs = activity.scheduled_at ? new Date(activity.scheduled_at).getTime() : NaN;
  const rawEndMs = activity.end_at ? new Date(activity.end_at).getTime() : NaN;

  if (!Number.isNaN(rawEndMs)) {
    // If end_at is valid and >= startMs (or startMs is missing), use rawEndMs
    if (Number.isNaN(startMs) || rawEndMs >= startMs) {
      return rawEndMs;
    }
  }

  // Fallback to startMs + default duration
  if (!Number.isNaN(startMs)) {
    return startMs + DEFAULT_ACTIVITY_DURATION_MS;
  }

  return NaN;
}

/**
 * Returns whether an activity has ended relative to the reference time (defaults to Date.now()).
 * An activity is considered ended if:
 * 1. Its status is explicitly 'completed' or 'cancelled'.
 * 2. Its authoritative end time has passed (`endMs <= nowMs`).
 */
export function isActivityEnded(
  activity: ActivityScheduleLike,
  referenceTimeMs: number = Date.now()
): boolean {
  if (!activity) return true;

  // Explicit terminal status
  if (activity.status === 'completed' || activity.status === 'cancelled') {
    return true;
  }

  const endMs = getActivityEndTimeMs(activity);
  if (Number.isNaN(endMs)) {
    // Without any valid schedule dates, cannot be confirmed upcoming
    return true;
  }

  return endMs <= referenceTimeMs;
}

/**
 * Returns whether an activity is currently active or upcoming (not yet ended).
 * - Matches ongoing activities (started, but not yet ended).
 * - Matches future scheduled activities.
 * - Excludes cancelled, completed, and passed activities.
 */
export function isActivityUpcoming(
  activity: ActivityScheduleLike,
  referenceTimeMs: number = Date.now()
): boolean {
  return !isActivityEnded(activity, referenceTimeMs);
}
