// Matching Service — 100-point matching algorithm for HobbyCircle
// Calculates compatibility based on:
// Same hobby (+30) | Similar skill (+20) | Compatible time (+20) | Nearby (+20) | Same play style (+10)

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import type {
  ProfileRow,
  HobbyRow,
  UserHobbyRow,
  UserHobbyPlaystyleRow,
  UserAvailabilityRow,
  UserLocationRow,
  SkillLevel,
  ConnectionRow,
} from '../types/database';
import type { UserMatchProfile, MatchScoreBreakdown, SharedHobbyMatch } from '../types/explore';
import { ConnectionService } from './connection.service';
import { AppCacheService } from './cache.service';
import { ProfileService } from './profile.service';

const LOCAL_CONNECTIONS_KEY = '@hobbicircle:local_connections_list';

// Haversine distance calculator in kilometers
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10; // Round to 1 decimal
}

// Skill level numeric rank for proximity calculation
const SKILL_RANKS: Record<SkillLevel, number> = {
  new_to_it: 1,
  beginner: 2,
  intermediate: 3,
  advanced: 4,
  expert: 5,
};

// Map day index to human-readable label
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export interface MatchingCallerContext {
  hobbies?: (UserHobbyRow & { hobby: HobbyRow })[] | Promise<(UserHobbyRow & { hobby: HobbyRow })[]>;
  playstyles?: UserHobbyPlaystyleRow[] | Promise<UserHobbyPlaystyleRow[]>;
  availability?: UserAvailabilityRow[] | Promise<UserAvailabilityRow[]>;
  location?: UserLocationRow | null | Promise<UserLocationRow | null>;
  blockedUserIds?: Set<string> | Promise<Set<string>>;
  connections?: ConnectionRow[] | Promise<ConnectionRow[]>;
}

