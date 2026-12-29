// sync.service.ts — App-Wide Event-Driven Real-Time Synchronization Bus
// Coordinates immediate UI updates, optimistic reconciliation, and Supabase Realtime subscriptions
// across Home, Discover, Activities, Turfs, Communities, and Profile without full app reloads.

import { AppState, AppStateStatus } from 'react-native';
import { supabase } from '../lib/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';

export type SyncEventType =
  | 'activities_changed'
  | 'bookings_changed'
  | 'communities_changed'
  | 'connections_changed'
  | 'notifications_changed'
  | 'profile_updated'
  | 'rewards_updated'
  | 'posts_changed'
  | 'saved_items_changed'
  | 'saved_locations_changed'
  | 'recommendation_feedback_changed'
  | 'app_config_changed';

export interface SyncPayload {
  action?: string;
  id?: string;
  userId?: string;
  targetId?: string;
  saved?: boolean;
  activityId?: string;
  bookingId?: string;
  communityId?: string;
  connectionId?: string;
  timestamp?: number;
  data?: any;
}

type SyncListener = (payload?: SyncPayload) => void;

class RealtimeSyncService {
  private listeners: Map<SyncEventType, Set<SyncListener>> = new Map();
  private channel: RealtimeChannel | null = null;
  private currentUserId: string | null = null;
  private debounceTimers: Map<SyncEventType, ReturnType<typeof setTimeout>> = new Map();
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryAttempts: number = 0;
  private appStateSubscription: any = null;
  private lastAppState: AppStateStatus = 'active';
  private lastBackgroundedAt: number = 0;

  constructor() {
    this.setupAppStateListener();
  }

  /**
   * Subscribe to targeted app-wide sync events
   */
  public subscribe(event: SyncEventType, listener: SyncListener): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(listener);

