// src/services/search.service.ts
// FORAY — Universal Search, Discovery History & Recommendation Feedback Service
// Uses real Supabase queries for Activities, Communities, and People.
// Persists search history, recently viewed items, and recommendation feedback locally via AsyncStorage.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { CommunityService } from './community.service';
import { MatchingService } from './matching.service';
import { ProfileService } from './profile.service';
import { SyncService } from './sync.service';
import { isActivityUpcoming } from '../utils/activityDate';
import type { ActivityWithDetails } from '../types/database';
import type { CommunityWithDetails } from '../types/community';
import type { UserMatchProfile } from '../types/explore';

export interface SearchHistoryEntry {
  id: string;
  query: string;
  timestamp: string;
}

export interface ViewedDiscoveryItem {
  id: string;
  targetId: string;
  type: 'activity' | 'community';
  title: string;
  subtitle?: string | null;
  imageUrl?: string | null;
  viewedAt: string;
}

export interface RecommendationFeedback {
  notInterestedIds: string[];
  moreLikeThisHobbies: string[];
  moreLikeThisActivityIds: string[];
}

export interface UniversalSearchResults {
  activities: ActivityWithDetails[];
  communities: CommunityWithDetails[];
  people: UserMatchProfile[];
}

const MAX_RECENT_SEARCHES = 12;
const MAX_VIEWED_ITEMS = 16;

export class SearchService {
  private static getHistoryKey(userId: string): string {
    return `@foray:discover:search_history:${userId || 'anon'}`;
  }

  private static getViewedKey(userId: string): string {
    return `@foray:discover:viewed_items:${userId || 'anon'}`;
  }

  private static getFeedbackKey(userId: string): string {
    return `@foray:discover:rec_feedback:${userId || 'anon'}`;
  }

  // ─── Universal Search ───────────────────────────────────────────────────────

  /**
   * Search across Activities, Communities, and People concurrently using real Supabase data.
   */
  static async searchAll(
    query: string,
    currentUserId?: string,
    options?: { limitPerType?: number }
  ): Promise<UniversalSearchResults> {
    const trimmed = query.trim();
    if (!trimmed) {
      return { activities: [], communities: [], people: [] };
    }

    const limit = options?.limitPerType ?? 15;
    const escaped = trimmed.replace(/[%_]/g, '');

    const [activitiesRes, communitiesRes, peopleRes] = await Promise.allSettled([
      this.searchActivities(escaped, currentUserId, limit),
      CommunityService.getCommunities({ search: escaped, limit }, currentUserId),
      this.searchPeople(escaped, currentUserId, limit),
    ]);

    return {
      activities: activitiesRes.status === 'fulfilled' ? activitiesRes.value : [],
      communities: communitiesRes.status === 'fulfilled' ? communitiesRes.value : [],
      people: peopleRes.status === 'fulfilled' ? peopleRes.value : [],
    };
  }

  static async searchActivities(
    query: string,
    currentUserId?: string,
    limit: number = 15
  ): Promise<ActivityWithDetails[]> {
    const escaped = query.trim().replace(/[%_]/g, '');
    if (!escaped) return [];

    try {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from('activities')
        .select(`
          *,
          hobby:hobbies(*),
          participants:activity_participants(*)
        `)
        .in('status', ['open', 'full'])
        .gt('end_at', nowIso)
        .or(`title.ilike.%${escaped}%,description.ilike.%${escaped}%,location_name.ilike.%${escaped}%`)
        .order('scheduled_at', { ascending: true })
        .limit(limit);

      if (error || !data) {
        if (error) console.warn('[SearchService] searchActivities error:', error.message);
        return [];
      }

      const profileMap = await ProfileService.getPublicProfilesMap([
        ...(data as any[]).map((row) => row.creator_id),
        ...(data as any[]).flatMap((row) => (row.participants || []).map((p: any) => p.user_id)),
      ]);

      const nowMs = Date.now();
      return (data as any[])
        .filter((row) => row.approval_status !== 'pending_approval' && row.approval_status !== 'rejected')
        .filter((row) => isActivityUpcoming(row, nowMs))
        .map((row) => {
          const hydratedParticipants = (row.participants ?? []).map((p: any) => ({
            ...p,
            profile: profileMap[p.user_id] || null,
          }));
          const accepted = hydratedParticipants.filter(
            (p: any) => p.status === 'accepted' || p.status === 'joined'
          );
          const isJoined = Boolean(
            currentUserId &&
              (row.creator_id === currentUserId ||
                accepted.some((p: any) => p.user_id === currentUserId))
          );
          return {
            ...row,
            creator: profileMap[row.creator_id] || null,
            participants: hydratedParticipants,
            accepted_participants: accepted,
            pending_requests: [],
            is_user_joined: isJoined,
            is_joined: isJoined,
          } as ActivityWithDetails;
        });
    } catch (err: any) {
      console.warn('[SearchService] searchActivities exception:', err?.message);
      return [];
    }
  }