export class MatchingService {
  /**
   * Calculate a match score between current user and a candidate
   */
  static computeMatchScore(
    currentUser: {
      hobbies: (UserHobbyRow & { hobby: HobbyRow })[];
      playstyles: UserHobbyPlaystyleRow[];
      availability: UserAvailabilityRow[];
      location: UserLocationRow | null;
    },
    candidate: {
      hobbies: (UserHobbyRow & { hobby: HobbyRow })[];
      playstyles: UserHobbyPlaystyleRow[];
      availability: UserAvailabilityRow[];
      location?: UserLocationRow | null;
      distanceKm?: number | null;
    }
  ): {
    score: number;
    breakdown: MatchScoreBreakdown;
    primarySharedHobby?: string;
    primarySharedSkill?: SkillLevel;
    sharedHobbiesList: SharedHobbyMatch[];
    availabilitySummary: string;
    distanceKm: number | null;
  } {
    // 1. Same hobby score (+30 pts)
    const currentHobbyMap = new Map(currentUser.hobbies.map((h) => [h.hobby_id, h]));
    const sharedHobbies: { current: UserHobbyRow & { hobby: HobbyRow }; candidate: UserHobbyRow & { hobby: HobbyRow } }[] = [];

    for (const candHobby of candidate.hobbies) {
      const match = currentHobbyMap.get(candHobby.hobby_id);
      if (match) {
        sharedHobbies.push({ current: match, candidate: candHobby });
      }
    }

    let hobbyScore = 0;
    let skillScore = 0;
    let primarySharedHobby: string | undefined;
    let primarySharedSkill: SkillLevel | undefined;

    if (sharedHobbies.length > 0) {
      // Award base 30 points for hobby match (or scaled if 2+ hobbies)
      hobbyScore = 30;

      // Select top shared hobby for card summary
      const topShared = sharedHobbies[0];
      primarySharedHobby = topShared.candidate.hobby.name;
      primarySharedSkill = topShared.candidate.skill_level;

      // 2. Skill similarity score (+20 pts)
      // Best skill alignment across shared hobbies
      let bestSkillDiff = 99;
      for (const pair of sharedHobbies) {
        const r1 = SKILL_RANKS[pair.current.skill_level] ?? 2;
        const r2 = SKILL_RANKS[pair.candidate.skill_level] ?? 2;
        const diff = Math.abs(r1 - r2);
        if (diff < bestSkillDiff) bestSkillDiff = diff;
      }

      if (bestSkillDiff === 0) {
        skillScore = 20; // Exact skill tier match
      } else if (bestSkillDiff === 1) {
        skillScore = 14; // Adjacent tier (e.g. beginner & intermediate)
      } else if (bestSkillDiff === 2) {
        skillScore = 8;
      } else {
        skillScore = 4;
      }
    } else {
      // Fallback hobby score if no exact hobby overlap
      hobbyScore = 5;
      skillScore = 5;
    }

    // 3. Compatible time / availability (+20 pts)
    let timeScore = 0;
    const currentAvailSet = new Set(
      currentUser.availability.map((a) => `${a.day_of_week}_${a.time_period}`)
    );
    let sharedTimeSlotsCount = 0;

    for (const candSlot of candidate.availability) {
      if (currentAvailSet.has(`${candSlot.day_of_week}_${candSlot.time_period}`)) {
        sharedTimeSlotsCount++;
      }
    }

    if (sharedTimeSlotsCount >= 4) {
      timeScore = 20;
    } else if (sharedTimeSlotsCount >= 2) {
      timeScore = 16;
    } else if (sharedTimeSlotsCount >= 1) {
      timeScore = 10;
    } else {
      timeScore = 4;
    }

    // Availability summary text
    let availabilitySummary = 'Flexible';
    const eveningCount = candidate.availability.filter((a) => a.time_period === 'evening').length;
    const weekendCount = candidate.availability.filter((a) => a.day_of_week >= 5).length;

    if (eveningCount >= 3) {
      availabilitySummary = 'Usually plays evenings';
    } else if (weekendCount >= 2) {
      availabilitySummary = 'Usually weekends';
    } else if (candidate.availability.length > 0) {
      const days = [...new Set(candidate.availability.map((a) => DAY_LABELS[a.day_of_week]))];
      availabilitySummary = `Available ${days.slice(0, 3).join(', ')}`;
    }

    // 4. Geographic distance score (+20 pts)
    let distanceScore = 10;
    let distanceKm: number | null = null;

    if (typeof candidate.distanceKm === 'number') {
      distanceKm = candidate.distanceKm;
      if (distanceKm <= 3) {
        distanceScore = 20;
      } else if (distanceKm <= 7) {
        distanceScore = 17;
      } else if (distanceKm <= 15) {
        distanceScore = 14;
      } else if (distanceKm <= 30) {
        distanceScore = 9;
      } else {
        distanceScore = 5;
      }
    } else if (
      currentUser.location?.latitude &&
      currentUser.location?.longitude &&
      candidate.location?.latitude &&
      candidate.location?.longitude
    ) {
      distanceKm = calculateDistanceKm(
        Number(currentUser.location.latitude),
        Number(currentUser.location.longitude),
        Number(candidate.location.latitude),
        Number(candidate.location.longitude)
      );

      if (distanceKm <= 3) {
        distanceScore = 20;
      } else if (distanceKm <= 7) {
        distanceScore = 17;
      } else if (distanceKm <= 15) {
        distanceScore = 14;
      } else if (distanceKm <= 30) {
        distanceScore = 9;
      } else {
        distanceScore = 5;
      }
    }

    // 5. Playstyle / vibe compatibility (+10 pts)
    let playstyleScore = 0;
    const currentPlaystyles = new Set(currentUser.playstyles.map((p) => p.playstyle));
    const candidatePlaystyles = new Set(candidate.playstyles.map((p) => p.playstyle));
    let matchingPlaystylesCount = 0;

    for (const candPlaystyle of candidatePlaystyles) {
      if (currentPlaystyles.has(candPlaystyle)) {
        matchingPlaystylesCount++;
      }
    }


    if (matchingPlaystylesCount >= 2) {
      playstyleScore = 10;
    } else if (matchingPlaystylesCount === 1) {
      playstyleScore = 7;
    } else {
      playstyleScore = 3;
    }

    const totalScore = Math.min(100, Math.max(25, hobbyScore + skillScore + timeScore + distanceScore + playstyleScore));

    // 6. Individual Hobby Compatibility calculation for each shared hobby
    const sharedHobbiesList: SharedHobbyMatch[] = [];
    for (const pair of sharedHobbies) {
      const hName = pair.candidate.hobby?.name || pair.current.hobby?.name || 'Hobby';
      const r1 = SKILL_RANKS[pair.current.skill_level];
      const r2 = SKILL_RANKS[pair.candidate.skill_level];

      let matchPercentage: number | undefined;

      // Calculate individual compatibility ONLY when supported by actual profile skill data
      if (typeof r1 === 'number' && typeof r2 === 'number') {
        const diff = Math.abs(r1 - r2);
        let skillPts = 25;
        if (diff === 1) skillPts = 18;
        else if (diff === 2) skillPts = 10;
        else if (diff >= 3) skillPts = 4;

        // Playstyle synergy for this specific hobby or general
        const candHobbyPlaystyles = candidate.playstyles
          .filter((p) => p.hobby_id === pair.candidate.hobby_id)
          .map((p) => p.playstyle);
        const userHobbyPlaystyles = currentUser.playstyles
          .filter((p) => p.hobby_id === pair.current.hobby_id)
          .map((p) => p.playstyle);

        let playstylePts = 4;
        if (candHobbyPlaystyles.length > 0 && userHobbyPlaystyles.length > 0) {
          if (candHobbyPlaystyles.some((ps) => userHobbyPlaystyles.includes(ps))) {
            playstylePts = 10;
          }
        } else {
          const genCandPs = candidate.playstyles.map((p) => p.playstyle);
          const genUserPs = currentUser.playstyles.map((p) => p.playstyle);
          if (genCandPs.some((ps) => genUserPs.includes(ps))) {
            playstylePts = 6;
          }
        }

        // Availability overlap
        let timePts = 1;
        if (sharedTimeSlotsCount >= 2) timePts = 5;
        else if (sharedTimeSlotsCount === 1) timePts = 3;

        // Base 60% for sharing this specific hobby + up to 25 + up to 10 + up to 5 = up to 100%
        matchPercentage = Math.min(99, Math.max(50, 60 + skillPts + playstylePts + timePts));
      }

      sharedHobbiesList.push({
        hobbyId: pair.candidate.hobby_id,
        hobbyName: hName,
        candidateSkillLevel: pair.candidate.skill_level,
        userSkillLevel: pair.current.skill_level,
        matchPercentage,
      });
    }

    return {
      score: totalScore,
      breakdown: {
        hobbyScore,
        skillScore,
        timeScore,
        distanceScore,
        playstyleScore,
        totalScore,
      },
      primarySharedHobby,
      primarySharedSkill,
      sharedHobbiesList,
      availabilitySummary,
      distanceKm,
    };
  }

