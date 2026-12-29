// src/services/review.service.ts
// Production Supabase service for player ratings and reviews

import { supabase } from '../lib/supabase';
import { ProfileService } from './profile.service';
import type {
  UserReviewRow,
  UserReviewWithDetails,
  RatingSummary,
} from '../types/database';

export class ReviewService {
  /**
   * Fetch reviews received by a player, ordered by most recent first
   */
  static async getUserReviews(
    recipientId: string,
    limit: number = 20
  ): Promise<UserReviewWithDetails[]> {
    if (!recipientId) return [];

    try {
      const { data, error } = await supabase
        .from('user_reviews')
        .select(`
          *,
          activity:activities!activity_id(
            id,
            title,
            scheduled_at,
            hobby:hobbies(name)
          )
        `)
        .eq('recipient_id', recipientId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        // Fallback gracefully if table is not yet migrated on remote instance
        if (
          error.code === '42P01' || // undefined_table
          error.message?.includes('user_reviews') ||
          error.message?.includes('does not exist')
        ) {
          return [];
        }
        console.warn('[ReviewService] getUserReviews error:', error.message);
        return [];
      }

      const reviewerMap = await ProfileService.getPublicProfilesMap(
        (data ?? []).map((r: any) => r.reviewer_id)
      );
      return (data ?? []).map((r: any) => ({
        ...r,
        reviewer: reviewerMap[r.reviewer_id] || null,
      })) as UserReviewWithDetails[];
    } catch (err: any) {
      console.warn('[ReviewService] getUserReviews exception:', err?.message);
      return [];
    }
  }

  /**
   * Calculate aggregated rating summary (average, total count, star distribution)
   */
  static async getUserRatingSummary(recipientId: string): Promise<RatingSummary> {
    const defaultSummary: RatingSummary = {
      averageRating: 0,
      totalReviews: 0,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      percentages: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    };

    if (!recipientId) return defaultSummary;

    try {
      const { data, error } = await supabase
        .from('user_reviews')
        .select('rating')
        .eq('recipient_id', recipientId);

      if (error) {
        if (
          error.code === '42P01' ||
          error.message?.includes('user_reviews') ||
          error.message?.includes('does not exist')
        ) {
          return defaultSummary;
        }
        console.warn('[ReviewService] getUserRatingSummary error:', error.message);
        return defaultSummary;
      }

      if (!data || data.length === 0) {
        return defaultSummary;
      }

      const totalReviews = data.length;
      let sum = 0;
      const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

      for (const row of data) {
        const r = Math.min(5, Math.max(1, Math.round(row.rating || 0))) as 1 | 2 | 3 | 4 | 5;
        distribution[r] = (distribution[r] || 0) + 1;
        sum += row.rating;
      }

      const averageRating = Number((sum / totalReviews).toFixed(1));
      const percentages = {
        1: Math.round((distribution[1] / totalReviews) * 100),
        2: Math.round((distribution[2] / totalReviews) * 100),
        3: Math.round((distribution[3] / totalReviews) * 100),
        4: Math.round((distribution[4] / totalReviews) * 100),
        5: Math.round((distribution[5] / totalReviews) * 100),
      };

      return {
        averageRating,
        totalReviews,
        distribution,
        percentages,
      };
    } catch (err: any) {
      console.warn('[ReviewService] getUserRatingSummary exception:', err?.message);
      return defaultSummary;
    }
  }

