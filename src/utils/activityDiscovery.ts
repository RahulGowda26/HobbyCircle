// src/utils/activityDiscovery.ts
// FORAY — Pure Activity Discovery Filtering, Ranking, Status & Date Engine
// Testable in Node without React Native dependencies.

import type { ActivityWithDetails } from '../types/database';

const DEFAULT_ACTIVITY_DURATION_MS = 2 * 60 * 60 * 1000;

function isActivityUpcoming(
  activity: { scheduled_at?: string | null; end_at?: string | null; status?: string | null },
  referenceTimeMs: number = Date.now()
): boolean {
  if (!activity) return false;
  if (activity.status === 'completed' || activity.status === 'cancelled') return false;
  const startMs = activity.scheduled_at ? new Date(activity.scheduled_at).getTime() : NaN;
  const rawEndMs = activity.end_at ? new Date(activity.end_at).getTime() : NaN;
  const endMs =
    !Number.isNaN(rawEndMs) && (Number.isNaN(startMs) || rawEndMs >= startMs)
      ? rawEndMs
      : !Number.isNaN(startMs)
      ? startMs + DEFAULT_ACTIVITY_DURATION_MS
      : NaN;
  if (Number.isNaN(endMs)) return false;
  return endMs > referenceTimeMs;
}

export type DiscoverySortOption = 'relevant' | 'nearest' | 'soonest' | 'newest';
export type NearbyDateChip = 'today' | 'tomorrow' | 'this_weekend';
export type ComingUpDateChip = 'today' | 'this_weekend' | 'this_week' | 'next_week' | 'custom';
export type PriceFilterOption = 'all' | 'free' | 'paid';
export type GroupSizeOption = 'solo' | '2_5' | '6_10' | '11_20' | '20_plus';
export type ParticipationTypeOption = 'open' | 'approval' | 'application' | 'invite_only';
export type AvailabilityOption = 'all' | 'open_spots' | 'limited_spots' | 'waitlist';

export interface CustomDateRange {
  startMs: number;
  endMs: number;
}

export interface ActivityFilterState {
  categories: string[]; // empty = All
  dateChips: (NearbyDateChip | ComingUpDateChip)[]; // empty = Any date
  customDateRange?: CustomDateRange | null;
  maxDistanceKm: number | null; // null = Any
  strictDistance?: boolean;
  price: PriceFilterOption;
  skillLevels: string[]; // empty = All ('beginner' | 'intermediate' | 'advanced')
  groupSizes: GroupSizeOption[]; // empty = All
  participationTypes: ParticipationTypeOption[]; // empty = All
  availability: AvailabilityOption;
}

export const DEFAULT_ACTIVITY_FILTERS: ActivityFilterState = {
  categories: [],
  dateChips: [],
  customDateRange: null,
  maxDistanceKm: null,
  strictDistance: false,
  price: 'all',
  skillLevels: [],
  groupSizes: [],
  participationTypes: [],
  availability: 'all',
};

export type ActivityDiscoveryStatus =
  | 'Open'
  | 'Limited Spots'
  | 'Full'
  | 'Waitlist'
  | 'Registration Closed'
  | 'Application Required'
  | 'Approval Required'
  | 'Invite Only';

/**
 * Resolves consistent, non-contradictory discovery status for an activity.
 */
