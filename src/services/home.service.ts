// Home Service — Orchestrates real Supabase queries for the Home dashboard
// 100% real database data, zero mock users, zero fake activities, zero simulated delays.

import { supabase } from '../lib/supabase';
import { MatchingService } from './matching.service';
import { ActivityService } from './activity.service';
import { ProfileService } from './profile.service';
import { ConnectionService } from './connection.service';
import { TurfBookingService } from './turf-booking.service';
import { PlanService } from './plan.service';
import { getHobbyImageUrl } from '../constants/images';
import type {
  ProfileRow,
  UserHobbyRow,
  HobbyRow,
  ActivityWithDetails,
  ConnectionRow,
  UserHobbyPlaystyleRow,
  UserAvailabilityRow,
  UserLocationRow,
} from '../types/database';
import type {
  HomeData,
  HomeSuggestedPerson,
  HomeNextActivity,
  HomeHobbyRecommendation,
  HomeMatchExplanation,
  UnifiedPlanItem,
  UnplannedConnection,
} from '../types/home';

// Calculate age from date_of_birth (YYYY-MM-DD)
function calculateAge(dobString?: string | null): number | null {
  if (!dobString) return null;
  try {
    const dob = new Date(dobString);
    const diffMs = Date.now() - dob.getTime();
    const ageDate = new Date(diffMs);
    const age = Math.abs(ageDate.getUTCFullYear() - 1970);
    return isNaN(age) || age <= 0 || age > 120 ? null : age;
  } catch {
    return null;
  }
}

// Generate genuine explanation points from the deterministic match breakdown
function generateExplanations(
  breakdown: {
    hobbyScore: number;
    skillScore: number;
    timeScore: number;
    distanceScore: number;
    playstyleScore: number;
  },
  sharedHobbyName?: string,
  availabilitySummary?: string,
  distanceKm?: number | null
): HomeMatchExplanation[] {
  const list: HomeMatchExplanation[] = [];

  if (breakdown.hobbyScore >= 30 && sharedHobbyName) {
    list.push({
      type: 'hobby',
      text: `You both like ${sharedHobbyName}`,
    });
  }

  if (breakdown.timeScore >= 15 && availabilitySummary) {
    list.push({
      type: 'time',
      text: `You overlap on ${availabilitySummary.toLowerCase()}`,
    });
  }

  if (breakdown.skillScore >= 14 && sharedHobbyName) {
    list.push({
      type: 'skill',
      text: `Similar skill level in ${sharedHobbyName}`,
    });
  }

  if (breakdown.playstyleScore >= 6) {
    list.push({
      type: 'vibe',
      text: `Compatible playstyle and vibe`,
    });
  } else if (breakdown.distanceScore >= 10 && distanceKm != null) {
    list.push({
      type: 'distance',
      text: `Around ${distanceKm} km away`,
    });
  }

  // Ensure at least 1 authentic reason is always provided
  if (list.length === 0 && sharedHobbyName) {
    list.push({
      type: 'hobby',
      text: `Shares interest in ${sharedHobbyName}`,
    });
  }

  return list.slice(0, 3);
}

