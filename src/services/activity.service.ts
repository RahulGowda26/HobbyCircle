// Activity Service — Creation, browsing, joining, and leaving hobby activity sessions

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import type {
  ActivityRow,
  ActivityWithDetails,
  ActivitySkillLevel,
  HobbyRow,
  ProfileRow,
  ActivityParticipantRow,
  ParticipantStatus,
  UserLocationRow,
  ActivityApprovalStatus,
} from '../types/database';
import { calculateDistanceKm } from './matching.service';
import { isActivityUpcoming, isActivityEnded } from '../utils/activityDate';
import { ChatMediaService } from './chat-media.service';
import { ProfileService } from './profile.service';
import { SyncService } from './sync.service';
import type { MediaAttachment, MediaUploadInput } from '../types/media';


export interface CreateActivityPayload {
  hobby_id: string;
  title: string;
  description?: string;
  scheduled_at: string; // ISO string
  end_at: string; // ISO string; absolute instant
  location_name: string;
  latitude?: number | null;
  longitude?: number | null;
  max_participants: number | null;
  skill_level: ActivitySkillLevel;
  who_can_join?: 'everyone' | 'invite_only';
  community_id?: string | null;
  approval_status?: ActivityApprovalStatus;
  photo_url?: string | null;
  /** Stable across retries of one plan-creation attempt; null for other flows. */
  creation_request_id?: string;
}

export interface ActivitySenderProfile {
  id: string;
  first_name: string;
  avatar_url: string | null;
}

export class ActivityService {
  // Activity group chat sender profile caches & in-flight fetch deduplication (FIND-09)
  private static activityProfileCaches = new Map<string, Map<string, ActivitySenderProfile>>();
  private static activityPendingProfileFetches = new Map<string, Map<string, Promise<ActivitySenderProfile>>>();

  /**
   * Prime or update sender profiles in the activity group chat cache (FIND-09)
   */
  static primeActivitySenderProfile(
    activityId: string,
    senderId: string,
    profile: { first_name?: string | null; avatar_url?: string | null }
  ): void {
    if (!this.activityProfileCaches.has(activityId)) {
      this.activityProfileCaches.set(activityId, new Map());
    }
    this.activityProfileCaches.get(activityId)!.set(senderId, {
      id: senderId,
      first_name: profile.first_name || 'Member',
      avatar_url: profile.avatar_url || null,
    });
  }

  private static async attachPublicProfiles(rows: any[]): Promise<any[]> {
    if (!rows || rows.length === 0) return [];
    const profileMap = await ProfileService.getPublicProfilesMap([
      ...rows.map((r) => r.creator_id),
      ...rows.flatMap((r) => (r.participants || []).map((p: any) => p.user_id)),
    ]);
    return rows.map((row) => ({
      ...row,
      creator: profileMap[row.creator_id] || null,
      participants: (row.participants || []).map((p: any) => ({
        ...p,
        profile: profileMap[p.user_id] || null,
      })),
    }));
  }
  /**
   * Fetch active/open activities, optionally filtered by hobby
   */
  static async getActivities(
    currentUserId: string,
    hobbyId?: string | null,
    callerLocationPromiseOrValue?:
      | UserLocationRow
      | { latitude?: number | string | null; longitude?: number | string | null }
      | null
      | Promise<UserLocationRow | { latitude?: number | string | null; longitude?: number | string | null } | null>,
    options?: { includePast?: boolean; limit?: number; offset?: number }
  ): Promise<ActivityWithDetails[]> {
    try {
      const offset = Math.max(0, options?.offset ?? 0);
      const limit = options?.limit ?? (options?.includePast ? 50 : 40);
      let query = supabase
        .from('activities')
        .select(`
          *,
          hobby:hobbies(*),
          participants:activity_participants(*)
        `);

      if (options?.includePast) {
        query = query.order('scheduled_at', { ascending: false }).range(offset, offset + limit - 1);
      } else {
        query = query
          .in('status', ['open', 'full'])
          .gt('end_at', new Date().toISOString())
          .order('scheduled_at', { ascending: true })
          .range(offset, offset + limit - 1);
      }

      let resolvedHobbyId: string | null = null;
      if (hobbyId) {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(hobbyId);
        if (isUuid) {
          resolvedHobbyId = hobbyId;
        } else {
          // Resolve hobby by name / slug
          const cleanName = hobbyId.replace(/^cat-/, '').trim();
          const { data: matchedHobby } = await supabase
            .from('hobbies')
            .select('id')
            .or(`name.ilike.%${cleanName}%,name.ilike.${hobbyId}`)
            .limit(1)
            .maybeSingle();
          if (matchedHobby?.id) {
            resolvedHobbyId = matchedHobby.id;
          }
        }
      }

      if (resolvedHobbyId) {
        query = query.eq('hobby_id', resolvedHobbyId);
      }

      let { data, error } = await query;

      // Graceful fallback if remote DB does not yet have end_at column (Postgres 42703)
      if (error && (error.code === '42703' || error.message?.includes('end_at'))) {
        let fallbackQuery = supabase
          .from('activities')
          .select(`
            *,
            hobby:hobbies(*),
            participants:activity_participants(*)
          `);

        if (options?.includePast) {
          fallbackQuery = fallbackQuery
            .order('scheduled_at', { ascending: false })
            .range(offset, offset + limit - 1);
        } else {
          fallbackQuery = fallbackQuery
            .in('status', ['open', 'full'])
            .order('scheduled_at', { ascending: true })
            .range(offset, offset + limit - 1);
        }

        if (resolvedHobbyId) {
          fallbackQuery = fallbackQuery.eq('hobby_id', resolvedHobbyId);
        }

        const fallbackResult = await fallbackQuery;
        if (!fallbackResult.error) {
          const nowMs = Date.now();
          data = (fallbackResult.data ?? []).filter((row: any) => {
            if (options?.includePast) return true;
            const endMs = row.end_at
              ? new Date(row.end_at).getTime()
              : new Date(row.scheduled_at).getTime() + 60 * 60 * 1000;
            return endMs > nowMs;
          });
          error = null;
        }
      }

      if (error) {
        console.warn('[ActivityService] getActivities error:', error.message);
        return [];
      }

      // Fetch user location to calculate distance if available (or reuse preflight caller location - FIND-03)
      let myLocation: { latitude?: number | string | null; longitude?: number | string | null } | null = null;
      if (callerLocationPromiseOrValue !== undefined) {
        myLocation = await callerLocationPromiseOrValue;
      } else {
        const { data } = await supabase
          .from('user_locations')
          .select('latitude, longitude')
          .eq('user_id', currentUserId)
          .maybeSingle();
        myLocation = data;
      }

      const hydratedData = await this.attachPublicProfiles(data ?? []);
      const activities = hydratedData.map((row: any) => {
        const userParticipant = (row.participants ?? []).find(
          (p: any) => p.user_id === currentUserId
        );
        const userParticipantStatus = userParticipant?.status ?? null;
        const isUserJoined =
          row.creator_id === currentUserId ||
          userParticipantStatus === 'accepted' ||
          userParticipantStatus === 'joined';

        const acceptedParticipants = (row.participants ?? []).filter(
          (p: any) => p.status === 'accepted' || p.status === 'joined'
        );
        const pendingRequests = (row.participants ?? []).filter(
          (p: any) => p.status === 'requested'
        );

        let distanceKm: number | null = null;
        if (
          myLocation?.latitude &&
          myLocation?.longitude &&
          row.latitude &&
          row.longitude
        ) {
          distanceKm = calculateDistanceKm(
            Number(myLocation.latitude),
            Number(myLocation.longitude),
            Number(row.latitude),
            Number(row.longitude)
          );
        }

        const effectiveEndAt =
          row.end_at ||
          new Date(new Date(row.scheduled_at).getTime() + 60 * 60 * 1000).toISOString();

        return {
          ...row,
          end_at: effectiveEndAt,
          is_user_joined: isUserJoined,
          user_participant_status: userParticipantStatus,
          accepted_participants: acceptedParticipants,
          pending_requests: pendingRequests,
          distance_km: distanceKm,
        } as ActivityWithDetails;
      });

      return activities;
    } catch (err) {
      console.warn('[ActivityService] getActivities unexpected error:', err);
      return [];
    }
  }