  static async searchPeople(
    query: string,
    currentUserId?: string,
    limit: number = 15
  ): Promise<UserMatchProfile[]> {
    const lower = query.trim().toLowerCase();
    if (!lower || !currentUserId) return [];

    try {
      const allMatches = await MatchingService.getExploreMatches(currentUserId);
      return allMatches
        .filter((m) => {
          const name = `${m.profile.first_name || ''} ${m.profile.last_name || ''}`.toLowerCase();
          const username = (m.profile.username || '').toLowerCase();
          const city = (m.profile.city || '').toLowerCase();
          const bio = (m.profile.bio || '').toLowerCase();
          const hobbies = (m.hobbies || []).map((h) => h.hobby?.name?.toLowerCase() || '').join(' ');
          return (
            name.includes(lower) ||
            username.includes(lower) ||
            city.includes(lower) ||
            bio.includes(lower) ||
            hobbies.includes(lower)
          );
        })
        .slice(0, limit);
    } catch (err: any) {
      console.warn('[SearchService] searchPeople exception:', err?.message);
      return [];
    }
  }

  // ─── Search History ─────────────────────────────────────────────────────────

  static async getRecentSearches(userId: string): Promise<SearchHistoryEntry[]> {
    try {
      const raw = await AsyncStorage.getItem(this.getHistoryKey(userId));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  static async addSearchTerm(userId: string, query: string): Promise<SearchHistoryEntry[]> {
    const trimmed = query.trim();
    if (!trimmed) return this.getRecentSearches(userId);
    try {
      const existing = await this.getRecentSearches(userId);
      const filtered = existing.filter(
        (e) => e.query.toLowerCase() !== trimmed.toLowerCase()
      );
      const next: SearchHistoryEntry[] = [
        { id: `q_${Date.now()}`, query: trimmed, timestamp: new Date().toISOString() },
        ...filtered,
      ].slice(0, MAX_RECENT_SEARCHES);
      await AsyncStorage.setItem(this.getHistoryKey(userId), JSON.stringify(next));
      return next;
    } catch {
      return [];
    }
  }

  static async removeSearchTerm(userId: string, id: string): Promise<SearchHistoryEntry[]> {
    try {
      const existing = await this.getRecentSearches(userId);
      const next = existing.filter((e) => e.id !== id);
      await AsyncStorage.setItem(this.getHistoryKey(userId), JSON.stringify(next));
      return next;
    } catch {
      return [];
    }
  }

  static async clearSearchHistory(userId: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.getHistoryKey(userId));
    } catch {
      // non-fatal
    }
  }

  // ─── Recently Viewed History ────────────────────────────────────────────────

