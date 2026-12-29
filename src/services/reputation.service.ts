// src/services/reputation.service.ts
// Trust & Reputation Service — Ledger, Scores, Absence Marking, and Disputes

import { supabase } from '../lib/supabase';
import { ProfileService } from './profile.service';
import type {
  ReputationEntityType,
  ReputationScoreRow,
  ReputationEventRow,
  ActivityAbsenceRow,
  UserRestrictionRow,
  AbsenceDisputeRow,
  OrganizerReportReason,
  OrganizerReportRow,
} from '../types/reputation';
import { SyncService } from './sync.service';

export class ReputationService {
  /**
   * Fetch current reputation score for an entity (participant, organizer, or organization).
   * Eligible accounts start at 100.
   */
  static async getReputation(
    entityType: ReputationEntityType,
    entityId: string
  ): Promise<ReputationScoreRow> {
    try {
      const { data, error } = await supabase
        .from('reputation_scores')
        .select('*')
        .eq('entity_type', entityType)
        .eq('entity_id', entityId)
        .maybeSingle();

      if (error) {
        console.warn('[ReputationService] getReputation error:', error.message);
      }

      if (!data) {
        return {
          id: `${entityType}-${entityId}`,
          entity_type: entityType,
          entity_id: entityId,
          score: 100,
          total_events: 0,
          updated_at: new Date().toISOString(),
        };
      }

      return data as ReputationScoreRow;
    } catch (err: any) {
      console.warn('[ReputationService] getReputation caught:', err?.message);
      return {
        id: `${entityType}-${entityId}`,
        entity_type: entityType,
        entity_id: entityId,
        score: 100,
        total_events: 0,
        updated_at: new Date().toISOString(),
      };
    }
  }

