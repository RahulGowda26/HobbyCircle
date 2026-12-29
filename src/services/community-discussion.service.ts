// Community Discussion Service — Topics, structured polls, announcements, replies, and moderation
// Conforms to supabase/migrations/20260927000000_communities_v1.sql

import { supabase } from '../lib/supabase';
import { ProfileService } from './profile.service';
import { SyncService } from './sync.service';
import type {
  CommunityDiscussionRow,
  CommunityDiscussionWithAuthor,
  CommunityDiscussionReplyWithAuthor,
  CreateDiscussionPayload,
  DiscussionType,
  PollOptionWithStats,
  ReportTargetType,
} from '../types/community';

export class CommunityDiscussionService {
  /**
   * Fetch discussions within a community, optionally filtered by type
   */
  static async getDiscussions(
    communityId: string,
    filterType?: DiscussionType | 'all',
    currentUserId?: string
  ): Promise<CommunityDiscussionWithAuthor[]> {
    if (!communityId) return [];

    try {
      let query = supabase
        .from('community_discussions')
        .select('*')
        .eq('community_id', communityId)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false });

      if (filterType && filterType !== 'all') {
        query = query.eq('type', filterType);
      }

      const { data, error } = await query;
      if (error || !data) {
        if (error) console.warn('[CommunityDiscussionService] getDiscussions error:', error.message);
        return [];
      }

      const authorMap = await ProfileService.getPublicProfilesMap(data.map((d: any) => d.author_id));
      const discussionIds = data.map((d: any) => d.id);
      if (discussionIds.length === 0) return [];

      // Fetch reply counts and poll details
      const [repliesRes, pollOptionsRes, pollVotesRes] = await Promise.all([
        supabase
          .from('community_discussion_replies')
          .select('discussion_id')
          .in('discussion_id', discussionIds),
        supabase
          .from('community_discussion_poll_options')
          .select('*')
          .in('discussion_id', discussionIds)
          .order('sort_order', { ascending: true }),
        supabase
          .from('community_discussion_poll_votes')
          .select('*')
          .in('discussion_id', discussionIds),
      ]);

      // Reply counts map
      const replyCountMap = new Map<string, number>();
      for (const row of repliesRes.data || []) {
        replyCountMap.set(row.discussion_id, (replyCountMap.get(row.discussion_id) || 0) + 1);
      }

      // Votes map: optionId -> count
      const voteCountMap = new Map<string, number>();
      // User votes map: discussionId -> optionId voted by current user
      const userVoteMap = new Map<string, string>();
      for (const v of pollVotesRes.data || []) {
        voteCountMap.set(v.poll_option_id, (voteCountMap.get(v.poll_option_id) || 0) + 1);
        if (currentUserId && v.user_id === currentUserId) {
          userVoteMap.set(v.discussion_id, v.poll_option_id);
        }
      }

      // Group poll options by discussion_id
      const pollOptionsByDiscussion = new Map<string, any[]>();
      for (const opt of pollOptionsRes.data || []) {
        if (!pollOptionsByDiscussion.has(opt.discussion_id)) {
          pollOptionsByDiscussion.set(opt.discussion_id, []);
        }
        pollOptionsByDiscussion.get(opt.discussion_id)!.push(opt);
      }