export class HomeService {
  /**
   * Fetch complete personalized Home dashboard data with shared caller context (FIND-03)
   */
  static async getHomeData(userId: string): Promise<HomeData> {
    const nowIso = new Date().toISOString();

    // ─────────────────────────────────────────────────────────────────────────
    // 1. Preflight: Launch shared caller context queries concurrently
    // ─────────────────────────────────────────────────────────────────────────
    const callerProfilePromise = ProfileService.getProfile(userId);

    const callerHobbiesPromise: Promise<(UserHobbyRow & { hobby: HobbyRow })[]> = (async () => {
      const { data } = await supabase
        .from('user_hobbies')
        .select(`
          *,
          hobby:hobbies(*)
        `)
        .eq('user_id', userId);
      return (data ?? []) as (UserHobbyRow & { hobby: HobbyRow })[];
    })();

    const callerPlaystylesPromise: Promise<UserHobbyPlaystyleRow[]> = (async () => {
      const { data } = await supabase
        .from('user_hobby_playstyles')
        .select('*')
        .eq('user_id', userId);
      return (data ?? []) as UserHobbyPlaystyleRow[];
    })();

    const callerAvailabilityPromise: Promise<UserAvailabilityRow[]> = (async () => {
      const { data } = await supabase
        .from('user_availability')
        .select('*')
        .eq('user_id', userId);
      return (data ?? []) as UserAvailabilityRow[];
    })();

    const callerLocationPromise: Promise<UserLocationRow | null> = (async () => {
      const { data } = await supabase
        .from('user_locations')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      return (data ?? null) as UserLocationRow | null;
    })();

    const blockedUserIdsPromise = ConnectionService.getBlockedUserIds(userId);

    const connectionsPromise: Promise<ConnectionRow[]> = (async () => {
      const { data } = await supabase
        .from('connections')
        .select('*')
        .or(`requester_id.eq.${userId},receiver_id.eq.${userId}`);
      return (data ?? []) as ConnectionRow[];
    })();

    const notificationsCountPromise: Promise<number> = (async () => {
      try {
        const { count } = await supabase
          .from('notifications')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('read', false);
        return count ?? 0;
      } catch {
        return 0;
      }
    })();

    // ─────────────────────────────────────────────────────────────────────────
    // 2. Launch domain services reusing shared caller context (zero duplicate queries)
    // ─────────────────────────────────────────────────────────────────────────
    const matchesPromise = MatchingService.getExploreMatches(userId, null, {
      hobbies: callerHobbiesPromise,
      playstyles: callerPlaystylesPromise,
      availability: callerAvailabilityPromise,
      location: callerLocationPromise,
      blockedUserIds: blockedUserIdsPromise,
      connections: connectionsPromise,
    });

    const activitiesPromise = ActivityService.getActivities(userId, null, callerLocationPromise);

    const bookingsPromise = TurfBookingService.getUserBookings();

    const userApplicationsPromise = (async () => {
      try {
        const { data } = await supabase
          .from('event_applications')
          .select('activity_id, status')
          .eq('applicant_id', userId);
        return data || [];
      } catch {
        return [];
      }
    })();

    // ─────────────────────────────────────────────────────────────────────────
    // 3. Concurrently await all results
    // ─────────────────────────────────────────────────────────────────────────
    const [
      profile,
      location,
      myHobbies,
      connections,
      tableNotifCount,
      matches,
      activities,
      turfBookings,
      userApplications,
    ]: [
      ProfileRow | null,
      any,
      any[],
      any[],
      number,
      any[],
      ActivityWithDetails[],
      any,
      any[],
    ] = await Promise.all([
      callerProfilePromise,
      callerLocationPromise,
      callerHobbiesPromise,
      connectionsPromise,
      notificationsCountPromise,
      matchesPromise,
      activitiesPromise,
      bookingsPromise,
      userApplicationsPromise,
    ]);

    // Attach application status to activities
    const appStatusMap = new Map<string, string>();
    (userApplications || []).forEach((app: any) => {
      if (app.activity_id && app.status) {
        appStatusMap.set(app.activity_id, app.status);
      }
    });

    activities.forEach((act) => {
      const appStatus = appStatusMap.get(act.id);
      if (appStatus) {
        act.user_application_status = appStatus;
      }
    });

    if (!profile) {
      throw new Error('Profile not found for user: ' + userId);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // A. "YOUR UPCOMING ACTIVITIES" (All upcoming sessions user created or joined)
    // ─────────────────────────────────────────────────────────────────────────
    const userUpcoming = activities
      .filter(
        (a) =>
          (a.is_user_joined || a.creator_id === userId) &&
          ['open', 'full'].includes(a.status) &&
          new Date(a.end_at).getTime() > Date.now()
      )
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());

    const upcomingActivities: HomeNextActivity[] = userUpcoming.map((act) => {
      const isHost = act.creator_id === userId;
      const joinedCount = (act.participants ?? []).filter((p) => p.status === 'accepted' || p.status === 'joined').length;
      const spotsRemaining = act.max_participants !== null ? Math.max(0, act.max_participants - joinedCount) : 999;
      return {
        activity: act,
        role: isHost ? 'host' : 'participant',
        spotsRemaining,
      };
    });

    const nextActivity = upcomingActivities[0] || null;

    // ─────────────────────────────────────────────────────────────────────────
    // B. "YOUR PLANS" (Upcoming Activity Plans strictly — Excludes Standalone Turf Bookings)
    // ─────────────────────────────────────────────────────────────────────────
    const confirmedBookings = (turfBookings?.upcoming || []).filter((b: any) => b.status === 'confirmed');
    const unifiedPlans: UnifiedPlanItem[] = [];

    // Confirmed & hosted activities (including community sessions)
    userUpcoming.forEach((act) => {
      const isHost = act.creator_id === userId;
      const hobbyName = act.hobby?.name || act.title;
      const isCommunity = Boolean(act.community_id);

      const statusText = isHost ? 'Hosting' : 'Confirmed';

      unifiedPlans.push({
        id: `act_${act.id}`,
        type: isCommunity ? 'community_activity' : 'activity',
        title: act.title,
        hobbyName,
        locationName: act.location_name || 'Nearby Venue',
        scheduledAt: act.scheduled_at,
        endAt: act.end_at,
        statusText,
        statusVariant: 'success',
        photoUrl: getHobbyImageUrl(act.hobby?.name, act.title),
        rawActivity: act,
        role: isHost ? 'host' : 'participant',
        attachedBooking: null,
        hasBooking: false,
      });
    });

    // Sort all unified plans ascending by scheduledAt
    unifiedPlans.sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

    // ─────────────────────────────────────────────────────────────────────────
    // C. "PEOPLE YOU MAY CONNECT WITH" (Excludes self & accepted connections)
    // ─────────────────────────────────────────────────────────────────────────
    const suggestedPeople: HomeSuggestedPerson[] = matches
      .filter((match) => {
        // Exclude self
        if (match.profile.id === userId) return false;
        // Exclude already connected
        if (match.connectionStatus === 'accepted') return false;
        return true;
      })
      .slice(0, 8)
      .map((match) => {
        const age = match.profile.age ?? calculateAge(match.profile.date_of_birth);
        const explanations = generateExplanations(
          match.breakdown,
          match.sharedHobbyName,
          match.availabilitySummary,
          match.distanceKm
        );

        return {
          profile: match.profile,
          age,
          hobbies: match.hobbies,
          playstyles: match.playstyles,
          availability: match.availability,
          city: match.city,
          distanceKm: match.distanceKm,
          matchScore: match.matchScore,
          breakdown: match.breakdown,
          sharedHobbyName: match.sharedHobbyName,
          sharedSkillLevel: match.sharedSkillLevel,
          availabilitySummary: match.availabilitySummary,
          explanations,
          connectionStatus: match.connectionStatus ?? null,
          connectionId: match.connectionId ?? null,
          isConnectionRequester: match.isConnectionRequester ?? false,
        };
      });

    // ─────────────────────────────────────────────────────────────────────────
    // D. ACTIVITY RECOMMENDATIONS: "QUICK ACTIVITIES", "MADE FOR YOU", "TRY SOMETHING NEW"
    // ─────────────────────────────────────────────────────────────────────────
    const nowMs = Date.now();
    const in48HoursMs = nowMs + 48 * 60 * 60 * 1000;

    // Extract current user's interested hobby IDs and normalized categories
    const userHobbyIds = new Set(myHobbies.map((uh) => uh.hobby_id));
    const userHobbyCategories = new Set(
      myHobbies
        .map((uh) => uh.hobby?.category?.toLowerCase().trim())
        .filter((cat): cat is string => Boolean(cat))
    );

    // All eligible active upcoming activities (unjoined by user, unexpired, open or full)
    const allEligibleActivities: ActivityWithDetails[] = activities
      .filter(
        (a) =>
          !a.is_user_joined &&
          a.creator_id !== userId &&
          ['open', 'full'].includes(a.status) &&
          new Date(a.end_at).getTime() > nowMs
      )
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());

