// src/services/notification.service.ts
// FORAY — Central Notification & Request Management Service
// Authoritative backend-connected notification processing, request review, and real-time updates.

import { supabase } from '../lib/supabase';
import { ProfileService } from './profile.service';
import { ConnectionService } from './connection.service';
import { ActivityService } from './activity.service';
import { CommunityService } from './community.service';
import { SyncService } from './sync.service';
import type { NotificationRow, ProfileRow } from '../types/database';

export type NotificationCategory = 'all' | 'activities' | 'communities';

export type RequestActionStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'expired'
  | 'unavailable';

export interface ActionableRequestInfo {
  type: 'connection' | 'activity_join' | 'community_join' | 'community_invite';
  targetId: string; // connection_id, activity_id, request_id, or invite_id
  status: RequestActionStatus;
  isAuthorized: boolean;
  participantUserId?: string;
  communityId?: string;
  activityId?: string;
}

export interface EnrichedNotification extends NotificationRow {
  post_id?: string | null;
  comment_id?: string | null;
  actor?: ProfileRow | null;
  activity?: {
    id: string;
    title: string;
    photo_url?: string | null;
    creator_id: string;
  } | null;
  community?: {
    id: string;
    name: string;
    avatar_url?: string | null;
    owner_id: string;
  } | null;
  requestInfo?: ActionableRequestInfo | null;
  category: 'activity' | 'community' | 'social';
  timeAgo: string;
}

export function getNotificationCategory(type: string): 'activity' | 'community' | 'social' {
  if (type.startsWith('community_') || type.startsWith('org_')) {
    return 'community';
  }
  if (
    type.startsWith('activity_') ||
    type.startsWith('task_') ||
    type.startsWith('booking_') ||
    type.startsWith('application_') ||
    type.startsWith('hangout_') ||
    type.startsWith('absence_') ||
    type.startsWith('dispute_') ||
    type === 'attendance_marked'
  ) {
    return 'activity';
  }
  return 'social';
}

export function formatNotificationTimeAgo(dateString: string): string {
  try {
    const diffMs = Date.now() - new Date(dateString).getTime();
    if (isNaN(diffMs) || diffMs < 0) return 'Just now';
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(dateString).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Recently';
  }
}

