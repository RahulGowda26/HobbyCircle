// Chat Service — Realtime 1-on-1 messaging via Supabase and WebSocket subscriptions
// Manages message persistence, Realtime events, unread count aggregation, and mobile notifications

import { supabase } from '../lib/supabase';
import type { MessageRow, MessageInsert } from '../types/database';
import { ConnectionService } from './connection.service';
import { MobileNotificationService } from './mobile-notification.service';
import { ChatMediaService } from './chat-media.service';
import type { MediaAttachment, MediaUploadInput } from '../types/media';
import { toUserSafeError } from '../utils/safeError';

type UnreadListener = (count: number) => void;
type NewMessageListener = (msg: MessageRow) => void;
type MessageReadListener = (connectionId: string) => void;

export class ChatService {
  // ── Global State & Reactive Listeners ─────────────────────────────
  private static unreadListeners = new Set<UnreadListener>();
  private static newMessageListeners = new Set<NewMessageListener>();
  private static messageReadListeners = new Set<MessageReadListener>();
  private static activeUserId: string | null = null;
  private static userChannel: any = null;
  private static activeChatConnectionId: string | null = null;
  private static cachedTotalUnread: number = 0;
  private static unreadDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  // ── Active Chat Screen Tracking ──────────────────────────────────
  /**
   * Tracks which connection the user is currently viewing in ChatScreen.
   * Prevents firing duplicate mobile notifications for the conversation currently on screen.
   */
  static setActiveChatConnection(connectionId: string | null) {
    this.activeChatConnectionId = connectionId;
  }

  static getActiveChatConnection(): string | null {
    return this.activeChatConnectionId;
  }

  static getCachedUnreadCount(): number {
    return this.cachedTotalUnread;
  }

  // ── Listener Subscriptions ───────────────────────────────────────
  static addUnreadListener(callback: UnreadListener): () => void {
    this.unreadListeners.add(callback);
    callback(this.cachedTotalUnread);
    return () => {
      this.unreadListeners.delete(callback);
    };
  }

  static addNewMessageListener(callback: NewMessageListener): () => void {
    this.newMessageListeners.add(callback);
    return () => {
      this.newMessageListeners.delete(callback);
    };
  }

  static addMessageReadListener(callback: MessageReadListener): () => void {
    this.messageReadListeners.add(callback);
    return () => {
      this.messageReadListeners.delete(callback);
    };
  }

  private static notifyUnreadListeners() {
    const count = this.cachedTotalUnread;
    this.unreadListeners.forEach((cb) => {
      try {
        cb(count);
      } catch (err) {
        console.warn('[ChatService] unreadListener error:', err);
      }
    });
  }

  private static notifyNewMessageListeners(msg: MessageRow) {
    this.newMessageListeners.forEach((cb) => {
      try {
        cb(msg);
      } catch (err) {
        console.warn('[ChatService] newMessageListener error:', err);
      }
    });
  }

  private static notifyMessageReadListeners(connectionId: string) {
    this.messageReadListeners.forEach((cb) => {
      try {
        cb(connectionId);
      } catch (err) {
        console.warn('[ChatService] messageReadListener error:', err);
      }
    });
  }

  // ── Total Unread Messages Query ──────────────────────────────────
  /**
   * Computes the TOTAL unread message count for the current user across ALL conversations.
   * Excludes messages sent by the user (only receiver_id = userId and read_at IS NULL).
   * Executes as an Index Only Scan on idx_messages_receiver_unread.
   */
  static async getTotalUnreadCount(userId: string): Promise<number> {
    try {
      const { count, error } = await supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('receiver_id', userId)
        .is('read_at', null);

      if (error) {
        console.warn('[ChatService] getTotalUnreadCount error:', error.message);
        return 0;
      }
      return count ?? 0;
    } catch (err) {
      console.warn('[ChatService] getTotalUnreadCount exception:', err);
      return 0;
    }
  }

