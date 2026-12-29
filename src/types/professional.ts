// src/types/professional.ts
// Professional Mode, Organizations, Application Form Builder, and Exports

export type OrgRole = 'owner' | 'admin' | 'event_manager' | 'reviewer';

export interface OrgPermissions {
  edit_org_details: boolean;
  invite_remove_members: boolean;
  create_edit_events: boolean;
  manage_applications: boolean;
  view_applicant_pii: boolean;
  export_applicant_data: boolean;
  manage_attendance: boolean;
  handle_reputation_disputes: boolean;
}

export type OrgVerificationStatus = 'unverified' | 'verification_pending' | 'verified';

export interface OrganizationRow {
  id: string;
  name: string;
  slug?: string | null;
  description?: string | null;
  logo_url?: string | null;
  cover_url?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  website_url?: string | null;
  location?: string | null;
  verification_status: OrgVerificationStatus;
  verified_at?: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface OrganizationMemberRow {
  id: string;
  organization_id: string;
  user_id: string;
  role: OrgRole;
  permissions: OrgPermissions;
  invited_by?: string | null;
  created_at: string;
  profile?: {
    id: string;
    first_name: string;
    avatar_url?: string | null;
    username?: string | null;
  };
  organization?: OrganizationRow;
}

export interface ProfessionalProfileRow {
  user_id: string;
  is_enabled: boolean;
  headline?: string | null;
  business_name?: string | null;
  bio?: string | null;
  website_url?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  experience_years?: number | null;
  created_at: string;
  updated_at: string;
}

export type FormFieldType =
  | 'short_text'
  | 'long_text'
  | 'email'
  | 'phone'
  | 'single_choice'
  | 'multiple_choice'
  | 'yes_no'
  | 'number'
  | 'url';

export interface FormQuestion {
  id: string;
  form_id: string;
  label: string;
  helper_text?: string | null;
  field_type: FormFieldType;
  is_required: boolean;
  options: string[];
  sort_order: number;
  validation_rules?: Record<string, any>;
  created_at: string;
}

export interface EventApplicationForm {
  id: string;
  activity_id: string;
  version: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  questions?: FormQuestion[];
}

export type ApplicationStatus =
  | 'submitted'
  | 'under_review'
  | 'accepted'
  | 'rejected'
  | 'waitlisted'
  | 'withdrawn';

export interface EventApplicationRow {
  id: string;
  activity_id: string;
  applicant_id: string;
  form_id?: string | null;
  form_version: number;
  status: ApplicationStatus;
  answers: Record<string, any>;
  reviewed_by?: string | null;
  reviewer_notes?: string | null;
  submitted_at: string;
  reviewed_at?: string | null;
  created_at: string;
  updated_at: string;
  applicant?: {
    id: string;
    first_name: string;
    avatar_url?: string | null;
    username?: string | null;
    college?: string | null;
    occupation?: string | null;
  };
  activity?: {
    id: string;
    title: string;
    scheduled_at: string;
    location_name?: string;
    max_participants?: number | null;
  };
}

export interface ApplicationStatusHistoryRow {
  id: string;
  application_id: string;
  from_status?: string | null;
  to_status: ApplicationStatus;
  changed_by?: string | null;
  reason?: string | null;
  created_at: string;
}

export interface ApplicantExportLog {
  id: string;
  activity_id: string;
  exported_by: string;
  export_format: 'csv' | 'txt';
  filter_status?: string | null;
  record_count: number;
  created_at: string;
}

export interface ProfessionalDashboardStats {
  upcomingEventsCount: number;
  draftEventsCount: number;
  totalRegistrationsCount: number;
  pendingReviewCount: number;
  acceptedCount: number;
  waitlistedCount: number;
  reputationScore: number;
}
