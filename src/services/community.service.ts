// Community Service — Core Community CRUD, membership management, capacity checks, and governance RPCs
// Conforms to supabase/migrations/20260927000000_communities_v1.sql

import { supabase } from '../lib/supabase';
import type {
  CommunityRow,
  CommunityWithDetails,
  CommunityMemberWithProfile,
  CommunityJoinRequestWithProfile,
  CommunityInviteWithProfiles,
  CommunityPlaceWithVenue,
  CreateCommunityPayload,
  CommunityUpdate,
  CommunityRole,
  CommunityFeedData,
  CommunityFeedItem,
} from '../types/community';
import type { ActivityWithDetails } from '../types/database';
import { SyncService } from './sync.service';
import { AppCacheService } from './cache.service';
import { calculateDistanceKm } from './matching.service';
import { ProfileService } from './profile.service';

const COMMUNITY_META_PREFIX = 'FORAY_META:';

const VALID_COMMUNITY_UPDATE_COLUMNS = new Set([
  'name',
  'description',
  'avatar_url',
  'cover_url',
  'community_type',
  'hobby_id',
  'location_name',
  'latitude',
  'longitude',
  'city',
  'visibility',
  'join_rule',
  'member_limit',
  'invite_permission',
  'activity_creation_permission',
  'admin_activities_require_approval',
  'meeting_schedule',
  'skill_range',
  'community_style',
]);

