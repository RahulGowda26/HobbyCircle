// RewardsService — Client API for HobbyCircle Rewards System V1
// Calls server-side anti-abuse evaluation RPC and handles benefit redemption

import { supabase } from '../lib/supabase';
import { AppCacheService } from './cache.service';
import type { RewardsSummary, UserBenefit, RewardPartner } from '../types/rewards';

export class RewardsService {
  /**
   * Evaluate user rewards and return complete summary:
   * Level, Streak, 10 Badges with unlock state, and Turf Benefits.
   */
  static async evaluateRewards(userId: string): Promise<RewardsSummary> {
    try {
      const { data, error } = await supabase.rpc('evaluate_user_rewards', {
        p_user_id: userId,
      });

      if (error) {
        console.warn('[RewardsService] evaluate_user_rewards error:', error.message);
        return this.getFallbackSummary();
      }

      return data as RewardsSummary;
    } catch (err: any) {
      console.warn('[RewardsService] evaluateRewards caught error:', err?.message);
      return this.getFallbackSummary();
    }
  }

  /**
   * Redeem a turf partner benefit voucher (one-time use)
   */
  static async redeemBenefit(
    benefitId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { data, error } = await supabase.rpc('redeem_user_benefit', {
        p_benefit_id: benefitId,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Redemption failed' };
    }
  }

  /**
   * Safe fallback summary if network is offline or table is initialising
   */
  private static getFallbackSummary(): RewardsSummary {
    return {
      level: { current_level: 1, level_title: 'Newcomer' },
      streak: {
        current_streak_weeks: 0,
        longest_streak_weeks: 0,
        last_activity_week: null,
        last_activity_at: null,
      },
      badges: [],
      benefits: [],
      newly_unlocked_badges: [],
      newly_unlocked_benefit: null,
    };
  }

  /**
   * Fetch active verified turf partners for customer discovery
   * Production customers strictly see verified, non-demo partners.
   */
  static async getPartners(options?: { includeDemo?: boolean }): Promise<RewardPartner[]> {
    const cacheKey = `partners:${options?.includeDemo ? 'demo' : 'prod'}`;
    return AppCacheService.fetch(
      cacheKey,
      async () => {
        try {
          let query = supabase
            .from('reward_partners')
            .select('*')
            .eq('is_active', true);

          if (!options?.includeDemo) {
            query = query
              .eq('verification_status', 'verified')
              .eq('is_demo', false);
          }

          const { data, error } = await query.order('venue_name', { ascending: true });

          if (error || !data) {
            return [];
          }

          return data as RewardPartner[];
        } catch {
          return [];
        }
      },
      { ttlMs: AppCacheService.TTL.STATIC }
    );
  }
}