export class NotificationService {
  /**
   * Fetch and enrich user notifications with actor profiles, entity details,
   * request statuses, and relative timestamps.
   */
  static async getNotifications(
    userId: string,
    options?: {
      limit?: number;
      offset?: number;
      category?: NotificationCategory;
    }
  ): Promise<EnrichedNotification[]> {
    if (!userId) return [];

    try {
      const limit = options?.limit ?? 50;
      const offset = options?.offset ?? 0;

      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .neq('type', 'new_message')
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error || !data || data.length === 0) {
        if (error) {
          console.warn('[NotificationService] getNotifications note:', error.message);
        }
        return [];
      }

      const rows = data as NotificationRow[];

      // 1. Collect IDs for batch resolution
      const actorIds = Array.from(new Set(rows.map((r) => r.actor_id).filter(Boolean))) as string[];
      const activityIds = Array.from(new Set(rows.map((r) => r.activity_id).filter(Boolean))) as string[];
      const communityIds = Array.from(new Set(rows.map((r) => r.community_id).filter(Boolean))) as string[];

      // 2. Fetch actor profiles
      const profileMapPromise: Promise<Record<string, any>> = actorIds.length > 0
        ? ProfileService.getPublicProfilesMap(actorIds)
        : Promise.resolve({});

      // 3. Fetch activity headers (title, photo_url, creator_id)
      const activitiesPromise = activityIds.length > 0
        ? supabase
            .from('activities')
            .select('id, title, photo_url, creator_id')
            .in('id', activityIds)
        : Promise.resolve({ data: [] });

      // 4. Fetch community headers (name, avatar_url, owner_id)
      const communitiesPromise = communityIds.length > 0
        ? supabase
            .from('communities')
            .select('id, name, avatar_url, owner_id')
            .in('id', communityIds)
        : Promise.resolve({ data: [] });

      // 5. Query underlying request states
      // A. Connection requests (where receiver is current user)
      const connectionsPromise = actorIds.length > 0
        ? supabase
            .from('connections')
            .select('id, requester_id, receiver_id, status')
            .eq('receiver_id', userId)
            .in('requester_id', actorIds)
        : Promise.resolve({ data: [] });

      // B. Activity join requests (where participant is actor, activity in activityIds)
      const activityParticipantsPromise = activityIds.length > 0 && actorIds.length > 0
        ? supabase
            .from('activity_participants')
            .select('id, activity_id, user_id, status')
            .in('activity_id', activityIds)
            .in('user_id', actorIds)
        : Promise.resolve({ data: [] });

      // C. Community join requests
      const communityJoinRequestsPromise = communityIds.length > 0 && actorIds.length > 0
        ? supabase
            .from('community_join_requests')
            .select('id, community_id, user_id, status')
            .in('community_id', communityIds)
            .in('user_id', actorIds)
        : Promise.resolve({ data: [] });

      // D. Community admin memberships (to verify authorization to approve community join requests)
      const communityAdminPromise = communityIds.length > 0
        ? supabase
            .from('community_members')
            .select('community_id, role')
            .eq('user_id', userId)
            .in('community_id', communityIds)
            .in('role', ['owner', 'admin', 'leader'])
        : Promise.resolve({ data: [] });

      // E. Community invites (where invitee is current user)
      const communityInvitesPromise = communityIds.length > 0
        ? supabase
            .from('community_invites')
            .select('id, community_id, invitee_id, status')
            .eq('invitee_id', userId)
            .in('community_id', communityIds)
        : Promise.resolve({ data: [] });

      const [
        actorMap,
        activitiesRes,
        communitiesRes,
        connectionsRes,
        activityParticipantsRes,
        communityJoinRequestsRes,
        communityAdminRes,
        communityInvitesRes,
      ] = await Promise.all([
        profileMapPromise,
        activitiesPromise,
        communitiesPromise,
        connectionsPromise,
        activityParticipantsPromise,
        communityJoinRequestsPromise,
        communityAdminPromise,
        communityInvitesPromise,
      ]);

      const activityMap = new Map<string, any>();
      for (const act of activitiesRes.data || []) {
        activityMap.set(act.id, act);
      }

      const communityMap = new Map<string, any>();
      for (const comm of communitiesRes.data || []) {
        communityMap.set(comm.id, comm);
      }

      const connectionMap = new Map<string, any>();
      for (const conn of connectionsRes.data || []) {
        connectionMap.set(conn.requester_id, conn);
      }

      const activityParticipantMap = new Map<string, any>();
      for (const part of activityParticipantsRes.data || []) {
        activityParticipantMap.set(`${part.activity_id}_${part.user_id}`, part);
      }

      const communityJoinRequestMap = new Map<string, any>();
      for (const req of communityJoinRequestsRes.data || []) {
        communityJoinRequestMap.set(`${req.community_id}_${req.user_id}`, req);
      }

      const communityAdminSet = new Set((communityAdminRes.data || []).map((m: any) => m.community_id));

      const communityInviteMap = new Map<string, any>();
      for (const inv of communityInvitesRes.data || []) {
        communityInviteMap.set(inv.community_id, inv);
      }

      // 6. Assemble enriched notifications
      const enriched: EnrichedNotification[] = rows.map((r) => {
        const actor = r.actor_id ? actorMap[r.actor_id] || null : null;
        const activity = r.activity_id ? activityMap.get(r.activity_id) || null : null;
        const community = r.community_id ? communityMap.get(r.community_id) || null : null;
        const category = getNotificationCategory(r.type);
        const timeAgo = formatNotificationTimeAgo(r.created_at);

        let requestInfo: ActionableRequestInfo | null = null;

        if (r.type === 'connection_requested' && r.actor_id) {
          const conn = connectionMap.get(r.actor_id);
          if (conn) {
            const isPending = conn.status === 'pending';
            const isAccepted = conn.status === 'accepted';
            const isDeclined = conn.status === 'declined';
            requestInfo = {
              type: 'connection',
              targetId: conn.id,
              status: isPending ? 'pending' : isAccepted ? 'accepted' : isDeclined ? 'declined' : 'unavailable',
              isAuthorized: isPending,
            };
          } else {
            requestInfo = {
              type: 'connection',
              targetId: '',
              status: 'unavailable',
              isAuthorized: false,
            };
          }
        } else if (r.type === 'activity_join_requested' && r.activity_id && r.actor_id) {
          const isHost = activity ? activity.creator_id === userId : false;
          const part = activityParticipantMap.get(`${r.activity_id}_${r.actor_id}`);
          if (part) {
            const isPending = part.status === 'requested';
            const isAccepted = part.status === 'accepted' || part.status === 'joined';
            const isDeclined = part.status === 'declined' || part.status === 'left';
            requestInfo = {
              type: 'activity_join',
              targetId: r.activity_id,
              status: isPending ? 'pending' : isAccepted ? 'accepted' : isDeclined ? 'declined' : 'unavailable',
              isAuthorized: isHost && isPending,
              participantUserId: r.actor_id,
              activityId: r.activity_id,
            };
          } else {
            requestInfo = {
              type: 'activity_join',
              targetId: r.activity_id,
              status: 'unavailable',
              isAuthorized: false,
              participantUserId: r.actor_id,
              activityId: r.activity_id,
            };
          }
        } else if (r.type === 'community_join_requested' && r.community_id && r.actor_id) {
          const isManager = communityAdminSet.has(r.community_id) || (community && community.owner_id === userId);
          const joinReq = communityJoinRequestMap.get(`${r.community_id}_${r.actor_id}`);
          if (joinReq) {
            const isPending = joinReq.status === 'pending';
            const isAccepted = joinReq.status === 'accepted';
            const isDeclined = joinReq.status === 'rejected' || joinReq.status === 'cancelled';
            requestInfo = {
              type: 'community_join',
              targetId: joinReq.id,
              status: isPending ? 'pending' : isAccepted ? 'accepted' : isDeclined ? 'declined' : 'unavailable',
              isAuthorized: isManager && isPending,
              communityId: r.community_id,
              participantUserId: r.actor_id,
            };
          } else {
            requestInfo = {
              type: 'community_join',
              targetId: '',
              status: 'unavailable',
              isAuthorized: false,
              communityId: r.community_id,
              participantUserId: r.actor_id,
            };
          }
        } else if (r.type === 'community_invite' && r.community_id) {
          const inv = communityInviteMap.get(r.community_id);
          if (inv) {
            const isPending = inv.status === 'pending';
            const isAccepted = inv.status === 'accepted';
            const isDeclined = inv.status === 'declined' || inv.status === 'cancelled';
            requestInfo = {
              type: 'community_invite',
              targetId: inv.id,
              status: isPending ? 'pending' : isAccepted ? 'accepted' : isDeclined ? 'declined' : 'unavailable',
              isAuthorized: isPending,
              communityId: r.community_id,
            };
          } else {
            requestInfo = {
              type: 'community_invite',
              targetId: '',
              status: 'unavailable',
              isAuthorized: false,
              communityId: r.community_id,
            };
          }
        }

        return {
          ...r,
          actor,
          activity,
          community,
          category,
          timeAgo,
          requestInfo,
        };
      });

      // Filter by category if requested
      if (options?.category && options.category !== 'all') {
        if (options.category === 'activities') {
          return enriched.filter((n) => n.category === 'activity');
        }
        if (options.category === 'communities') {
          return enriched.filter((n) => n.category === 'community');
        }
      }

      return enriched;
    } catch (err) {
      console.warn('[NotificationService] getNotifications unexpected error:', err);
      return [];
    }
  }

  /**
   * Accept an actionable request directly from the notification.
   * Performs authoritative backend operation, marks notification as read,
   * and emits synchronisation events.
   */
  static async acceptRequest(
    notification: EnrichedNotification,
    currentUserId: string
  ): Promise<{ success: boolean; status: RequestActionStatus; error?: string }> {
    if (!notification || !currentUserId) {
      return { success: false, status: 'unavailable', error: 'Invalid parameters' };
    }

    try {
      // 1. Connection Request Accept
      if (notification.type === 'connection_requested') {
        let connId = notification.requestInfo?.targetId;
        if (!connId && notification.actor_id) {
          const conn = await ConnectionService.getConnectionBetween(notification.actor_id, currentUserId);
          connId = conn?.id;
        }

        if (!connId) {
          return { success: false, status: 'unavailable', error: 'Connection request no longer exists.' };
        }

        await ConnectionService.acceptRequest(connId);
        await this.markAsRead(notification.id);
        SyncService.emitConnectionsChanged({ action: 'accept', connectionId: connId });
        return { success: true, status: 'accepted' };
      }

      // 2. Activity Join Request Approve
      if (notification.type === 'activity_join_requested') {
        const activityId = notification.activity_id;
        const applicantId = notification.actor_id || notification.requestInfo?.participantUserId;

        if (!activityId || !applicantId) {
          return { success: false, status: 'unavailable', error: 'Activity join request details missing.' };
        }

        await ActivityService.reviewJoinRequest(activityId, applicantId, 'accept');
        await this.markAsRead(notification.id);
        SyncService.emitActivitiesChanged({ action: 'accept', activityId, data: { participantUserId: applicantId } });
        return { success: true, status: 'accepted' };
      }

      // 3. Community Join Request Approve
      if (notification.type === 'community_join_requested') {
        let requestId = notification.requestInfo?.targetId;
        if (!requestId && notification.community_id && notification.actor_id) {
          const { data: reqRows } = await supabase
            .from('community_join_requests')
            .select('id')
            .eq('community_id', notification.community_id)
            .eq('user_id', notification.actor_id)
            .eq('status', 'pending')
            .limit(1);
          if (reqRows && reqRows.length > 0) {
            requestId = reqRows[0].id;
          }
        }

        if (!requestId) {
          return { success: false, status: 'unavailable', error: 'Community join request no longer exists.' };
        }

        const res = await CommunityService.reviewJoinRequest(requestId, 'accept');
        if (!res.success) {
          return { success: false, status: 'pending', error: res.error || 'Failed to approve join request.' };
        }

        await this.markAsRead(notification.id);
        if (notification.community_id) {
          SyncService.emitCommunitiesChanged({ action: 'join', communityId: notification.community_id });
        }
        return { success: true, status: 'accepted' };
      }

      // 4. Community Invitation Accept
      if (notification.type === 'community_invite') {
        const inviteId = notification.requestInfo?.targetId;
        const communityId = notification.community_id;

        if (!inviteId || !communityId) {
          return { success: false, status: 'unavailable', error: 'Invitation details missing.' };
        }

        const res = await CommunityService.respondToInvite(inviteId, true, communityId, currentUserId);
        if (!res.success) {
          return { success: false, status: 'pending', error: res.error || 'Failed to accept invitation.' };
        }

        await this.markAsRead(notification.id);
        SyncService.emitCommunitiesChanged({ action: 'join', communityId });
        return { success: true, status: 'accepted' };
      }

      return { success: false, status: 'unavailable', error: 'Unsupported request type' };
    } catch (err: any) {
      console.warn('[NotificationService] acceptRequest error:', err);
      return { success: false, status: 'pending', error: err?.message || 'Failed to process request.' };
    }
  }

  /**
   * Decline an actionable request directly from the notification.
   * Performs authoritative backend operation, marks notification as read,
   * and emits synchronisation events.
   */
  static async declineRequest(
    notification: EnrichedNotification,
    currentUserId: string
  ): Promise<{ success: boolean; status: RequestActionStatus; error?: string }> {
    if (!notification || !currentUserId) {
      return { success: false, status: 'unavailable', error: 'Invalid parameters' };
    }

    try {
      // 1. Connection Request Decline
      if (notification.type === 'connection_requested') {
        let connId = notification.requestInfo?.targetId;
        if (!connId && notification.actor_id) {
          const conn = await ConnectionService.getConnectionBetween(notification.actor_id, currentUserId);
          connId = conn?.id;
        }

        if (!connId) {
          return { success: false, status: 'unavailable', error: 'Connection request no longer exists.' };
        }

        await ConnectionService.declineRequest(connId);
        await this.markAsRead(notification.id);
        SyncService.emitConnectionsChanged({ action: 'decline', connectionId: connId });
        return { success: true, status: 'declined' };
      }

      // 2. Activity Join Request Decline
      if (notification.type === 'activity_join_requested') {
        const activityId = notification.activity_id;
        const applicantId = notification.actor_id || notification.requestInfo?.participantUserId;

        if (!activityId || !applicantId) {
          return { success: false, status: 'unavailable', error: 'Activity join request details missing.' };
        }

        await ActivityService.reviewJoinRequest(activityId, applicantId, 'decline');
        await this.markAsRead(notification.id);
        SyncService.emitActivitiesChanged({ action: 'decline', activityId, data: { participantUserId: applicantId } });
        return { success: true, status: 'declined' };
      }

      // 3. Community Join Request Reject
      if (notification.type === 'community_join_requested') {
        let requestId = notification.requestInfo?.targetId;
        if (!requestId && notification.community_id && notification.actor_id) {
          const { data: reqRows } = await supabase
            .from('community_join_requests')
            .select('id')
            .eq('community_id', notification.community_id)
            .eq('user_id', notification.actor_id)
            .eq('status', 'pending')
            .limit(1);
          if (reqRows && reqRows.length > 0) {
            requestId = reqRows[0].id;
          }
        }

        if (!requestId) {
          return { success: false, status: 'unavailable', error: 'Community join request no longer exists.' };
        }

        const res = await CommunityService.reviewJoinRequest(requestId, 'reject');
        if (!res.success) {
          return { success: false, status: 'pending', error: res.error || 'Failed to decline join request.' };
        }

        await this.markAsRead(notification.id);
        return { success: true, status: 'declined' };
      }

      // 4. Community Invitation Decline
      if (notification.type === 'community_invite') {
        const inviteId = notification.requestInfo?.targetId;
        const communityId = notification.community_id;

        if (!inviteId || !communityId) {
          return { success: false, status: 'unavailable', error: 'Invitation details missing.' };
        }

        const res = await CommunityService.respondToInvite(inviteId, false, communityId, currentUserId);
        if (!res.success) {
          return { success: false, status: 'pending', error: res.error || 'Failed to decline invitation.' };
        }

        await this.markAsRead(notification.id);
        return { success: true, status: 'declined' };
      }

      return { success: false, status: 'unavailable', error: 'Unsupported request type' };
    } catch (err: any) {
      console.warn('[NotificationService] declineRequest error:', err);
      return { success: false, status: 'pending', error: err?.message || 'Failed to process request.' };
    }
  }

  /**
   * Get unread notification count (strictly excluding chat messages)
   */
  static async getUnreadCount(userId: string): Promise<number> {
    if (!userId) return 0;
    try {
      const { count, error } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .neq('type', 'new_message')
        .eq('read', false);

      if (error) {
        return 0;
      }

      return count ?? 0;
    } catch {
      return 0;
    }
  }

  /**
   * Mark a single notification as read
   */
  static async markAsRead(notificationId: string): Promise<void> {
    if (!notificationId) return;
    try {
      await supabase
        .from('notifications')
        .update({ read: true })
        .eq('id', notificationId);
    } catch (err) {
      console.warn('[NotificationService] markAsRead warning:', err);
    }
  }

  /**
   * Mark all notifications as read for current user
   */
  static async markAllAsRead(userId: string): Promise<void> {
    if (!userId) return;
    try {
      await supabase
        .from('notifications')
        .update({ read: true })
        .eq('user_id', userId)
        .eq('read', false);
    } catch (err) {
      console.warn('[NotificationService] markAllAsRead warning:', err);
    }
  }

  /**
   * Subscribe to real-time notification changes for the active user.
   * Returns an unsubscribe cleanup function.
   */
  static subscribeToNotifications(
    userId: string,
    onChange: (payload: any) => void
  ): () => void {
    if (!userId) return () => {};

    const channelName = `notifs:${userId}:${Date.now()}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          onChange(payload);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }
}