  /**
   * Fetch audit history from the immutable reputation event ledger
   */
  static async getReputationHistory(
    entityType: ReputationEntityType,
    entityId: string
  ): Promise<ReputationEventRow[]> {
    try {
      const { data, error } = await supabase
        .from('reputation_events')
        .select('*')
        .eq('entity_type', entityType)
        .eq('entity_id', entityId)
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) {
        console.warn('[ReputationService] getReputationHistory error:', error.message);
        return [];
      }

      return (data || []) as ReputationEventRow[];
    } catch (err: any) {
      console.warn('[ReputationService] getReputationHistory caught:', err?.message);
      return [];
    }
  }

  /**
   * Check if a user currently has an active server restriction (e.g. 12h join ban)
   */
  static async checkUserRestriction(userId: string): Promise<{
    is_restricted: boolean;
    restriction_id?: string;
    reason?: string;
    started_at?: string;
    expires_at?: string;
    seconds_remaining?: number;
  }> {
    try {
      const { data, error } = await supabase.rpc('check_user_restriction', {
        p_user_id: userId,
      });

      if (error) {
        console.warn('[ReputationService] checkUserRestriction error:', error.message);
        return { is_restricted: false };
      }

      return data || { is_restricted: false };
    } catch (err: any) {
      console.warn('[ReputationService] checkUserRestriction caught:', err?.message);
      return { is_restricted: false };
    }
  }

  /**
   * Organizer explicitly marks participant absent.
   * Atomically deducts 15 points, creates 12h restriction, and notifies participant.
   */
  static async recordAbsence(
    activityId: string,
    participantId: string,
    reason?: string
  ): Promise<{ success: boolean; absence_id: string; expires_at: string; already_recorded?: boolean }> {
    const { data, error } = await supabase.rpc('record_absence_and_restrict', {
      p_activity_id: activityId,
      p_participant_id: participantId,
      p_reason: reason || 'Did not attend scheduled activity',
    });

    if (error) {
      console.warn('[ReputationService] recordAbsence error:', error.message);
      throw new Error(error.message);
    }

    SyncService.emitActivitiesChanged({ action: 'attendance_marked', activityId });
    return data;
  }

  /**
   * Fetch all recorded absences for an activity
   */
  static async getAbsencesForActivity(activityId: string): Promise<ActivityAbsenceRow[]> {
    try {
      const { data, error } = await supabase
        .from('activity_absences')
        .select('*')
        .eq('activity_id', activityId)
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('[ReputationService] getAbsencesForActivity error:', error.message);
        return [];
      }

      const markerMap = await ProfileService.getPublicProfilesMap(
        (data || []).map((row: any) => row.marked_by)
      );
      return (data || []).map((row: any) => ({
        ...row,
        marked_by_profile: row.marked_by ? markerMap[row.marked_by] || null : null,
      })) as ActivityAbsenceRow[];
    } catch (err: any) {
      console.warn('[ReputationService] getAbsencesForActivity caught:', err?.message);
      return [];
    }
  }

  /**
   * Fetch single absence with details
   */
  static async getAbsenceDetail(absenceId: string): Promise<ActivityAbsenceRow | null> {
    try {
      const { data, error } = await supabase
        .from('activity_absences')
        .select(`
          *,
          activity:activities(id, title, scheduled_at, location_name)
        `)
        .eq('id', absenceId)
        .maybeSingle();

      if (error || !data) {
        return null;
      }

      const markerMap = data.marked_by
        ? await ProfileService.getPublicProfilesMap([data.marked_by])
        : {};
      return {
        ...data,
        marked_by_profile: data.marked_by ? markerMap[data.marked_by] || null : null,
      } as ActivityAbsenceRow;
    } catch (err: any) {
      console.warn('[ReputationService] getAbsenceDetail caught:', err?.message);
      return null;
    }
  }

  /**
   * Submit dispute for an absence
   */
  static async submitDispute(
    absenceId: string,
    reason: string,
    evidenceText?: string,
    evidenceUrl?: string
  ): Promise<{ success: boolean; dispute_id: string }> {
    const { data, error } = await supabase.rpc('submit_absence_dispute', {
      p_absence_id: absenceId,
      p_reason: reason,
      p_evidence_text: evidenceText || null,
      p_evidence_url: evidenceUrl || null,
    });

    if (error) {
      console.warn('[ReputationService] submitDispute error:', error.message);
      throw new Error(error.message);
    }

    return data;
  }

  /**
   * Fetch active dispute for an absence if any
   */
  static async getDisputeForAbsence(absenceId: string): Promise<AbsenceDisputeRow | null> {
    try {
      const { data, error } = await supabase
        .from('absence_disputes')
        .select('*')
        .eq('absence_id', absenceId)
        .maybeSingle();

      if (error || !data) {
        return null;
      }

      return data as AbsenceDisputeRow;
    } catch (err: any) {
      console.warn('[ReputationService] getDisputeForAbsence caught:', err?.message);
      return null;
    }
  }

  /**
   * Moderator or Organizer resolves absence dispute
   */
  static async resolveDispute(
    disputeId: string,
    decision: 'overturned' | 'upheld',
    notes?: string
  ): Promise<{ success: boolean; decision: string }> {
    const { data, error } = await supabase.rpc('resolve_absence_dispute', {
      p_dispute_id: disputeId,
      p_decision: decision,
      p_notes: notes || null,
    });

    if (error) {
      console.warn('[ReputationService] resolveDispute error:', error.message);
      throw new Error(error.message);
    }

    return data;
  }

  /**
   * Report organizer delivery issues (venue, time, facilities, no-show)
   */
  static async reportOrganizer(
    activityId: string,
    reason: OrganizerReportReason,
    details: string,
    evidenceUrl?: string
  ): Promise<{ success: boolean; report_id: string }> {
    const { data, error } = await supabase.rpc('report_organizer_issue', {
      p_activity_id: activityId,
      p_reason: reason,
      p_details: details,
      p_evidence_url: evidenceUrl || null,
    });

    if (error) {
      console.warn('[ReputationService] reportOrganizer error:', error.message);
      throw new Error(error.message);
    }

    return data;
  }

  /**
   * Resolve organizer report (Moderator review)
   */
  static async resolveOrganizerReport(
    reportId: string,
    decision: 'upheld' | 'dismissed',
    penaltyPoints = 10,
    notes?: string
  ): Promise<{ success: boolean; decision: string }> {
    const { data, error } = await supabase.rpc('resolve_organizer_report', {
      p_report_id: reportId,
      p_decision: decision,
      p_penalty_points: penaltyPoints,
      p_notes: notes || null,
    });

    if (error) {
      console.warn('[ReputationService] resolveOrganizerReport error:', error.message);
      throw new Error(error.message);
    }

    return data;
  }
}