  /**
   * Fetch counts of upcoming open activities grouped by hobby_id
   */
  static async getUpcomingActivityCountsByHobby(): Promise<Record<string, number>> {
    try {
      const { data, error } = await supabase
        .from('activities')
        .select('hobby_id')
        .in('status', ['open', 'full']);

      if (error || !data) return {};

      const counts: Record<string, number> = {};
      data.forEach((row: any) => {
        if (row.hobby_id) {
          counts[row.hobby_id] = (counts[row.hobby_id] || 0) + 1;
        }
      });
      return counts;
    } catch {
      return {};
    }
  }

  /**
   * Fetch only activities that the current user has created or joined.
   * Far lighter and faster than fetching all city activities for Profile / Chat.
   */
  static async getMyActivities(currentUserId: string): Promise<ActivityWithDetails[]> {
    try {
      // 1. Get IDs of activities user participates in
      const { data: participations } = await supabase
        .from('activity_participants')
        .select('activity_id')
        .eq('user_id', currentUserId);

      const joinedIds = (participations || []).map((p: any) => p.activity_id);

      // 2. Query only activities created by user OR in joinedIds
      let query = supabase
        .from('activities')
        .select(`
          *,
          hobby:hobbies(*),
          participants:activity_participants(*)
        `)
        .order('scheduled_at', { ascending: false })
        .limit(20);

      if (joinedIds.length > 0) {
        query = query.or(`creator_id.eq.${currentUserId},id.in.(${joinedIds.join(',')})`);
      } else {
        query = query.eq('creator_id', currentUserId);
      }

      const { data, error } = await query;
      if (error) {
        console.warn('[ActivityService] getMyActivities error:', error.message);
        return [];
      }

      const hydratedData = await this.attachPublicProfiles(data ?? []);
      return hydratedData.map((row: any) => {
        const userParticipant = (row.participants ?? []).find(
          (p: any) => p.user_id === currentUserId
        );
        const userParticipantStatus = userParticipant?.status ?? null;
        const isUserJoined =
          row.creator_id === currentUserId ||
          userParticipantStatus === 'accepted' ||
          userParticipantStatus === 'joined';

        const acceptedParticipants = (row.participants ?? []).filter(
          (p: any) => p.status === 'accepted' || p.status === 'joined'
        );
        const pendingRequests = (row.participants ?? []).filter(
          (p: any) => p.status === 'requested'
        );

        return {
          ...row,
          is_user_joined: isUserJoined,
          user_participant_status: userParticipantStatus,
          accepted_participants: acceptedParticipants,
          pending_requests: pendingRequests,
        } as ActivityWithDetails;
      });
    } catch (err) {
      console.warn('[ActivityService] getMyActivities unexpected error:', err);
      return [];
    }
  }