function parseCommunityMetadata(comm: any): Record<string, any> {
  const raw = comm?.community_style;
  if (!raw || typeof raw !== 'string') return {};
  try {
    const jsonStr = raw.startsWith(COMMUNITY_META_PREFIX)
      ? raw.slice(COMMUNITY_META_PREFIX.length)
      : raw.trim().startsWith('{')
      ? raw
      : null;
    if (!jsonStr) return {};
    const parsed = JSON.parse(jsonStr);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function buildCommunityStyleMetadata(
  updates: Record<string, any>,
  existingStyle?: string | null
): string | null {
  const prev = parseCommunityMetadata({ community_style: existingStyle });
  const metaKeys = [
    'handle',
    'tagline',
    'welcome_message',
    'category',
    'tags',
    'rules',
    'accent_color',
    'is_application_form_enabled',
    'application_questions',
    'visibility_settings',
    'external_links',
    'role_permissions',
  ];
  const next: Record<string, any> = { ...prev };
  let hasAny = Object.keys(prev).length > 0;
  for (const key of metaKeys) {
    if (updates[key] !== undefined) {
      next[key] = updates[key];
      hasAny = true;
    }
  }
  return hasAny ? `${COMMUNITY_META_PREFIX}${JSON.stringify(next)}` : existingStyle ?? null;
}

export interface CommunityFilters {
  hobbyId?: string;
  search?: string;
  city?: string;
  limit?: number;
  offset?: number;
}

export const REFERENCE_COMMUNITIES: CommunityWithDetails[] = [];

export class CommunityService {
  /**
   * Fetch discoverable communities with aggregated member counts and owner profiles
   */
  static async getCommunities(
    filters?: CommunityFilters,
    currentUserId?: string
  ): Promise<CommunityWithDetails[]> {
    try {
      // Fetch community rows WITHOUT the owner profiles join.
      // Reason: if the profiles RLS only allows users to see their own profile,
      // an embedded join on owner:profiles causes PostgREST to drop rows for
      // communities owned by other users. We fetch owner profiles separately below.
      let query = supabase
        .from('communities')
        .select(`
          *,
          hobby:hobbies(*)
        `)
        .order('created_at', { ascending: false });

      if (filters?.hobbyId && filters.hobbyId !== 'all') {
        query = query.eq('hobby_id', filters.hobbyId);
      }

      if (filters?.city) {
        query = query.ilike('city', `%${filters.city}%`);
      }

      if (filters?.search && filters.search.trim().length > 0) {
        const s = filters.search.trim();
        query = query.or(`name.ilike.%${s}%,description.ilike.%${s}%,location_name.ilike.%${s}%`);
      }

      const limit = filters?.limit ?? 30;
      const offset = filters?.offset ?? 0;
      query = query.range(offset, offset + limit - 1);

      const { data, error } = await query;
      if (error) {
        console.warn('[CommunityService] getCommunities error:', error.message);
        return [];
      }
      if (!data || data.length === 0) return [];


      // Collect unique owner IDs to fetch profiles separately
      const communityIds = data.map((c: any) => c.id);
      const ownerIds = [...new Set(data.map((c: any) => c.owner_id as string))];

      const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

      // Fetch owner profiles + member counts + membership status + avatars + activity signals in parallel
      const [
        ownersRes,
        countsRes,
        userMembershipsRes,
        userRequestsRes,
        userInvitesRes,
        membersWithProfilesRes,
        recentActivitiesRes,
        recentMessagesRes,
        userLocationRes,
      ] = await Promise.all([
        supabase
          .from('public_profiles')
          .select(ProfileService.PUBLIC_PROFILE_COLUMNS)
          .in('id', ownerIds),
        supabase
          .from('community_members')
          .select('community_id')
          .in('community_id', communityIds),
        currentUserId
          ? supabase
            .from('community_members')
            .select('community_id, role')
            .eq('user_id', currentUserId)
            .in('community_id', communityIds)
          : Promise.resolve({ data: [] }),
        currentUserId
          ? supabase
            .from('community_join_requests')
            .select('community_id')
            .eq('user_id', currentUserId)
            .eq('status', 'pending')
            .in('community_id', communityIds)
          : Promise.resolve({ data: [] }),
        currentUserId
          ? supabase
            .from('community_invites')
            .select('community_id')
            .eq('invitee_id', currentUserId)
            .eq('status', 'pending')
            .in('community_id', communityIds)
          : Promise.resolve({ data: [] }),
        supabase
          .from('community_members')
          .select('community_id, user_id')
          .in('community_id', communityIds)
          .order('joined_at', { ascending: true })
          .limit(100),
        supabase
          .from('activities')
          .select('community_id')
          .in('community_id', communityIds)
          .gt('scheduled_at', fourteenDaysAgo),
        supabase
          .from('community_messages')
          .select('community_id')
          .in('community_id', communityIds)
          .gt('created_at', sevenDaysAgo),
        currentUserId
          ? supabase
            .from('user_locations')
            .select('latitude, longitude')
            .eq('user_id', currentUserId)
            .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

      // Build lookup maps
      const ownerMap = new Map<string, any>();
      for (const profile of ownersRes.data || []) {
        ownerMap.set(profile.id, profile);
      }

      const countMap = new Map<string, number>();
      for (const row of countsRes.data || []) {
        countMap.set(row.community_id, (countMap.get(row.community_id) || 0) + 1);
      }

      const roleMap = new Map<string, CommunityRole>();
      for (const row of userMembershipsRes.data || []) {
        roleMap.set(row.community_id, row.role as CommunityRole);
      }

      const requestedSet = new Set((userRequestsRes.data || []).map((r: any) => r.community_id));
      const invitedSet = new Set((userInvitesRes.data || []).map((i: any) => i.community_id));

      // Member avatars map
      const memberProfileMap = await ProfileService.getPublicProfilesMap(
        (membersWithProfilesRes.data || []).map((row: any) => row.user_id)
      );
      const memberAvatarsMap = new Map<string, { userId: string; avatarUrl: string | null; firstName: string }[]>();
      for (const row of membersWithProfilesRes.data || []) {
        const commId = row.community_id;
        if (!memberAvatarsMap.has(commId)) {
          memberAvatarsMap.set(commId, []);
        }
        const list = memberAvatarsMap.get(commId)!;
        if (list.length < 4) {
          const prof = memberProfileMap[row.user_id];
          list.push({
            userId: row.user_id,
            avatarUrl: prof?.avatar_url || null,
            firstName: prof?.first_name || '',
          });
        }
      }

      // Verifiable active status (backed by real activities or messages)
      const activeCommunityIds = new Set<string>();
      for (const a of recentActivitiesRes.data || []) {
        if (a.community_id) activeCommunityIds.add(a.community_id);
      }
      for (const m of recentMessagesRes.data || []) {
        if (m.community_id) activeCommunityIds.add(m.community_id);
      }

      const userLat = userLocationRes.data?.latitude ?? null;
      const userLng = userLocationRes.data?.longitude ?? null;

      const results = data.map((comm: any): CommunityWithDetails => {
        const memberCount = countMap.get(comm.id) || 0;
        const userRole = roleMap.get(comm.id) || null;
        let membershipStatus: 'joined' | 'requested' | 'invited' | null = null;
        if (userRole) {
          membershipStatus = 'joined';
        } else if (requestedSet.has(comm.id)) {
          membershipStatus = 'requested';
        } else if (invitedSet.has(comm.id)) {
          membershipStatus = 'invited';
        }

        const isCapacityLocked = comm.member_limit !== null && memberCount >= comm.member_limit;
        const hobby = Array.isArray(comm.hobby) ? comm.hobby[0] : comm.hobby;

        let distanceKm: number | null = null;
        if (userLat != null && userLng != null && comm.latitude != null && comm.longitude != null) {
          try {
            distanceKm = calculateDistanceKm(
              Number(userLat),
              Number(userLng),
              Number(comm.latitude),
              Number(comm.longitude)
            );
          } catch {
            distanceKm = null;
          }
        }

        const meta = parseCommunityMetadata(comm);

        return {
          ...meta,
          ...comm,
          owner: ownerMap.get(comm.owner_id) || null,
          hobby,
          member_count: memberCount,
          user_role: userRole,
          user_membership_status: membershipStatus,
          is_capacity_locked: isCapacityLocked,
          has_active_status: activeCommunityIds.has(comm.id),
          distance_km: distanceKm,
          member_avatars: memberAvatarsMap.get(comm.id) || [],
        };
      });

      return results;
    } catch (err: any) {
      console.warn('[CommunityService] getCommunities exception:', err?.message);
      return [];
    }
  }


  /**
   * Fetch all communities that the user owns or belongs to
   */
  static async getMyCommunities(userId: string): Promise<CommunityWithDetails[]> {
    if (!userId) return [];
    try {
      const { data: memberRows, error: memberErr } = await supabase
        .from('community_members')
        .select(`
          community_id,
          role,
          community:communities(
            *,
            hobby:hobbies(*)
          )
        `)
        .eq('user_id', userId)
        .order('joined_at', { ascending: false });

      if (memberErr || !memberRows || memberRows.length === 0) {
        if (memberErr) console.warn('[CommunityService] getMyCommunities error:', memberErr.message);
        return [];
      }

      const communityIds = memberRows.map((m: any) => m.community_id);
      if (communityIds.length === 0) {
        return [];
      }

      const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

      const [countRes, membersWithProfilesRes, recentActivitiesRes, recentMessagesRes, userLocationRes] =
        await Promise.all([
          supabase
            .from('community_members')
            .select('community_id')
            .in('community_id', communityIds),
          supabase
            .from('community_members')
            .select('community_id, user_id')
            .in('community_id', communityIds)
            .order('joined_at', { ascending: true })
            .limit(100),
          supabase
            .from('activities')
            .select('community_id')
            .in('community_id', communityIds)
            .gt('scheduled_at', fourteenDaysAgo),
          supabase
            .from('community_messages')
            .select('community_id')
            .in('community_id', communityIds)
            .gt('created_at', sevenDaysAgo),
          supabase
            .from('user_locations')
            .select('latitude, longitude')
            .eq('user_id', userId)
            .maybeSingle(),
        ]);

      const countMap = new Map<string, number>();
      for (const row of countRes.data || []) {
        countMap.set(row.community_id, (countMap.get(row.community_id) || 0) + 1);
      }

      const publicProfileMap = await ProfileService.getPublicProfilesMap([
        ...memberRows.map((r: any) => (Array.isArray(r.community) ? r.community[0]?.owner_id : r.community?.owner_id)),
        ...(membersWithProfilesRes.data || []).map((row: any) => row.user_id),
      ]);

      // Member avatars map
      const memberAvatarsMap = new Map<string, { userId: string; avatarUrl: string | null; firstName: string }[]>();
      for (const row of membersWithProfilesRes.data || []) {
        const commId = row.community_id;
        if (!memberAvatarsMap.has(commId)) {
          memberAvatarsMap.set(commId, []);
        }
        const list = memberAvatarsMap.get(commId)!;
        if (list.length < 4) {
          const prof = publicProfileMap[row.user_id];
          list.push({
            userId: row.user_id,
            avatarUrl: prof?.avatar_url || null,
            firstName: prof?.first_name || '',
          });
        }
      }

      // Verifiable active status
      const activeCommunityIds = new Set<string>();
      for (const a of recentActivitiesRes.data || []) {
        if (a.community_id) activeCommunityIds.add(a.community_id);
      }
      for (const m of recentMessagesRes.data || []) {
        if (m.community_id) activeCommunityIds.add(m.community_id);
      }

      const userLat = userLocationRes.data?.latitude ?? null;
      const userLng = userLocationRes.data?.longitude ?? null;

      const results = memberRows
        .filter((row: any) => Boolean(row.community))
        .map((row: any): CommunityWithDetails => {
          const comm = row.community;
          const memberCount = countMap.get(comm.id) || 0;
          let distanceKm: number | null = null;
          if (userLat != null && userLng != null && comm.latitude != null && comm.longitude != null) {
            try {
              distanceKm = calculateDistanceKm(
                Number(userLat),
                Number(userLng),
                Number(comm.latitude),
                Number(comm.longitude)
              );
            } catch {
              distanceKm = null;
            }
          }

          const meta = parseCommunityMetadata(comm);

          return {
            ...meta,
            ...comm,
            owner: publicProfileMap[comm.owner_id] || null,
            hobby: Array.isArray(comm.hobby) ? comm.hobby[0] : comm.hobby,
            member_count: memberCount,
            user_role: row.role as CommunityRole,
            user_membership_status: 'joined',
            is_capacity_locked: comm.member_limit !== null && memberCount >= comm.member_limit,
            member_avatars: memberAvatarsMap.get(comm.id) || [],
            has_active_status: activeCommunityIds.has(comm.id),
            distance_km: distanceKm,
          };
        });

      return results;
    } catch (err: any) {
      console.warn('[CommunityService] getMyCommunities exception:', err?.message);
      return [];
    }
  }

  /**
   * Get complete details for a single community
   */
  static async getCommunityById(
    communityId: string,
    currentUserId?: string
  ): Promise<CommunityWithDetails | null> {
    try {
      const { data: comm, error } = await supabase
        .from('communities')
        .select(`
          *,
          hobby:hobbies(*)
        `)
        .eq('id', communityId)
        .single();

      if (error || !comm) {
        if (error) console.warn('[CommunityService] getCommunityById error:', error.message);
        return null;
      }

      const ownerProfileMap = await ProfileService.getPublicProfilesMap([comm.owner_id]);
      (comm as any).owner = ownerProfileMap[comm.owner_id] || null;

      const [memberCountRes, userMembershipRes, userRequestRes, userInviteRes] = await Promise.all([
        supabase
          .from('community_members')
          .select('id', { count: 'exact', head: true })
          .eq('community_id', communityId),
        currentUserId
          ? supabase
            .from('community_members')
            .select('role')
            .eq('community_id', communityId)
            .eq('user_id', currentUserId)
            .maybeSingle()
          : Promise.resolve({ data: null }),
        currentUserId
          ? supabase
            .from('community_join_requests')
            .select('id, status')
            .eq('community_id', communityId)
            .eq('user_id', currentUserId)
            .in('status', ['pending', 'rejected'])
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle()
          : Promise.resolve({ data: null }),
        currentUserId
          ? supabase
            .from('community_invites')
            .select('id')
            .eq('community_id', communityId)
            .eq('invitee_id', currentUserId)
            .eq('status', 'pending')
            .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

      const memberCount = memberCountRes.count ?? 0;
      const userRole = (userMembershipRes.data?.role as CommunityRole) || null;
      let membershipStatus: 'joined' | 'requested' | 'rejected' | 'invited' | null = null;
      if (userRole) {
        membershipStatus = 'joined';
      } else if (userRequestRes.data) {
        membershipStatus = userRequestRes.data.status === 'rejected' ? 'rejected' : 'requested';
      } else if (userInviteRes.data) {
        membershipStatus = 'invited';
      }

      const meta = parseCommunityMetadata(comm);

      return {
        ...meta,
        ...comm,
        owner: Array.isArray(comm.owner) ? comm.owner[0] : comm.owner,
        hobby: Array.isArray(comm.hobby) ? comm.hobby[0] : comm.hobby,
        member_count: memberCount,
        user_role: userRole,
        user_membership_status: membershipStatus,
        is_capacity_locked: comm.member_limit !== null && memberCount >= comm.member_limit,
      };
    } catch (err: any) {
      console.warn('[CommunityService] getCommunityById exception:', err?.message);
      return null;
    }
  }

  /**
   * Check if a community handle is available
   */
  static async checkHandleAvailable(handle: string): Promise<boolean> {
    try {
      const clean = handle.toLowerCase().trim().replace(/^@/, '');
      if (clean.length < 3 || clean.length > 30 || !/^[a-z0-9_]+$/.test(clean)) {
        return false;
      }

      // Try RPC first
      const { data, error } = await supabase.rpc('check_community_handle_available', {
        p_handle: clean,
      });

      if (!error && typeof data === 'boolean') {
        return data;
      }

      // Fallback query against communities table
      const { count } = await supabase
        .from('communities')
        .select('id', { count: 'exact', head: true })
        .ilike('handle', clean);

      return (count || 0) === 0;
    } catch {
      return true;
    }
  }

  /**
   * Create a new community via atomic RPC
   */
  static async createCommunity(
    payload: CreateCommunityPayload
  ): Promise<{ success: boolean; communityId?: string; error?: string }> {
    try {
      const cleanHandle = payload.handle
        ? payload.handle.toLowerCase().trim().replace(/^@/, '')
        : payload.name.toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 20) + '_' + Math.floor(1000 + Math.random() * 9000);

      // Attempt v2 RPC first
      const { data: v2Data, error: v2Error } = await supabase.rpc('create_community_v2', {
        p_name: payload.name.trim(),
        p_handle: cleanHandle,
        p_description: payload.description.trim(),
        p_tagline: payload.tagline?.trim() || null,
        p_welcome_message: payload.welcome_message?.trim() || null,
        p_category: payload.category || 'hobbies_interests',
        p_community_type: payload.community_type || 'custom',
        p_hobby_id: payload.hobby_id || null,
        p_tags: payload.tags || [],
        p_external_links: payload.external_links || [],
        p_reach: payload.reach || 'city',
        p_location_name: payload.location_name || null,
        p_city: payload.city || null,
        p_latitude: payload.latitude || null,
        p_longitude: payload.longitude || null,
        p_campus_name: payload.campus_name || null,
        p_visibility: payload.visibility || 'public',
        p_visibility_settings: payload.visibility_settings || null,
        p_membership_mode: payload.membership_mode || 'direct_join',
        p_member_limit: payload.member_limit || null,
        p_min_members_target: payload.min_members_target || null,
        p_is_application_form_enabled: payload.is_application_form_enabled ?? false,
        p_application_questions: payload.application_questions || [],
        p_features_enabled: payload.features_enabled || null,
        p_role_permissions: payload.role_permissions || null,
        p_rules: payload.rules || [],
        p_accent_color: payload.accent_color || '#38BDF8',
        p_verification_status: payload.verification_status || 'not_submitted',
        p_verification_details: payload.verification_details || {},
      });

      if (!v2Error && v2Data?.community_id) {
        SyncService.emitCommunitiesChanged({ action: 'create', communityId: v2Data.community_id });
        return {
          success: true,
          communityId: v2Data.community_id,
        };
      }

      // Fallback to classic v1 create_community RPC
      const { data, error } = await supabase.rpc('create_community', {
        p_name: payload.name.trim(),
        p_description: payload.description.trim(),
        p_community_type: payload.community_type,
        p_hobby_id: payload.hobby_id || null,
        p_location_name: payload.location_name || null,
        p_city: payload.city || null,
        p_visibility: payload.visibility === 'hidden' ? 'private' : (payload.visibility || 'public'),
        p_join_rule: payload.membership_mode === 'direct_join' ? 'anyone_can_join' : 'request_to_join',
        p_member_limit: payload.member_limit || null,
        p_invite_permission: payload.invite_permission || 'all_members',
        p_activity_creation_permission: payload.activity_creation_permission || 'all_members',
        p_admin_activities_require_approval: payload.admin_activities_require_approval ?? false,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      const createdId = data?.community_id;

      // Upload local logo/cover assets and persist only whitelisted columns + community_style metadata
      if (createdId) {
        let finalAvatarUrl: string | undefined = payload.avatar_url || undefined;
        let finalCoverUrl: string | undefined = payload.cover_url || undefined;

        if (finalAvatarUrl && !/^https?:\/\//i.test(finalAvatarUrl)) {
          const avatarUpload = await CommunityService.uploadCommunityAvatar(createdId, finalAvatarUrl);
          if (avatarUpload.success && avatarUpload.url) {
            finalAvatarUrl = avatarUpload.url;
          }
        }

        if (finalCoverUrl && !/^https?:\/\//i.test(finalCoverUrl)) {
          const coverUpload = await CommunityService.uploadCommunityCover(createdId, finalCoverUrl);
          if (coverUpload.success && coverUpload.url) {
            finalCoverUrl = coverUpload.url;
          }
        }

        const styleMeta = buildCommunityStyleMetadata({
          handle: cleanHandle,
          tagline: payload.tagline?.trim() || null,
          welcome_message: payload.welcome_message?.trim() || null,
          category: payload.category || 'hobbies_interests',
          tags: payload.tags || [],
          external_links: payload.external_links || [],
          visibility_settings: payload.visibility_settings || null,
          is_application_form_enabled: payload.is_application_form_enabled ?? false,
          application_questions: payload.application_questions || [],
          rules: payload.rules || [],
          accent_color: payload.accent_color || '#38BDF8',
        });

        const updateObj: Record<string, any> = {
          updated_at: new Date().toISOString(),
        };
        if (styleMeta) updateObj.community_style = styleMeta;
        if (finalAvatarUrl && /^https?:\/\//i.test(finalAvatarUrl)) {
          updateObj.avatar_url = finalAvatarUrl;
        }
        if (finalCoverUrl && /^https?:\/\//i.test(finalCoverUrl)) {
          updateObj.cover_url = finalCoverUrl;
        }
        if ((payload as any).meeting_schedule !== undefined) {
          updateObj.meeting_schedule = (payload as any).meeting_schedule;
        }
        if ((payload as any).skill_range !== undefined) {
          updateObj.skill_range = (payload as any).skill_range;
        }

        const { error: metaUpdateErr } = await supabase
          .from('communities')
          .update(updateObj)
          .eq('id', createdId);
        if (metaUpdateErr) {
          console.warn('[CommunityService] createCommunity metadata update warning:', metaUpdateErr?.message);
        }

        AppCacheService.invalidate('homeCommunities:');
        AppCacheService.invalidate('homeData:');
        SyncService.emitCommunitiesChanged({ action: 'create', communityId: createdId });

        return {
          success: true,
          communityId: createdId,
        };
      }

      return { success: false, error: 'Failed to create community' };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to create community' };
    }
  }

  /**
   * Update community settings (Owner / Admin)
   */
  static async updateCommunitySettings(
      communityId: string,
      payload: CommunityUpdate
    ): Promise<{ success: boolean; error?: string }> {
    try {
      const rawPayload = payload as Record<string, any>;
      const metaKeys = [
        'handle',
        'tagline',
        'welcome_message',
        'category',
        'tags',
        'rules',
        'accent_color',
        'is_application_form_enabled',
        'application_questions',
        'visibility_settings',
        'external_links',
      ];
      const hasMetaUpdates = metaKeys.some((k) => rawPayload[k] !== undefined);

      let nextStyle: string | null | undefined = rawPayload.community_style;
      if (hasMetaUpdates) {
        const { data: existingRow } = await supabase
          .from('communities')
          .select('community_style')
          .eq('id', communityId)
          .maybeSingle();
        nextStyle = buildCommunityStyleMetadata(rawPayload, existingRow?.community_style);
      }

      const safePayload: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };
      for (const [key, val] of Object.entries(rawPayload)) {
        if (VALID_COMMUNITY_UPDATE_COLUMNS.has(key) && val !== undefined) {
          safePayload[key] = val;
        }
      }
      if (nextStyle !== undefined) {
        safePayload.community_style = nextStyle;
      }

      const { error } = await supabase
        .from('communities')
        .update(safePayload)
        .eq('id', communityId);

      if (error) {
        console.warn('[CommunityService] updateCommunitySettings error:', error.message);
        return { success: false, error: error.message || 'Could not update community settings.' };
      }

      AppCacheService.invalidate('homeCommunities:');
      AppCacheService.invalidate('homeData:');
      SyncService.emitCommunitiesChanged({ action: 'update', communityId });
      AppCacheService.invalidate('homeCommunities:');
      AppCacheService.invalidate('homeData:');
      SyncService.emitCommunitiesChanged({ action: 'role_change', communityId });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update community settings.' };
    }
  }

  /**
   * Direct join a public community with anyone_can_join policy
   */
  static async joinCommunity(
    communityId: string
  ): Promise<{ success: boolean; status?: string; error?: string }> {
    try {
      const { data, error } = await supabase.rpc('join_community', {
        p_community_id: communityId,
      });

      if (error) {
        return { success: false, error: error.message };
      }
      AppCacheService.invalidate('homeCommunities:');
      AppCacheService.invalidate('homeData:');
      SyncService.emitCommunitiesChanged({ action: 'remove_member', communityId });
      return { success: true };
      SyncService.emitCommunitiesChanged({ action: 'join', communityId });
      return { success: true, status: data?.status };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to join community' };
    }
  }

  /**
   * Submit a request to join a community (with optional screening answers)
   */
  static async requestToJoin(
    communityId: string,
    note?: string,
    answers?: Record<string, any>
  ): Promise<{ success: boolean; status?: string; error?: string }> {
    try {
      const { data, error } = await supabase.rpc('request_to_join_community', {
        p_community_id: communityId,
        p_note: note || null,
        p_answers: answers || {},
      });

      if (error) {
        // Fallback for v1 RPC signature without p_answers
        const { data: fbData, error: fbError } = await supabase.rpc('request_to_join_community', {
          p_community_id: communityId,
          p_note: note || null,
        });
        if (fbError) {
          return { success: false, error: fbError.message };
        }
        return { success: true, status: fbData?.status };
      }
      return { success: true, status: data?.status };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to request join' };
    }
  }

  /**
   * Preview a community via invite link code (secure preview RPC)
   */
  static async getCommunityByInviteCode(
    code: string
  ): Promise<{ success: boolean; community?: any; error?: string }> {
    try {
      const { data, error } = await supabase.rpc('get_community_by_invite_code', {
        p_code: code.trim(),
      });
      if (error) {
        return { success: false, error: error.message };
      }
      return data;
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to resolve invite link' };
    }
  }

  /**
   * Join a community via shareable invite link code (concurrency-hardened)
   */
  static async joinCommunityViaInvite(
    code: string
  ): Promise<{ success: boolean; status?: string; communityId?: string; error?: string }> {
    try {
      const { data, error } = await supabase.rpc('join_community_via_invite_link', {
        p_code: code.trim(),
      });
      if (error) {
        return { success: false, error: error.message };
      }
      if (data?.community_id) {
        AppCacheService.invalidate('homeCommunities:');
        AppCacheService.invalidate('homeData:');
        SyncService.emitCommunitiesChanged({ action: 'join', communityId: data.community_id });
      }
      return {
        success: true,
        status: data?.status,
        communityId: data?.community_id,
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to join via invite link' };
    }
  }

  /**
   * Review a pending join request (Owner / Admin)
   */
  static async reviewJoinRequest(
    requestId: string,
    action: 'accept' | 'reject',
    rejectionReason?: string
  ): Promise<{ success: boolean; status?: string; error?: string }> {
    try {
      const { data, error } = await supabase.rpc('review_community_join_request', {
        p_request_id: requestId,
        p_action: action,
        p_rejection_reason: rejectionReason || null,
      });

      if (error) {
        // Fallback for v1 RPC without rejection_reason param
        const { data: fbData, error: fbError } = await supabase.rpc('review_community_join_request', {
          p_request_id: requestId,
          p_action: action,
        });
        if (fbError) {
          return { success: false, error: fbError.message };
        }
        SyncService.emitCommunitiesChanged({ action: 'review', data: { requestId, action } });
        return { success: true, status: fbData?.status };
      }
      SyncService.emitCommunitiesChanged({ action: 'review', data: { requestId, action } });
      return { success: true, status: data?.status };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to review request' };
    }
  }

  /**
   * Fetch pending join requests for a community (Owner / Admin)
   */
  static async getPendingJoinRequests(
    communityId: string
  ): Promise<CommunityJoinRequestWithProfile[]> {
    try {
      const { data, error } = await supabase
        .from('community_join_requests')
        .select('*')
        .eq('community_id', communityId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (error || !data) return [];
      const profileMap = await ProfileService.getPublicProfilesMap(
        data.map((r: any) => r.user_id)
      );
      return data.map((r: any) => ({
        ...r,
        profile: profileMap[r.user_id] || null,
      }));
    } catch {
      return [];
    }
  }

  /**
   * Cancel a pending join request by the applicant (RLS-backed)
   */
  static async cancelJoinRequest(
    communityId: string,
    userId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase
        .from('community_join_requests')
        .delete()
        .eq('community_id', communityId)
        .eq('user_id', userId)
        .eq('status', 'pending');

      if (error) {
        return { success: false, error: error.message };
      }
      AppCacheService.invalidate('homeCommunities:');
      AppCacheService.invalidate('homeData:');
      SyncService.emitCommunitiesChanged({ action: 'remove_member', communityId });
      return { success: true };

      SyncService.emitCommunitiesChanged({ action: 'leave', communityId });
      AppCacheService.invalidate('homeCommunities:');
      AppCacheService.invalidate('homeData:');
      SyncService.emitCommunitiesChanged({ action: 'role_change', communityId });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to cancel join request' };
    }
  }

  /**
   * Fetch members of a community
   */
  static async getCommunityMembers(
    communityId: string
  ): Promise<CommunityMemberWithProfile[]> {
    try {
      const { data, error } = await supabase
        .from('community_members')
        .select('*')
        .eq('community_id', communityId)
        .order('joined_at', { ascending: true });

      if (error || !data) return [];
      const profileMap = await ProfileService.getPublicProfilesMap(
        data.map((m: any) => m.user_id)
      );
      return data.map((m: any) => ({
        ...m,
        profile: profileMap[m.user_id] || null,
      }));
    } catch {
      return [];
    }
  }

  /**
   * Promote / Demote a member (Owner only)
   */
  static async setMemberRole(
    communityId: string,
    targetUserId: string,
    newRole: 'admin' | 'moderator' | 'member'
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase.rpc('set_community_member_role', {
        p_community_id: communityId,
        p_target_user_id: targetUserId,
        p_new_role: newRole,
      });

      if (error) {
        // Fallback direct table update if caller is owner
        const { error: updErr } = await supabase
          .from('community_members')
          .update({ role: newRole })
          .eq('community_id', communityId)
          .eq('user_id', targetUserId);

        if (updErr) {
          return { success: false, error: error.message };
        }
      }
      AppCacheService.invalidate('homeCommunities:');
      AppCacheService.invalidate('homeData:');
      SyncService.emitCommunitiesChanged({ action: 'role_change', communityId });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update member role' };
    }
  }

  /**
   * Remove a member (Owner or Admin)
   */
  static async removeMember(
    communityId: string,
    targetUserId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase.rpc('remove_community_member', {
        p_community_id: communityId,
        p_target_user_id: targetUserId,
      });

      if (error) {
        return { success: false, error: error.message };
      }
      AppCacheService.invalidate('homeCommunities:');
      AppCacheService.invalidate('homeData:');
      SyncService.emitCommunitiesChanged({ action: 'remove_member', communityId });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to remove member' };
    }
  }

  /**
   * Normal leave community (Blocked for Owner)
   */
  static async leaveCommunity(
    communityId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase.rpc('leave_community', {
        p_community_id: communityId,
      });

      if (error) {
        return { success: false, error: error.message };
      }
      AppCacheService.invalidate('homeCommunities:');
      AppCacheService.invalidate('homeData:');
      SyncService.emitCommunitiesChanged({ action: 'leave', communityId });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to leave community' };
    }
  }

  /**
   * Transfer ownership to an existing active member (Owner only)
   */
  static async transferOwnership(
    communityId: string,
    newOwnerId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase.rpc('transfer_community_ownership', {
        p_community_id: communityId,
        p_new_owner_id: newOwnerId,
      });

      if (error) {
        return { success: false, error: error.message };
      }
      AppCacheService.invalidate('homeCommunities:');
      AppCacheService.invalidate('homeData:');
      SyncService.emitCommunitiesChanged({ action: 'transfer_ownership', communityId });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to transfer ownership' };
    }
  }

  /**
   * Delete a community (Owner only)
   */
  static async deleteCommunity(
    communityId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase.rpc('delete_community', {
        p_community_id: communityId,
      });

      if (error) {
        return { success: false, error: error.message };
      }
      AppCacheService.invalidate('homeCommunities:');
      AppCacheService.invalidate('homeData:');
      SyncService.emitCommunitiesChanged({ action: 'delete', communityId });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to delete community' };
    }
  }

  /**
   * Send a direct invite to a user
   */
  static async sendInvite(
    communityId: string,
    inviterId: string,
    inviteeId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase.from('community_invites').insert({
        community_id: communityId,
        inviter_id: inviterId,
        invitee_id: inviteeId,
        status: 'pending',
      });

      if (error) {
        return { success: false, error: error.message };
      }
      // Invite notification is created server-side by trg_community_invite_notification
      SyncService.emitCommunitiesChanged({ action: 'send_invite', communityId });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to send invite' };
    }
  }

  /**
   * Fetch contextual places/turfs linked to this community
   */
  static async getCommunityPlaces(
    communityId: string
  ): Promise<CommunityPlaceWithVenue[]> {
    try {
      const { data, error } = await supabase
        .from('community_places')
        .select(`
          *,
          venue:reward_partners(*)
        `)
        .eq('community_id', communityId)
        .order('created_at', { ascending: false });

      if (error || !data) return [];
      return data.map((p: any) => ({
        ...p,
        venue: Array.isArray(p.venue) ? p.venue[0] : p.venue,
      }));
    } catch {
      return [];
    }
  }

  /**
   * Add a turf venue to community places (Owner / Admin)
   */
  static async addCommunityPlace(
    communityId: string,
    venueId: string,
    addedBy: string,
    notes?: string
  ): Promise<boolean> {
    try {
      const { error } = await supabase.from('community_places').insert({
        community_id: communityId,
        venue_id: venueId,
        added_by: addedBy,
        notes: notes ? notes.trim() : null,
      });

      return !error;
    } catch {
      return false;
    }
  }

  /**
   * Remove a venue from community places (Owner / Admin)
   */
  static async removeCommunityPlace(
    communityId: string,
    venueId: string
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('community_places')
        .delete()
        .eq('community_id', communityId)
        .eq('venue_id', venueId);

      return !error;
    } catch {
      return false;
    }
  }

  /**
   * Upload a community profile picture (avatar) and update avatar_url
   * Stores under avatars/communities/<communityId>.jpg
   */
  static async uploadCommunityAvatar(
    communityId: string,
    imageUri: string
  ): Promise<{ success: boolean; url?: string; error?: string }> {
    try {
      const { data: authData } = await supabase.auth.getUser();
      const ownerPrefix = authData?.user?.id || 'communities';
      const filePath = `${ownerPrefix}/community_${communityId}_avatar.jpg`;

      // Fetch image bytes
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
      const avatarUrl = `${publicData.publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from('communities')
        .update({ avatar_url: avatarUrl, updated_at: new Date().toISOString() })
        .eq('id', communityId);

      if (updateError) {
        return { success: false, error: updateError.message };
      }

      AppCacheService.invalidate('homeCommunities:');
      AppCacheService.invalidate('homeData:');
      SyncService.emitCommunitiesChanged({ action: 'update_avatar', communityId });
      return { success: true, url: avatarUrl };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to upload community avatar' };
    }
  }

  /**
   * Upload a community cover poster and update cover_url
   */
  static async uploadCommunityCover(
    communityId: string,
    imageUri: string
  ): Promise<{ success: boolean; url?: string; error?: string }> {
    try {
      const { data: authData } = await supabase.auth.getUser();
      const ownerPrefix = authData?.user?.id || 'communities';
      const filePath = `${ownerPrefix}/community_${communityId}_cover.jpg`;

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
      const coverUrl = `${publicData.publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from('communities')
        .update({ cover_url: coverUrl, updated_at: new Date().toISOString() })
        .eq('id', communityId);

      if (updateError) {
        return { success: false, error: updateError.message };
      }

      AppCacheService.invalidate('homeCommunities:');
      AppCacheService.invalidate('homeData:');
      SyncService.emitCommunitiesChanged({ action: 'update_cover', communityId });
      return { success: true, url: coverUrl };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to upload community cover' };
    }
  }

  /**
   * Fetch dynamic "From Your Communities" feed based on strict 3-tier priority:
   * Priority 1: Genuinely upcoming community activities in joined communities.
   * Priority 2: Meaningful community updates (discussions with author/replies, or recent chat messages).
   * Priority 3: Quiet community fallback (user belongs to communities, but no activities or updates yet).
   * Priority 0: Empty state when user has not joined any communities.
   */
  static async getFromYourCommunitiesFeed(userId: string): Promise<CommunityFeedData> {
    if (!userId) {
      return { joinedCommunities: [], priority: 0, items: [] };
    }

    try {
      // 1. Fetch user's joined communities
      const joinedCommunities = await this.getMyCommunities(userId);
      if (!joinedCommunities || joinedCommunities.length === 0) {
        return { joinedCommunities: [], priority: 0, items: [] };
      }

      const communityIds = joinedCommunities.map((c) => c.id);
      const communityMap = new Map<string, CommunityWithDetails>(
        joinedCommunities.map((c) => [c.id, c])
      );

      // ─────────────────────────────────────────────────────────────────────────
      // Priority 1: Upcoming Community Activities
      // ─────────────────────────────────────────────────────────────────────────
      const nowIso = new Date().toISOString();
      const { data: actRows, error: actErr } = await supabase
        .from('activities')
        .select(`
          *,
          hobby:hobbies(*),
          participants:activity_participants(*)
        `)
        .in('community_id', communityIds)
        .in('status', ['open', 'full'])
        .gt('end_at', nowIso)
        .order('scheduled_at', { ascending: true })
        .limit(10);

      if (!actErr && actRows && actRows.length > 0) {
        const actProfileMap = await ProfileService.getPublicProfilesMap([
          ...actRows.map((row: any) => row.creator_id),
          ...actRows.flatMap((row: any) => (row.participants || []).map((p: any) => p.user_id)),
        ]);
        // Filter out activities requiring approval that aren't approved yet,
        // unless current user is the host or community owner/admin
        const upcomingActivities: ActivityWithDetails[] = actRows
          .filter((row: any) => {
            const isFuture =
              new Date(row.end_at).getTime() > Date.now() ||
              new Date(row.scheduled_at).getTime() > Date.now();
            if (!isFuture) return false;

            if (row.approval_status && row.approval_status !== 'published') {
              if (row.creator_id !== userId) {
                const comm = communityMap.get(row.community_id);
                if (comm?.user_role !== 'owner' && comm?.user_role !== 'admin') {
                  return false;
                }
              }
            }
            return true;
          })
          .map((row: any): ActivityWithDetails => {
            const hydratedParticipants = (row.participants ?? []).map((p: any) => ({
              ...p,
              profile: actProfileMap[p.user_id] || null,
            }));
            const userParticipant = hydratedParticipants.find(
              (p: any) => p.user_id === userId
            );
            const userParticipantStatus = userParticipant?.status ?? null;
            const isUserJoined =
              row.creator_id === userId ||
              userParticipantStatus === 'accepted' ||
              userParticipantStatus === 'joined';

            return {
              ...row,
              creator: actProfileMap[row.creator_id] || null,
              participants: hydratedParticipants,
              is_user_joined: isUserJoined,
              user_participant_status: userParticipantStatus,
            };
          });

        if (upcomingActivities.length > 0) {
          return {
            joinedCommunities,
            priority: 1,
            items: upcomingActivities.slice(0, 3).map((act) => ({
              type: 'activity',
              id: `act_${act.id}`,
              activity: act,
              community: communityMap.get(act.community_id!)!,
            })),
          };
        }
      }

      // ─────────────────────────────────────────────────────────────────────────
      // Priority 2: Meaningful Community Updates (Discussions or Messages)
      // ─────────────────────────────────────────────────────────────────────────
      const [discussionsRes, messagesRes] = await Promise.all([
        supabase
          .from('community_discussions')
          .select('*')
          .in('community_id', communityIds)
          .order('created_at', { ascending: false })
          .limit(5),
        supabase
          .from('community_messages')
          .select('id, community_id, sender_id, content, message_type, media_path, created_at')
          .in('community_id', communityIds)
          .order('created_at', { ascending: false })
          .limit(5),
      ]);

      const rawDiscussions = discussionsRes.data || [];
      const rawMessages = messagesRes.data || [];
      const feedProfileMap = await ProfileService.getPublicProfilesMap([
        ...rawDiscussions.map((d: any) => d.author_id),
        ...rawMessages.map((m: any) => m.sender_id),
      ]);
      const discussions = rawDiscussions.map((d: any) => ({
        ...d,
        author: feedProfileMap[d.author_id] || null,
      }));
      const messages = rawMessages.map((m: any) => ({
        ...m,
        sender: feedProfileMap[m.sender_id] || null,
      }));

      if (discussions.length > 0) {
        // Fetch reply counts for discussions
        const discussionIds = discussions.map((d: any) => d.id);
        const { data: replyRows } = await supabase
          .from('community_discussion_replies')
          .select('discussion_id')
          .in('discussion_id', discussionIds);

        const replyCounts = new Map<string, number>();
        for (const r of replyRows || []) {
          replyCounts.set(r.discussion_id, (replyCounts.get(r.discussion_id) || 0) + 1);
        }

        return {
          joinedCommunities,
          priority: 2,
          items: discussions.slice(0, 3).map((d: any) => ({
            type: 'discussion',
            id: `disc_${d.id}`,
            discussion: d,
            community: communityMap.get(d.community_id)!,
            replyCount: replyCounts.get(d.id) || 0,
          })),
        };
      }

      if (messages.length > 0) {
        return {
          joinedCommunities,
          priority: 2,
          items: messages.slice(0, 3).map((m: any) => ({
            type: 'message',
            id: `msg_${m.id}`,
            message: m,
            community: communityMap.get(m.community_id)!,
          })),
        };
      }

      // ─────────────────────────────────────────────────────────────────────────
      // Priority 3: Quiet Community Fallback (Joined communities exist, but quiet)
      // ─────────────────────────────────────────────────────────────────────────
      return {
        joinedCommunities,
        priority: 3,
        items: [],
      };
    } catch (err: any) {
      console.warn('[CommunityService] getFromYourCommunitiesFeed error:', err?.message);
      return {
        joinedCommunities: [],
        priority: 0,
        items: [],
      };
    }
  }

  /**
   * Fetch the single featured community — highest member count public community with a cover image.
   */
  /**
   * Fetch the single featured community — highest member count public community with a cover image.
   * Prioritizes communities with real active status and rich imagery.
   */
  static async getFeaturedCommunity(
    currentUserId?: string
  ): Promise<CommunityWithDetails | null> {
    try {
      const candidates = await this.getCommunities(
        { limit: 20, offset: 0 },
        currentUserId
      );

      if (!candidates || candidates.length === 0) return null;

      // Prefer public communities with cover image and active status / member count
      const sorted = [...candidates].sort((a, b) => {
        const aHasCover = Boolean(a.cover_url || a.avatar_url);
        const bHasCover = Boolean(b.cover_url || b.avatar_url);
        if (aHasCover !== bHasCover) return aHasCover ? -1 : 1;

        if (Boolean(a.has_active_status) !== Boolean(b.has_active_status)) {
          return a.has_active_status ? -1 : 1;
        }

        return b.member_count - a.member_count;
      });

      return sorted[0] || null;
    } catch (err: any) {
      console.warn('[CommunityService] getFeaturedCommunity error:', err?.message);
      return null;
    }
  }

  /**
   * Fetch recommended communities based on user's hobbies and proximity.
   * Excludes communities the user has already joined.
   */
  static async getRecommendedCommunities(
    userId: string,
    hobbyFilter?: string,
    limit = 10
  ): Promise<CommunityWithDetails[]> {
    try {
      // 1. Get user's hobbies
      const { data: userHobbies } = await supabase
        .from('user_hobbies')
        .select('hobby_id')
        .eq('user_id', userId);

      const userHobbyIds = (userHobbies || []).map((h: any) => h.hobby_id);

      // 2. Get all communities the user is already a member of
      const { data: memberRows } = await supabase
        .from('community_members')
        .select('community_id')
        .eq('user_id', userId);

      const joinedIds = new Set((memberRows || []).map((m: any) => m.community_id));

      // 3. Fetch candidate communities
      const filters: CommunityFilters = {
        limit: Math.max(limit * 2, 30),
        offset: 0,
      };

      if (hobbyFilter && hobbyFilter !== 'all') {
        filters.hobbyId = hobbyFilter;
      }

      const allCommunities = await this.getCommunities(filters, userId);

      // 4. Prioritize according to specification:
      // 1) Match with user's selected/existing hobbies
      // 2) Proximity / location when available
      // 3) Active status backed by real activity data
      // 4) Member count / popularity
      const scored = allCommunities
        .filter((c) => !joinedIds.has(c.id) && !c.is_capacity_locked)
        .map((c) => {
          let score = 0;
          if (c.hobby_id && userHobbyIds.includes(c.hobby_id)) {
            score += 30;
          }
          if (hobbyFilter && hobbyFilter !== 'all' && c.hobby_id === hobbyFilter) {
            score += 20;
          }
          if (c.distance_km != null) {
            score += Math.max(0, 15 - Math.round(c.distance_km / 2));
          }
          if (c.has_active_status) {
            score += 10;
          }
          score += Math.min(c.member_count, 10);
          if (c.cover_url || c.avatar_url) {
            score += 5;
          }
          return { community: c, score };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((s) => s.community);

      return scored;
    } catch (err: any) {
      console.warn('[CommunityService] getRecommendedCommunities error:', err?.message);
      return [];
    }
  }

  /**
   * Fetch trending communities ranked by verifiable signals:
   * Recent membership growth (last 14 days) + recent activities/messages,
   * falling back cleanly to total member count.
   */
  static async getTrendingCommunities(
    currentUserId?: string,
    hobbyFilter?: string,
    limit = 10
  ): Promise<CommunityWithDetails[]> {
    try {
      const filters: CommunityFilters = {
        limit: Math.max(limit * 2, 30),
        offset: 0,
      };

      if (hobbyFilter && hobbyFilter !== 'all') {
        filters.hobbyId = hobbyFilter;
      }

      const allCommunities = await this.getCommunities(filters, currentUserId);
      if (allCommunities.length === 0) return [];

      const communityIds = allCommunities.map((c) => c.id);
      const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();

      // Query verifiable growth & activity signals
      const [recentMembersRes, recentActivitiesRes] = await Promise.all([
        supabase
          .from('community_members')
          .select('community_id')
          .in('community_id', communityIds)
          .gt('joined_at', fourteenDaysAgo),
        supabase
          .from('activities')
          .select('community_id')
          .in('community_id', communityIds)
          .gt('scheduled_at', fourteenDaysAgo),
      ]);

      const recentMemberCounts = new Map<string, number>();
      for (const row of recentMembersRes.data || []) {
        recentMemberCounts.set(row.community_id, (recentMemberCounts.get(row.community_id) || 0) + 1);
      }

      const recentActivityCounts = new Map<string, number>();
      for (const row of recentActivitiesRes.data || []) {
        recentActivityCounts.set(row.community_id, (recentActivityCounts.get(row.community_id) || 0) + 1);
      }

      // Rank by verifiable trend signals with member count fallback
      const sorted = [...allCommunities]
        .sort((a, b) => {
          const aTrend =
            (recentMemberCounts.get(a.id) || 0) * 3 +
            (recentActivityCounts.get(a.id) || 0) * 2 +
            (a.has_active_status ? 2 : 0);
          const bTrend =
            (recentMemberCounts.get(b.id) || 0) * 3 +
            (recentActivityCounts.get(b.id) || 0) * 2 +
            (b.has_active_status ? 2 : 0);

          if (aTrend !== bTrend) {
            return bTrend - aTrend;
          }
          return b.member_count - a.member_count;
        })
        .slice(0, limit);

      return sorted;
    } catch (err: any) {
      console.warn('[CommunityService] getTrendingCommunities error:', err?.message);
      return [];
    }
  }

  /**
   * Fetch member avatar URLs for a community (first N members).
   */
  static async getCommunityMemberAvatars(
    communityId: string,
    limit = 5
  ): Promise<{ userId: string; avatarUrl: string | null; firstName: string }[]> {
    try {
      const { data, error } = await supabase
        .from('community_members')
        .select('user_id')
        .eq('community_id', communityId)
        .order('joined_at', { ascending: true })
        .limit(limit);

      if (error || !data) return [];

      const profileMap = await ProfileService.getPublicProfilesMap(
        data.map((m: any) => m.user_id)
      );
      return data.map((m: any) => {
        const profile = profileMap[m.user_id];
        return {
          userId: m.user_id,
          avatarUrl: profile?.avatar_url || null,
          firstName: profile?.first_name || '',
        };
      });
    } catch {
      return [];
    }
  }

  /**
   * Fetch top featured communities for home carousel
   */
  static async getFeaturedCommunities(
    currentUserId?: string
  ): Promise<CommunityWithDetails[]> {
    try {
      const all = await this.getCommunities({ limit: 10, offset: 0 }, currentUserId);
      if (all && all.length > 0) {
        return all.slice(0, 3);
      }
    } catch { }
    return [];
  }

  /**
   * Fetch incoming invitations for a user
   */
  static async getUserInvites(userId: string): Promise<CommunityInviteWithProfiles[]> {
    if (!userId) return [];
    try {
      const { data, error } = await supabase
        .from('community_invites')
        .select(`
          *,
          community:communities(*)
        `)
        .eq('invitee_id', userId)
        .eq('status', 'pending');

      if (!error && data && data.length > 0) {
        const inviterMap = await ProfileService.getPublicProfilesMap(
          data.map((row: any) => row.inviter_id)
        );
        return data.map((row: any) => ({
          ...row,
          inviter: inviterMap[row.inviter_id] || null,
        })) as any;
      }
    } catch { }

    return [];
  }

  /**
   * Pending invites count for badge
   */
  static async getPendingInvitesCount(userId: string): Promise<number> {
    if (!userId) return 0;
    try {
      const { count, error } = await supabase
        .from('community_invites')
        .select('id', { count: 'exact', head: true })
        .eq('invitee_id', userId)
        .eq('status', 'pending');
      if (!error && count !== null) return count;
    } catch { }
    return 0;
  }

  /**
   * Accept or decline a community invitation
   */
  static async respondToInvite(
    inviteId: string,
    accept: boolean,
    communityId: string,
    userId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      await supabase
        .from('community_invites')
        .update({ status: accept ? 'accepted' : 'declined' })
        .eq('id', inviteId);

      if (accept) {
        await supabase
          .from('community_members')
          .insert({ community_id: communityId, user_id: userId, role: 'member' });
      }
      SyncService.emitCommunitiesChanged({ action: accept ? 'join' : 'leave', communityId });
      AppCacheService.invalidate('homeCommunities:');
      AppCacheService.invalidate('homeData:');
      SyncService.emitCommunitiesChanged({ action: 'role_change', communityId });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to respond to invite' };
    }
  }

  /**
   * Fetch community posts for Community Feed tab
   */
  static async getCommunityPosts(communityId: string, currentUserId?: string): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .eq('community_id', communityId)
        .order('created_at', { ascending: false });

      if (!error && data) {
        const authorMap = await ProfileService.getPublicProfilesMap(
          data.map((p: any) => p.user_id)
        );
        return data.map((p: any) => ({
          ...p,
          author: authorMap[p.user_id] || null,
        }));
      }
      return [];
    } catch {
      return [];
    }
  }

  /**
   * Fetch community events for Community Events tab
   */
  static async getCommunityEvents(communityId: string, currentUserId?: string): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('activities')
        .select(`
          *,
          hobby:hobbies(*)
        `)
        .eq('community_id', communityId)
        .order('scheduled_at', { ascending: true });

      if (!error && data) {
        const creatorMap = await ProfileService.getPublicProfilesMap(
          data.map((a: any) => a.creator_id)
        );
        return data.map((a: any) => ({
          ...a,
          creator: creatorMap[a.creator_id] || null,
        }));
      }
      return [];
    } catch {
      return [];
    }
  }

  /**
   * Fetch safety and moderation reports for a community (Owner & authorized Moderator)
   */
  static async getCommunityReports(communityId: string): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('community_reports')
        .select(`
          id,
          reporter_id,
          community_id,
          target_type,
          target_id,
          reason,
          details,
          status,
          created_at,
          reporter:reporter_id (
            id,
            first_name,
            last_name,
            username,
            avatar_url
          )
        `)
        .eq('community_id', communityId)
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('[CommunityService] getCommunityReports error:', error.message);
        return [];
      }
      return data || [];
    } catch {
      return [];
    }
  }

  /**
   * Update report status (e.g. actioned, dismissed, reviewed)
   */
  static async updateReportStatus(
    reportId: string,
    status: 'pending' | 'reviewed' | 'actioned' | 'dismissed'
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase
        .from('community_reports')
        .update({ status })
        .eq('id', reportId);

      if (error) {
        return { success: false, error: error.message };
      }
      SyncService.emitCommunitiesChanged({ action: 'update_report' });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update report' };
    }
  }

  /**
   * Get community photo memories from activities and community media
   */
  static async getCommunityMemories(communityId: string): Promise<any[]> {
    try {
      // 1. Get activity images
      const { data: activityPhotos } = await supabase
        .from('activities')
        .select('id, title, photo_url, scheduled_at, location_name')
        .eq('community_id', communityId)
        .not('photo_url', 'is', null)
        .order('scheduled_at', { ascending: false })
        .limit(20);

      // 2. Get chat image messages
      const { data: chatPhotos } = await supabase
        .from('community_messages')
        .select(`
          id,
          content,
          media_path,
          created_at,
          sender:sender_id (
            id,
            first_name,
            username,
            avatar_url
          )
        `)
        .eq('community_id', communityId)
        .eq('message_type', 'image')
        .not('media_path', 'is', null)
        .order('created_at', { ascending: false })
        .limit(20);

      const combined: any[] = [];

      (activityPhotos || []).forEach((act) => {
        if (act.photo_url) {
          combined.push({
            id: `act_${act.id}`,
            photo_url: act.photo_url,
            caption: act.title,
            created_at: act.scheduled_at,
            type: 'activity',
            location: act.location_name,
            activity_id: act.id,
          });
        }
      });

      (chatPhotos || []).forEach((msg) => {
        if (msg.media_path) {
          combined.push({
            id: `msg_${msg.id}`,
            photo_url: msg.media_path,
            caption: msg.content || 'Community moment',
            created_at: msg.created_at,
            type: 'chat',
            sender: msg.sender,
          });
        }
      });

      // Sort newest first
      combined.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      return combined;
    } catch {
      return [];
    }
  }

  /**
   * Helper to check custom moderator permissions server-backed in community.role_permissions
   */
  static checkModeratorPermission(
    community: any,
    userRole: string | null | undefined,
    permissionKey: string
  ): boolean {
    if (!community || !userRole) return false;
    if (community.owner_id && userRole === 'owner') return true;
    if (userRole === 'admin') return true;

    // Moderator check
    if (userRole === 'moderator') {
      const perms = community.role_permissions?.moderator;
      if (!perms) {
        // Defaults if not configured
        return ['moderate_content', 'manage_discussions', 'view_reports', 'review_reports'].includes(permissionKey);
      }
      return Boolean(perms[permissionKey]);
    }

    return false;
  }

  /**
   * Update custom moderator permissions
   */
  static async updateModeratorPermissions(
    communityId: string,
    rolePermissions: Record<string, any>
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { data: existingRow } = await supabase
        .from('communities')
        .select('community_style')
        .eq('id', communityId)
        .maybeSingle();

      const nextStyle = buildCommunityStyleMetadata(
        { role_permissions: rolePermissions },
        existingRow?.community_style
      );

      const { error } = await supabase
        .from('communities')
        .update({ community_style: nextStyle })
        .eq('id', communityId);

      if (error) {
        return { success: false, error: error.message };
      }
      AppCacheService.invalidate('homeCommunities:');
      AppCacheService.invalidate('homeData:');
      SyncService.emitCommunitiesChanged({ action: 'permissions_update', communityId });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update permissions' };
    }
  }
}