export function resolveActivityDiscoveryStatus(
  activity: ActivityWithDetails,
  nowMs: number = Date.now()
): {
  status: ActivityDiscoveryStatus;
  participationLabel: string;
  spotsRemaining: number | null;
  acceptedCount: number;
  priceLabel: string;
} {
  const acceptedParticipants = (activity.participants ?? []).filter(
    (p: any) => p.status === 'accepted' || p.status === 'joined'
  );
  const acceptedCount = acceptedParticipants.length || 1;
  const maxSpots = activity.max_participants ?? null;
  const spotsRemaining = maxSpots != null ? Math.max(0, maxSpots - acceptedCount) : null;

  const regClosesMs = activity.registration_closes_at
    ? new Date(activity.registration_closes_at).getTime()
    : NaN;
  const isRegClosed = Boolean(
    activity.requests_closed || (!Number.isNaN(regClosesMs) && regClosesMs <= nowMs)
  );
  const isFull =
    activity.status === 'full' || (spotsRemaining !== null && spotsRemaining === 0);
  const isLimited =
    !isFull && spotsRemaining !== null && maxSpots !== null && (spotsRemaining <= 2 || spotsRemaining / maxSpots <= 0.25);

  const isInviteOnly = activity.who_can_join === 'invite_only';
  const isApplication = activity.registration_mode === 'application';
  const isApproval = !isInviteOnly && !isApplication && activity.registration_mode !== 'instant';

  let participationLabel = 'Open Join';
  if (isInviteOnly) participationLabel = 'Invite Only';
  else if (isApplication) participationLabel = 'Application Required';
  else if (isApproval) participationLabel = 'Approval Required';

  let status: ActivityDiscoveryStatus = 'Open';
  if (isRegClosed) {
    status = 'Registration Closed';
  } else if (isFull) {
    status = activity.waitlist_enabled ? 'Waitlist' : 'Full';
  } else if (isInviteOnly) {
    status = 'Invite Only';
  } else if (isApplication) {
    status = 'Application Required';
  } else if (isApproval) {
    status = isLimited ? 'Limited Spots' : 'Approval Required';
  } else if (isLimited) {
    status = 'Limited Spots';
  }

  // Price: `public.activities` does not store price; only show paid if extended event metadata provides it
  const rawPrice = (activity as any).ticket_price_inr ?? (activity as any).price ?? null;
  const isPaid = Boolean((activity as any).is_paid) && Number(rawPrice) > 0;
  const priceLabel = isPaid ? `₹${Number(rawPrice)}` : 'Free';

  return {
    status,
    participationLabel,
    spotsRemaining,
    acceptedCount,
    priceLabel,
  };
}

/**
 * Checks whether an activity's scheduled_at falls within ANY selected date chip (OR logic),
 * using the device's local calendar day boundaries.
 */