  /**
   * Fetch a single activity by ID with full details
   */
  static async getActivityById(
    activityId: string,
    currentUserId?: string
  ): Promise<ActivityWithDetails | null> {
    try {
      const { data, error } = await supabase
        .from('activities')
        .select(`
          *,
          hobby:hobbies(*),
          participants:activity_participants(*)
        `)
        .eq('id', activityId)
        .maybeSingle();

      if (error || !data) {
        return null;
      }

      const [hydrated] = await this.attachPublicProfiles([data]);
      const rowData = hydrated || data;

      const userParticipant = currentUserId
        ? (rowData.participants ?? []).find((p: any) => p.user_id === currentUserId)
        : null;
      const userParticipantStatus = userParticipant?.status ?? null;
      const isUserJoined = currentUserId
        ? rowData.creator_id === currentUserId ||
          userParticipantStatus === 'accepted' ||
          userParticipantStatus === 'joined'
        : false;

      const acceptedParticipants = (rowData.participants ?? []).filter(
        (p: any) => p.status === 'accepted' || p.status === 'joined'
      );
      const pendingRequests = (rowData.participants ?? []).filter(
        (p: any) => p.status === 'requested'
      );

      const effectiveEndAt =
        rowData.end_at ||
        new Date(new Date(rowData.scheduled_at).getTime() + 60 * 60 * 1000).toISOString();

      return {
        ...rowData,
        end_at: effectiveEndAt,
        is_user_joined: isUserJoined,
        user_participant_status: userParticipantStatus,
        accepted_participants: acceptedParticipants,
        pending_requests: pendingRequests,
      } as ActivityWithDetails;
    } catch {
      return null;
    }
  }

  /** Fetch historical activities without deleting or mutating them. */
  static async getPastActivities(userId: string): Promise<ActivityWithDetails[]> {
    const nowIso = new Date().toISOString();
    let { data, error } = await supabase
      .from('activities')
      .select(`
        *,
        hobby:hobbies(*),
        participants:activity_participants(*)
      `)
      .or(`status.in.(completed,cancelled),end_at.lte.${nowIso}`)
      .order('scheduled_at', { ascending: false });

    // Fallback if end_at is not on remote DB
    if (error && (error.code === '42703' || error.message?.includes('end_at'))) {
      const fallbackResult = await supabase
        .from('activities')
        .select(`
          *,
          hobby:hobbies(*),
          participants:activity_participants(*)
        `)
        .order('scheduled_at', { ascending: false });

      if (!fallbackResult.error) {
        const nowMs = Date.now();
        data = (fallbackResult.data ?? []).filter((row: any) => {
          if (row.status === 'completed' || row.status === 'cancelled') return true;
          const endMs = row.end_at
            ? new Date(row.end_at).getTime()
            : new Date(row.scheduled_at).getTime() + 60 * 60 * 1000;
          return endMs <= nowMs;
        });
        error = null;
      }
    }

    if (error) {
      console.warn('[ActivityService] getPastActivities error:', error.message);
      return [];
    }

    const filteredPast = (data ?? []).filter((row: any) =>
      row.creator_id === userId ||
      (row.participants ?? []).some((p: any) => p.user_id === userId && p.status !== 'left')
    );
    const hydratedPast = await this.attachPublicProfiles(filteredPast);
    return hydratedPast.map((row: any) => ({
      ...row,
      end_at:
        row.end_at ||
        new Date(new Date(row.scheduled_at).getTime() + 60 * 60 * 1000).toISOString(),
    })) as ActivityWithDetails[];
  }

  /**
   * Fetch player's completed and upcoming activities with activity statistics
   */
  static async getUserProfileActivities(userId: string): Promise<{
    completed: ActivityWithDetails[];
    upcoming: ActivityWithDetails[];
    stats: {
      activitiesJoined: number;
      activitiesHosted: number;
      completedCount: number;
      noShows: number;
      firstActivityDate: string | null;
    };
  }> {
    const defaultRes = {
      completed: [] as ActivityWithDetails[],
      upcoming: [] as ActivityWithDetails[],
      stats: {
        activitiesJoined: 0,
        activitiesHosted: 0,
        completedCount: 0,
        noShows: 0,
        firstActivityDate: null as string | null,
      },
    };

    if (!userId) return defaultRes;

    try {
      // 1. Get participant records for user
      const { data: participations } = await supabase
        .from('activity_participants')
        .select('activity_id, status')
        .eq('user_id', userId)
        .in('status', ['joined', 'accepted']);

      const joinedIds = (participations || []).map((p: any) => p.activity_id);

      // 2. Query all activities user created or joined
      let query = supabase
        .from('activities')
        .select(`
          *,
          hobby:hobbies(*),
          participants:activity_participants(*)
        `)
        .order('scheduled_at', { ascending: false });

      if (joinedIds.length > 0) {
        query = query.or(`creator_id.eq.${userId},id.in.(${joinedIds.join(',')})`);
      } else {
        query = query.eq('creator_id', userId);
      }

      const { data, error } = await query;
      if (error || !data) {
        if (error) console.warn('[ActivityService] getUserProfileActivities error:', error.message);
        return defaultRes;
      }

      const hydratedData = await this.attachPublicProfiles(data);
      const nowMs = Date.now();
      const completed: ActivityWithDetails[] = [];
      const upcoming: ActivityWithDetails[] = [];
      let hostedCount = 0;
      let earliestDate: Date | null = null;

      for (const row of hydratedData) {
        if (row.creator_id === userId) hostedCount++;
        const sched = new Date(row.scheduled_at);
        if (!isNaN(sched.getTime())) {
          if (!earliestDate || sched < earliestDate) earliestDate = sched;
        }

        const isUserJoined = true;
        const acceptedParticipants = (row.participants ?? []).filter(
          (p: any) => p.status === 'accepted' || p.status === 'joined'
        );
        const activityItem: ActivityWithDetails = {
          ...row,
          is_user_joined: isUserJoined,
          accepted_participants: acceptedParticipants,
          pending_requests: [],
        };

        if (row.status === 'completed') {
          completed.push(activityItem);
        } else if (row.status !== 'cancelled') {
          // Authoritative end-of-event check: Ongoing and future activities stay upcoming;
          // activities whose scheduled end time has elapsed move to completed/past.
          if (isActivityUpcoming(row, nowMs) && (row.status === 'open' || row.status === 'full')) {
            upcoming.push(activityItem);
          } else {
            completed.push(activityItem);
          }
        }
      }

      return {
        completed,
        upcoming,
        stats: {
          activitiesJoined: data.length,
          activitiesHosted: hostedCount,
          completedCount: completed.length,
          noShows: 0,
          firstActivityDate: earliestDate ? earliestDate.toISOString() : null,
        },
      };
    } catch (err: any) {
      console.warn('[ActivityService] getUserProfileActivities exception:', err?.message);
      return defaultRes;
    }
  }

