// Navigation type definitions for all route stacks

import type { ActivityWithDetails } from './database';
import type { UserMatchProfile } from './explore';

export type AuthStackParamList = {
  Welcome: undefined;
  Login: undefined;
  SignIn: undefined;
  SignUp: undefined;
  PersonalDetails: { email?: string; isOAuth?: boolean } | undefined;
  ForgotPassword: undefined;
  EmailVerification: { email: string };
  UpdatePassword: undefined;
};

export type RecoveryStackParamList = {
  UpdatePassword: undefined;
};

export type MainTabParamList = {
  HomeTab: undefined;
  DiscoverTab:
    | {
        initialDestination?: string;
        initialTab?: string;
        filterHobbyId?: string;
        filterHobbyName?: string;
        filterCategory?: string;
        searchQuery?: string;
        resetToGateway?: number;
      }
    | undefined;
  CreateTab: undefined;
  ChatListTab?: undefined;
  TrackTab?: undefined;
  ProfileTab: undefined;
};

export type AppStackParamList = {
  AuthSessionTest: undefined;
  PersonalDetails?: { email?: string; isOAuth?: boolean };
  Onboarding: undefined;
  MainTabs: undefined;
  Chat: {
    connectionId?: string;
    partnerId?: string;
    partnerName: string;
    partnerAvatarUrl?: string | null;
    sharedHobby?: string;
    matchScore?: number;
    isActivityChat?: boolean;
    activityId?: string;
    activityTitle?: string;
    participantCount?: number;
  };
  CommunityDetail: {
    communityId: string;
    initialTab?: 'feed' | 'events' | 'members' | 'about' | 'home' | 'chat' | 'discussions' | 'activities';
  };
  CommunityChat: {
    communityId: string;
    communityName: string;
    communityAvatarUrl?: string | null;
  };
  CommunityDiscussionDetail: {
    communityId: string;
    discussionId: string;
  };
  AllCommunities: {
    type?: 'all' | 'featured' | 'recommended' | 'trending' | 'category' | 'for_you' | 'nearby' | 'my_communities' | 'invites';
    hobbyId?: string;
    hobbyName?: string;
    title?: string;
    initialFilter?: string;
  };
  ActivitiesHome: undefined;
  ActivityCategories:
    | {
        selectedCategory?: string;
      }
    | undefined;
  ActivityEvents: {
    hobbyId?: string;
    hobbyName: string;
    category?: string;
    icon?: string;
    imageUrl?: string;
    description?: string;
  };
  NearbyActivities:
    | {
        initialTab?: 'for_you' | 'nearby' | 'today' | 'weekend';
        radiusKm?: number;
      }
    | undefined;
  CommunityUpdates: undefined;
  ActivityDetail: {
    activityId: string;
    activity?: ActivityWithDetails;
    initialTab?: 'about' | 'people' | 'chat' | 'location';
  };
  PeopleHome: undefined;
  RecommendedPeople:
    | {
        hobbyId?: string;
        hobbyName?: string;
      }
    | undefined;
  PlanDetails: {
    planId?: string;
    plan?: any;
  };
  PersonProfile: {
    userId: string;
    match?: UserMatchProfile;
  };
  ActivityHistory: undefined;
  HobbyHistory: undefined;
  TrackedActivityDetail: {
    activityId: string;
    activity?: any;
    activityName?: string;
    userActivity?: any;
  };
  TrackerHomeScreen: undefined;
  TrackedActivityDetailScreen: {
    activityId?: string;
    activityName?: string;
    userActivity?: any;
  };
  LogActivityScreen: {
    activityId?: string;
    activityName?: string;
    userActivity?: any;
  };
  ActivityLibraryScreen: undefined;
  ActivityDiscoveryScreen: undefined;
  CategoryBrowsingScreen: {
    categoryKey?: string;
    categoryName?: string;
  };
  CreateCustomActivityScreen: undefined;
  ActivityStatsScreen: {
    activityId?: string;
    activityName?: string;
    userActivity?: any;
  };
  YourProgressScreen: undefined;
  PlanActivitiesScreen: undefined;
  FriendsCircle: undefined;
  ProfessionalDashboard: { organizationId?: string } | undefined;
  ProfessionalEventBuilder: { eventId?: string; organizationId?: string } | undefined;
  ManageEventApplications: { activityId: string; activityTitle?: string };
  EventApplicationDetail: { applicationId: string };
  ApplyToEvent: { activityId: string };
  ReputationDetail: { entityType?: 'participant' | 'organizer' | 'organization'; entityId?: string } | undefined;
  AttendanceManagement: { activityId: string; activityTitle?: string };
  DisputeDetail: { absenceId: string };
  NotificationCenter: undefined;
  Updates: undefined;
};


export type RootStackParamList = {
  Auth: undefined;   // Unauthenticated flow
  App: undefined;    // Authenticated flow
};
