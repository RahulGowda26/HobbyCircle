// Types for Slice #5 — Real Home Experience

import type {
  ProfileRow,
  HobbyRow,
  UserHobbyRow,
  UserHobbyPlaystyleRow,
  UserAvailabilityRow,
  UserLocationRow,
  ActivityWithDetails,
  ConnectionStatus,
  SkillLevel,
  UserTurfBookingItem,
} from './database';
import type { MatchScoreBreakdown } from './explore';

export interface HomeMatchExplanation {
  type: 'hobby' | 'skill' | 'time' | 'vibe' | 'distance';
  text: string;
}

export interface HomeSuggestedPerson {
  profile: ProfileRow;
  age: number | null;
  hobbies: (UserHobbyRow & { hobby: HobbyRow })[];
  playstyles: UserHobbyPlaystyleRow[];
  availability: UserAvailabilityRow[];
  city: string | null;
  distanceKm: number | null;
  matchScore: number;
  breakdown: MatchScoreBreakdown;
  sharedHobbyName?: string;
  sharedSkillLevel?: SkillLevel;
  availabilitySummary?: string;
  explanations: HomeMatchExplanation[];
  connectionStatus: ConnectionStatus | null;
  connectionId: string | null;
  isConnectionRequester: boolean;
}

export interface HomeNextActivity {
  activity: ActivityWithDetails;
  role: 'host' | 'participant';
  spotsRemaining: number;
}

export interface HomeHobbyRecommendation {
  hobby: HobbyRow;
  userSkillLevel: SkillLevel;
  activeMembersCount: number;
  openActivitiesCount: number;
}

export interface UnifiedPlanItem {
  id: string;
  type: 'activity' | 'turf_booking' | 'community_activity';
  title: string;
  hobbyName: string;
  locationName: string;
  scheduledAt: string;
  endAt?: string;
  statusText: string;
  statusVariant: 'success' | 'warning' | 'primary';
  photoUrl: string;
  rawActivity?: ActivityWithDetails;
  rawBooking?: UserTurfBookingItem;
  role?: 'host' | 'participant';
  attachedBooking?: UserTurfBookingItem | null;
  hasBooking?: boolean;
}

export interface UnplannedConnection {
  profile: ProfileRow;
  sharedHobbyName?: string;
}

export interface HomeData {
  profile: ProfileRow;
  location?: UserLocationRow | null;
  nextActivity?: HomeNextActivity | null;
  upcomingActivities: HomeNextActivity[];
  unifiedPlans?: UnifiedPlanItem[];
  suggestedPeople: HomeSuggestedPerson[];
  nearbyActivities: ActivityWithDetails[];
  quickActivities?: ActivityWithDetails[];
  trySomethingNewActivities?: ActivityWithDetails[];
  allEligibleActivities?: ActivityWithDetails[];
  hobbyRecommendations: HomeHobbyRecommendation[];
  unreadNotificationCount: number;
  confirmedBookings?: UserTurfBookingItem[];
}