export function matchesDateFilters(
  scheduledAt: string | null | undefined,
  dateChips: (NearbyDateChip | ComingUpDateChip)[],
  customRange?: CustomDateRange | null,
  referenceNowMs: number = Date.now()
): boolean {
  if (!dateChips || dateChips.length === 0) return true;
  if (!scheduledAt) return false;
  const target = new Date(scheduledAt);
  const targetMs = target.getTime();
  if (Number.isNaN(targetMs)) return false;

  const now = new Date(referenceNowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const DAY_MS = 24 * 60 * 60 * 1000;

  return dateChips.some((chip) => {
    if (chip === 'today') {
      return targetMs >= startOfToday && targetMs < startOfToday + DAY_MS;
    }
    if (chip === 'tomorrow') {
      return targetMs >= startOfToday + DAY_MS && targetMs < startOfToday + 2 * DAY_MS;
    }
    if (chip === 'this_weekend') {
      // Upcoming Saturday & Sunday (or current weekend if today is Sat/Sun)
      const dayOfWeek = now.getDay(); // 0 = Sun, 6 = Sat
      let satStartMs: number;
      if (dayOfWeek === 0) {
        // Today is Sunday: weekend is today only (past Sat already passed)
        satStartMs = startOfToday;
        return targetMs >= satStartMs && targetMs < startOfToday + DAY_MS;
      } else {
        const daysUntilSat = 6 - dayOfWeek;
        satStartMs = startOfToday + daysUntilSat * DAY_MS;
        const sunEndMs = satStartMs + 2 * DAY_MS;
        return targetMs >= Math.max(satStartMs, startOfToday) && targetMs < sunEndMs;
      }
    }
    if (chip === 'this_week') {
      const dayOfWeek = now.getDay();
      const daysRemainingInWeek = dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
      return targetMs >= startOfToday && targetMs < startOfToday + daysRemainingInWeek * DAY_MS;
    }
    if (chip === 'next_week') {
      const dayOfWeek = now.getDay();
      const daysUntilNextMon = dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
      const nextMonStart = startOfToday + daysUntilNextMon * DAY_MS;
      return targetMs >= nextMonStart && targetMs < nextMonStart + 7 * DAY_MS;
    }
    if (chip === 'custom' && customRange) {
      return targetMs >= customRange.startMs && targetMs <= customRange.endMs;
    }
    return true;
  });
}

export function getParticipationType(activity: ActivityWithDetails): ParticipationTypeOption {
  if (activity.who_can_join === 'invite_only') return 'invite_only';
  if (activity.registration_mode === 'application') return 'application';
  if (activity.registration_mode === 'instant') return 'open';
  return 'approval';
}

export function matchesGroupSize(
  maxParticipants: number | null | undefined,
  groupSizes: GroupSizeOption[]
): boolean {
  if (!groupSizes || groupSizes.length === 0) return true;
  if (maxParticipants == null) return groupSizes.includes('20_plus');
  return groupSizes.some((size) => {
    if (size === 'solo') return maxParticipants <= 1;
    if (size === '2_5') return maxParticipants >= 2 && maxParticipants <= 5;
    if (size === '6_10') return maxParticipants >= 6 && maxParticipants <= 10;
    if (size === '11_20') return maxParticipants >= 11 && maxParticipants <= 20;
    if (size === '20_plus') return maxParticipants > 20;
    return true;
  });
}

/**
 * Applies all synchronised category, date, and advanced filters to an activity list.
 */
export function filterActivities(
  activities: ActivityWithDetails[],
  filters: ActivityFilterState,
  nowMs: number = Date.now()
): ActivityWithDetails[] {
  return activities.filter((act) => {
    if (!act || act.status === 'cancelled' || act.status === 'completed') return false;
    if (!isActivityUpcoming(act, nowMs)) return false;

    // 1. Category (multi-select OR)
    if (filters.categories.length > 0) {
      const hobbyName = (act.hobby?.name || '').toLowerCase();
      const hobbyCat = (act.hobby?.category || '').toLowerCase();
      const title = (act.title || '').toLowerCase();
      const matchesCat = filters.categories.some((c) => {
        const target = c.trim().toLowerCase();
        return (
          hobbyName === target ||
          hobbyCat === target ||
          hobbyName.includes(target) ||
          hobbyCat.includes(target) ||
          title.includes(target)
        );
      });
      if (!matchesCat) return false;
    }

    // 2. Date filters (multi-select OR)
    if (!matchesDateFilters(act.scheduled_at, filters.dateChips, filters.customDateRange, nowMs)) {
      return false;
    }

    // 3. Distance
    if (filters.maxDistanceKm != null && act.distance_km != null) {
      if (act.distance_km > filters.maxDistanceKm) return false;
    }

    // 4. Price
    if (filters.price !== 'all') {
      const rawPrice = (act as any).ticket_price_inr ?? (act as any).price ?? 0;
      const isPaid = Boolean((act as any).is_paid) && Number(rawPrice) > 0;
      if (filters.price === 'free' && isPaid) return false;
      if (filters.price === 'paid' && !isPaid) return false;
    }

    // 5. Skill level (multi-select OR)
    if (filters.skillLevels.length > 0) {
      const skill = (act.skill_level || 'all_levels').toLowerCase();
      if (skill !== 'all_levels' && !filters.skillLevels.includes(skill)) {
        return false;
      }
    }

    // 6. Group size (multi-select OR)
    if (!matchesGroupSize(act.max_participants, filters.groupSizes)) {
      return false;
    }

    // 7. Participation type (multi-select OR)
    if (filters.participationTypes.length > 0) {
      const pType = getParticipationType(act);
      if (!filters.participationTypes.includes(pType)) return false;
    }

    // 8. Availability
    if (filters.availability !== 'all') {
      const { status } = resolveActivityDiscoveryStatus(act, nowMs);
      if (filters.availability === 'open_spots' && (status === 'Full' || status === 'Waitlist' || status === 'Registration Closed')) {
        return false;
      }
      if (filters.availability === 'limited_spots' && status !== 'Limited Spots') {
        return false;
      }
      if (filters.availability === 'waitlist' && status !== 'Waitlist') {
        return false;
      }
    }

    return true;
  });
}

/**
 * Ranks Nearby activities according to the selected sort option.
 */
export function rankNearbyActivities(
  activities: ActivityWithDetails[],
  options: {
    sortBy: DiscoverySortOption;
    userHobbyIds?: Set<string>;
    userHobbyNames?: Set<string>;
    nowMs?: number;
  }
): ActivityWithDetails[] {
  const { sortBy, userHobbyIds, userHobbyNames, nowMs = Date.now() } = options;
  const copy = [...activities];

  if (sortBy === 'nearest') {
    return copy.sort((a, b) => {
      const da = a.distance_km ?? 9999;
      const db = b.distance_km ?? 9999;
      if (Math.abs(da - db) > 0.3) return da - db;
      return new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime();
    });
  }

  if (sortBy === 'soonest') {
    return copy.sort(
      (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
    );
  }

  if (sortBy === 'newest') {
    return copy.sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
  }

  // Default: 'relevant' (distance + upcoming time + user interests + availability + completeness)
  const score = (act: ActivityWithDetails): number => {
    let s = 0;
    const dist = act.distance_km ?? 30;
    s += Math.max(0, 35 - dist); // Proximity boost

    const hoursAway = Math.max(0, (new Date(act.scheduled_at).getTime() - nowMs) / (1000 * 60 * 60));
    if (hoursAway <= 48) s += 20;
    else if (hoursAway <= 168) s += 10;

    const hName = (act.hobby?.name || '').toLowerCase();
    if (
      (userHobbyIds && act.hobby_id && userHobbyIds.has(act.hobby_id)) ||
      (userHobbyNames && hName && userHobbyNames.has(hName))
    ) {
      s += 25;
    }

    const { status } = resolveActivityDiscoveryStatus(act, nowMs);
    if (status === 'Open' || status === 'Limited Spots') s += 10;
    if (act.photo_url) s += 5;
    if (act.description && act.description.trim().length > 20) s += 5;
    return s;
  };

  return copy.sort((a, b) => score(b) - score(a));
}

/**
 * Ranks Recommended personalised feed using user interests, feedback, saved items, and secondary location.
 */
export function rankRecommendedActivities(
  activities: ActivityWithDetails[],
  options: {
    userHobbyIds?: Set<string>;
    userHobbyNames?: Set<string>;
    savedActivityIds?: Set<string>;
    notInterestedIds?: Set<string>;
    moreLikeThisHobbies?: Set<string>;
    moreLikeThisActivityIds?: Set<string>;
    nowMs?: number;
  }
): ActivityWithDetails[] {
  const {
    userHobbyIds,
    userHobbyNames,
    savedActivityIds,
    notInterestedIds,
    moreLikeThisHobbies,
    moreLikeThisActivityIds,
    nowMs = Date.now(),
  } = options;

  const eligible = activities.filter((act) => {
    if (!isActivityUpcoming(act, nowMs)) return false;
    if (notInterestedIds && notInterestedIds.has(act.id)) return false;
    return true;
  });

  const score = (act: ActivityWithDetails): number => {
    let s = 0;
    const hName = (act.hobby?.name || '').toLowerCase();
    const hCat = (act.hobby?.category || '').toLowerCase();

    if (
      (userHobbyIds && act.hobby_id && userHobbyIds.has(act.hobby_id)) ||
      (userHobbyNames && hName && userHobbyNames.has(hName))
    ) {
      s += 40;
    }
    if (
      moreLikeThisHobbies &&
      (moreLikeThisHobbies.has(hName) || moreLikeThisHobbies.has(hCat))
    ) {
      s += 30;
    }
    if (moreLikeThisActivityIds && moreLikeThisActivityIds.has(act.id)) {
      s += 25;
    }
    if (savedActivityIds && savedActivityIds.has(act.id)) {
      s += 15;
    }
    // Secondary location signal
    if (act.distance_km != null) {
      s += Math.max(0, 15 - act.distance_km * 0.4);
    }
    if (act.photo_url) s += 5;
    return s;
  };

  return [...eligible].sort((a, b) => score(b) - score(a));
}

/**
 * Expands Nearby radius automatically if results are insufficient (< 3) and distance is not strictly locked.
 */
export function expandNearbyRadiusIfNeeded(
  allActivities: ActivityWithDetails[],
  filters: ActivityFilterState,
  nowMs: number = Date.now()
): {
  results: ActivityWithDetails[];
  effectiveRadiusKm: number | null;
  wasExpanded: boolean;
} {
  const initial = filterActivities(allActivities, filters, nowMs);
  if (
    initial.length >= 3 ||
    filters.maxDistanceKm == null ||
    filters.strictDistance
  ) {
    return {
      results: initial,
      effectiveRadiusKm: filters.maxDistanceKm,
      wasExpanded: false,
    };
  }

  const expansionSteps = [25, 50, 100].filter((r) => r > (filters.maxDistanceKm ?? 0));
  for (const radius of expansionSteps) {
    const expanded = filterActivities(
      allActivities,
      { ...filters, maxDistanceKm: radius },
      nowMs
    );
    if (expanded.length >= 3 || radius === expansionSteps[expansionSteps.length - 1]) {
      return {
        results: expanded,
        effectiveRadiusKm: radius,
        wasExpanded: expanded.length > initial.length,
      };
    }
  }

  return {
    results: initial,
    effectiveRadiusKm: filters.maxDistanceKm,
    wasExpanded: false,
  };
}