  /**
   * Create a new activity session and automatically add the creator as the first participant
   */
  static async createActivity(
    creatorId: string,
    payload: CreateActivityPayload
  ): Promise<ActivityWithDetails> {
    if (new Date(payload.end_at).getTime() <= new Date(payload.scheduled_at).getTime()) {
      throw new Error('Activity end time must be after its start time.');
    }

    // 1. Insert activity
    const insertPayload: any = {
      creator_id: creatorId,
      hobby_id: payload.hobby_id,
      title: payload.title.trim(),
      description: payload.description?.trim() || null,
      scheduled_at: payload.scheduled_at,
      end_at: payload.end_at,
      location_name: payload.location_name.trim(),
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
      max_participants: payload.max_participants,
      skill_level: payload.skill_level,
      who_can_join: payload.who_can_join || 'everyone',
      status: 'open',
      ...(payload.photo_url ? { photo_url: payload.photo_url } : {}),
      ...(payload.community_id ? { community_id: payload.community_id } : {}),
      ...(payload.approval_status ? { approval_status: payload.approval_status } : {}),
      ...(payload.creation_request_id ? { creation_request_id: payload.creation_request_id } : {}),
    };

    let { data: newActivity, error: actError } = await supabase
      .from('activities')
      .insert(insertPayload)
      .select(`
        *,
        hobby:hobbies(*)
      `)
      .single();

    // Recover an existing activity only when the stable request key and
    // the complete creation payload match the original attempt.
    const recoverDuplicateCreation = async () => {
      if (!payload.creation_request_id) return false;

      const recovered = await supabase
        .from('activities')
        .select(`
          *,
          hobby:hobbies(*)
        `)
        .eq('creator_id', creatorId)
        .eq('creation_request_id', payload.creation_request_id)
        .maybeSingle();

      if (recovered.error || !recovered.data) return false;

      const existing = recovered.data as any;
      const sameNullable = (left: unknown, right: unknown) =>
        (left ?? null) === (right ?? null);
      const sameTimestamp = (left: string, right: string) =>
        new Date(left).getTime() === new Date(right).getTime();

      const sameAttempt =
        existing.creator_id === creatorId &&
        existing.hobby_id === insertPayload.hobby_id &&
        existing.title === insertPayload.title &&
        sameNullable(existing.description, insertPayload.description) &&
        sameTimestamp(existing.scheduled_at, insertPayload.scheduled_at) &&
        sameTimestamp(existing.end_at, insertPayload.end_at) &&
        existing.location_name === insertPayload.location_name &&
        sameNullable(existing.latitude, insertPayload.latitude) &&
        sameNullable(existing.longitude, insertPayload.longitude) &&
        sameNullable(existing.max_participants, insertPayload.max_participants) &&
        existing.skill_level === insertPayload.skill_level &&
        existing.who_can_join === insertPayload.who_can_join &&
        sameNullable(existing.community_id, insertPayload.community_id) &&
        existing.approval_status === (insertPayload.approval_status ?? 'published') &&
        sameNullable(existing.photo_url, insertPayload.photo_url ?? null) &&
        existing.status === insertPayload.status;

      if (!sameAttempt) {
        throw new Error(
          'This activity retry key belongs to a different creation request. Start a new activity attempt.'
        );
      }

      newActivity = existing;
      actError = null;
      return true;
    };

    // A unique-key conflict may mean a previous attempt already committed.
    if (actError?.code === '23505' && payload.creation_request_id) {
      await recoverDuplicateCreation();
    }

    // Compatibility fallback for deployments missing end_at or who_can_join.
    // Keep it intact until the target schema is confirmed to support both.
    if (
      actError &&
      (actError.code === '42703' ||
        actError.message?.includes('end_at') ||
        actError.message?.includes('who_can_join'))
    ) {
      const fallbackPayload = { ...insertPayload };
      delete fallbackPayload.end_at;
      delete fallbackPayload.who_can_join;

      const retry = await supabase
        .from('activities')
        .insert(fallbackPayload)
        .select(`
          *,
          hobby:hobbies(*)
        `)
        .single();

      if (!retry.error && retry.data) {
        newActivity = {
          ...retry.data,
          end_at: payload.end_at,
          who_can_join: payload.who_can_join || 'everyone',
        };
        actError = null;
      } else {
        actError = retry.error;

        // The fallback insert can also encounter the same request key.
        if (retry.error?.code === '23505' && payload.creation_request_id) {
          await recoverDuplicateCreation();
        }
      }
    }

    if (actError || !newActivity) {
      console.warn('[ActivityService] createActivity error:', actError?.message);
      throw new Error('Activity could not be published. Please try again.');
    }

    const creatorProfileMap = await ProfileService.getPublicProfilesMap([creatorId]);
    (newActivity as any).creator = creatorProfileMap[creatorId] || null;

    // 2. Ensure the creator's participation is persisted before reporting success.
    const { error: partError } = await supabase
      .from('activity_participants')
      .insert({
        activity_id: newActivity.id,
        user_id: creatorId,
        status: 'accepted',
      });

    // A duplicate insert can occur when recovering an activity after a retry.
    // In that case, verify the existing row rather than assuming it is accepted.
    const { data: creatorParticipant, error: participantLookupError } = await supabase
      .from('activity_participants')
      .select('id, activity_id, user_id, status, created_at')
      .eq('activity_id', newActivity.id)
      .eq('user_id', creatorId)
      .maybeSingle();

    if (participantLookupError || !creatorParticipant) {
      console.warn(
        '[ActivityService] creator participation could not be verified:',
        participantLookupError?.message || partError?.message || 'Participant row not found.'
      );
      throw new Error(
        'The activity was created, but your participation could not be confirmed. Refresh your activities before retrying.'
      );
    }

    if (creatorParticipant.status !== 'accepted' && creatorParticipant.status !== 'joined') {
      throw new Error(
        'The activity exists, but your participation is not confirmed. Refresh your activities before retrying.'
      );
    }

    const persistedParticipant = {
      ...creatorParticipant,
      profile: newActivity.creator,
    };

    SyncService.emitActivitiesChanged({ action: 'create', activityId: newActivity.id });

    return {
      ...newActivity,
      participants: [persistedParticipant],
      is_user_joined: true,
      user_participant_status: creatorParticipant.status,
      accepted_participants: [persistedParticipant],
      pending_requests: [],
    } as ActivityWithDetails;
  }