  // ── Global User Realtime Messaging Lifecycle ──────────────────────
  /**
   * Initializes user-level Realtime listener for incoming messages and unread count.
   * Scoped to the authenticated session; cleaned up on logout.
   */
  static async initUserMessaging(userId: string): Promise<void> {
    if (this.activeUserId === userId && this.userChannel) {
      return;
    }

    if (this.activeUserId && this.activeUserId !== userId) {
      this.cleanupUserMessaging();
    }

    this.activeUserId = userId;

    // Initialize mobile notifications & register push token asynchronously
    MobileNotificationService.init().catch(() => {});
    MobileNotificationService.registerForPushNotifications(userId).catch(() => {});

    // Initial count
    this.cachedTotalUnread = await this.getTotalUnreadCount(userId);
    this.notifyUnreadListeners();

    // Subscribe to incoming messages for this user
    const channelName = `user_chat_${userId}_${Date.now()}`;
    this.userChannel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${userId}`,
        },
        async (payload) => {
          const newMsg = payload.new as MessageRow;
          if (!newMsg || !newMsg.id) return;

          // Increment total unread count if user is not currently inside this chat
          const isViewingThisChat = this.activeChatConnectionId === newMsg.connection_id;
          if (!isViewingThisChat) {
            this.cachedTotalUnread += 1;
            this.notifyUnreadListeners();

            // Fire native mobile OS notification
            MobileNotificationService.showLocalMessageNotification(newMsg).catch(() => {});
          }

          // Notify chat list and active screens
          this.notifyNewMessageListeners(newMsg);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${userId}`,
        },
        () => {
          // Debounce unread count refresh so batch read receipts don't trigger N COUNT queries
          if (this.unreadDebounceTimer) {
            clearTimeout(this.unreadDebounceTimer);
          }
          this.unreadDebounceTimer = setTimeout(async () => {
            this.unreadDebounceTimer = null;
            const count = await this.getTotalUnreadCount(userId);
            this.cachedTotalUnread = count;
            this.notifyUnreadListeners();
          }, 300);
        }
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') {
          console.warn('[ChatService] userChannel Realtime error on:', channelName);
        }
      });
  }

  /**
   * Cleans up user-level subscriptions on logout or session switch.
   */
  static cleanupUserMessaging(): void {
    const priorUserId = this.activeUserId;
    if (priorUserId) {
      MobileNotificationService.unregisterPushToken(priorUserId).catch(() => {});
    }
    if (this.userChannel) {
      supabase.removeChannel(this.userChannel);
      this.userChannel = null;
    }
    if (this.unreadDebounceTimer) {
      clearTimeout(this.unreadDebounceTimer);
      this.unreadDebounceTimer = null;
    }
    this.activeUserId = null;
    this.activeChatConnectionId = null;
    this.cachedTotalUnread = 0;
    this.notifyUnreadListeners();
    this.unreadListeners.clear();
    this.newMessageListeners.clear();
    this.messageReadListeners.clear();
    ChatMediaService.clearCache();
  }

  // ── Existing 1-on-1 Messages Operations ───────────────────────────
  /**
   * Fetch chronological messages for an accepted connection
   */
  static async getMessages(connectionId: string): Promise<MessageRow[]> {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('connection_id', connectionId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      if (__DEV__) console.warn('[ChatService] getMessages error:', error.message);
      throw new Error(toUserSafeError(error, 'Could not load messages.'));
    }
    const msgs = ((data ?? []) as MessageRow[]).reverse();
    const mediaPaths = msgs.flatMap((m) =>
      m.media_paths?.length ? m.media_paths : m.media_path ? [m.media_path] : []
    );
    if (mediaPaths.length > 0) {
      ChatMediaService.primeSignedUrls(mediaPaths).catch(() => {});
    }
    return msgs;
  }

  /**
   * Send a new message to an accepted connection
   */
  static async sendMessage(
    connectionId: string,
    senderId: string,
    receiverId: string,
    content: string,
    storyId?: string | null,
    clientMessageId?: string
  ): Promise<MessageRow> {
    const cleanContent = content.trim();
    if (!cleanContent) {
      throw new Error('Message content cannot be empty.');
    }

    if (await ConnectionService.isBlockedBetween(senderId, receiverId)) {
      throw new Error('You cannot message this user.');
    }

    const payload: MessageInsert = {
      connection_id: connectionId,
      sender_id: senderId,
      receiver_id: receiverId,
      content: cleanContent,
      story_id: storyId || null,
      client_message_id: clientMessageId || null,
    };

    const { data, error } = await supabase
      .from('messages')
      .insert(payload)
      .select()
      .single();

    if (!error && data) return data as MessageRow;

    // Recover a message committed before a timeout or lost response.
    if (clientMessageId && error?.code === '23505') {
      const { data: existing } = await supabase
        .from('messages')
        .select('*')
        .eq('connection_id', connectionId)
        .eq('sender_id', senderId)
        .eq('client_message_id', clientMessageId)
        .maybeSingle();

      if (existing) return existing as MessageRow;
    }

    console.warn('[ChatService] sendMessage error:', error?.message);
    throw new Error(error?.message || 'Unable to save the message.');
  }

  /**
   * Send a photo/image message to an accepted connection
   */
  static async sendImageMessage(
    connectionId: string,
    senderId: string,
    receiverId: string,
    fileUri: string
  ): Promise<MessageRow> {
    if (!connectionId || !senderId || !receiverId || !fileUri) {
      throw new Error('Missing parameters to send image message.');
    }

    if (await ConnectionService.isBlockedBetween(senderId, receiverId)) {
      throw new Error('You cannot message this user.');
    }

    // 1. Upload binary file to private Supabase Storage
    const { mediaPath } = await ChatMediaService.uploadChatImage({
      conversationOrActivityId: connectionId,
      userId: senderId,
      fileUri,
    });

    // 2. Insert message row into messages table
    const payload: MessageInsert = {
      connection_id: connectionId,
      sender_id: senderId,
      receiver_id: receiverId,
      content: '📷 Photo',
      message_type: 'image',
      media_path: mediaPath,
    };

    const { data, error } = await supabase
      .from('messages')
      .insert(payload)
      .select()
      .single();

    if (error) {
      console.warn('[ChatService] sendImageMessage database insert error:', error.message);
      // Rollback uploaded storage file to prevent orphaned objects
      await ChatMediaService.removeChatMedia(mediaPath);
      throw new Error(error.message);
    }

    return data as MessageRow;
  }

  /**
   * Send a media message (photo, video, or voice audio) to an accepted connection
   */
  static async sendMediaMessage(
    connectionId: string,
    senderId: string,
    receiverId: string,
    fileUri: string,
    category: 'image' | 'video' | 'audio',
    extra?: { duration?: number; width?: number; height?: number; caption?: string }
  ): Promise<MessageRow> {
    return this.sendMediaMessageBatch(
      connectionId,
      senderId,
      receiverId,
      [{ uri: fileUri, kind: category, ...extra }],
      extra?.caption
    );
  }

  /**
   * Upload every attachment before inserting one real message row. `media_path`
   * remains the first path for older clients, while the complete ordered list and
   * metadata are persisted in the same messages table for collages and playback.
   */
  static async sendMediaMessageBatch(
    connectionId: string,
    senderId: string,
    receiverId: string,
    files: MediaUploadInput[],
    caption?: string,
    clientMessageId?: string
  ): Promise<MessageRow> {
    if (!connectionId || !senderId || !receiverId || files.length === 0) {
      throw new Error('Choose at least one attachment to send.');
    }
    if (await ConnectionService.isBlockedBetween(senderId, receiverId)) {
      throw new Error('You cannot message this user.');
    }

    const uploadedPaths: string[] = [];
    const attachments: MediaAttachment[] = [];
    try {
      for (const file of files) {
        const uploaded = await ChatMediaService.uploadChatMedia({
          conversationOrActivityId: connectionId,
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

    const payload: MessageInsert = {
      connection_id: connectionId,
      sender_id: senderId,
      receiver_id: receiverId,
      content,
      message_type: 'image',
      media_path: first.path,
      media_paths: uploadedPaths,
      media_metadata: attachments,
      client_message_id: clientMessageId || null,
    };

    const { data, error } = await supabase.from('messages').insert(payload).select().single();
    if (!error && data) return data as MessageRow;

    // A timeout can occur after the database committed. Resolve the unique client
    // id before surfacing failure so retrying never creates a duplicate message.
    if (clientMessageId && error?.code === '23505') {
      const { data: existing } = await supabase
        .from('messages')
        .select('*')
        .eq('connection_id', connectionId)
        .eq('sender_id', senderId)
        .eq('client_message_id', clientMessageId)
        .maybeSingle();
      if (existing) {
        await Promise.all(uploadedPaths.map((path) => ChatMediaService.removeChatMedia(path)));
        return existing as MessageRow;
      }
    }

    await Promise.all(uploadedPaths.map((path) => ChatMediaService.removeChatMedia(path)));
    console.warn('[ChatService] sendMediaMessageBatch database insert error:', error?.message);
    throw new Error(error?.message || 'Unable to save the message.');
  }



  /**
   * Subscribe to incoming messages and status updates for a single connection in ChatScreen
   */
  static subscribeToMessages(
    connectionId: string,
    onMessageChange: (msg: MessageRow, eventType: 'INSERT' | 'UPDATE') => void
  ): () => void {
    const channelName = `chat_${connectionId}_${Date.now()}`;

    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `connection_id=eq.${connectionId}`,
        },
        (payload) => {
          if (payload.new && (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE')) {
            onMessageChange(payload.new as MessageRow, payload.eventType as 'INSERT' | 'UPDATE');
          }
        }
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') {
          console.warn('[ChatService] Realtime channel error on:', channelName);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }

  /**
   * Mark incoming unread messages as delivered when recipient is connected / receives them
   */
  static async markMessagesAsDelivered(connectionId: string, currentUserId: string): Promise<void> {
    try {
      await supabase
        .from('messages')
        .update({ delivered_at: new Date().toISOString() })
        .eq('connection_id', connectionId)
        .eq('receiver_id', currentUserId)
        .is('delivered_at', null);
    } catch (err) {
      console.warn('[ChatService] markMessagesAsDelivered warning:', err);
    }
  }

  /**
   * Mark all unread incoming messages as read for the current user in this connection
   */
  static async markMessagesAsRead(connectionId: string, currentUserId: string): Promise<void> {
    try {
      const now = new Date().toISOString();
      await supabase
        .from('messages')
        .update({ read_at: now, delivered_at: now })
        .eq('connection_id', connectionId)
        .eq('receiver_id', currentUserId)
        .is('read_at', null);

      // Notify read listeners immediately
      this.notifyMessageReadListeners(connectionId);

      // Refresh global unread count
      const count = await this.getTotalUnreadCount(currentUserId);
      this.cachedTotalUnread = count;
      this.notifyUnreadListeners();
    } catch (err) {
      console.warn('[ChatService] markMessagesAsRead warning:', err);
    }
  }

  static async votePoll(messageId: string, optionId: string, fallbackContent?: string): Promise<boolean> {
    try {
      const { error } = await supabase.rpc('vote_message_poll', {
        p_message_id: messageId,
        p_option_id: optionId,
      });

      if (!error) {
        return true;
      }

      if (fallbackContent) {
        return this.updateMessage(messageId, fallbackContent);
      }
      return false;
    } catch {
      if (fallbackContent) {
        return this.updateMessage(messageId, fallbackContent);
      }
      return false;
    }
  }

  /**
   * Update message content (for editing or storing reaction / poll state)
   */
  static async updateMessage(messageId: string, newContent: string): Promise<boolean> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.id) return false;

      const { error } = await supabase
        .from('messages')
        .update({ content: newContent })
        .eq('id', messageId)
        .eq('sender_id', user.id);

      if (error) {
        if (__DEV__) console.warn('[ChatService] updateMessage error:', error.message);
        return false;
      }
      return true;
    } catch (err) {
      if (__DEV__) console.warn('[ChatService] updateMessage exception:', err);
      return false;
    }
  }

  /**
   * Delete or unsend a message for everyone
   */
  static async deleteMessage(messageId: string): Promise<boolean> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.id) return false;

      const { error } = await supabase
        .from('messages')
        .delete()
        .eq('id', messageId)
        .eq('sender_id', user.id);

      if (error) {
        if (__DEV__) console.warn('[ChatService] deleteMessage error:', error.message);
        return false;
      }
      return true;
    } catch (err) {
      if (__DEV__) console.warn('[ChatService] deleteMessage exception:', err);
      return false;
    }
  }

  /**
   * Forward an existing message to another connection
   */
  static async forwardMessage(
    senderId: string,
    targetConnectionId: string,
    targetReceiverId: string,
    content: string,
    messageType: 'text' | 'image' = 'text',
    mediaPath?: string | null
  ): Promise<MessageRow> {
    const isBlocked = await ConnectionService.isBlockedBetween(senderId, targetReceiverId);
    if (isBlocked) {
      throw new Error('Cannot send message to this user.');
    }

    const payload: MessageInsert = {
      connection_id: targetConnectionId,
      sender_id: senderId,
      receiver_id: targetReceiverId,
      content,
      message_type: messageType,
      media_path: mediaPath || null,
    };

    const { data, error } = await supabase
      .from('messages')
      .insert(payload)
      .select()
      .single();

    if (error) {
      if (__DEV__) console.warn('[ChatService] forwardMessage error:', error.message);
      throw new Error(toUserSafeError(error, 'Could not forward message.'));
    }

    return data as MessageRow;
  }
}