  /**
   * Find completed activities where both reviewer and recipient participated
   * and the reviewer has not yet submitted a review for recipient.
   */
  static async getEligibleActivitiesToReview(
    reviewerId: string,
    recipientId: string
  ): Promise<{ id: string; title: string; scheduled_at: string }[]> {
    if (!reviewerId || !recipientId || reviewerId === recipientId) return [];

    try {
      // 1. Find completed activities where reviewer was creator or accepted participant
      const { data: reviewerParticipations } = await supabase
        .from('activity_participants')
        .select('activity_id, status')
        .eq('user_id', reviewerId)
        .in('status', ['joined', 'accepted']);

      const reviewerActivityIds = (reviewerParticipations || []).map((p: any) => p.activity_id);

      // Also get activities where reviewer is creator
      const { data: reviewerCreated } = await supabase
        .from('activities')
        .select('id')
        .eq('creator_id', reviewerId)
        .eq('status', 'completed');

      const allReviewerIds = Array.from(
        new Set([...reviewerActivityIds, ...(reviewerCreated || []).map((a: any) => a.id)])
      );

      if (allReviewerIds.length === 0) return [];

      // 2. Filter for activities where recipient also participated or created
      const { data: recipientParticipations } = await supabase
        .from('activity_participants')
        .select('activity_id, status')
        .eq('user_id', recipientId)
        .in('status', ['joined', 'accepted'])
        .in('activity_id', allReviewerIds);

      const recipientActivityIds = (recipientParticipations || []).map((p: any) => p.activity_id);

      const { data: recipientCreated } = await supabase
        .from('activities')
        .select('id')
        .eq('creator_id', recipientId)
        .eq('status', 'completed')
        .in('id', allReviewerIds);

      const sharedActivityIds = Array.from(
        new Set([...recipientActivityIds, ...(recipientCreated || []).map((a: any) => a.id)])
      );

      if (sharedActivityIds.length === 0) return [];

      // 3. Exclude activities already reviewed by this reviewer for this recipient
      const { data: existingReviews } = await supabase
        .from('user_reviews')
        .select('activity_id')
        .eq('reviewer_id', reviewerId)
        .eq('recipient_id', recipientId);

      const reviewedActivityIds = new Set((existingReviews || []).map((r: any) => r.activity_id));
      const unreviewedIds = sharedActivityIds.filter((id) => !reviewedActivityIds.has(id));

      if (unreviewedIds.length === 0) return [];

      // 4. Fetch activity titles and schedules
      const { data: activities, error } = await supabase
        .from('activities')
        .select('id, title, scheduled_at, status')
        .in('id', unreviewedIds)
        .eq('status', 'completed')
        .order('scheduled_at', { ascending: false });

      if (error || !activities) return [];

      return activities.map((a: any) => ({
        id: a.id,
        title: a.title,
        scheduled_at: a.scheduled_at,
      }));
    } catch (err: any) {
      console.warn('[ReviewService] getEligibleActivitiesToReview exception:', err?.message);
      return [];
    }
  }

  /**
   * Submit a validated rating and optional review
   */
  static async submitReview(params: {
    activityId: string;
    reviewerId: string;
    recipientId: string;
    rating: number;
    comment?: string;
  }): Promise<UserReviewRow> {
    const { activityId, reviewerId, recipientId, rating, comment } = params;

    if (!reviewerId || !recipientId || reviewerId === recipientId) {
      throw new Error('You cannot review yourself.');
    }
    if (rating < 1 || rating > 5) {
      throw new Error('Rating must be between 1 and 5 stars.');
    }

    const trimmedComment = comment?.trim() || null;
    if (trimmedComment && trimmedComment.length > 1000) {
      throw new Error('Review text must be under 1,000 characters.');
    }

    // Server-side / client pre-validation check
    const { data: existing } = await supabase
      .from('user_reviews')
      .select('id')
      .eq('reviewer_id', reviewerId)
      .eq('recipient_id', recipientId)
      .eq('activity_id', activityId)
      .maybeSingle();

    if (existing) {
      throw new Error('You have already submitted a review for this activity.');
    }

    const { data, error } = await supabase
      .from('user_reviews')
      .insert({
        activity_id: activityId,
        reviewer_id: reviewerId,
        recipient_id: recipientId,
        rating: Math.round(rating),
        comment: trimmedComment,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      console.warn('[ReviewService] submitReview error:', error.message);
      throw new Error(error.message);
    }

    return data as UserReviewRow;
  }

  /**
   * Delete a review by owner
   */
  static async deleteReview(reviewId: string, reviewerId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('user_reviews')
        .delete()
        .eq('id', reviewId)
        .eq('reviewer_id', reviewerId);

      return !error;
    } catch {
      return false;
    }
  }
}
