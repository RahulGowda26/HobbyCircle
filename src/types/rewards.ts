// HobbyCircle Rewards System V1 Types

export type BadgeId =
  | 'explorer'
  | 'hobby_dedicated'
  | 'consistent'
  | 'connector'
  | 'local_explorer'
  | 'activity_regular'
  | 'multi_hobby'
  | 'community_builder'
  | 'growing_together'
  | 'veteran';

export interface RewardBadge {
  id: BadgeId;
  name: string;
  description: string;
  icon_name: string;
  sort_order: number;
  is_unlocked: boolean;
  earned_at: string | null;
}

export interface UserStreak {
  current_streak_weeks: number;
  longest_streak_weeks: number;
  last_activity_week: string | null;
  last_activity_at: string | null;
}

export interface UserLevel {
  current_level: number;
  level_title: string;
}

export interface RewardPartner {
  id?: string;
  business_name: string;
  venue_name: string;
  address: string;
  location_city: string;
  sports: string[];
  photos: string[];
  terms: string;
  operating_info?: string;
  discount_percent?: number;
  promo_code?: string;
  is_demo?: boolean;
  is_first_party?: boolean;
  is_active?: boolean;
  facilities?: string[];
  cancellation_policy?: string;
  has_online_booking?: boolean;
  verification_status?: 'pending' | 'under_review' | 'verified' | 'suspended' | 'inactive';
  verified_at?: string | null;
  contact_name?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  booking_mode?: 'instant' | 'first_party' | 'partner_managed' | 'external_api' | 'webhook_sync' | 'none';
}

export type BenefitStatus = 'available' | 'redeemed' | 'expired';

export interface UserBenefit {
  id: string;
  title: string;
  discount_percent: 5 | 10;
  promo_code: string;
  status: BenefitStatus;
  issued_at: string;
  expires_at: string;
  redeemed_at: string | null;
  partner: RewardPartner;
}

export interface RewardsSummary {
  level: UserLevel;
  streak: UserStreak;
  badges: RewardBadge[];
  benefits: UserBenefit[];
  newly_unlocked_badges: Array<{
    id: BadgeId;
    name: string;
    description: string;
    icon_name: string;
  }>;
  newly_unlocked_benefit: {
    id: string;
    title: string;
    discount_percent: number;
    promo_code: string;
    venue_name: string;
    expires_at: string;
  } | null;
}