    return () => {
      this.listeners.get(event)?.delete(listener);
    };
  }

  /**
   * Emit an event to all subscribers immediately
   */
  public emit(event: SyncEventType, payload?: SyncPayload): void {
    const set = this.listeners.get(event);
    if (set && set.size > 0) {
      set.forEach((listener) => {
        try {
          listener(payload);
        } catch (err) {
          console.warn(`[SyncService] Error in listener for ${event}:`, err);
        }
      });
    }
  }

  /**
   * Debounced emission to collapse rapid successive changes into a single notification
   */
  public emitDebounced(event: SyncEventType, payload?: SyncPayload, delayMs: number = 180): void {
    const existing = this.debounceTimers.get(event);
    if (existing) {
      clearTimeout(existing);
    }
    const timer = setTimeout(() => {
      this.debounceTimers.delete(event);
      this.emit(event, payload);
    }, delayMs);
    this.debounceTimers.set(event, timer);
  }

  // Convenience helper emitters for mutations
  public emitActivitiesChanged(payload?: SyncPayload): void {
    this.emit('activities_changed', { timestamp: Date.now(), ...payload });
  }

  public emitBookingsChanged(payload?: SyncPayload): void {
    this.emit('bookings_changed', { timestamp: Date.now(), ...payload });
  }

  public emitCommunitiesChanged(payload?: SyncPayload): void {
    this.emit('communities_changed', { timestamp: Date.now(), ...payload });
  }

  public emitConnectionsChanged(payload?: SyncPayload): void {
    this.emit('connections_changed', { timestamp: Date.now(), ...payload });
  }

  public emitNotificationsChanged(payload?: SyncPayload): void {
    this.emit('notifications_changed', { timestamp: Date.now(), ...payload });
  }

  /**
   * Initialize Supabase Realtime listener for authenticated user
   */
  public initRealtime(userId: string): void {
    if (this.currentUserId === userId && this.channel) {
      return;
    }

    this.cleanupRealtime();
    this.currentUserId = userId;

    const channelName = `app_sync_${userId}_${Date.now()}`;
    const ch = supabase
      .channel(channelName)
      // 1. User's own activity participation changes
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'activity_participants',
          filter: `user_id=eq.${userId}`,
        },
        (change) => {
          const row = (change.new || change.old) as any;
          this.emitDebounced('activities_changed', {
            action: 'db_participant',
            activityId: row?.activity_id,
          });
        }
      )
      // 2. User's own turf bookings changes (confirm, cancel)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'turf_bookings',
          filter: `user_id=eq.${userId}`,
        },
        (change) => {
          const row = (change.new || change.old) as any;
          this.emitDebounced('bookings_changed', {
            action: 'db_turf_booking',
            bookingId: row?.id,
          });
        }
      )
      // 3. User's own community membership changes
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'community_members',
          filter: `user_id=eq.${userId}`,
        },
        (change) => {
          const row = (change.new || change.old) as any;
          this.emitDebounced('communities_changed', {
            action: 'db_community_member',
            communityId: row?.community_id,
          });
        }
      )
      // 4. Targeted notifications for the user (single source for connection/activity social events)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (change) => {
          const newNotif = change.new as any;
          this.emit('notifications_changed', { data: newNotif });

          const actTypes = [
            'activity_joined',
            'activity_left',
            'activity_starting',
            'activity_cancelled',
            'activity_join_requested',
            'activity_join_accepted',
            'activity_join_declined',
            'activity_request_accepted',
            'activity_request_declined',
            'activity_participant_removed',
          ];
          if (newNotif?.type && actTypes.includes(newNotif.type)) {
            this.emitDebounced('activities_changed', {
              action: newNotif.type,
              activityId: newNotif.activity_id,
            });
          } else if (
            newNotif?.type === 'connection_request' ||
            newNotif?.type === 'connection_accepted'
          ) {
            this.emitDebounced('connections_changed', {
              action: newNotif.type,
            });
          }
        }
      );

    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        this.retryAttempts = 0;
        if (this.retryTimer) {
          clearTimeout(this.retryTimer);
          this.retryTimer = null;
        }
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        if (__DEV__) {
          console.warn(`[SyncService] Realtime channel status: ${status}`);
        }
        if (!this.retryTimer && this.currentUserId && this.retryAttempts < 3) {
          const backoffMs = Math.min(30000, 2000 * Math.pow(2, this.retryAttempts));
          this.retryAttempts += 1;
          const uid = this.currentUserId;
          this.retryTimer = setTimeout(() => {
            this.retryTimer = null;
            this.cleanupRealtime();
            this.initRealtime(uid);
          }, backoffMs);
        }
      }
    });

    this.channel = ch;
  }

  /**
   * Listen to AppState transitions: reconcile only after meaningful background durations (>= 15s)
   */
  private setupAppStateListener(): void {
    this.appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState.match(/inactive|background/)) {
        this.lastBackgroundedAt = Date.now();
      } else if (
        this.lastAppState.match(/inactive|background/) &&
        nextAppState === 'active' &&
        this.currentUserId
      ) {
        const bgDurationMs = Date.now() - (this.lastBackgroundedAt || Date.now());
        if (bgDurationMs >= 15000) {
          this.emitDebounced('activities_changed', { action: 'reconnect' });
          this.emitDebounced('bookings_changed', { action: 'reconnect' });
          this.emitDebounced('communities_changed', { action: 'reconnect' });
          this.emitDebounced('connections_changed', { action: 'reconnect' });
          this.emitDebounced('notifications_changed', { action: 'reconnect' });
          this.emitDebounced('app_config_changed', { action: 'reconnect' });
        }
      }
      this.lastAppState = nextAppState;
    });
  }

  /**
   * Teardown channel and clean up state
   */
  public cleanupRealtime(): void {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.channel) {
      try {
        supabase.removeChannel(this.channel);
      } catch (err) {
        // silent cleanup
      }
      this.channel = null;
    }
    this.currentUserId = null;
    this.debounceTimers.forEach((timer) => clearTimeout(timer));
    this.debounceTimers.clear();
  }

  public destroy(): void {
    this.cleanupRealtime();
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }
    this.listeners.clear();
  }
}

export const SyncService = new RealtimeSyncService();