    // 1. Quick Activities Near You / Happening Soon:
    // Activities starting within the next 24-48 hours (from now up to 48 hours ahead)
    const quickActivities: ActivityWithDetails[] = allEligibleActivities.filter((a) => {
      const scheduledMs = new Date(a.scheduled_at).getTime();
      return scheduledMs >= nowMs && scheduledMs <= in48HoursMs;
    });

    // 2. Made for You / Spotlight:
    // Genuine activities matching the user's actual saved hobbies and categories,
    // plus general events which qualify for spotlight across the community.
    const nearbyActivities: ActivityWithDetails[] = allEligibleActivities.filter((a) => {
      const isGeneralEvent = Boolean(a.event_type && a.event_type !== 'standard');
      if (isGeneralEvent) return true;
      if (userHobbyIds.size === 0) return false;
      const actCat = a.hobby?.category?.toLowerCase().trim();
      return userHobbyIds.has(a.hobby_id) || (actCat ? userHobbyCategories.has(actCat) : false);
    });

    // 3. Try Something New:
    // Genuine activities from hobby categories outside the user's selected interests.
    // Strictly excludes activities matching user's hobbies/categories, and general events (featured in spotlight).
    const trySomethingNewActivities: ActivityWithDetails[] = allEligibleActivities.filter((a) => {
      const isGeneralEvent = Boolean(a.event_type && a.event_type !== 'standard');
      if (isGeneralEvent) return false;
      const actCat = a.hobby?.category?.toLowerCase().trim();
      const matchesHobby = userHobbyIds.has(a.hobby_id);
      const matchesCat = actCat ? userHobbyCategories.has(actCat) : false;
      return !matchesHobby && !matchesCat;
    });