  /**
   * Request to join an activity session (server-authoritative RPC)
   */
  static async requestToJoin(activityId: string): Promise<{ success: boolean; status: string }> {
    const { data, error } = await supabase.rpc('request_to_join_activity', {
      p_activity_id: activityId,
    });
    if (error) {
      console.warn('[ActivityService] requestToJoin error:', error.message);
      throw new Error(error.message);
    }
    const result = (data as { success: boolean; status: string }) || { success: true, status: 'requested' };
    SyncService.emitActivitiesChanged({ action: 'join', activityId, data: result });
    return result;
  }

  /**
   * Alias for backward compatibility — requests to join the session
   */
  static async joinActivity(activityId: string, _userId?: string): Promise<{ success: boolean; status: string }> {
    return this.requestToJoin(activityId);
  }

  /**
   * Submit RSVP for an activity session (Going, Maybe, Can't Go)
   */
  static async rsvp(
    activityId: string,
    userId: string,
    status: 'going' | 'maybe' | 'cant_go'
  ): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem('@hobbicircle:activity_rsvps');
      const rsvpMap: Record<string, string> = stored ? JSON.parse(stored) : {};
      rsvpMap[activityId] = status;
      await AsyncStorage.setItem('@hobbicircle:activity_rsvps', JSON.stringify(rsvpMap));
    } catch {}

    try {
      if (status === 'going') {
        await this.requestToJoin(activityId).catch(() => {});
      } else if (status === 'cant_go') {
        await this.leaveActivity(activityId).catch(() => {});
      }
    } catch {}

    SyncService.emitActivitiesChanged({ action: 'rsvp', activityId });
  }

  /**
   * Get user's saved RSVP for an activity
   */
  static async getUserRsvp(activityId: string, _userId?: string): Promise<'going' | 'maybe' | 'cant_go' | null> {
    try {
      const stored = await AsyncStorage.getItem('@hobbicircle:activity_rsvps');
      if (stored) {
        const rsvpMap: Record<string, string> = JSON.parse(stored);
        if (rsvpMap[activityId]) return rsvpMap[activityId] as any;
      }
    } catch {}
    return null;
  }

  /**
   * Cancel a pending join request (participant only)
   */
  static async cancelJoinRequest(activityId: string): Promise<void> {
    const { error } = await supabase.rpc('cancel_activity_join_request', {
      p_activity_id: activityId,
    });
    if (error) {
      console.warn('[ActivityService] cancelJoinRequest error:', error.message);
      throw new Error(error.message);
    }
    SyncService.emitActivitiesChanged({ action: 'cancel_request', activityId });
  }

  /**
   * Review a pending join request (host only: accept or decline)
   */
  static async reviewJoinRequest(
    activityId: string,
    participantUserId: string,
    action: 'accept' | 'decline'
  ): Promise<void> {
    const { error } = await supabase.rpc('review_activity_join_request', {
      p_activity_id: activityId,
      p_participant_user_id: participantUserId,
      p_action: action,
    });
    if (error) {
      console.warn('[ActivityService] reviewJoinRequest error:', error.message);
      throw new Error(error.message);
    }
    SyncService.emitActivitiesChanged({ action, activityId, data: { participantUserId } });
  }

  /**
   * Remove an accepted participant (host only)
   */
  static async removeParticipant(activityId: string, participantUserId: string): Promise<void> {
    const { error } = await supabase.rpc('remove_activity_participant', {
      p_activity_id: activityId,
      p_participant_user_id: participantUserId,
    });
    if (error) {
      console.warn('[ActivityService] removeParticipant error:', error.message);
      throw new Error(error.message);
    }
    SyncService.emitActivitiesChanged({ action: 'remove', activityId, data: { participantUserId } });
  }

  /**
   * Leave an activity session (participant only)
   */
  static async leaveActivity(activityId: string, _userId?: string): Promise<void> {
    const { error } = await supabase.rpc('leave_activity', {
      p_activity_id: activityId,
    });
    if (error) {
      console.warn('[ActivityService] leaveActivity error:', error.message);
      throw new Error(error.message);
    }
    SyncService.emitActivitiesChanged({ action: 'leave', activityId });
  }

  /**
   * Set participant limit (host only: number >= 2 or null for no limit)
   */
  static async setParticipantLimit(activityId: string, maxParticipants: number | null): Promise<void> {
    const { error } = await supabase.rpc('set_activity_participant_limit', {
      p_activity_id: activityId,
      p_max_participants: maxParticipants,
    });
    if (error) {
      console.warn('[ActivityService] setParticipantLimit error:', error.message);
      throw new Error(error.message);
    }
    SyncService.emitActivitiesChanged({ action: 'update_limit', activityId });
  }

  /**
   * Close or reopen requests to join (host only)
   */
  static async setRequestsClosed(activityId: string, requestsClosed: boolean): Promise<void> {
    const { error } = await supabase.rpc('set_activity_requests_closed', {
      p_activity_id: activityId,
      p_requests_closed: requestsClosed,
    });
    if (error) {
      console.warn('[ActivityService] setRequestsClosed error:', error.message);
      throw new Error(error.message);
    }
    SyncService.emitActivitiesChanged({ action: 'update_requests_closed', activityId });
  }

  /**
   * Cancel an activity session (creator only)
   */
  static async cancelActivity(activityId: string, _creatorId?: string): Promise<boolean> {
    try {
      const { error } = await supabase.rpc('cancel_activity_session', {
        p_activity_id: activityId,
      });
      if (error) {
        console.warn('[ActivityService] cancelActivity error:', error.message);
        return false;
      }
      SyncService.emitActivitiesChanged({ action: 'cancel', activityId });
      return true;
    } catch (err) {
      console.warn('[ActivityService] cancelActivity exception:', err);
      return false;
    }
  }

  /**
   * Update activity details (creator only — enforced by RLS)
   */
  static async updateActivity(
    activityId: string,
    updates: {
      title?: string;
      description?: string | null;
      location_name?: string;
      scheduled_at?: string;
      end_at?: string;
      instructions?: string | null;
      eligibility_criteria?: string | null;
      skill_level?: ActivitySkillLevel;
    }
  ): Promise<void> {
    const safeUpdates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (updates.title !== undefined) safeUpdates.title = updates.title;
    if (updates.description !== undefined) safeUpdates.description = updates.description;
    if (updates.location_name !== undefined) safeUpdates.location_name = updates.location_name;
    if (updates.scheduled_at !== undefined) safeUpdates.scheduled_at = updates.scheduled_at;
    if (updates.end_at !== undefined) safeUpdates.end_at = updates.end_at;
    if (updates.instructions !== undefined) safeUpdates.instructions = updates.instructions;
    if (updates.eligibility_criteria !== undefined) safeUpdates.eligibility_criteria = updates.eligibility_criteria;
    if (updates.skill_level !== undefined) safeUpdates.skill_level = updates.skill_level;

    const { error } = await supabase
      .from('activities')
      .update(safeUpdates)
      .eq('id', activityId);

    if (error) {
      console.warn('[ActivityService] updateActivity error:', error.message);
      throw new Error(error.message);
    }
    SyncService.emitActivitiesChanged({ action: 'update', activityId });
  }

  /**
   * Mark an activity as completed (creator only — enforced by RLS)
   */
  static async completeActivity(activityId: string): Promise<void> {
    const { error } = await supabase
      .from('activities')
      .update({
        status: 'completed',
        updated_at: new Date().toISOString(),
      })
      .eq('id', activityId);

    if (error) {
      console.warn('[ActivityService] completeActivity error:', error.message);
      throw new Error(error.message);
    }
    SyncService.emitActivitiesChanged({ action: 'complete', activityId });
  }

  /**
   * Fetch activity group messages
   * Primes sender profile cache for the activity session (FIND-09)
   */
  static async getActivityMessages(activityId: string): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('activity_messages')
        .select(`
          id,
          activity_id,
          sender_id,
          content,
          message_type,
          media_path,
          media_paths,
          media_metadata,
          client_message_id,
          created_at
        `)
        .eq('activity_id', activityId)
        .order('created_at', { ascending: false })
        .limit(100);

      if (error || !data) return [];
      const senderMap = await ProfileService.getPublicProfilesMap(
        (data as any[]).map((m) => m.sender_id)
      );
      const reversedData = [...data].reverse().map((msg: any) => ({
        ...msg,
        sender: senderMap[msg.sender_id]
          ? {
              id: msg.sender_id,
              first_name: senderMap[msg.sender_id].first_name || 'Member',
              avatar_url: senderMap[msg.sender_id].avatar_url || null,
            }
          : null,
      }));

      // Prime signed URLs for image messages
      const mediaPaths = (reversedData as any[]).flatMap((m) =>
        m.media_paths?.length ? m.media_paths : m.media_path ? [m.media_path] : []
      );
      if (mediaPaths.length > 0) {
        ChatMediaService.primeSignedUrls(mediaPaths).catch(() => {});
      }

      // Prime sender profile cache for this activity session (FIND-09)
      if (!this.activityProfileCaches.has(activityId)) {
        this.activityProfileCaches.set(activityId, new Map());
      }
      const cache = this.activityProfileCaches.get(activityId)!;
      for (const msg of reversedData as any[]) {
        if (msg.sender_id && msg.sender) {
          const s = Array.isArray(msg.sender) ? msg.sender[0] : msg.sender;
          if (s) {
            cache.set(msg.sender_id, {
              id: s.id || msg.sender_id,
              first_name: s.first_name || 'Member',
              avatar_url: s.avatar_url || null,
            });
          }
        }
      }

      return reversedData;
    } catch {
      return [];
    }
  }

  /**
   * Send a message to an activity group chat
   */
  static async sendActivityMessage(activityId: string, senderId: string, content: string): Promise<any> {
    const clean = content.trim();
    if (!clean) throw new Error('Message cannot be empty.');


    const activity = await this.getActivityById(activityId, senderId);
    const canSend =
      activity?.creator_id === senderId ||
      activity?.participants?.some(
        (p) => p.user_id === senderId && (p.status === 'joined' || p.status === 'accepted')
      );
    if (!canSend) {
      throw new Error('Join this activity before sending messages.');
    }

    const { data, error } = await supabase
      .from('activity_messages')
      .insert({
        activity_id: activityId,
        sender_id: senderId,
        content: clean,
      })
      .select(`
        id,
        activity_id,
        sender_id,
        content,
        message_type,
        media_path,
        media_paths,
        media_metadata,
        client_message_id,
        created_at
      `)
      .single();

    if (error) {
      console.warn('[ActivityService] sendActivityMessage error:', error.message);
      throw new Error(error.message);
    }

    const senderMap = await ProfileService.getPublicProfilesMap([senderId]);
    const s = senderMap[senderId];
    if (s) {
      this.primeActivitySenderProfile(activityId, senderId, s);
      (data as any).sender = {
        id: s.id,
        first_name: s.first_name || 'Member',
        avatar_url: s.avatar_url || null,
      };
    }

    return data;
  }

  /**
   * Send an image message to an activity group chat
   */
  static async sendActivityImageMessage(
    activityId: string,
    senderId: string,
    fileUri: string
  ): Promise<any> {
    return this.sendActivityMediaMessageBatch(
      activityId,
      senderId,
      [{ uri: fileUri, kind: 'image' }]
    );
  }

  /**
   * Send a media message (photo, video, or voice note) to an activity group chat
   */
  static async sendActivityMediaMessage(
    activityId: string,
    senderId: string,
    fileUri: string,
    category: 'image' | 'video' | 'audio',
    extra?: { duration?: number; width?: number; height?: number; caption?: string }
  ): Promise<any> {
    return this.sendActivityMediaMessageBatch(
      activityId,
      senderId,
      [{ uri: fileUri, kind: category, ...extra }],
      extra?.caption
    );
  }

  /** Upload a complete activity-chat attachment set before creating one message row. */
  static async sendActivityMediaMessageBatch(
    activityId: string,
    senderId: string,
    files: MediaUploadInput[],
    caption?: string,
    clientMessageId?: string
  ): Promise<any> {
    if (!activityId || !senderId || files.length === 0) {
      throw new Error('Choose at least one attachment to send.');
    }
    const activity = await this.getActivityById(activityId, senderId);
    const canSend =
      activity?.creator_id === senderId ||
      activity?.participants?.some(
        (p) => p.user_id === senderId && (p.status === 'joined' || p.status === 'accepted')
      );
    if (!canSend) throw new Error('Join this activity before sending media.');

    const uploadedPaths: string[] = [];
    const attachments: MediaAttachment[] = [];
    try {
      for (const file of files) {
        const uploaded = await ChatMediaService.uploadChatMedia({
          conversationOrActivityId: activityId,
          userId: senderId,
          fileUri: file.uri,
          expectedCategory: file.kind,
        });
        uploadedPaths.push(uploaded.mediaPath);
        attachments.push({
          path: uploaded.mediaPath,
          kind: uploaded.format.category,
          mimeType: uploaded.format.mimeType,
          duration: file.duration,
          width: file.width,
          height: file.height,
        });
      }
    } catch (error) {
      await Promise.all(uploadedPaths.map((path) => ChatMediaService.removeChatMedia(path)));
      throw error;
    }

    const first = attachments[0];
    let content = caption?.trim() || (attachments.length === 1 ? '📷 Photo' : `📷 ${attachments.length} Photos`);
    if (attachments.length === 1 && first.kind === 'video') {
      content = `[VIDEO_CARD]:${JSON.stringify({
        mediaPath: first.path,
        duration: first.duration || 0,
        width: first.width,
        height: first.height,
        caption: caption?.trim() || '🎥 Video',
      })}`;
    } else if (attachments.length === 1 && first.kind === 'audio') {
      content = `[VOICE_CARD]:${JSON.stringify({ mediaPath: first.path, duration: first.duration || 0 })}`;
    }

    const { data, error } = await supabase
      .from('activity_messages')
      .insert({
        activity_id: activityId,
        sender_id: senderId,
        content,
        message_type: 'image',
        media_path: first.path,
        media_paths: uploadedPaths,
        media_metadata: attachments,
        client_message_id: clientMessageId || null,
      })
      .select(`
        id, activity_id, sender_id, content, message_type, media_path,
        media_paths, media_metadata, client_message_id, created_at
      `)
      .single();

    if (!error && data) {
      const senderMap = await ProfileService.getPublicProfilesMap([senderId]);
      const s = senderMap[senderId];
      if (s) {
        this.primeActivitySenderProfile(activityId, senderId, s);
        (data as any).sender = {
          id: s.id,
          first_name: s.first_name || 'Member',
          avatar_url: s.avatar_url || null,
        };
      }
      return data;
    }

    if (clientMessageId && error?.code === '23505') {
      const { data: existing } = await supabase
        .from('activity_messages')
        .select('*')
        .eq('activity_id', activityId)
        .eq('sender_id', senderId)
        .eq('client_message_id', clientMessageId)
        .maybeSingle();
      if (existing) {
        await Promise.all(uploadedPaths.map((path) => ChatMediaService.removeChatMedia(path)));
        return existing;
      }
    }

    await Promise.all(uploadedPaths.map((path) => ChatMediaService.removeChatMedia(path)));
    console.warn('[ActivityService] sendActivityMediaMessageBatch database insert error:', error?.message);
    throw new Error(error?.message || 'Unable to save the message.');
  }

  /**
   * Subscribe to activity group chat messages in real time
   * Uses per-activity sender profile caching and in-flight fetch deduplication to eliminate N+1 REST queries (FIND-09)
   */
  static subscribeToActivityMessages(
    activityId: string,
    onMessage: (msg: any) => void
  ): () => void {
    if (!this.activityProfileCaches.has(activityId)) {
      this.activityProfileCaches.set(activityId, new Map());
    }
    const cache = this.activityProfileCaches.get(activityId)!;

    if (!this.activityPendingProfileFetches.has(activityId)) {
      this.activityPendingProfileFetches.set(activityId, new Map());
    }
    const pendingFetches = this.activityPendingProfileFetches.get(activityId)!;

    const channelName = `act_chat_${activityId}_${Date.now()}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'activity_messages',
          filter: `activity_id=eq.${activityId}`,
        },
        async (payload) => {
          if (!payload.new) return;

          const senderId = payload.new.sender_id;
          let sender = cache.get(senderId);

          if (!sender) {
            // Deduplicate in-flight fetch for previously unseen sender
            let fetchPromise = pendingFetches.get(senderId);
            if (!fetchPromise) {
              fetchPromise = (async () => {
                try {
                  const { data } = await supabase
                    .from('public_profiles')
                    .select('id, first_name, avatar_url')
                    .eq('id', senderId)
                    .maybeSingle();

                  const resolvedProfile: ActivitySenderProfile = {
                    id: senderId,
                    first_name: data?.first_name || 'Member',
                    avatar_url: data?.avatar_url || null,
                  };
                  cache.set(senderId, resolvedProfile);
                  return resolvedProfile;
                } catch {
                  const fallbackProfile: ActivitySenderProfile = {
                    id: senderId,
                    first_name: 'Member',
                    avatar_url: null,
                  };
                  cache.set(senderId, fallbackProfile);
                  return fallbackProfile;
                } finally {
                  pendingFetches.delete(senderId);
                }
              })();
              pendingFetches.set(senderId, fetchPromise);
            }

            sender = await fetchPromise;
          }

          onMessage({
            ...payload.new,
            sender: sender || null,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      // Clean up activity-scoped caches when subscription ends
      this.activityPendingProfileFetches.delete(activityId);
      this.activityProfileCaches.delete(activityId);
    };
  }

  /**
   * Fetch activities scoped to a specific community
   */
  static async getCommunityActivities(
    communityId: string,
    currentUserId?: string,
    includePending: boolean = false
  ): Promise<ActivityWithDetails[]> {
    if (!communityId) return [];


    try {
      let query = supabase
        .from('activities')
        .select(`
          *,
          hobby:hobbies(*),
          participants:activity_participants(*)
        `)
        .eq('community_id', communityId)
        .order('scheduled_at', { ascending: true });

      if (!includePending) {
        query = query.or('approval_status.eq.published,approval_status.is.null');
      }

      const { data, error } = await query;
      if (error || !data || data.length === 0) {
        if (error) console.warn('[ActivityService] getCommunityActivities error:', error.message);
        return [];
      }

      const hydratedData = await this.attachPublicProfiles(data);
      return hydratedData.map((row: any) => {
        const userParticipant = currentUserId
          ? (row.participants ?? []).find((p: any) => p.user_id === currentUserId)
          : null;
        const userParticipantStatus = userParticipant?.status ?? null;
        const isUserJoined = currentUserId
          ? row.creator_id === currentUserId ||
            userParticipantStatus === 'accepted' ||
            userParticipantStatus === 'joined'
          : false;

        const acceptedParticipants = (row.participants ?? []).filter(
          (p: any) => p.status === 'accepted' || p.status === 'joined'
        );
        const pendingRequests = (row.participants ?? []).filter(
          (p: any) => p.status === 'requested'
        );

        const effectiveEndAt =
          row.end_at ||
          new Date(new Date(row.scheduled_at).getTime() + 60 * 60 * 1000).toISOString();

        return {
          ...row,
          end_at: effectiveEndAt,
          is_user_joined: isUserJoined,
          user_participant_status: userParticipantStatus,
          accepted_participants: acceptedParticipants,
          pending_requests: pendingRequests,
        } as ActivityWithDetails;
      });
    } catch (err: any) {
      console.warn('[ActivityService] getCommunityActivities exception:', err?.message);
      return [];
    }
  }

  /**
   * Review a pending community activity (approve/reject)
   */
  static async reviewCommunityActivity(
    activityId: string,
    status: 'published' | 'rejected'
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('activities')
        .update({
          approval_status: status,
          updated_at: new Date().toISOString(),
        })
        .eq('id', activityId);

      return !error;
    } catch {
      return false;
    }
  }

  /**
   * Upload an activity poster/photo and update photo_url
   */
  static async uploadActivityPhoto(
    activityId: string,
    imageUri: string
  ): Promise<{ success: boolean; url?: string; error?: string }> {
    try {
      const filePath = `activities/${activityId}_poster.jpg`;

      let fileBody: ArrayBuffer;
      if (imageUri.startsWith('data:')) {
        const base64Data = imageUri.split(',')[1] || imageUri;
        const binaryString = atob(base64Data.replace(/[\r\n\s]/g, ''));
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        fileBody = bytes.buffer;
      } else {
        const response = await fetch(imageUri);
        if (!response.ok) throw new Error('Failed to read image file.');
        fileBody = await response.arrayBuffer();
      }

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, fileBody, { contentType: 'image/jpeg', upsert: true });

      if (uploadError) {
        return { success: false, error: uploadError.message };
      }

      const { data: publicData } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const photoUrl = `${publicData.publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from('activities')
        .update({ photo_url: photoUrl, updated_at: new Date().toISOString() })
        .eq('id', activityId);

      if (updateError) {
        return { success: false, error: updateError.message };
      }

      return { success: true, url: photoUrl };
    } catch (err: any) {
      console.warn('[ActivityService] uploadActivityPhoto error:', err?.message || err);
      return { success: false, error: err?.message || 'Failed to upload photo.' };
    }
  }
}