  /**
   * Fetch onboarded members, compute matches against current user, and filter by hobby if selected
   */
  static async getExploreMatches(
    currentUserId: string,
    hobbyFilterId?: string | null,
    callerContext?: MatchingCallerContext
  ): Promise<UserMatchProfile[]> {
    try {
      // ─────────────────────────────────────────────────────────────────────────
      // STAGE A: Fetch caller profile data, caller environment & blocks concurrently (F-02 / FIND-03)
      // Reuses preflight caller context when provided, avoiding duplicate queries.
      // ─────────────────────────────────────────────────────────────────────────
      const hobbiesPromise = callerContext?.hobbies !== undefined
        ? Promise.resolve(callerContext.hobbies)
        : supabase
            .from('user_hobbies')
            .select('*, hobby:hobbies(*)')
            .eq('user_id', currentUserId)
            .then((r) => (r.data ?? []) as (UserHobbyRow & { hobby: HobbyRow })[]);

      const playstylesPromise = callerContext?.playstyles !== undefined
        ? Promise.resolve(callerContext.playstyles)
        : supabase
            .from('user_hobby_playstyles')
            .select('*')
            .eq('user_id', currentUserId)
            .then((r) => (r.data ?? []) as UserHobbyPlaystyleRow[]);

      const availPromise = callerContext?.availability !== undefined
        ? Promise.resolve(callerContext.availability)
        : supabase
            .from('user_availability')
            .select('*')
            .eq('user_id', currentUserId)
            .then((r) => (r.data ?? []) as UserAvailabilityRow[]);

      const locationPromise = callerContext?.location !== undefined
        ? Promise.resolve(callerContext.location)
        : supabase
            .from('user_locations')
            .select('*')
            .eq('user_id', currentUserId)
            .maybeSingle()
            .then((r) => (r.data ?? null) as UserLocationRow | null);

      const blockedPromise = callerContext?.blockedUserIds !== undefined
        ? Promise.resolve(callerContext.blockedUserIds)
        : ConnectionService.getBlockedUserIds(currentUserId);

      const connectionsPromise = callerContext?.connections !== undefined
        ? Promise.resolve(callerContext.connections)
        : supabase
            .from('connections')
            .select('*')
            .or(`requester_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`)
            .then((r) => (r.data ?? []) as ConnectionRow[]);

      const [
        myHobbies,
        myPlaystyles,
        myAvail,
        myLocation,
        blockedUserIds,
        connectionsData,
      ] = await Promise.all([
        hobbiesPromise,
        playstylesPromise,
        availPromise,
        locationPromise,
        blockedPromise,
        connectionsPromise,
      ]);

      const currentUser = {
        hobbies: myHobbies,
        playstyles: myPlaystyles,
        availability: myAvail,
        location: myLocation,
      };

      // Map connections for fast lookup
      const connectionMap = new Map<string, ConnectionRow>();
      connectionsData.forEach((c: ConnectionRow) => {
        const otherId = c.requester_id === currentUserId ? c.receiver_id : c.requester_id;
        connectionMap.set(otherId, c);
      });

      // ─────────────────────────────────────────────────────────────────────────
      // STAGE B: Candidate Identification (Targeted Candidate & Hobby Selection)
      // ─────────────────────────────────────────────────────────────────────────
      let visibleCandidateProfiles: ProfileRow[] = [];
      let resolvedHobbyId: string | null = null;
      let resolvedHobbyName: string | null = null;

      if (hobbyFilterId && hobbyFilterId !== 'All') {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(hobbyFilterId);
        if (isUuid) {
          resolvedHobbyId = hobbyFilterId;
          const { data: hData } = await supabase
            .from('hobbies')
            .select('id, name')
            .eq('id', hobbyFilterId)
            .maybeSingle();
          if (hData) resolvedHobbyName = hData.name;
        } else {
          const cleanName = hobbyFilterId.replace(/^sh-/, '').trim();
          const { data: hData } = await supabase
            .from('hobbies')
            .select('id, name')
            .ilike('name', cleanName)
            .maybeSingle();
          if (hData) {
            resolvedHobbyId = hData.id;
            resolvedHobbyName = hData.name;
          } else {
            resolvedHobbyName = cleanName;
          }
        }

        // Targeted query into user_hobbies
        let potentialUserIds: string[] = [];

        if (resolvedHobbyId) {
          const { data: hobbyUserRows, error: hobbyErr } = await supabase
            .from('user_hobbies')
            .select('user_id')
            .eq('hobby_id', resolvedHobbyId)
            .neq('user_id', currentUserId)
            .limit(100);

          if (!hobbyErr && hobbyUserRows) {
            potentialUserIds = (hobbyUserRows ?? [])
              .map((r) => r.user_id)
              .filter((id) => !blockedUserIds.has(id));
          }
        } else if (resolvedHobbyName) {
          const { data: hobbyUserRows } = await supabase
            .from('user_hobbies')
            .select('user_id, hobby:hobbies!inner(name)')
            .ilike('hobby.name', resolvedHobbyName)
            .neq('user_id', currentUserId)
            .limit(100);

          if (hobbyUserRows) {
            potentialUserIds = (hobbyUserRows ?? [])
              .map((r) => r.user_id)
              .filter((id) => !blockedUserIds.has(id));
          }
        }

        if (potentialUserIds.length > 0) {
          const { data: profilesData } = await supabase
            .from('discoverable_profiles')
            .select(ProfileService.PUBLIC_PROFILE_COLUMNS)
            .in('id', potentialUserIds)
            .limit(50);

          if (profilesData) {
            visibleCandidateProfiles = (profilesData as ProfileRow[]).filter(
              (p) => !blockedUserIds.has(p.id)
            );
          }
        }
      } else {
        // General matching (no hobby filter active): fetch onboarded candidates
        const { data: candidatesProfiles, error: profError } = await supabase
          .from('discoverable_profiles')
          .select(ProfileService.PUBLIC_PROFILE_COLUMNS)
          .neq('id', currentUserId)
          .limit(50);

        if (profError) {
          console.warn('[MatchingService] Error fetching candidate profiles:', profError.message);
          return [];
        }

        visibleCandidateProfiles = ((candidatesProfiles ?? []) as ProfileRow[]).filter(
          (p) => !blockedUserIds.has(p.id)
        );
      }

      // Read local connections from AsyncStorage to ensure instant updates
      let localConnsList: ConnectionRow[] = [];
      try {
        const stored = await AsyncStorage.getItem(LOCAL_CONNECTIONS_KEY);
        if (stored) localConnsList = JSON.parse(stored);
      } catch {}

      const getMergedConnection = (targetId: string) => {
        const remote = connectionMap.get(targetId);
        if (remote) return remote;
        const local = localConnsList.find(
          (c) =>
            (c.requester_id === currentUserId && c.receiver_id === targetId) ||
            (c.receiver_id === currentUserId && c.requester_id === targetId)
        );
        return local || null;
      };

      if (visibleCandidateProfiles.length === 0) {
        return [];
      }

      const candidateIds = visibleCandidateProfiles.map((p) => p.id);

      // ─────────────────────────────────────────────────────────────────────────
      // STAGE C: Candidate Child Data & Secure Distance RPC (F-01 & F-02)
      // ─────────────────────────────────────────────────────────────────────────
      // F-01: Use server-authoritative RPC get_candidate_distances.
      // Candidate user_locations is NEVER directly queried.
      const [
        { data: candHobbiesData },
        { data: candPlaystylesData },
        { data: candAvailData },
        { data: distancesData, error: distRpcError },
      ] = await Promise.all([
        supabase
          .from('user_hobbies')
          .select('*, hobby:hobbies(*)')
          .in('user_id', candidateIds),
        supabase
          .from('user_hobby_playstyles')
          .select('*')
          .in('user_id', candidateIds),
        supabase
          .from('user_availability')
          .select('*')
          .in('user_id', candidateIds),
        supabase.rpc('get_candidate_distances', {
          candidate_user_ids: candidateIds,
        }),
      ]);

      if (distRpcError) {
        console.warn('[MatchingService] get_candidate_distances RPC warning:', distRpcError.message);
      }

      // Group candidate data by user_id
      const hobbiesByUser = new Map<string, (UserHobbyRow & { hobby: HobbyRow })[]>();
      (candHobbiesData ?? []).forEach((h: UserHobbyRow & { hobby: HobbyRow }) => {
        const list = hobbiesByUser.get(h.user_id) ?? [];
        list.push(h);
        hobbiesByUser.set(h.user_id, list);
      });

      const playstylesByUser = new Map<string, UserHobbyPlaystyleRow[]>();
      (candPlaystylesData ?? []).forEach((p: UserHobbyPlaystyleRow) => {
        const list = playstylesByUser.get(p.user_id) ?? [];
        list.push(p);
        playstylesByUser.set(p.user_id, list);
      });

      const availByUser = new Map<string, UserAvailabilityRow[]>();
      (candAvailData ?? []).forEach((a: UserAvailabilityRow) => {
        const list = availByUser.get(a.user_id) ?? [];
        list.push(a);
        availByUser.set(a.user_id, list);
      });

      // Map distances returned by secure RPC (F-01)
      const distanceByUserId = new Map<string, { city: string | null; distanceKm: number | null }>();
      (distancesData ?? []).forEach((row: { user_id: string; city: string | null; distance_km: number | null }) => {
        distanceByUserId.set(row.user_id, {
          city: row.city ?? null,
          distanceKm: typeof row.distance_km === 'number' ? Number(row.distance_km) : null,
        });
      });

      // ─────────────────────────────────────────────────────────────────────────
      // STAGE D: Compute Matches & Rank
      // ─────────────────────────────────────────────────────────────────────────
      const matches: UserMatchProfile[] = [];

      for (const candidateProfile of visibleCandidateProfiles) {
        const candHobbies = hobbiesByUser.get(candidateProfile.id) ?? [];
        const candPlaystyles = playstylesByUser.get(candidateProfile.id) ?? [];
        const candAvail = availByUser.get(candidateProfile.id) ?? [];
        const distInfo = distanceByUserId.get(candidateProfile.id);

        // Apply hobby filter if selected (strict defense in depth)
        if (resolvedHobbyId || resolvedHobbyName) {
          const hasHobby = candHobbies.some((h) => {
            const hId = (h.hobby_id || h.hobby?.id || '').toLowerCase().trim();
            const hName = (h.hobby?.name || '').toLowerCase().trim();
            return (
              (resolvedHobbyId && hId === resolvedHobbyId.toLowerCase().trim()) ||
              (resolvedHobbyName && hName === resolvedHobbyName.toLowerCase().trim())
            );
          });
          if (!hasHobby) continue;
        }

        const matchResult = this.computeMatchScore(currentUser, {
          hobbies: candHobbies,
          playstyles: candPlaystyles,
          availability: candAvail,
          distanceKm: distInfo?.distanceKm ?? null,
        });

        const connection = getMergedConnection(candidateProfile.id);

        matches.push({
          profile: candidateProfile,
          hobbies: candHobbies,
          playstyles: candPlaystyles,
          availability: candAvail,
          city: distInfo?.city ?? null,
          distanceKm: matchResult.distanceKm,
          matchScore: matchResult.score,
          breakdown: matchResult.breakdown,
          sharedHobbyName: matchResult.primarySharedHobby ?? (candHobbies[0]?.hobby?.name || 'General'),
          sharedSkillLevel: matchResult.primarySharedSkill ?? (candHobbies[0]?.skill_level || 'beginner'),
          sharedHobbiesList: matchResult.sharedHobbiesList,
          availabilitySummary: matchResult.availabilitySummary,
          connectionStatus: connection?.status ?? null,
          connectionId: connection?.id ?? null,
          isConnectionRequester: connection?.requester_id === currentUserId,
        });
      }

      // Cache all candidate profiles and hobbies in memory for instant full-screen profile opening
      matches.forEach((m) => {
        if (m.profile?.id) {
          AppCacheService.set(`public-profile:${m.profile.id}`, m.profile, AppCacheService.TTL.PROFILE);
          if (m.hobbies && m.hobbies.length > 0) {
            AppCacheService.set(`user_hobbies:${m.profile.id}`, m.hobbies, AppCacheService.TTL.STATIC);
          }
        }
      });

      // Sort descending by match score
      matches.sort((a, b) => b.matchScore - a.matchScore);

      return matches;
    } catch (err) {
      console.warn('[MatchingService] getExploreMatches unexpected error:', err);
      return [];
    }
  }
}
