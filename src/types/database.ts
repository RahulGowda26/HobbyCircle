// Database schema types for Supabase public tables

import type { MediaAttachment } from './media';

export type SkillLevel = 'new_to_it' | 'beginner' | 'intermediate' | 'advanced' | 'expert';

export type Playstyle = 'casual' | 'competitive' | 'social' | 'skill_focused' | 'beginner_friendly';

export type TimePeriod = 'morning' | 'afternoon' | 'evening';

// Progressive onboarding flow steps
export type OnboardingStep =
  | 'welcome'
  | 'about'
  | 'profile'
  | 'hobbies'
  | 'skills'
  | 'preferences'
  | 'vibe'
  | 'when_where'
  | 'availability'
  | 'location'
  | 'intent'
  | 'review'
  | 'summary'
  | 'completed';

export interface ProfileRow {
  id: string; // matches auth.users.id
  first_name: string;
  last_name?: string | null;
  username?: string | null;
  /** Private fields are present only when reading the caller's own profile. */
  date_of_birth?: string; // YYYY-MM-DD; never included by public_profiles
  onboarding_completed?: boolean;
  onboarding_step?: string;
  discovery_radius_km?: number;
  /** Public profile projection derives age without exposing date_of_birth. */
  age?: number | null;
  avatar_url: string | null;
  bio: string | null;
  college?: string | null;
  branch?: string | null;
  year?: string | null;
  occupation?: string | null;
  languages?: string | null;
  city?: string | null;
  location?: string | null;
  gender?: string | null;
  category?: string | null;
  phone_number?: string | null;
  cover_image_url?: string | null;
  is_verified?: boolean;
  preferred_group_size?: string | null;
  open_to_new_people?: boolean;
  preferred_environment?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProfileInsert {
  id: string;
  first_name: string;
  username?: string | null;
  date_of_birth: string;
  avatar_url?: string | null;
  bio?: string | null;
  college?: string | null;
  branch?: string | null;
  year?: string | null;
  occupation?: string | null;
  languages?: string | null;
  city?: string | null;
  location?: string | null;
  gender?: string | null;
  category?: string | null;
  phone_number?: string | null;
  cover_image_url?: string | null;
  is_verified?: boolean;
  preferred_group_size?: string | null;
  open_to_new_people?: boolean;
  preferred_environment?: string | null;
  onboarding_completed?: boolean;
  onboarding_step?: string;
  discovery_radius_km?: number;
}

export interface ProfileUpdate {
  first_name?: string;
  username?: string | null;
  date_of_birth?: string;
  avatar_url?: string | null;
  bio?: string | null;
  college?: string | null;
  branch?: string | null;
  year?: string | null;
  occupation?: string | null;
  languages?: string | null;
  city?: string | null;
  location?: string | null;
  gender?: string | null;
  category?: string | null;
  phone_number?: string | null;
  cover_image_url?: string | null;
  is_verified?: boolean;
  preferred_group_size?: string | null;
  open_to_new_people?: boolean;
  preferred_environment?: string | null;
  onboarding_completed?: boolean;
  onboarding_step?: string;
  discovery_radius_km?: number;
}

export interface UserReviewRow {
  id: string;
  activity_id: string;
  reviewer_id: string;
  recipient_id: string;
  rating: number; // 1 to 5
  comment?: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserReviewWithDetails extends UserReviewRow {
  reviewer: ProfileRow;
  activity: {
    id: string;
    title: string;
    scheduled_at: string;
    hobby?: { name: string } | null;
  };
}

export interface RatingSummary {
  averageRating: number;
  totalReviews: number;
  distribution: {
    1: number;
    2: number;
    3: number;
    4: number;
    5: number;
  };
  percentages: {
    1: number;
    2: number;
    3: number;
    4: number;
    5: number;
  };
}

export interface UserPhotoRow {
  id: string;
  user_id: string;
  photo_url: string;
  caption?: string | null;
  sort_order: number;
  created_at: string;
}

export interface HobbyRow {
  id: string;
  name: string;
  category: string;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface UserHobbyRow {
  id: string;
  user_id: string;
  hobby_id: string;
  skill_level: SkillLevel;
  created_at: string;
}

export interface UserHobbyWithDetails extends UserHobbyRow {
  hobby: HobbyRow;
}

export interface UserHobbyPlaystyleRow {
  id: string;
  user_id: string;
  hobby_id: string;
  playstyle: Playstyle;
  created_at: string;
}

export interface UserAvailabilityRow {
  id: string;
  user_id: string;
  day_of_week: number; // 0 = Monday .. 6 = Sunday
  time_period: TimePeriod;
  created_at: string;
}

export interface UserMotivationRow {
  id: string;
  user_id: string;
  motivation: string;
  created_at: string;
}

export interface UserLocationRow {
  id: string;
  user_id: string;
  latitude: number;
  longitude: number;
  city: string | null;
  country: string | null;
  location_updated_at: string;
}

export type ConnectionStatus = 'pending' | 'accepted' | 'declined';

export interface ConnectionRow {
  id: string;
  requester_id: string;
  receiver_id: string;
  status: ConnectionStatus;
  created_at: string;
  updated_at: string;
}

export type ActivitySkillLevel = 'all_levels' | 'new_to_it' | 'beginner' | 'intermediate' | 'advanced' | 'expert';
export type ActivityStatus = 'open' | 'full' | 'completed' | 'cancelled';
export type ParticipantStatus = 'requested' | 'accepted' | 'declined' | 'joined' | 'waitlisted' | 'left';
export type ActivityApprovalStatus = 'published' | 'pending_approval' | 'rejected';

export interface ActivityRow {
  id: string;
  creator_id: string;
  hobby_id: string;
  title: string;
  description: string | null;
  scheduled_at: string;
  end_at: string;
  location_name: string;
  latitude: number | null;
  longitude: number | null;
  max_participants: number | null;
  skill_level: ActivitySkillLevel;
  status: ActivityStatus;
  requests_closed?: boolean;
  who_can_join?: 'everyone' | 'invite_only';
  community_id?: string | null;
  approval_status?: ActivityApprovalStatus;
  photo_url?: string | null;
  creation_request_id?: string | null;
  is_professional?: boolean;
  organization_id?: string | null;
  event_type?: string;
  registration_mode?: 'instant' | 'application';
  registration_opens_at?: string | null;
  registration_closes_at?: string | null;
  eligibility_criteria?: string | null;
  waitlist_enabled?: boolean;
  instructions?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityParticipantRow {
  id: string;
  activity_id: string;
  user_id: string;
  status: ParticipantStatus;
  created_at: string;
}

export interface ActivityWithDetails extends ActivityRow {
  hobby: HobbyRow;
  creator: ProfileRow;
  participants: (ActivityParticipantRow & { profile: ProfileRow })[];
  is_user_joined?: boolean;
  is_joined?: boolean;
  user_participant_status?: ParticipantStatus | null;
  user_application_status?: string | null;
  pending_requests?: (ActivityParticipantRow & { profile: ProfileRow })[];
  accepted_participants?: (ActivityParticipantRow & { profile: ProfileRow })[];
  distance_km?: number | null;
}

export interface MessageRow {
  id: string;
  connection_id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  delivered_at?: string | null;
  read_at: string | null;
  story_id?: string | null;
  message_type?: 'text' | 'image';
  media_path?: string | null;
  media_paths?: string[] | null;
  media_metadata?: MediaAttachment[] | null;
  client_message_id?: string | null;
}

export interface MessageInsert {
  connection_id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  delivered_at?: string | null;
  story_id?: string | null;
  message_type?: 'text' | 'image';
  media_path?: string | null;
  media_paths?: string[] | null;
  media_metadata?: MediaAttachment[] | null;
  client_message_id?: string | null;
}

export type NotificationType =
  | 'activity_joined'
  | 'activity_left'
  | 'activity_join_requested'
  | 'activity_request_accepted'
  | 'activity_request_declined'
  | 'activity_participant_removed'
  | 'activity_starting'
  | 'activity_cancelled'
  | 'connection_requested'
  | 'connection_accepted'
  | 'new_message'
  | 'story_mention'
  | 'mention'
  | 'recommendation'
  | 'task_assigned'
  | 'task_completed'
  | 'task_nudge'
  | 'booking_confirmed'
  | 'booking_cancelled'
  | 'booking_refund_initiated'
  | 'booking_refund_completed'
  | 'system'
  | 'community_invite'
  | 'community_join_requested'
  | 'community_join_accepted'
  | 'community_join_rejected'
  | 'community_announcement'
  | 'community_discussion_reply'
  | 'community_activity_created'
  | 'community_activity_approval_needed'
  | 'community_activity_approved'
  | 'community_activity_rejected'
  | 'community_ownership_transferred'
  | 'community_member_promoted'
  | 'community_member_demoted'
  | 'community_member_removed';

export interface NotificationRow {
  id: string;
  user_id: string;
  actor_id: string | null;
  activity_id: string | null;
  community_id?: string | null;
  type: NotificationType;
  title: string;
  body: string;
  read: boolean;
  created_at: string;
  post_id?: string | null;
  comment_id?: string | null;
  data?: any;
  actor?: ProfileRow | null;
}

export interface NotificationInsert {
  user_id: string;
  actor_id?: string | null;
  activity_id?: string | null;
  community_id?: string | null;
  type: NotificationType;
  title: string;
  body: string;
  data?: any;
  read?: boolean;
}

export * from './community';
export * from './reputation';
export * from './professional';



// ---------------------------------------------------------------------------
// Stories Types (Temporary 24h Social Content)
// ---------------------------------------------------------------------------

export interface StoryTextLayer {
  id: string;
  text: string;
  x: number; // 0 to 100 percentage of container width
  y: number; // 0 to 100 percentage of container height
  fontSize: number;
  isBold: boolean;
  color: string;
  bgStyle: 'none' | 'solid' | 'translucent';
  textAlign?: 'left' | 'center' | 'right';
  scale?: number;
  rotation?: number;
}

export interface StorySticker {
  id: string;
  type: 'emoji' | 'hobby' | 'location' | 'mention';
  value: string;
  x: number; // 0 to 100 percentage
  y: number; // 0 to 100 percentage
  scale?: number;
  rotation?: number;
  userId?: string; // real Supabase profile user ID for mentions
}

export interface StoryViewerItem {
  id: string;
  viewerId: string;
  viewerName: string;
  viewerAvatarUrl: string | null;
  viewedAt: string;
}

export interface StoryDrawingPath {
  points: { x: number; y: number }[];
  color: string;
  strokeWidth: number;
}

export interface StoryComposition {
  isComposition: true;
  caption?: string | null;
  textLayers?: StoryTextLayer[];
  stickers?: StorySticker[];
  drawings?: StoryDrawingPath[];
  mediaScale?: number;
  mediaOffsetX?: number;
  mediaOffsetY?: number;
}

export interface StoryRow {
  id: string;
  user_id: string;
  media_url: string;
  media_type: 'photo' | 'video';
  caption: string | null;
  hobby_id: string | null;
  created_at: string;
  expires_at: string;
}

export interface StoryInsert {
  user_id: string;
  media_url: string;
  media_type?: 'photo' | 'video';
  caption?: string | null;
  hobby_id?: string | null;
  created_at?: string;
  expires_at?: string;
}

export interface StoryViewRow {
  id: string;
  story_id: string;
  viewer_id: string;
  viewed_at: string;
}

export interface StoryWithDetails extends StoryRow {
  user: ProfileRow;
  hobby?: HobbyRow | null;
  views_count?: number;
  has_viewed?: boolean;
}

export interface UserStoryGroup {
  userId: string;
  userName: string;
  userAvatarUrl?: string | null;
  stories: StoryWithDetails[];
  latestStory: StoryWithDetails;
  hasUnviewedStories: boolean;
}



export interface ActivityMessageRow {
  id: string;
  activity_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  message_type?: 'text' | 'image';
  media_path?: string | null;
  media_paths?: string[] | null;
  media_metadata?: MediaAttachment[] | null;
  client_message_id?: string | null;
}

export interface ActivityMessageWithSender extends ActivityMessageRow {
  sender?: ProfileRow | null;
}

export interface UserBlockRow {
  id: string;
  blocker_id: string;
  blocked_id: string;
  created_at: string;
}

export interface UserReportRow {
  id: string;
  reporter_id: string;
  reported_id: string;
  reason: string;
  details?: string | null;
  created_at: string;
}

export interface UserPushTokenRow {
  id: string;
  user_id: string;
  push_token: string;
  platform: 'ios' | 'android' | 'web';
  updated_at: string;
}

export interface UserPushTokenInsert {
  id?: string;
  user_id: string;
  push_token: string;
  platform: 'ios' | 'android' | 'web';
  updated_at?: string;
}

// ---------------------------------------------------------------------------
// Turf Booking Vertical Types (Task 4)
// ---------------------------------------------------------------------------

export type BookingStatus =
  | 'payment_pending'
  | 'confirmed'
  | 'cancelled'
  | 'refund_pending'
  | 'refunded'
  | 'completed'
  | 'no_show';

export type HoldStatus = 'active' | 'consumed' | 'released' | 'expired';

export type PaymentStatus =
  | 'pending'
  | 'successful'
  | 'failed'
  | 'refunded'
  | 'refund_pending';

export interface TurfCourt {
  id: string;
  venue_id: string;
  name: string;
  sport: string;
  court_type?: string | null;
  surface_type?: string | null;
  hourly_rate: number;
  is_active: boolean;
  created_at: string;
}

export interface TurfInventorySlot {
  id: string;
  venue_id: string;
  court_id: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  price: number;
  currency: string;
  is_active: boolean;
  is_blocked?: boolean;
  blocked_reason?: string | null;
  created_at: string;
}

export type SlotAvailabilityStatus =
  | 'available'
  | 'held'
  | 'held_by_you'
  | 'payment_pending'
  | 'booked'
  | 'blocked'
  | 'past';

export interface CourtSlotWithStatus {
  id: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  price: number;
  currency: string;
  status: SlotAvailabilityStatus;
  is_blocked?: boolean;
  blocked_reason?: string | null;
  hold_expires_at: string | null;
  hold_id: string | null;
}

export interface TurfHold {
  id: string;
  user_id: string;
  inventory_slot_id: string;
  venue_id: string;
  court_id: string;
  expires_at: string;
  status: HoldStatus;
  created_at: string;
}

export interface TurfBooking {
  id: string;
  booking_reference: string;
  user_id: string;
  venue_id: string;
  court_id: string;
  inventory_slot_id: string;
  hold_id?: string | null;
  benefit_id?: string | null;
  base_amount: number;
  discount_amount: number;
  final_amount: number;
  currency: string;
  status: BookingStatus;
  cancellation_policy?: string | null;
  refund_amount: number;
  confirmed_at?: string | null;
  cancelled_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TurfPayment {
  id: string;
  booking_id: string;
  user_id: string;
  provider: string;
  provider_payment_id?: string | null;
  provider_order_id?: string | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  refund_reference?: string | null;
  refunded_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TurfPartnerAdmin {
  id: string;
  venue_id: string;
  user_id: string;
  role: 'owner' | 'manager' | 'staff';
  created_at: string;
}

export interface TurfVenueDetails {
  venue: {
    id: string;
    business_name: string;
    venue_name: string;
    address: string;
    location_city: string;
    sports: string[];
    photos: string[];
    operating_info?: string | null;
    facilities?: string[];
    cancellation_policy: string;
    cancellation_deadline_hours: number;
    refund_percent_before_deadline: number;
    refund_percent_after_deadline: number;
    is_demo: boolean;
    is_first_party?: boolean;
    has_online_booking: boolean;
    verification_status?: 'pending' | 'under_review' | 'verified' | 'suspended' | 'inactive';
    booking_mode?: 'instant' | 'first_party' | 'partner_managed' | 'external_api' | 'webhook_sync' | 'none';
  };
  courts: TurfCourt[];
  supported_dates: string[];
}

export interface BookingSummary {
  hold_id: string;
  hold_expires_at: string;
  venue: {
    id: string;
    venue_name: string;
    address: string;
    cancellation_policy: string;
    is_demo: boolean;
    is_first_party?: boolean;
  };
  court: {
    id: string;
    name: string;
    sport: string;
  };
  slot: {
    id: string;
    date: string;
    start_time: string;
    end_time: string;
  };
  pricing: {
    base_amount: number;
    base_price?: number;
    platform_fee?: number;
    taxes?: number;
    discount_amount: number;
    final_amount: number;
    currency: string;
  };
  benefit_applied?: {
    id: string;
    title: string;
    discount_percent: number;
    promo_code: string;
  } | null;
}

export interface UserTurfBookingItem {
  id: string;
  booking_reference: string;
  venue_name: string;
  address: string;
  photos: string[];
  court_name: string;
  sport: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  base_amount: number;
  discount_amount: number;
  final_amount: number;
  currency: string;
  status: BookingStatus;
  cancellation_policy?: string | null;
  refund_amount: number;
  confirmed_at?: string | null;
  cancelled_at?: string | null;
  is_demo: boolean;
  can_cancel: boolean;
}

