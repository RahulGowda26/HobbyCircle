// src/services/streak.service.ts
// Weekly Streaks & Free Recovery Service

import { supabase } from '../lib/supabase';
import type { WeeklyStreakData, StreakRecoveryRedemptionRow } from '../types/reputation';
import { SyncService } from './sync.service';

export class StreakService {
  /**
   * Fetch current weekly streak status for user
   */
  static async getUserStreak(userId: string): Promise<WeeklyStreakData> {
    try {
      // Recompute on server to ensure up-to-date qualifying weeks
      const { data, error } = await supabase.rpc('recompute_user_streak', {
        p_user_id: userId,
      });

      if (error) {
        console.warn('[StreakService] recompute_user_streak error:', error.message);
        return this.getFallbackStreak();
      }

      return {
        current_streak_weeks: data?.current_streak_weeks ?? 0,
        longest_streak_weeks: data?.longest_streak_weeks ?? 0,
        last_activity_week: data?.last_activity_week ?? null,
        has_recovery_available: data?.has_recovery_available ?? true,
        last_recovery_at: data?.last_recovery_at ?? null,
        next_eligible_recovery: data?.next_eligible_recovery ?? null,
      };
    } catch (err: any) {
      console.warn('[StreakService] getUserStreak caught:', err?.message);
      return this.getFallbackStreak();
    }
  }

  /**
   * Manually redeem 1 free streak recovery for a missed week.
   * Enforced on server: 1 per rolling 3-month window.
   */
  static async redeemRecovery(
    missedWeekDate: string
  ): Promise<{
    success: boolean;
    streak_before: number;
    streak_after: number;
    next_eligible_at: string;
  }> {
    const { data, error } = await supabase.rpc('redeem_free_streak_recovery', {
      p_missed_week: missedWeekDate,
    });

    if (error) {
      console.warn('[StreakService] redeemRecovery error:', error.message);
      throw new Error(error.message);
    }

    SyncService.emit('profile_updated');
    return data;
  }

  /**
   * Fetch past recovery redemption history for user
   */
  static async getStreakRedemptions(userId: string): Promise<StreakRecoveryRedemptionRow[]> {
    try {
      const { data, error } = await supabase
        .from('streak_recovery_redemptions')
        .select('*')
        .eq('user_id', userId)
        .order('redeemed_at', { ascending: false });

      if (error) {
        console.warn('[StreakService] getStreakRedemptions error:', error.message);
        return [];
      }

      return (data || []) as StreakRecoveryRedemptionRow[];
    } catch (err: any) {
      console.warn('[StreakService] getStreakRedemptions caught:', err?.message);
      return [];
    }
  }

  /**
   * Calculate next milestone (e.g. 2, 4, 8, 12, 26, 52 weeks)
   */
  static getNextMilestone(currentStreak: number): { target: number; remaining: number } {
    const milestones = [2, 4, 8, 12, 26, 52];
    for (const m of milestones) {
      if (currentStreak < m) {
        return { target: m, remaining: m - currentStreak };
      }
    }
    const next52 = Math.ceil((currentStreak + 1) / 52) * 52;
    return { target: next52, remaining: next52 - currentStreak };
  }

  private static getFallbackStreak(): WeeklyStreakData {
    return {
      current_streak_weeks: 0,
      longest_streak_weeks: 0,
      last_activity_week: null,
      has_recovery_available: true,
      last_recovery_at: null,
      next_eligible_recovery: null,
    };
  }
}
