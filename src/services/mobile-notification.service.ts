// Mobile Notification Service — Handles native local & push notifications
// Presents native OS notification banners for incoming chat messages & registers push tokens

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { supabase } from '../lib/supabase';
import appConfig from '../../app.json';

export class MobileNotificationService {
  private static isInitialized = false;
  private static lastRegisteredToken: string | null = null;
  private static lastRegisteredUserId: string | null = null;

  /**
   * Configure global notification presentation options
   */
  static async init(): Promise<void> {
    if (this.isInitialized || Platform.OS === 'web') return;

    try {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        }),
      });

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('chat-messages', {
          name: 'Chat Messages',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#087BFF',
        });
      }

      this.isInitialized = true;
    } catch (err) {
      console.warn('[MobileNotificationService] init error:', err);
    }
  }

  /**
   * Request OS notification permissions (Android 13+ POST_NOTIFICATIONS, iOS)
   */
  static async requestPermissions(): Promise<boolean> {
    if (Platform.OS === 'web') return false;
    try {
      await this.init();
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync({
          ios: {
            allowAlert: true,
            allowBadge: true,
            allowSound: true,
          },
        });
        finalStatus = status;
      }

      return finalStatus === 'granted';
    } catch (err) {
      console.warn('[MobileNotificationService] requestPermissions error:', err);
      return false;
    }
  }

  /**
   * Register device for remote push notifications (Expo Push Service / APNs / FCM)
   * Safely acquires push token and stores/upserts in public.user_push_tokens.
   * Non-blocking, handles permission denial, simulator, offline state gracefully.
   */
  static async registerForPushNotifications(userId: string): Promise<string | null> {
    if (!userId || Platform.OS === 'web') return null;

    try {
      // 1. Validate authenticated session matches the target user
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || user.id !== userId) {
        console.warn(
          '[MobileNotificationService] Aborting registration: authenticated user mismatch or signed-out'
        );
        return null;
      }

      // 2. Request OS permissions
      const hasPermission = await this.requestPermissions();
      if (!hasPermission) {
        return null;
      }

      // 3. Safely acquire Expo push token
      let token: string | null = null;
      try {
        const projectId =
          Constants.expoConfig?.extra?.eas?.projectId ??
          (Constants as any).easConfig?.projectId ??
          appConfig?.expo?.extra?.eas?.projectId;
        const tokenResult = await Notifications.getExpoPushTokenAsync(
          projectId ? { projectId } : undefined
        );
        token = tokenResult?.data ?? null;
      } catch (tokenErr) {
        // Physical device without credentials, simulator, or missing EAS project ID
        console.warn(
          '[MobileNotificationService] Push token acquisition skipped or unavailable:',
          tokenErr
        );
        return null;
      }

      if (!token) return null;

      // Avoid redundant database writes if token hasn't changed for this user
      if (this.lastRegisteredToken === token && this.lastRegisteredUserId === userId) {
        return token;
      }

      // 4. Determine platform
      const platform =
        Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';

      // 5. Store / upsert in Supabase user_push_tokens table
      const { error } = await supabase
        .from('user_push_tokens')
        .upsert(
          {
            user_id: userId,
            push_token: token,
            platform,
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: 'user_id,push_token',
          }
        );

      if (error) {
        console.warn(
          '[MobileNotificationService] Error upserting user push token:',
          error.message
        );
        return null;
      }

      this.lastRegisteredToken = token;
      this.lastRegisteredUserId = userId;
      return token;
    } catch (err) {
      console.warn('[MobileNotificationService] registerForPushNotifications error:', err);
      return null;
    }
  }

  /**
   * Unregister / remove token on logout or session cleanup
   */
  static async unregisterPushToken(userId?: string): Promise<void> {
    try {
      const targetUserId = userId || this.lastRegisteredUserId;
      const targetToken = this.lastRegisteredToken;

      this.lastRegisteredToken = null;
      this.lastRegisteredUserId = null;

      if (!targetUserId || !targetToken) return;

      await supabase
        .from('user_push_tokens')
        .delete()
        .match({ user_id: targetUserId, push_token: targetToken });
    } catch (err) {
      console.warn('[MobileNotificationService] unregisterPushToken error:', err);
    }
  }

  /**
   * Present an immediate native OS notification for an incoming chat message
   */
  static async showLocalMessageNotification(msg: {
    connection_id: string;
    sender_id: string;
    content: string;
    sender_name?: string;
  }): Promise<void> {
    try {
      await this.init();

      // Resolve sender name if not already provided
      let senderName = msg.sender_name;
      if (!senderName) {
        const { data: profile } = await supabase
          .from('public_profiles')
          .select('first_name')
          .eq('id', msg.sender_id)
          .maybeSingle();
        senderName = profile?.first_name || 'New Message';
      }

      // Truncate message snippet for clean notification banner
      const snippet =
        msg.content.length > 80
          ? msg.content.substring(0, 77) + '...'
          : msg.content;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: senderName,
          body: snippet,
          data: {
            connectionId: msg.connection_id,
            senderId: msg.sender_id,
            type: 'chat_message',
          },
          sound: true,
        },
        trigger: null, // deliver immediately
      });
    } catch (err) {
      console.warn('[MobileNotificationService] showLocalMessageNotification error:', err);
    }
  }

  /**
   * Listen for user tapping a notification (local or remote)
   */
  static addNotificationResponseListener(
    listener: (data: Record<string, any>) => void
  ): () => void {
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        try {
          const data = response?.notification?.request?.content?.data;
          if (data && typeof data === 'object') {
            listener(data);
          }
        } catch (err) {
          console.warn('[MobileNotificationService] response listener error:', err);
        }
      }
    );

    return () => {
      subscription.remove();
    };
  }

  /**
   * Schedule a local notification reminder for a planned activity
   */
  static async schedulePlanReminder(params: {
    planId: string;
    activityName: string;
    venueName: string;
    scheduledAt: Date;
    minutesBefore: number;
  }): Promise<string | null> {
    try {
      const hasPermission = await this.requestPermissions();
      if (!hasPermission) return null;

      const triggerTime = params.scheduledAt.getTime() - params.minutesBefore * 60 * 1000;
      const now = Date.now();

      // If the trigger time is already in the past, do not schedule
      if (triggerTime <= now) {
        return null;
      }

      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: `Upcoming Plan: ${params.activityName}`,
          body: `Starting in ${params.minutesBefore} mins at ${params.venueName || 'your chosen location'}`,
          data: {
            planId: params.planId,
            type: 'plan_reminder',
          },
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(triggerTime),
        },
      });

      return id;
    } catch (err) {
      console.warn('[MobileNotificationService] schedulePlanReminder error:', err);
      return null;
    }
  }

  /**
   * Cancel an existing scheduled notification
   */
  static async cancelPlanReminder(notificationId: string): Promise<void> {
    if (!notificationId) return;
    try {
      await Notifications.cancelScheduledNotificationAsync(notificationId);
    } catch (err) {
      console.warn('[MobileNotificationService] cancelPlanReminder error:', err);
    }
  }

  /**
   * Check if app was opened by tapping a notification
   */
  static async getInitialNotificationData(): Promise<Record<string, any> | null> {
    try {
      const response = await Notifications.getLastNotificationResponseAsync();
      const data = response?.notification?.request?.content?.data;
      if (data && typeof data === 'object') {
        return data;
      }
      return null;
    } catch {
      return null;
    }
  }
}

