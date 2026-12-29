import type { ProfileRow, HobbyRow, ActivityWithDetails } from './database';
import type { RewardPartner } from './rewards';

export type CommunityType = 'hobby' | 'location' | 'hobby_location' | 'custom';
export type CommunityVisibility = 'public' | 'private' | 'hidden' | 'invite_only';
export type CommunityJoinRule = 'anyone_can_join' | 'request_to_join';
export type CommunityRole = 'owner' | 'admin' | 'moderator' | 'member';
export type CommunityInvitePermission = 'owner_only' | 'owner_and_admins' | 'all_members';
export type CommunityActivityPermission = 'owner_only' | 'owner_and_admins' | 'all_members';

export type CommunityCategory =
  | 'hobbies_interests'
  | 'sports_fitness'
  | 'college_university'
  | 'organisations_clubs'
  | 'learning_education'
  | 'professional_career'
  | 'local_neighbourhood'
  | 'social_lifestyle'
  | 'travel_exploration'
  | 'custom';

export type CommunityReach =
  | 'global'
  | 'country'
  | 'state_region'
  | 'city'
  | 'neighbourhood'
  | 'campus'
  | 'online'
  | 'location_independent';

export type CommunityMembershipMode = 'direct_join' | 'request_to_join' | 'invite_only';

export type CommunityVerificationStatus =
  | 'not_submitted'
  | 'under_review'
  | 'verified'
  | 'rejected';

export type ApplicationQuestionType =
  | 'short_text'
  | 'long_text'
  | 'single_choice'
  | 'multiple_choice'
  | 'yes_no';

export interface ApplicationQuestion {
  id: string;
  question: string;
  type: ApplicationQuestionType;
  required: boolean;
  options?: string[];
}

export interface CommunityRule {
  id: string;
  title: string;
  description: string;
}

export interface CommunityExternalLink {
  platform: string;
  url: string;
}

export interface CommunityFeatures {
  feed: boolean;
  discussions: boolean;
  polls: boolean;
  announcements: boolean;
  events: boolean;
  activities: boolean;
  members: boolean;
}

export interface CommunityVisibilitySettings {
  show_member_count: boolean;
  show_upcoming_events: boolean;
  show_announcements: boolean;
  allow_recommendations: boolean;
  enable_invite_links: boolean;
}

export interface CommunityRolePermissions {
  admin: Record<string, boolean>;
  moderator: Record<string, boolean>;
}

export type DiscussionType = 'post' | 'question' | 'poll' | 'recommendation' | 'announcement';
export type JoinRequestStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled';
export type InviteStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';
export type ReportTargetType = 'community' | 'discussion' | 'reply' | 'member';
export type ReportStatus = 'pending' | 'reviewed' | 'actioned' | 'dismissed';

// ---------------------------------------------------------------------------
// Core Community Entity
// ---------------------------------------------------------------------------

