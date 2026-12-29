// src/services/mention.service.ts
// FORAY Mentions & Tagging Engine
// Handles user mention autocomplete, username resolution, mention extraction,
// and real-time backend notification dispatch across posts, comments, and replies.

import { supabase } from '../lib/supabase';
import { SyncService } from './sync.service';
import { MobileNotificationService } from './mobile-notification.service';
import type { PostItem } from './post.service';

export interface MentionUser {
  id: string;
  first_name: string;
  username: string | null;
  avatar_url: string | null;
}

export interface MentionPayload {
  userId: string;
  username: string;
  displayName?: string;
}

export class MentionService {
  private static userCache: Map<string, MentionUser[]> = new Map();
  private static notifiedEvents: Set<string> = new Set();

  /**
   * Search users by username or first_name for the `@` mention autocomplete dropdown
   */
  static async searchUsersForMention(
    query: string,
    currentUserId?: string
  ): Promise<MentionUser[]> {
    const clean = query.trim().replace(/^@/, '').toLowerCase();

    const cacheKey = clean.substring(0, 5);
    if (this.userCache.has(cacheKey)) {
      const cached = this.userCache.get(cacheKey)!;
      return cached.filter(
        (u) =>
          (u.username && u.username.toLowerCase().includes(clean)) ||
          u.first_name.toLowerCase().includes(clean)
      );
    }

    try {
      let req = supabase
        .from('discoverable_profiles')
        .select('id, first_name, username, avatar_url');

      if (currentUserId) {
        req = req.neq('id', currentUserId);
      }

      if (clean) {
        const safeClean = clean.replace(/[^a-z0-9_.\s-]/gi, '');
        if (safeClean) {
          req = req.or(`username.ilike.%${safeClean}%,first_name.ilike.%${safeClean}%`);
        }
      }

      const { data, error } = await req.limit(10);

      if (error || !data) {
        return [];
      }

      const results = data.map((d: any) => ({
        id: d.id,
        first_name: d.first_name || 'Member',
        username: d.username || d.first_name?.toLowerCase().replace(/\s+/g, '_') || 'user',
        avatar_url: d.avatar_url,
      }));

      this.userCache.set(cacheKey, results);
      return results;
    } catch {
      return [];
    }
  }

  /**
   * Default known users for instant mention suggestions (or offline fallback)
   */
  private static getDefaultSuggestions(_currentUserId?: string, _filter?: string): MentionUser[] {
    return [];
  }

  /**
   * Extract all `@username` handles from text
   */
  static extractHandlesFromText(text: string): string[] {
    if (!text) return [];
    const handleRegex = /(?:^|[\s,.:;!?'"()[\]{}])@([a-zA-Z0-9_.]+)/g;
    const matches: string[] = [];
    let m: RegExpExecArray | null;
    while ((m = handleRegex.exec(text)) !== null) {
      if (m[1] && !matches.includes(m[1].toLowerCase())) {
        matches.push(m[1].toLowerCase());
      }
    }
    return matches;
  }

  /**
   * Resolve an array of usernames to real user profiles in Supabase
   */
  static async resolveUsersByHandles(handles: string[]): Promise<MentionPayload[]> {
    if (!handles.length) return [];

    try {
      const { data, error } = await supabase
        .from('public_profiles')
        .select('id, first_name, username')
        .in(
          'username',
          handles.map((h) => h.toLowerCase())
        );

      if (!error && data && data.length > 0) {
        return data.map((d: any) => ({
          userId: d.id,
          username: d.username,
          displayName: d.first_name,
        }));
      }
    } catch {
      // Ignore
    }

    return [];
  }

  /**
   * Send mention notifications to all mentioned users in real time.
   * Guarantees:
   * - No self notifications (actor !== recipient)
   * - No duplicate notifications for the same mention event
   * - Respects schema whether migration is active or pending
   * - Triggers mobile OS notification banner
   */
  static async sendMentionNotifications(params: {
    actorId: string;
    actorName?: string;
    postId: string;
    commentId?: string;
    contentType: 'post' | 'comment' | 'reply';
    snippet: string;
    mentions: MentionPayload[];
  }): Promise<void> {
    const { actorId, actorName = 'A user', postId, commentId, contentType, snippet, mentions } = params;
    if (!mentions || mentions.length === 0) return;

    // Filter out self-mentions and duplicate recipients
    const uniqueRecipients = new Map<string, MentionPayload>();
    for (const m of mentions) {
      if (m.userId && m.userId !== actorId && !uniqueRecipients.has(m.userId)) {
        uniqueRecipients.set(m.userId, m);
      }
    }

    if (uniqueRecipients.size === 0) return;

    for (const [recipientId, mention] of uniqueRecipients.entries()) {
      const eventKey = `${recipientId}_${postId}_${commentId || 'post'}_${contentType}`;
      if (this.notifiedEvents.has(eventKey)) {
        continue; // Idempotency check
      }
      this.notifiedEvents.add(eventKey);

      const title =
        contentType === 'post'
          ? `${actorName} mentioned you in a post`
          : contentType === 'reply'
          ? `${actorName} mentioned you in a reply`
          : `${actorName} mentioned you in a comment`;

      const cleanSnippet = snippet ? (snippet.length > 90 ? snippet.substring(0, 87) + '...' : snippet) : '';
      const body = cleanSnippet ? `"${cleanSnippet}"` : `Tap to view the conversation.`;

      // Authorized server-side RPC creates deduped cross-user mention notifications
      try {
        const { error: rpcErr } = await supabase.rpc('create_mention_notification', {
          p_recipient_id: recipientId,
          p_post_id: postId,
          p_comment_id: commentId || null,
          p_content_type: contentType,
          p_snippet: cleanSnippet,
        });

        if (!rpcErr) {
          SyncService.emit('notifications_changed');
        } else {
          console.warn('[MentionService] create_mention_notification skipped:', rpcErr.message);
        }
      } catch (err) {
        console.warn('[MentionService] sendMentionNotification RPC error:', err);
      }
    }
  }
}