  static async getViewedHistory(userId: string): Promise<ViewedDiscoveryItem[]> {
    try {
      const raw = await AsyncStorage.getItem(this.getViewedKey(userId));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  static async recordViewedItem(
    userId: string,
    item: Omit<ViewedDiscoveryItem, 'id' | 'viewedAt'>
  ): Promise<ViewedDiscoveryItem[]> {
    if (!item.targetId) return this.getViewedHistory(userId);
    try {
      const existing = await this.getViewedHistory(userId);
      const filtered = existing.filter(
        (v) => !(v.targetId === item.targetId && v.type === item.type)
      );
      const next: ViewedDiscoveryItem[] = [
        {
          ...item,
          id: `${item.type}_${item.targetId}`,
          viewedAt: new Date().toISOString(),
        },
        ...filtered,
      ].slice(0, MAX_VIEWED_ITEMS);
      await AsyncStorage.setItem(this.getViewedKey(userId), JSON.stringify(next));
      return next;
    } catch {
      return [];
    }
  }

  static async removeViewedItem(userId: string, id: string): Promise<ViewedDiscoveryItem[]> {
    try {
      const existing = await this.getViewedHistory(userId);
      const next = existing.filter((v) => v.id !== id);
      await AsyncStorage.setItem(this.getViewedKey(userId), JSON.stringify(next));
      return next;
    } catch {
      return [];
    }
  }

  static async clearViewedHistory(userId: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.getViewedKey(userId));
    } catch {
      // non-fatal
    }
  }

  // ─── Recommendation Feedback ────────────────────────────────────────────────

  static async getRecommendationFeedback(userId: string): Promise<RecommendationFeedback> {
    try {
      const raw = await AsyncStorage.getItem(this.getFeedbackKey(userId));
      if (!raw) {
        return { notInterestedIds: [], moreLikeThisHobbies: [], moreLikeThisActivityIds: [] };
      }
      const parsed = JSON.parse(raw);
      return {
        notInterestedIds: Array.isArray(parsed?.notInterestedIds) ? parsed.notInterestedIds : [],
        moreLikeThisHobbies: Array.isArray(parsed?.moreLikeThisHobbies) ? parsed.moreLikeThisHobbies : [],
        moreLikeThisActivityIds: Array.isArray(parsed?.moreLikeThisActivityIds) ? parsed.moreLikeThisActivityIds : [],
      };
    } catch {
      return { notInterestedIds: [], moreLikeThisHobbies: [], moreLikeThisActivityIds: [] };
    }
  }

  static async markNotInterested(userId: string, activityId: string): Promise<RecommendationFeedback> {
    const current = await this.getRecommendationFeedback(userId);
    const next: RecommendationFeedback = {
      ...current,
      notInterestedIds: current.notInterestedIds.includes(activityId)
        ? current.notInterestedIds
        : [...current.notInterestedIds, activityId],
      moreLikeThisActivityIds: current.moreLikeThisActivityIds.filter((id) => id !== activityId),
    };
    await AsyncStorage.setItem(this.getFeedbackKey(userId), JSON.stringify(next));
    SyncService.emit('recommendation_feedback_changed', { userId });
    return next;
  }

  static async markMoreLikeThis(
    userId: string,
    activityId: string,
    hobbyName?: string | null
  ): Promise<RecommendationFeedback> {
    const current = await this.getRecommendationFeedback(userId);
    const hobbies = new Set(current.moreLikeThisHobbies);
    if (hobbyName && hobbyName.trim()) {
      hobbies.add(hobbyName.trim().toLowerCase());
    }
    const next: RecommendationFeedback = {
      notInterestedIds: current.notInterestedIds.filter((id) => id !== activityId),
      moreLikeThisHobbies: Array.from(hobbies),
      moreLikeThisActivityIds: current.moreLikeThisActivityIds.includes(activityId)
        ? current.moreLikeThisActivityIds
        : [...current.moreLikeThisActivityIds, activityId],
    };
    await AsyncStorage.setItem(this.getFeedbackKey(userId), JSON.stringify(next));
    SyncService.emit('recommendation_feedback_changed', { userId });
    return next;
  }

  static async resetRecommendationPreferences(userId: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.getFeedbackKey(userId));
      SyncService.emit('recommendation_feedback_changed', { userId });
    } catch {
      // non-fatal
    }
  }
}
