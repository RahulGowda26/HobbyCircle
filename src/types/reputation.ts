// src/types/reputation.ts
// Trust, Reputation, Attendance, Restrictions, and Disputes Type Definitions

export type ReputationEntityType = 'participant' | 'organizer' | 'organization';

export type ReputationEventType =
  | 'attendance_verified'
  | 'no_show'
  | 'late_cancellation'
  | 'organizer_cancel_no_notice'
  | 'material_inaccuracy'
  | 'promised_facility_missing'
  | 'activity_cancel_unnotified'
  | 'repeated_failure_penalty'
  | 'dispute_reversal'
  | 'admin_adjustment';

export interface ReputationScoreRow {
  id: string;
  entity_type: ReputationEntityType;
  entity_id: string;
  score: number; // 0 to 100
  total_events: number;
  updated_at: string;
}

export interface ReputationEventRow {
  id: string;
  entity_type: ReputationEntityType;
  entity_id: string;
  event_type: ReputationEventType;
  points_change: number;
  score_before: number;
  score_after: number;
  reason: string;
  activity_id?: string | null;
  actor_id?: string | null;
  dispute_id?: string | null;
  metadata?: Record<string, any>;
  created_at: string;
}

export type AbsenceStatus = 'recorded' | 'disputed' | 'overturned' | 'upheld';

export interface ActivityAbsenceRow {
  id: string;
  activity_id: string;
  participant_id: string;
  marked_by: string;
  reason: string;
  points_deducted: number;
  status: AbsenceStatus;
  created_at: string;
  activity?: {
    id: string;
    title: string;
    scheduled_at: string;
    location_name?: string;
  };
  marked_by_profile?: {
    id: string;
    first_name: string;
    avatar_url?: string | null;
  };
}

export interface UserRestrictionRow {
  id: string;
  user_id: string;
  restriction_type: 'activity_join_ban' | 'full_ban';
  reason: string;
  source_absence_id?: string | null;
  activity_id?: string | null;
  started_at: string;
  expires_at: string;
  is_active: boolean;
  revoked_at?: string | null;
  revocation_reason?: string | null;
  created_at: string;
}

export type DisputeStatus = 'pending' | 'upheld' | 'overturned';

export interface AbsenceDisputeRow {
  id: string;
  absence_id: string;
  participant_id: string;
  activity_id: string;
  reason: string;
  evidence_text?: string | null;
  evidence_url?: string | null;
  status: DisputeStatus;
  reviewed_by?: string | null;
  reviewer_notes?: string | null;
  created_at: string;
  resolved_at?: string | null;
}

export type OrganizerReportReason =
  | 'incorrect_time_location'
  | 'uncommunicated_changes'
  | 'venue_unavailable'
  | 'facilities_not_provided'
  | 'organizer_no_show'
  | 'repeated_failure'
  | 'other';

export interface OrganizerReportRow {
  id: string;
  activity_id: string;
  reporter_id: string;
  organizer_id: string;
  organization_id?: string | null;
  reason: OrganizerReportReason;
  details: string;
  evidence_url?: string | null;
  status: 'pending' | 'upheld' | 'dismissed';
  reviewed_by?: string | null;
  penalty_applied: number;
  reviewer_notes?: string | null;
  created_at: string;
  resolved_at?: string | null;
}

export interface StreakRecoveryRedemptionRow {
  id: string;
  user_id: string;
  missed_week_start: string;
  redeemed_at: string;
  next_eligible_at: string;
  streak_before: number;
  streak_after: number;
  notes?: string | null;
}

export interface WeeklyStreakData {
  current_streak_weeks: number;
  longest_streak_weeks: number;
  last_activity_week?: string | null;
  last_recovery_at?: string | null;
  has_recovery_available: boolean;
  next_eligible_recovery?: string | null;
  streak_history?: string[];
}

/**
 * Centrally configured reputation point values and policy
 */
export const REPUTATION_POLICY = {
  STARTING_SCORE: 100,
  FLOOR: 0,
  CEILING: 100,
  NO_SHOW_PENALTY: -15,
  NO_SHOW_RESTRICTION_HOURS: 12,
  LATE_CANCELLATION_PENALTY: -5,
  ATTENDANCE_AWARD: 1,
  ORGANIZER_CANCEL_NO_NOTICE: -10,
  ORGANIZER_MATERIAL_INACCURACY: -10,
  ORGANIZER_FACILITY_MISSING: -15,
  ACTIVITY_CANCEL_UNNOTIFIED: -15,
  RECOVERY_ROLLING_MONTHS: 3,
} as const;
