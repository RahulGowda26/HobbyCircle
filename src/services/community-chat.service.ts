// Community Chat Service — Realtime permanent group chat for community coordination
// Backed strictly by public.community_messages (Decision 12 & Chat Architecture)

import { supabase } from '../lib/supabase';
import type { CommunityMessageWithSender, CommunitySenderProfile } from '../types/community';
import { ProfileService } from './profile.service';

export class CommunityChatService {
  // Sender profile cache per community session for fast instant lookup
  private static senderProfileCache = new Map<string, Map<string, CommunitySenderProfile>>();
  private static pendingSenderFetches = new Map<string, Promise<CommunitySenderProfile | null>>();

  /**
   * Prime sender profile into local cache
   */
  static primeSenderProfile(communityId: string, senderId: string, profile: CommunitySenderProfile): void {
    if (!this.senderProfileCache.has(communityId)) {
      this.senderProfileCache.set(communityId, new Map());
    }
    this.senderProfileCache.get(communityId)!.set(senderId, profile);
  }

  /**
   * Fetch historical messages for a community
   */
  static async getMessages(
    communityId: string,
    limit: number = 40,
    beforeTimestamp?: string
  ): Promise<CommunityMessageWithSender[]> {
    if (!communityId) return [];

    try {
      let query = supabase
        .from('community_messages')
        .select('id, community_id, sender_id, content, message_type, media_path, created_at')
        .eq('community_id', communityId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (beforeTimestamp) {
        query = query.lt('created_at', beforeTimestamp);
      }

      const { data, error } = await query;

      if (error || !data) {
        if (error) console.warn('[CommunityChatService] getMessages error:', error.message);
        return [];
      }

      const profileMap = await ProfileService.getPublicProfilesMap(
        (data as any[]).map((row) => row.sender_id)
      );

      // Cache senders
      if (!this.senderProfileCache.has(communityId)) {
        this.senderProfileCache.set(communityId, new Map());
      }
      const cache = this.senderProfileCache.get(communityId)!;

      for (const row of data as any[]) {
        const prof = profileMap[row.sender_id];
        if (prof && !cache.has(row.sender_id)) {
          cache.set(row.sender_id, {
            id: prof.id,
            first_name: prof.first_name || 'Member',
            avatar_url: prof.avatar_url || null,
          });
        }
      }

      // Reverse so oldest is first in chat flatlist
      return (data as any[]).reverse().map((msg: any) => {
        const s = profileMap[msg.sender_id];
        return {
          ...msg,
          sender: s
            ? { id: s.id, first_name: s.first_name || 'Member', avatar_url: s.avatar_url || null }
            : null,
        };
      });
    } catch (err: any) {
      console.warn('[CommunityChatService] getMessages exception:', err?.message);
      return [];
    }
  }

  /**
   * Send a text or image message to permanent community chat
   */
  static async sendMessage(
    communityId: string,
    senderId: string,
    content: string,
    mediaPath?: string | null,
    messageType: 'text' | 'image' = 'text'
  ): Promise<CommunityMessageWithSender> {
    const cleanContent = content.trim();
    if (!cleanContent && !mediaPath) {
      throw new Error('Message content cannot be empty.');
    }

    const { data, error } = await supabase
      .from('community_messages')
      .insert({
        community_id: communityId,
        sender_id: senderId,
        content: cleanContent || (messageType === 'image' ? 'Sent an image' : ''),
        message_type: messageType,
        media_path: mediaPath || null,
      })
      .select('id, community_id, sender_id, content, message_type, media_path, created_at')
      .single();

    if (error || !data) {
      console.warn('[CommunityChatService] sendMessage error:', error?.message);
      throw new Error(error?.message || 'Failed to send message');
    }

    const profileMap = await ProfileService.getPublicProfilesMap([senderId]);
    const prof = profileMap[senderId];
    const senderProfile = prof
      ? { id: prof.id, first_name: prof.first_name || 'Member', avatar_url: prof.avatar_url || null }
      : undefined;
    if (senderProfile) {
      this.primeSenderProfile(communityId, senderId, senderProfile);
    }

    return {
      ...data,
      sender: senderProfile,
    } as CommunityMessageWithSender;
  }

  /**
   * Subscribe to realtime community chat messages
   * Returns an unsubscribe function for component unmount
   */
  static subscribeToCommunityMessages(
    communityId: string,
    onNewMessage: (msg: CommunityMessageWithSender) => void
  ): () => void {
    if (!communityId) return () => {};

    const channelName = `community_chat_${communityId}_${Date.now()}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'community_messages',
          filter: `community_id=eq.${communityId}`,
        },
        async (payload: any) => {
          const newRow = payload.new;
          if (!newRow) return;

          // Lookup sender profile from cache or deduplicated in-flight fetch
          const cache = this.senderProfileCache.get(communityId);
          let senderProfile: CommunitySenderProfile | null = cache?.get(newRow.sender_id) || null;

          if (!senderProfile && newRow.sender_id) {
            const fetchKey = `${communityId}:${newRow.sender_id}`;
            let pending = this.pendingSenderFetches.get(fetchKey);
            if (!pending) {
              pending = (async () => {
                try {
                  const { data: prof } = await supabase
                    .from('public_profiles')
                    .select('id, first_name, avatar_url')
                    .eq('id', newRow.sender_id)
                    .maybeSingle();
                  if (prof) {
                    this.primeSenderProfile(communityId, newRow.sender_id, prof as CommunitySenderProfile);
                    return prof as CommunitySenderProfile;
                  }
                  return null;
                } catch {
                  return null;
                } finally {
                  this.pendingSenderFetches.delete(fetchKey);
                }
              })();
              this.pendingSenderFetches.set(fetchKey, pending);
            }
            senderProfile = await pending;
          }

          const completeMessage: CommunityMessageWithSender = {
            ...newRow,
            sender: senderProfile,
          };

          onNewMessage(completeMessage);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }

  /**
   * Fetch recent messages preview for the Community Home section
   */
  static async getRecentMessagesPreview(
    communityId: string,
    limit: number = 2
  ): Promise<CommunityMessageWithSender[]> {
    if (!communityId) return [];

    try {
      const { data, error } = await supabase
        .from('community_messages')
        .select('id, community_id, sender_id, content, message_type, media_path, created_at')
        .eq('community_id', communityId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error || !data) return [];

      const profileMap = await ProfileService.getPublicProfilesMap(
        (data as any[]).map((msg) => msg.sender_id)
      );

      return (data as any[]).reverse().map((msg: any) => {
        const s = profileMap[msg.sender_id];
        return {
          ...msg,
          sender: s
            ? { id: s.id, first_name: s.first_name || 'Member', avatar_url: s.avatar_url || null }
            : null,
        };
      });
    } catch {
      return [];
    }
  }
}