      return data.map((d: any): CommunityDiscussionWithAuthor => {
        const rawOptions = pollOptionsByDiscussion.get(d.id) || [];
        const userVotedOptionId = userVoteMap.get(d.id) || null;

        let totalVotesForDiscussion = 0;
        for (const opt of rawOptions) {
          totalVotesForDiscussion += voteCountMap.get(opt.id) || 0;
        }

        const pollOptions: PollOptionWithStats[] = rawOptions.map((opt: any) => {
          const count = voteCountMap.get(opt.id) || 0;
          const percentage =
            totalVotesForDiscussion > 0 ? Math.round((count / totalVotesForDiscussion) * 100) : 0;
          return {
            ...opt,
            vote_count: count,
            percentage,
            has_voted: opt.id === userVotedOptionId,
          };
        });

        return {
          ...d,
          author: authorMap[d.author_id] || null,
          reply_count: replyCountMap.get(d.id) || 0,
          poll_options: d.type === 'poll' ? pollOptions : undefined,
          user_voted_option_id: userVotedOptionId,
        };
      });
    } catch (err: any) {
      console.warn('[CommunityDiscussionService] getDiscussions exception:', err?.message);
      return [];
    }
  }

  /**
   * Fetch single discussion by ID with replies and poll stats
   */
  static async getDiscussionById(
    discussionId: string,
    currentUserId?: string
  ): Promise<CommunityDiscussionWithAuthor | null> {
    try {
      const { data, error } = await supabase
        .from('community_discussions')
        .select('*')
        .eq('id', discussionId)
        .single();

      if (error || !data) return null;

      const authorMap = await ProfileService.getPublicProfilesMap([data.author_id]);

      const [repliesCountRes, pollOptionsRes, pollVotesRes] = await Promise.all([
        supabase
          .from('community_discussion_replies')
          .select('id', { count: 'exact', head: true })
          .eq('discussion_id', discussionId),
        data.type === 'poll'
          ? supabase
              .from('community_discussion_poll_options')
              .select('*')
              .eq('discussion_id', discussionId)
              .order('sort_order', { ascending: true })
          : Promise.resolve({ data: [] }),
        data.type === 'poll'
          ? supabase
              .from('community_discussion_poll_votes')
              .select('*')
              .eq('discussion_id', discussionId)
          : Promise.resolve({ data: [] }),
      ]);

      const voteCountMap = new Map<string, number>();
      let userVotedOptionId: string | null = null;
      for (const v of pollVotesRes.data || []) {
        voteCountMap.set(v.poll_option_id, (voteCountMap.get(v.poll_option_id) || 0) + 1);
        if (currentUserId && v.user_id === currentUserId) {
          userVotedOptionId = v.poll_option_id;
        }
      }

      let totalVotes = 0;
      for (const opt of pollOptionsRes.data || []) {
        totalVotes += voteCountMap.get(opt.id) || 0;
      }

      const pollOptions: PollOptionWithStats[] = (pollOptionsRes.data || []).map((opt: any) => {
        const count = voteCountMap.get(opt.id) || 0;
        const percentage = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
        return {
          ...opt,
          vote_count: count,
          percentage,
          has_voted: opt.id === userVotedOptionId,
        };
      });

      return {
        ...data,
        author: authorMap[data.author_id] || null,
        reply_count: repliesCountRes.count ?? 0,
        poll_options: data.type === 'poll' ? pollOptions : undefined,
        user_voted_option_id: userVotedOptionId,
      };
    } catch {
      return null;
    }
  }

  /**
   * Fetch recent active discussions across specified communities (all types or filtered)
   */
  static async getRecentDiscussions(
    communityIds: string[],
    currentUserId?: string,
    limit = 12,
    filterType?: DiscussionType | 'all'
  ): Promise<CommunityDiscussionWithAuthor[]> {
    try {
      if (!communityIds || communityIds.length === 0) return [];

      let query = supabase
        .from('community_discussions')
        .select('*')
        .in('community_id', communityIds)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (filterType && filterType !== 'all') {
        query = query.eq('type', filterType);
      }

      const { data, error } = await query;

      if (error || !data || data.length === 0) return [];

      const authorMap = await ProfileService.getPublicProfilesMap(data.map((d: any) => d.author_id));
      const discussionIds = data.map((d: any) => d.id);
      const pollDiscussionIds = data.filter((d: any) => d.type === 'poll').map((d: any) => d.id);

      const [repliesRes, pollOptionsRes, pollVotesRes] = await Promise.all([
        supabase
          .from('community_discussion_replies')
          .select('discussion_id')
          .in('discussion_id', discussionIds),
        pollDiscussionIds.length > 0
          ? supabase
              .from('community_discussion_poll_options')
              .select('*')
              .in('discussion_id', pollDiscussionIds)
              .order('sort_order', { ascending: true })
          : Promise.resolve({ data: [] }),
        pollDiscussionIds.length > 0
          ? supabase
              .from('community_discussion_poll_votes')
              .select('*')
              .in('discussion_id', pollDiscussionIds)
          : Promise.resolve({ data: [] }),
      ]);

      const replyCountMap = new Map<string, number>();
      for (const row of repliesRes.data || []) {
        replyCountMap.set(row.discussion_id, (replyCountMap.get(row.discussion_id) || 0) + 1);
      }

      const voteCountMap = new Map<string, number>();
      const userVoteMap = new Map<string, string>();
      for (const v of pollVotesRes.data || []) {
        voteCountMap.set(v.poll_option_id, (voteCountMap.get(v.poll_option_id) || 0) + 1);
        if (currentUserId && v.user_id === currentUserId) {
          userVoteMap.set(v.discussion_id, v.poll_option_id);
        }
      }

      const pollOptionsByDiscussion = new Map<string, any[]>();
      for (const opt of pollOptionsRes.data || []) {
        if (!pollOptionsByDiscussion.has(opt.discussion_id)) {
          pollOptionsByDiscussion.set(opt.discussion_id, []);
        }
        pollOptionsByDiscussion.get(opt.discussion_id)!.push(opt);
      }

      return data.map((d: any): CommunityDiscussionWithAuthor => {
        const rawOptions = pollOptionsByDiscussion.get(d.id) || [];
        const userVotedOptionId = userVoteMap.get(d.id) || null;

        let totalVotesForDiscussion = 0;
        for (const opt of rawOptions) {
          totalVotesForDiscussion += voteCountMap.get(opt.id) || 0;
        }

        const pollOptions: PollOptionWithStats[] = rawOptions.map((opt: any) => {
          const count = voteCountMap.get(opt.id) || 0;
          const percentage =
            totalVotesForDiscussion > 0 ? Math.round((count / totalVotesForDiscussion) * 100) : 0;
          return {
            ...opt,
            vote_count: count,
            percentage,
            has_voted: opt.id === userVotedOptionId,
          };
        });

        return {
          ...d,
          author: authorMap[d.author_id] || null,
          reply_count: replyCountMap.get(d.id) || 0,
          poll_options: d.type === 'poll' ? pollOptions : undefined,
          user_voted_option_id: userVotedOptionId,
        };
      });
    } catch (err: any) {
      console.warn('[CommunityDiscussionService] getRecentDiscussions exception:', err?.message);
      return [];
    }
  }

  /**
   * Fetch recent active polls across specified communities (Backward compatibility)
   */
  static async getRecentPolls(
    communityIds: string[],
    currentUserId?: string,
    limit = 5
  ): Promise<CommunityDiscussionWithAuthor[]> {
    return this.getRecentDiscussions(communityIds, currentUserId, limit, 'poll');
  }

  /**
   * Create a new discussion topic or poll
   */
  static async createDiscussion(
    payload: CreateDiscussionPayload,
    authorId: string
  ): Promise<{ success: boolean; discussionId?: string; error?: string }> {
    try {
      const cleanTitle = payload.title.trim();
      const cleanContent = payload.content.trim();

      if (cleanTitle.length < 3) {
        return { success: false, error: 'Title must be at least 3 characters long.' };
      }
      if (cleanContent.length === 0) {
        return { success: false, error: 'Content cannot be empty.' };
      }

      if (payload.type === 'poll') {
        const options = (payload.poll_options || []).map((o) => o.trim()).filter((o) => o.length > 0);
        if (options.length < 2) {
          return { success: false, error: 'Polls must contain at least 2 options.' };
        }
        if (options.length > 6) {
          return { success: false, error: 'Polls can contain a maximum of 6 options.' };
        }
      }

      const { data: discussion, error } = await supabase
        .from('community_discussions')
        .insert({
          community_id: payload.community_id,
          author_id: authorId,
          type: payload.type,
          title: cleanTitle,
          content: cleanContent,
        })
        .select('id')
        .single();

      if (error || !discussion) {
        return { success: false, error: error?.message || 'Failed to create discussion.' };
      }

      // If poll, insert options
      if (payload.type === 'poll' && payload.poll_options) {
        const optionInserts = payload.poll_options
          .map((opt, idx) => ({
            discussion_id: discussion.id,
            option_text: opt.trim(),
            sort_order: idx,
          }))
          .filter((opt) => opt.option_text.length > 0);

        if (optionInserts.length >= 2) {
          const { error: optionsErr } = await supabase
            .from('community_discussion_poll_options')
            .insert(optionInserts);

          if (optionsErr) {
            console.warn('[CommunityDiscussionService] poll options insert failed:', optionsErr.message);
            // Delete orphaned discussion record so corrupt poll without options is not stored
            try {
              await supabase.from('community_discussions').delete().eq('id', discussion.id);
            } catch {}
            return {
              success: false,
              error: `Could not save poll options: ${optionsErr.message}`,
            };
          }
        }
      }

      // Announcement notifications to members are dispatched server-side by trg_community_discussion_notification

      // Broadcast real-time synchronization event across active screens on successful creation
      SyncService.emitCommunitiesChanged({
        action: 'discussion_created',
        communityId: payload.community_id,
        id: discussion.id,
        userId: authorId,
        data: { discussionId: discussion.id, communityId: payload.community_id, type: payload.type },
      });

      return { success: true, discussionId: discussion.id };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to create discussion.' };
    }
  }

  /**
   * Add options to an existing poll (used if poll was created before options were saved)
   */
  static async addPollOptions(
    discussionId: string,
    options: string[]
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const cleanOptions = options.map((o) => o.trim()).filter((o) => o.length > 0);
      if (cleanOptions.length < 2) {
        return { success: false, error: 'Polls must contain at least 2 options.' };
      }
      const optionInserts = cleanOptions.map((opt, idx) => ({
        discussion_id: discussionId,
        option_text: opt,
        sort_order: idx,
      }));
      const { error } = await supabase
        .from('community_discussion_poll_options')
        .insert(optionInserts);

      if (error) {
        console.warn('[CommunityDiscussionService] addPollOptions error:', error.message);
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to add options.' };
    }
  }

  /**
   * Delete a discussion (Author or Owner/Admin)
   */
  static async deleteDiscussion(discussionId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('community_discussions')
        .delete()
        .eq('id', discussionId);

      if (!error) {
        SyncService.emitCommunitiesChanged({ action: 'delete_discussion' });
      }
      return !error;
    } catch {
      return false;
    }
  }

  /**
   * Pin or unpin a discussion (Owner or Admin)
   */
  static async togglePinDiscussion(discussionId: string, isPinned: boolean): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('community_discussions')
        .update({ is_pinned: isPinned })
        .eq('id', discussionId);

      if (!error) {
        SyncService.emitCommunitiesChanged({ action: 'pin_discussion' });
      }
      return !error;
    } catch {
      return false;
    }
  }

  /**
   * Fetch replies for a discussion
   */
  static async getReplies(discussionId: string): Promise<CommunityDiscussionReplyWithAuthor[]> {
    try {
      const { data, error } = await supabase
        .from('community_discussion_replies')
        .select('*')
        .eq('discussion_id', discussionId)
        .order('created_at', { ascending: true });

      if (error || !data) return [];
      const authorMap = await ProfileService.getPublicProfilesMap(data.map((r: any) => r.author_id));
      return data.map((r: any) => ({
        ...r,
        author: authorMap[r.author_id] || null,
      }));
    } catch {
      return [];
    }
  }

  /**
   * Post a reply to a discussion
   */
  static async postReply(
    discussionId: string,
    authorId: string,
    content: string
  ): Promise<{ success: boolean; reply?: CommunityDiscussionReplyWithAuthor; error?: string }> {
    const cleanContent = content.trim();
    if (!cleanContent) {
      return { success: false, error: 'Reply cannot be empty.' };
    }

    try {
      const { data, error } = await supabase
        .from('community_discussion_replies')
        .insert({
          discussion_id: discussionId,
          author_id: authorId,
          content: cleanContent,
        })
        .select('*')
        .single();

      if (error || !data) {
        return { success: false, error: error?.message || 'Failed to post reply.' };
      }

      const authorMap = await ProfileService.getPublicProfilesMap([authorId]);

      // Reply notifications to the discussion author are dispatched server-side by trg_community_discussion_reply_notification

      return {
        success: true,
        reply: {
          ...data,
          author: authorMap[authorId] || undefined,
        },
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to post reply.' };
    }
  }

  /**
   * Delete a reply
   */
  static async deleteReply(replyId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('community_discussion_replies')
        .delete()
        .eq('id', replyId);

      return !error;
    } catch {
      return false;
    }
  }

  /**
   * Cast a vote on a discussion poll option
   */
  static async votePoll(
    discussionId: string,
    optionId: string,
    userId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase.from('community_discussion_poll_votes').insert({
        discussion_id: discussionId,
        poll_option_id: optionId,
        user_id: userId,
      });

      if (error) {
        if (error.code === '23505') {
          return { success: false, error: 'You have already voted in this poll.' };
        }
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to submit vote.' };
    }
  }

  /**
   * Submit a moderation report
   */
  static async reportContent(
    reporterId: string,
    communityId: string,
    targetType: ReportTargetType,
    targetId: string,
    reason: string,
    details?: string
  ): Promise<boolean> {
    try {
      const { error } = await supabase.from('community_reports').insert({
        reporter_id: reporterId,
        community_id: communityId,
        target_type: targetType,
        target_id: targetId,
        reason: reason.trim(),
        details: details ? details.trim() : null,
      });

      return !error;
    } catch {
      return false;
    }
  }
}