export interface CommunityRow {
  id: string;
  name: string;
  handle?: string | null;
  description: string | null;
  tagline?: string | null;
  welcome_message?: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  community_type: CommunityType;
  category?: CommunityCategory;
  hobby_id: string | null;
  tags?: string[];
  external_links?: CommunityExternalLink[];
  reach?: CommunityReach;
  location_name: string | null;
  latitude: number | null;
  longitude: number | null;
  city: string | null;
  campus_name?: string | null;
  owner_id: string;
  visibility: CommunityVisibility;
  visibility_settings?: CommunityVisibilitySettings;
  membership_mode?: CommunityMembershipMode;
  join_rule: CommunityJoinRule;
  member_limit: number | null;
  min_members_target?: number | null;
  is_application_form_enabled?: boolean;
  application_questions?: ApplicationQuestion[];
  features_enabled?: CommunityFeatures;
  role_permissions?: CommunityRolePermissions;
  rules?: CommunityRule[];
  accent_color?: string;
  verification_status?: CommunityVerificationStatus;
  verification_details?: Record<string, any>;
  invite_permission: CommunityInvitePermission;
  activity_creation_permission: CommunityActivityPermission;
  admin_activities_require_approval: boolean;
  is_verified: boolean;
  meeting_schedule?: string | null;
  skill_range?: string | null;
  community_style?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CommunityInsert {
  name: string;
  handle?: string | null;
  description?: string | null;
  tagline?: string | null;
  welcome_message?: string | null;
  avatar_url?: string | null;
  cover_url?: string | null;
  community_type: CommunityType;
  category?: CommunityCategory;
  hobby_id?: string | null;
  tags?: string[];
  external_links?: CommunityExternalLink[];
  reach?: CommunityReach;
  location_name?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  city?: string | null;
  campus_name?: string | null;
  visibility?: CommunityVisibility;
  visibility_settings?: CommunityVisibilitySettings;
  membership_mode?: CommunityMembershipMode;
  join_rule?: CommunityJoinRule;
  member_limit?: number | null;
  min_members_target?: number | null;
  is_application_form_enabled?: boolean;
  application_questions?: ApplicationQuestion[];
  features_enabled?: CommunityFeatures;
  role_permissions?: CommunityRolePermissions;
  rules?: CommunityRule[];
  accent_color?: string;
  verification_status?: CommunityVerificationStatus;
  verification_details?: Record<string, any>;
  invite_permission?: CommunityInvitePermission;
  activity_creation_permission?: CommunityActivityPermission;
  admin_activities_require_approval?: boolean;
  meeting_schedule?: string | null;
  skill_range?: string | null;
  community_style?: string | null;
}

export interface CommunityUpdate {
  name?: string;
  handle?: string | null;
  description?: string | null;
  tagline?: string | null;
  welcome_message?: string | null;
  avatar_url?: string | null;
  cover_url?: string | null;
  category?: CommunityCategory;
  hobby_id?: string | null;
  tags?: string[];
  external_links?: CommunityExternalLink[];
  reach?: CommunityReach;
  location_name?: string | null;
  city?: string | null;
  campus_name?: string | null;
  visibility?: CommunityVisibility;
  visibility_settings?: CommunityVisibilitySettings;
  membership_mode?: CommunityMembershipMode;
  join_rule?: CommunityJoinRule;
  member_limit?: number | null;
  min_members_target?: number | null;
  is_application_form_enabled?: boolean;
  application_questions?: ApplicationQuestion[];
  features_enabled?: CommunityFeatures;
  role_permissions?: CommunityRolePermissions;
  rules?: CommunityRule[];
  accent_color?: string;
  verification_status?: CommunityVerificationStatus;
  verification_details?: Record<string, any>;
  invite_permission?: CommunityInvitePermission;
  activity_creation_permission?: CommunityActivityPermission;
  admin_activities_require_approval?: boolean;
  meeting_schedule?: string | null;
  skill_range?: string | null;
  community_style?: string | null;
}

export interface CommunityWithDetails extends CommunityRow {
  owner: ProfileRow;
  hobby?: HobbyRow | null;
  member_count: number;
  user_role: CommunityRole | null;
  user_membership_status: 'joined' | 'requested' | 'rejected' | 'invited' | null;
  is_capacity_locked?: boolean;
  has_active_status?: boolean;
  distance_km?: number | null;
  member_avatars?: { userId: string; avatarUrl: string | null; firstName: string }[];
  avatar_badge?: string;
}

// ---------------------------------------------------------------------------
// Members & Roles
// ---------------------------------------------------------------------------

export interface CommunityMemberRow {
  id: string;
  community_id: string;
  user_id: string;
  role: CommunityRole;
  joined_at: string;
}

export interface CommunityMemberWithProfile extends CommunityMemberRow {
  profile: ProfileRow;
}

// ---------------------------------------------------------------------------
// Join Requests & Invites
// ---------------------------------------------------------------------------

export interface CommunityJoinRequestRow {
  id: string;
  community_id: string;
  user_id: string;
  status: JoinRequestStatus;
  note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface CommunityJoinRequestWithProfile extends CommunityJoinRequestRow {
  profile: ProfileRow;
}

export interface CommunityInviteRow {
  id: string;
  community_id: string;
  inviter_id: string;
  invitee_id: string;
  status: InviteStatus;
  created_at: string;
}

export interface CommunityInviteWithProfiles extends CommunityInviteRow {
  inviter: ProfileRow;
  invitee: ProfileRow;
  community: CommunityRow;
}

// ---------------------------------------------------------------------------
// Community Messages (Permanent Group Chat)
// ---------------------------------------------------------------------------

export interface CommunitySenderProfile {
  id: string;
  first_name: string;
  avatar_url: string | null;
}

export interface CommunityMessageRow {
  id: string;
  community_id: string;
  sender_id: string;
  content: string;
  message_type: 'text' | 'image';
  media_path?: string | null;
  created_at: string;
}

export interface CommunityMessageWithSender extends CommunityMessageRow {
  sender?: CommunitySenderProfile | null;
}

// ---------------------------------------------------------------------------
// Discussions, Replies & Polls
// ---------------------------------------------------------------------------

export interface CommunityDiscussionRow {
  id: string;
  community_id: string;
  author_id: string;
  type: DiscussionType;
  title: string;
  content: string;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
}

export interface CommunityPollOptionRow {
  id: string;
  discussion_id: string;
  option_text: string;
  sort_order: number;
}

export interface CommunityPollVoteRow {
  id: string;
  discussion_id: string;
  poll_option_id: string;
  user_id: string;
  created_at: string;
}

export interface PollOptionWithStats extends CommunityPollOptionRow {
  vote_count: number;
  percentage: number;
  has_voted: boolean;
}

export interface CommunityDiscussionWithAuthor extends CommunityDiscussionRow {
  author: ProfileRow;
  reply_count: number;
  poll_options?: PollOptionWithStats[];
  user_voted_option_id?: string | null;
}

export interface CommunityDiscussionReplyRow {
  id: string;
  discussion_id: string;
  author_id: string;
  content: string;
  created_at: string;
}

export interface CommunityDiscussionReplyWithAuthor extends CommunityDiscussionReplyRow {
  author: ProfileRow;
}

// ---------------------------------------------------------------------------
// Contextual Places (Turf Connections)
// ---------------------------------------------------------------------------

export interface CommunityPlaceRow {
  id: string;
  community_id: string;
  venue_id: string;
  notes: string | null;
  added_by: string;
  created_at: string;
}

export interface CommunityPlaceWithVenue extends CommunityPlaceRow {
  venue: RewardPartner;
}

// ---------------------------------------------------------------------------
// Moderation Reports
// ---------------------------------------------------------------------------

export interface CommunityReportRow {
  id: string;
  reporter_id: string;
  community_id: string;
  target_type: ReportTargetType;
  target_id: string;
  reason: string;
  details?: string | null;
  status: ReportStatus;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Payloads
// ---------------------------------------------------------------------------

export interface CreateCommunityPayload {
  name: string;
  handle?: string;
  description: string;
  tagline?: string | null;
  welcome_message?: string | null;
  avatar_url?: string | null;
  cover_url?: string | null;
  community_type: CommunityType;
  category?: CommunityCategory;
  hobby_id?: string | null;
  tags?: string[];
  external_links?: CommunityExternalLink[];
  reach?: CommunityReach;
  location_name?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  campus_name?: string | null;
  visibility?: CommunityVisibility;
  visibility_settings?: CommunityVisibilitySettings;
  membership_mode?: CommunityMembershipMode;
  join_rule?: CommunityJoinRule;
  member_limit?: number | null;
  min_members_target?: number | null;
  is_application_form_enabled?: boolean;
  application_questions?: ApplicationQuestion[];
  features_enabled?: CommunityFeatures;
  role_permissions?: CommunityRolePermissions;
  rules?: CommunityRule[];
  accent_color?: string;
  verification_status?: CommunityVerificationStatus;
  verification_details?: Record<string, any>;
  invite_permission?: CommunityInvitePermission;
  activity_creation_permission?: CommunityActivityPermission;
  admin_activities_require_approval?: boolean;
}

export interface CreateDiscussionPayload {
  community_id: string;
  type: DiscussionType;
  title: string;
  content: string;
  poll_options?: string[]; // Required if type === 'poll' (2 to 6 options)
}

// ---------------------------------------------------------------------------
// Dynamic "From Your Communities" Section Types
// ---------------------------------------------------------------------------

export type CommunityFeedItem =
  | {
      type: 'activity';
      id: string;
      activity: ActivityWithDetails;
      community: CommunityWithDetails;
    }
  | {
      type: 'discussion';
      id: string;
      discussion: CommunityDiscussionWithAuthor;
      community: CommunityWithDetails;
      replyCount?: number;
    }
  | {
      type: 'message';
      id: string;
      message: CommunityMessageWithSender;
      community: CommunityWithDetails;
    };

export interface CommunityFeedData {
  joinedCommunities: CommunityWithDetails[];
  priority: 1 | 2 | 3 | 0; // 1 = activities, 2 = updates, 3 = quiet (has joined communities), 0 = no joined communities
  items: CommunityFeedItem[];
}