    // ─────────────────────────────────────────────────────────────────────────
    // E. "BASED ON YOUR HOBBIES" (Stats and discovery based on user_hobbies)
    // ─────────────────────────────────────────────────────────────────────────
    const hobbyRecommendations: HomeHobbyRecommendation[] = [];

    // Query active counts for each user hobby
    for (const uh of myHobbies) {
      if (!uh.hobby) continue;

      // Count open activities for this hobby
      const openCount = activities.filter(
        (a) => a.hobby_id === uh.hobby_id && new Date(a.end_at).getTime() > Date.now()
      ).length;

      // Count peers with this hobby
      const peerCount = matches.filter((m: any) =>
        m.hobbies.some((h: any) => h.hobby_id === uh.hobby_id)
      ).length;

      hobbyRecommendations.push({
        hobby: uh.hobby,
        userSkillLevel: uh.skill_level,
        activeMembersCount: peerCount,
        openActivitiesCount: openCount,
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // F. GENUINE NOTIFICATION COUNT (Activity/Social notifications + Pending requests)
    // Strictly excluding regular chat messages!
    // ─────────────────────────────────────────────────────────────────────────
    const pendingRequestsCount = connections.filter(
      (c) => c.receiver_id === userId && c.status === 'pending'
    ).length;
    const unreadNotificationCount = tableNotifCount + pendingRequestsCount;

    return {
      profile,
      location,
      nextActivity,
      upcomingActivities,
      unifiedPlans,
      suggestedPeople,
      nearbyActivities,
      quickActivities,
      trySomethingNewActivities,
      allEligibleActivities,
      hobbyRecommendations,
      unreadNotificationCount,
      confirmedBookings,
    };
  }
}
