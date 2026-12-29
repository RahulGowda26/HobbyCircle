// src/services/professional.service.ts
// Professional Mode, Organizations, Application Forms, Capacity, and CSV/TXT Exports

import { supabase } from '../lib/supabase';
import { ProfileService } from './profile.service';
import type {
  ProfessionalProfileRow,
  OrganizationRow,
  OrganizationMemberRow,
  OrgRole,
  OrgPermissions,
  EventApplicationForm,
  FormQuestion,
  EventApplicationRow,
  ApplicationStatus,
  ApplicationStatusHistoryRow,
  ProfessionalDashboardStats,
} from '../types/professional';
import type { ActivityRow } from '../types/database';
import { SyncService } from './sync.service';

export class ProfessionalService {
  // ── 1. Professional Mode Profile ──────────────────────────────────────────

  static async getProfessionalProfile(userId: string): Promise<ProfessionalProfileRow | null> {
    try {
      const { data, error } = await supabase
        .from('professional_profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error || !data) return null;
      return data as ProfessionalProfileRow;
    } catch {
      return null;
    }
  }

  static async updateProfessionalProfile(
    userId: string,
    payload: Partial<ProfessionalProfileRow>
  ): Promise<ProfessionalProfileRow> {
    const { data, error } = await supabase
      .from('professional_profiles')
      .upsert({
        user_id: userId,
        ...payload,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      console.warn('[ProfessionalService] updateProfessionalProfile error:', error.message);
      throw new Error(error.message);
    }

    SyncService.emit('profile_updated');
    return data as ProfessionalProfileRow;
  }

  // ── 2. Organizations & Memberships ────────────────────────────────────────

  static async getMyOrganizations(userId: string): Promise<OrganizationMemberRow[]> {
    try {
      const { data, error } = await supabase
        .from('organization_members')
        .select(`
          *,
          organization:organizations(*)
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: true });

      if (error) {
        console.warn('[ProfessionalService] getMyOrganizations error:', error.message);
        return [];
      }

      return (data || []) as OrganizationMemberRow[];
    } catch (err: any) {
      console.warn('[ProfessionalService] getMyOrganizations caught:', err?.message);
      return [];
    }
  }

  static async getOrganization(orgId: string): Promise<OrganizationRow | null> {
    try {
      const { data, error } = await supabase
        .from('organizations')
        .select('*')
        .eq('id', orgId)
        .maybeSingle();

      if (error || !data) return null;
      return data as OrganizationRow;
    } catch {
      return null;
    }
  }

  static async createOrganization(
    userId: string,
    name: string,
    description?: string,
    logoUrl?: string,
    location?: string,
    contactEmail?: string,
    contactPhone?: string
  ): Promise<OrganizationRow> {
    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '') + `-${Date.now().toString(36).slice(-4)}`;

    const { data: orgData, error: orgError } = await supabase
      .from('organizations')
      .insert({
        name,
        slug,
        description: description || null,
        logo_url: logoUrl || null,
        location: location || null,
        contact_email: contactEmail || null,
        contact_phone: contactPhone || null,
        created_by: userId,
        verification_status: 'unverified',
      })
      .select()
      .single();

    if (orgError) {
      console.warn('[ProfessionalService] createOrganization error:', orgError.message);
      throw new Error(orgError.message);
    }

    // Auto-add creator as Owner with full permissions
    await supabase.from('organization_members').insert({
      organization_id: orgData.id,
      user_id: userId,
      role: 'owner',
      permissions: {
        edit_org_details: true,
        invite_remove_members: true,
        create_edit_events: true,
        manage_applications: true,
        view_applicant_pii: true,
        export_applicant_data: true,
        manage_attendance: true,
        handle_reputation_disputes: true,
      },
    });

    SyncService.emit('profile_updated');
    return orgData as OrganizationRow;
  }

  static async updateOrganization(
    orgId: string,
    payload: Partial<OrganizationRow>
  ): Promise<OrganizationRow> {
    const { data, error } = await supabase
      .from('organizations')
      .update({
        ...payload,
        updated_at: new Date().toISOString(),
      })
      .eq('id', orgId)
      .select()
      .single();

    if (error) {
      console.warn('[ProfessionalService] updateOrganization error:', error.message);
      throw new Error(error.message);
    }

    return data as OrganizationRow;
  }

  static async getOrgMembers(orgId: string): Promise<OrganizationMemberRow[]> {
    try {
      const { data, error } = await supabase
        .from('organization_members')
        .select('*')
        .eq('organization_id', orgId)
        .order('created_at', { ascending: true });

      if (error) return [];
      const profileMap = await ProfileService.getPublicProfilesMap(
        (data || []).map((m: any) => m.user_id)
      );
      return (data || []).map((m: any) => ({
        ...m,
        profile: profileMap[m.user_id] || null,
      })) as OrganizationMemberRow[];
    } catch {
      return [];
    }
  }

  static async inviteOrgMember(
    orgId: string,
    memberUserId: string,
    role: OrgRole = 'reviewer',
    permissions?: Partial<OrgPermissions>
  ): Promise<void> {
    const defaultPermissions: OrgPermissions = {
      edit_org_details: role === 'owner' || role === 'admin',
      invite_remove_members: role === 'owner' || role === 'admin',
      create_edit_events: role !== 'reviewer',
      manage_applications: true,
      view_applicant_pii: role === 'owner' || role === 'admin',
      export_applicant_data: role === 'owner' || role === 'admin',
      manage_attendance: true,
      handle_reputation_disputes: role === 'owner',
    };

    const finalPermissions = { ...defaultPermissions, ...permissions };

    const { error } = await supabase.from('organization_members').insert({
      organization_id: orgId,
      user_id: memberUserId,
      role,
      permissions: finalPermissions,
    });

    if (error) {
      console.warn('[ProfessionalService] inviteOrgMember error:', error.message);
      throw new Error(error.message);
    }
  }

  static async removeOrgMember(orgId: string, memberUserId: string): Promise<void> {
    const { error } = await supabase
      .from('organization_members')
      .delete()
      .eq('organization_id', orgId)
      .eq('user_id', memberUserId);

    if (error) {
      console.warn('[ProfessionalService] removeOrgMember error:', error.message);
      throw new Error(error.message);
    }
  }

  // ── 3. Professional Events & Dashboard Stats ──────────────────────────────

  static async getProfessionalEvents(
    userId: string,
    orgId?: string | null
  ): Promise<ActivityRow[]> {
    try {
      let query = supabase.from('activities').select('*');

      if (orgId) {
        query = query.eq('organization_id', orgId);
      } else {
        query = query.eq('creator_id', userId).eq('is_professional', true);
      }

      const { data, error } = await query.order('scheduled_at', { ascending: false });

      if (error) {
        console.warn('[ProfessionalService] getProfessionalEvents error:', error.message);
        return [];
      }

      return (data || []) as ActivityRow[];
    } catch {
      return [];
    }
  }

  static async getProfessionalDashboardStats(
    userId: string,
    orgId?: string | null
  ): Promise<ProfessionalDashboardStats> {
    try {
      const events = await this.getProfessionalEvents(userId, orgId);
      const eventIds = events.map((e) => e.id);

      const now = new Date().toISOString();
      const upcoming = events.filter((e) => e.end_at > now && e.status !== 'cancelled').length;
      const drafts = events.filter((e) => (e as any).approval_status === 'pending_approval').length;

      let totalRegistrations = 0;
      let pendingReview = 0;
      let accepted = 0;
      let waitlisted = 0;

      if (eventIds.length > 0) {
        const { data: apps } = await supabase
          .from('event_applications')
          .select('id, status')
          .in('activity_id', eventIds);

        if (apps) {
          totalRegistrations = apps.length;
          pendingReview = apps.filter((a) => a.status === 'submitted' || a.status === 'under_review').length;
          accepted = apps.filter((a) => a.status === 'accepted').length;
          waitlisted = apps.filter((a) => a.status === 'waitlisted').length;
        }
      }

      // Fetch score
      let reputationScore = 100;
      const entityType = orgId ? 'organization' : 'organizer';
      const entityId = orgId || userId;
      const { data: rep } = await supabase
        .from('reputation_scores')
        .select('score')
        .eq('entity_type', entityType)
        .eq('entity_id', entityId)
        .maybeSingle();

      if (rep) {
        reputationScore = rep.score;
      }

      return {
        upcomingEventsCount: upcoming,
        draftEventsCount: drafts,
        totalRegistrationsCount: totalRegistrations,
        pendingReviewCount: pendingReview,
        acceptedCount: accepted,
        waitlistedCount: waitlisted,
        reputationScore,
      };
    } catch (err: any) {
      console.warn('[ProfessionalService] getProfessionalDashboardStats caught:', err?.message);
      return {
        upcomingEventsCount: 0,
        draftEventsCount: 0,
        totalRegistrationsCount: 0,
        pendingReviewCount: 0,
        acceptedCount: 0,
        waitlistedCount: 0,
        reputationScore: 100,
      };
    }
  }

  // ── 4. Application Forms & Question Builder ───────────────────────────────

  static async getApplicationForm(activityId: string): Promise<EventApplicationForm | null> {
    try {
      const { data: form, error: formError } = await supabase
        .from('event_application_forms')
        .select('*')
        .eq('activity_id', activityId)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (formError || !form) return null;

      const { data: questions } = await supabase
        .from('event_form_questions')
        .select('*')
        .eq('form_id', form.id)
        .order('sort_order', { ascending: true });

      return {
        ...form,
        questions: (questions || []) as FormQuestion[],
      };
    } catch {
      return null;
    }
  }

  static async saveApplicationForm(
    activityId: string,
    questions: Array<Omit<FormQuestion, 'id' | 'form_id' | 'created_at'>>
  ): Promise<EventApplicationForm> {
    // Check existing form
    const existing = await this.getApplicationForm(activityId);
    const newVersion = (existing?.version || 0) + 1;

    // Create form version
    const { data: form, error: formErr } = await supabase
      .from('event_application_forms')
      .insert({
        activity_id: activityId,
        version: newVersion,
        is_published: true,
      })
      .select()
      .single();

    if (formErr) {
      console.warn('[ProfessionalService] saveApplicationForm error:', formErr.message);
      throw new Error(formErr.message);
    }

    // Insert questions
    if (questions.length > 0) {
      const questionInserts = questions.map((q, idx) => ({
        form_id: form.id,
        label: q.label,
        helper_text: q.helper_text || null,
        field_type: q.field_type,
        is_required: Boolean(q.is_required),
        options: q.options || [],
        sort_order: q.sort_order ?? idx,
        validation_rules: q.validation_rules || {},
      }));

      const { error: qErr } = await supabase
        .from('event_form_questions')
        .insert(questionInserts);

      if (qErr) {
        console.warn('[ProfessionalService] saveApplicationForm questions error:', qErr.message);
      }
    }

    return this.getApplicationForm(activityId) as Promise<EventApplicationForm>;
  }

  // ── 5. Applications & Status Management ───────────────────────────────────

  static async submitApplication(
    activityId: string,
    answers: Record<string, any>
  ): Promise<{ success: boolean; application_id: string; status: string }> {
    const { data, error } = await supabase.rpc('submit_event_application', {
      p_activity_id: activityId,
      p_answers: answers,
    });

    if (error) {
      console.warn('[ProfessionalService] submitApplication error:', error.message);
      throw new Error(error.message);
    }

    SyncService.emitActivitiesChanged({ action: 'applied', activityId });
    return data;
  }

  static async getMyApplication(
    activityId: string,
    userId: string
  ): Promise<EventApplicationRow | null> {
    try {
      const { data, error } = await supabase
        .from('event_applications')
        .select('*')
        .eq('activity_id', activityId)
        .eq('applicant_id', userId)
        .maybeSingle();

      if (error || !data) return null;
      return data as EventApplicationRow;
    } catch {
      return null;
    }
  }

  static async getActivityApplications(
    activityId: string,
    filterStatus?: ApplicationStatus
  ): Promise<EventApplicationRow[]> {
    try {
      const { data, error } = await supabase.rpc('get_activity_applications_for_organizer', {
        p_activity_id: activityId,
        p_filter_status: filterStatus || null,
      });

      if (error) {
        console.warn('[ProfessionalService] getActivityApplications error:', error.message);
        return [];
      }

      return (data || []) as EventApplicationRow[];
    } catch {
      return [];
    }
  }

  static async getApplicationDetail(applicationId: string): Promise<EventApplicationRow | null> {
    try {
      const { data, error } = await supabase.rpc('get_application_detail', {
        p_application_id: applicationId,
      });

      if (error || !data) return null;
      return data as EventApplicationRow;
    } catch {
      return null;
    }
  }

  static async updateApplicationStatus(
    applicationId: string,
    status: ApplicationStatus,
    notes?: string
  ): Promise<{ success: boolean; old_status: string; new_status: string }> {
    const { data, error } = await supabase.rpc('update_application_status', {
      p_application_id: applicationId,
      p_new_status: status,
      p_notes: notes || null,
    });

    if (error) {
      console.warn('[ProfessionalService] updateApplicationStatus error:', error.message);
      throw new Error(error.message);
    }

    SyncService.emitActivitiesChanged({ action: 'application_status_changed', id: applicationId });
    return data;
  }

  static async getApplicationStatusHistory(
    applicationId: string
  ): Promise<ApplicationStatusHistoryRow[]> {
    try {
      const { data, error } = await supabase
        .from('application_status_history')
        .select('*')
        .eq('application_id', applicationId)
        .order('created_at', { ascending: true });

      if (error) return [];
      return (data || []) as ApplicationStatusHistoryRow[];
    } catch {
      return [];
    }
  }

  // ── 6. Applicant Exports (TXT & CSV with Formula Injection Neutralization) ─

  /**
   * Neutralize spreadsheet formula injection for dangerous characters: =, +, -, @
   */
  static sanitizeForCSV(value: any): string {
    if (value === null || value === undefined) return '';
    let str = String(value);

    // If starts with dangerous spreadsheet formula triggers, prefix with single quote
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }

    // Escape quotes and wrap in quotes if contains comma, quote, or newline
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  /**
   * Generate CSV and TXT report from authorized applicants data
   */
  static async exportApplicants(
    activityId: string,
    format: 'csv' | 'txt',
    filterStatus?: ApplicationStatus
  ): Promise<{ content: string; filename: string; count: number }> {
    // Verify export authorization BEFORE querying applicant PII or building export output
    const { error: authCheckErr } = await supabase.rpc('log_applicant_export', {
      p_activity_id: activityId,
      p_format: format,
      p_filter_status: filterStatus || null,
      p_count: 0,
    });

    if (authCheckErr) {
      if (__DEV__) console.warn('[ProfessionalService] exportApplicants authorization error:', authCheckErr.message);
      throw new Error('Not authorized to export applicants for this event.');
    }

    const applications = await this.getActivityApplications(activityId, filterStatus);
    const form = await this.getApplicationForm(activityId);
    const questions = form?.questions || [];

    const activityTitle = applications[0]?.activity?.title || 'event';
    const dateStr = new Date().toISOString().slice(0, 10);
    const safeTitle = activityTitle.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30);
    const filename = `${safeTitle}_applicants_${dateStr}.${format}`;

    let content = '';

    if (format === 'csv') {
      // Header row
      const headers = [
        'Application ID',
        'Applicant Name',
        'Username',
        'Status',
        'Submitted At',
        'Reviewed At',
        'Notes',
        ...questions.map((q) => q.label),
      ];

      const csvRows = [headers.map(this.sanitizeForCSV).join(',')];

      for (const app of applications) {
        const answers = app.answers || {};
        const row = [
          this.sanitizeForCSV(app.id),
          this.sanitizeForCSV(app.applicant?.first_name || 'Anonymous'),
          this.sanitizeForCSV(app.applicant?.username ? `@${app.applicant.username}` : ''),
          this.sanitizeForCSV(app.status),
          this.sanitizeForCSV(app.submitted_at),
          this.sanitizeForCSV(app.reviewed_at || ''),
          this.sanitizeForCSV(app.reviewer_notes || ''),
          ...questions.map((q) => {
            const val = answers[q.id];
            if (Array.isArray(val)) return this.sanitizeForCSV(val.join('; '));
            return this.sanitizeForCSV(val ?? '');
          }),
        ];
        csvRows.push(row.join(','));
      }
      content = csvRows.join('\r\n');
    } else {
      // TXT format
      const lines: string[] = [];
      lines.push('================================================================');
      lines.push(`HOBBYCIRCLE APPLICANTS REPORT`);
      lines.push(`Event: ${activityTitle}`);
      lines.push(`Exported At: ${new Date().toUTCString()}`);
      lines.push(`Total Records: ${applications.length}`);
      if (filterStatus) lines.push(`Filter Status: ${filterStatus}`);
      lines.push('================================================================\n');

      applications.forEach((app, idx) => {
        lines.push(`[#${idx + 1}] Application ID: ${app.id}`);
        lines.push(`Applicant: ${app.applicant?.first_name || 'Anonymous'} (${app.applicant?.username ? '@' + app.applicant.username : 'no handle'})`);
        lines.push(`Status: ${app.status.toUpperCase()}`);
        lines.push(`Submitted: ${app.submitted_at}`);
        if (app.reviewer_notes) lines.push(`Reviewer Notes: ${app.reviewer_notes}`);
        lines.push(`Answers:`);

        const answers = app.answers || {};
        if (questions.length === 0) {
          lines.push(`  (No custom questions configured)`);
        } else {
          questions.forEach((q) => {
            const raw = answers[q.id];
            const display = Array.isArray(raw) ? raw.join(', ') : raw ?? 'None provided';
            lines.push(`  • ${q.label}: ${display}`);
          });
        }
        lines.push('----------------------------------------------------------------\n');
      });

      content = lines.join('\n');
    }

    // Audit final exported record count
    await supabase.rpc('log_applicant_export', {
      p_activity_id: activityId,
      p_format: format,
      p_filter_status: filterStatus || null,
      p_count: applications.length,
    });

    return { content, filename, count: applications.length };
  }
}
