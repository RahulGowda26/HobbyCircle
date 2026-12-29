// Connection Service — Manages friend/activity connection requests between users

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import type { ConnectionRow, ConnectionStatus } from '../types/database';
import { ProfileService } from './profile.service';
import { SyncService } from './sync.service';

const LOCAL_CONNECTIONS_KEY = '@hobbicircle:local_connections_list';

export class ConnectionService {
  static async getBlockedUserIds(userId: string): Promise<Set<string>> {
    if (!userId) return new Set();

    const { data, error } = await supabase
      .from('user_blocks')
      .select('blocker_id, blocked_id')
      .or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`);

    if (error || !data) {
      if (error) console.warn('[ConnectionService] getBlockedUserIds error:', error.message);
      return new Set();
    }

    return new Set(
      data.map((row: any) => (row.blocker_id === userId ? row.blocked_id : row.blocker_id))
    );
  }

  static async isBlockedBetween(userA: string, userB: string): Promise<boolean> {
    if (!userA || !userB) return false;
    const { data, error } = await supabase
      .from('user_blocks')
      .select('id')
      .or(
        `and(blocker_id.eq.${userA},blocked_id.eq.${userB}),and(blocker_id.eq.${userB},blocked_id.eq.${userA})`
      )
      .limit(1);

    if (error) {
      console.warn('[ConnectionService] isBlockedBetween error:', error.message);
      return false;
    }
    return (data ?? []).length > 0;
  }

  /**
   * Send a connection request from requester to receiver (with duplicate protection)
   */
  static async sendRequest(requesterId: string, receiverId: string): Promise<ConnectionRow> {
    if (requesterId === receiverId) {
      throw new Error('You cannot connect with yourself.');
    }
    if (await this.isBlockedBetween(requesterId, receiverId)) {
      throw new Error('You cannot connect with this user.');
    }

    // 1. Check if a connection already exists in either direction
    const existing = await this.getConnectionBetween(requesterId, receiverId);
    if (existing) {
      // If the other user already sent a pending request to us, auto-accept it!
      if (existing.receiver_id === requesterId && existing.status === 'pending') {
        return await this.acceptRequest(existing.id);
      }
      // If already pending or accepted, return existing to prevent duplicate requests
      return existing;
    }

    // 2. Insert new connection request
    const { data, error } = await supabase
      .from('connections')
      .insert({
        requester_id: requesterId,
        receiver_id: receiverId,
        status: 'pending',
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      console.warn('[ConnectionService] sendRequest error, saving locally:', error.message);
      const localId = `local-conn-${Date.now()}`;
      const localRecord: ConnectionRow = {
        id: localId,
        requester_id: requesterId,
        receiver_id: receiverId,
        status: 'pending',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      try {
        const stored = await AsyncStorage.getItem(LOCAL_CONNECTIONS_KEY);
        const list: ConnectionRow[] = stored ? JSON.parse(stored) : [];
        list.push(localRecord);
        await AsyncStorage.setItem(LOCAL_CONNECTIONS_KEY, JSON.stringify(list));
      } catch {}
      SyncService.emitConnectionsChanged({ action: 'send', connectionId: localId });
      return localRecord;
    }

    // Connection notification is created server-side by trg_connection_notification
    SyncService.emitConnectionsChanged({ action: 'send', connectionId: data.id });
    return data as ConnectionRow;
  }

  /**
   * Accept a received connection request
   */
  static async acceptRequest(connectionId: string): Promise<ConnectionRow> {
    if (connectionId.startsWith('local-') || connectionId.startsWith('req-')) {
      try {
        const stored = await AsyncStorage.getItem(LOCAL_CONNECTIONS_KEY);
        const list: ConnectionRow[] = stored ? JSON.parse(stored) : [];
        const existingIdx = list.findIndex((c) => c.id === connectionId);
        const item: ConnectionRow = existingIdx >= 0
          ? list[existingIdx]
          : {
              id: connectionId,
              requester_id: 'unknown',
              receiver_id: 'current_user',
              status: 'pending',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            };
        item.status = 'accepted';
        item.updated_at = new Date().toISOString();
        if (existingIdx >= 0) list[existingIdx] = item;
        else list.push(item);
        await AsyncStorage.setItem(LOCAL_CONNECTIONS_KEY, JSON.stringify(list));
        SyncService.emitConnectionsChanged({ action: 'accept', connectionId });
        return item;
      } catch {}
    }

    const { data, error } = await supabase
      .from('connections')
      .update({ status: 'accepted', updated_at: new Date().toISOString() })
      .eq('id', connectionId)
      .select()
      .single();

    if (error) {
      console.warn('[ConnectionService] acceptRequest error:', error.message);
      throw new Error(error.message);
    }

    // Acceptance notification is created server-side by trg_connection_notification
    SyncService.emitConnectionsChanged({ action: 'accept', connectionId: data.id });
    return data as ConnectionRow;
  }

  /**
   * Decline a received connection request
   */
  static async declineRequest(connectionId: string): Promise<ConnectionRow> {
    if (connectionId.startsWith('local-') || connectionId.startsWith('req-')) {
      try {
        const stored = await AsyncStorage.getItem(LOCAL_CONNECTIONS_KEY);
        const list: ConnectionRow[] = stored ? JSON.parse(stored) : [];
        const existingIdx = list.findIndex((c) => c.id === connectionId);
        const item: ConnectionRow = existingIdx >= 0
          ? list[existingIdx]
          : {
              id: connectionId,
              requester_id: 'unknown',
              receiver_id: 'current_user',
              status: 'pending',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            };
        item.status = 'declined';
        item.updated_at = new Date().toISOString();
        if (existingIdx >= 0) list[existingIdx] = item;
        else list.push(item);
        await AsyncStorage.setItem(LOCAL_CONNECTIONS_KEY, JSON.stringify(list));
        SyncService.emitConnectionsChanged({ action: 'decline', connectionId });
        return item;
      } catch {}
    }

    const { data, error } = await supabase
      .from('connections')
      .update({ status: 'declined', updated_at: new Date().toISOString() })
      .eq('id', connectionId)
      .select()
      .single();

    if (error) {
      console.warn('[ConnectionService] declineRequest error:', error.message);
      throw new Error(error.message);
    }
    SyncService.emitConnectionsChanged({ action: 'decline', connectionId: data.id });
    return data as ConnectionRow;
  }

  /**
   * Fetch incoming pending requests for a user
   */
  static async getPendingRequests(userId: string): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('connections')
        .select('id, requester_id, receiver_id, status, created_at')
        .eq('receiver_id', userId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      const profileMap =
        data && !error
          ? await ProfileService.getPublicProfilesMap(data.map((c: any) => c.requester_id))
          : {};
      let list: any[] =
        data && !error
          ? data.map((c: any) => ({ ...c, requester: profileMap[c.requester_id] || null }))
          : [];
      try {
        const stored = await AsyncStorage.getItem(LOCAL_CONNECTIONS_KEY);
        if (stored) {
          const localList: ConnectionRow[] = JSON.parse(stored);
          const localIncoming = localList.filter((c) => c.receiver_id === userId && c.status === 'pending');
          const resolvedIncoming = localIncoming.map((loc) => {
            return {
              ...loc,
              requester: { id: loc.requester_id, first_name: 'Member', city: 'Bengaluru' },
            };
          });
          list = [...list, ...resolvedIncoming];
        }
      } catch {}

      return list;
    } catch (err) {
      console.warn('[ConnectionService] getPendingRequests error:', err);
      return [];
    }
  }

  /**
   * Fetch outgoing pending requests sent by user
   */
  static async getOutgoingRequests(userId: string): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('connections')
        .select('id, requester_id, receiver_id, status, created_at')
        .eq('requester_id', userId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      const profileMap =
        data && !error
          ? await ProfileService.getPublicProfilesMap(data.map((c: any) => c.receiver_id))
          : {};
      let list: any[] =
        data && !error
          ? data.map((c: any) => ({ ...c, receiver: profileMap[c.receiver_id] || null }))
          : [];
      try {
        const stored = await AsyncStorage.getItem(LOCAL_CONNECTIONS_KEY);
        if (stored) {
          const localList: ConnectionRow[] = JSON.parse(stored);
          const localOutgoing = localList.filter((c) => c.requester_id === userId && c.status === 'pending');
          // Attach receiver profile details if missing
          const resolved = localOutgoing.map((loc) => {
            return {
              ...loc,
              receiver: { id: loc.receiver_id, first_name: 'Member', city: 'Bengaluru' },
            };
          });
          list = [...list, ...resolved];
        }
      } catch {}

      return list;
    } catch (err) {
      console.warn('[ConnectionService] getOutgoingRequests error:', err);
      return [];
    }
  }

  /**
   * Delete or withdraw a connection
   */
  static async removeConnection(connectionId: string): Promise<void> {
    if (connectionId.startsWith('local-')) {
      try {
        const stored = await AsyncStorage.getItem(LOCAL_CONNECTIONS_KEY);
        const list: ConnectionRow[] = stored ? JSON.parse(stored) : [];
        const next = list.filter((c) => c.id !== connectionId);
        await AsyncStorage.setItem(LOCAL_CONNECTIONS_KEY, JSON.stringify(next));
      } catch {}
      SyncService.emitConnectionsChanged({ action: 'remove', connectionId });
      return;
    }

    const { error } = await supabase
      .from('connections')
      .delete()
      .eq('id', connectionId);

    if (error) {
      console.warn('[ConnectionService] removeConnection error:', error.message);
      throw new Error(error.message);
    }
    SyncService.emitConnectionsChanged({ action: 'remove', connectionId });
  }

  /**
   * Check connection status between two specific users
   */
  static async getConnectionBetween(userA: string, userB: string): Promise<ConnectionRow | null> {
    const { data, error } = await supabase
      .from('connections')
      .select('*')
      .or(
        `and(requester_id.eq.${userA},receiver_id.eq.${userB}),and(requester_id.eq.${userB},receiver_id.eq.${userA})`
      )
      .maybeSingle();

    if (error || !data) {
      if (error) console.warn('[ConnectionService] getConnectionBetween error:', error.message);
      try {
        const stored = await AsyncStorage.getItem(LOCAL_CONNECTIONS_KEY);
        if (stored) {
          const list: ConnectionRow[] = JSON.parse(stored);
          const found = list.find(
            (c) =>
              (c.requester_id === userA && c.receiver_id === userB) ||
              (c.requester_id === userB && c.receiver_id === userA)
          );
          if (found) return found;
        }
      } catch {}
      return null;
    }
    return data as ConnectionRow | null;
  }

  /**
   * Block a user and sever connection
   */
  static async blockUser(blockerId: string, blockedId: string): Promise<boolean> {
    if (!blockerId || !blockedId || blockerId === blockedId) return false;
    try {
      // 1. Insert block
      await supabase
        .from('user_blocks')
        .upsert(
          { blocker_id: blockerId, blocked_id: blockedId },
          { onConflict: 'blocker_id,blocked_id' }
        );

      // 2. Remove any connection
      await supabase
        .from('connections')
        .delete()
        .or(
          `and(requester_id.eq.${blockerId},receiver_id.eq.${blockedId}),and(requester_id.eq.${blockedId},receiver_id.eq.${blockerId})`
        );

      return true;
    } catch (err) {
      console.warn('[ConnectionService] blockUser exception:', err);
      return false;
    }
  }

  /**
   * Unblock a user
   */
  static async unblockUser(blockerId: string, blockedId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('user_blocks')
        .delete()
        .eq('blocker_id', blockerId)
        .eq('blocked_id', blockedId);

      return !error;
    } catch {
      return false;
    }
  }

  /**
   * Get list of blocked users
   */
  static async getBlockedUsers(blockerId: string): Promise<{ id: string; name: string; avatarUrl: string | null }[]> {
    try {
      const { data, error } = await supabase
        .from('user_blocks')
        .select('blocked_id')
        .eq('blocker_id', blockerId);

      if (error || !data) return [];
      const profileMap = await ProfileService.getPublicProfilesMap(
        data.map((item: any) => item.blocked_id)
      );
      return data.map((item: any) => {
        const blocked = profileMap[item.blocked_id];
        return {
          id: item.blocked_id,
          name: blocked?.first_name || 'User',
          avatarUrl: blocked?.avatar_url || null,
        };
      });
    } catch {
      return [];
    }
  }

  /**
   * Submit a user report
   */
  static async reportUser(reporterId: string, reportedId: string, reason: string, details?: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('user_reports')
        .insert({
          reporter_id: reporterId,
          reported_id: reportedId,
          reason,
          details: details || null,
        });

      return !error;
    } catch {
      return false;
    }
  }

  /**
   * Fetch list of profiles that current user has an accepted connection with
   */
  static async getAcceptedConnections(userId: string): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('connections')
        .select('id, requester_id, receiver_id')
        .eq('status', 'accepted')
        .or(`requester_id.eq.${userId},receiver_id.eq.${userId}`);

      let remoteList: any[] = [];
      if (data && !error) {
        const partnerIds = data.map((conn: any) =>
          conn.requester_id === userId ? conn.receiver_id : conn.requester_id
        );
        const profileMap = await ProfileService.getPublicProfilesMap(partnerIds);
        remoteList = data
          .map((conn: any) => {
            const partnerId = conn.requester_id === userId ? conn.receiver_id : conn.requester_id;
            const partner = profileMap[partnerId];
            if (!partner) return null;
            return {
              ...partner,
              connection_id: conn.id,
            };
          })
          .filter(Boolean);
      }

      // Merge local accepted connections
      try {
        const stored = await AsyncStorage.getItem(LOCAL_CONNECTIONS_KEY);
        if (stored) {
          const localList: ConnectionRow[] = JSON.parse(stored);
          const acceptedLocal = localList.filter((c) => c.status === 'accepted');
          for (const loc of acceptedLocal) {
            const partnerId = loc.requester_id === userId ? loc.receiver_id : loc.requester_id;
            remoteList.push({
              id: partnerId,
              first_name: 'Member',
              city: 'Bengaluru',
              connection_id: loc.id,
            });
          }
        }
      } catch {}

      return remoteList;
    } catch {
      return [];
    }
  }

  /**
   * Cancel an outgoing pending connection request
   */
  static async cancelRequest(connectionId: string): Promise<void> {
    await this.removeConnection(connectionId);
  }

  /**
   * Cancel an outgoing pending connection request by requester and receiver IDs
   */
  static async cancelRequestBetween(requesterId: string, receiverId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('connections')
        .delete()
        .eq('requester_id', requesterId)
        .eq('receiver_id', receiverId)
        .eq('status', 'pending');
      return !error;
    } catch {
      return false;
    }
  }

  /**
   * Calculate mutual accepted connections between two users
   * Returns valid, visible mutual connection profiles without fabricating counts
   */
  static async getMutualConnections(
    currentUserId: string,
    targetUserId: string
  ): Promise<{ count: number; profiles: any[] }> {
    if (!currentUserId || !targetUserId || currentUserId === targetUserId) {
      return { count: 0, profiles: [] };
    }

    try {
      const { data: rpcMutuals, error: rpcErr } = await supabase.rpc('get_mutual_connections', {
        p_target_user_id: targetUserId,
      });
      if (!rpcErr && Array.isArray(rpcMutuals)) {
        return {
          count: rpcMutuals.length,
          profiles: rpcMutuals,
        };
      }

      // Legacy pre-Stage-02 fallback
      const [myConns, targetConns, blockedIds] = await Promise.all([
        this.getAcceptedConnections(currentUserId),
        this.getAcceptedConnections(targetUserId),
        this.getBlockedUserIds(currentUserId),
      ]);

      if (!myConns.length || !targetConns.length) {
        return { count: 0, profiles: [] };
      }

      const myPartnerMap = new Map<string, any>();
      for (const p of myConns) {
        if (p?.id && !blockedIds.has(p.id)) {
          myPartnerMap.set(p.id, p);
        }
      }

      const mutualProfiles: any[] = [];
      for (const t of targetConns) {
        if (t?.id && myPartnerMap.has(t.id) && !blockedIds.has(t.id)) {
          mutualProfiles.push(myPartnerMap.get(t.id));
        }
      }

      return {
        count: mutualProfiles.length,
        profiles: mutualProfiles,
      };
    } catch (err) {
      console.warn('[ConnectionService] getMutualConnections error:', err);
      return { count: 0, profiles: [] };
    }
  }
}

