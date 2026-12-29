// Types for Explore Feed, Matching Engine, and User Discovery

import type {
  ProfileRow,
  HobbyRow,
  UserHobbyRow,
  UserHobbyPlaystyleRow,
  UserAvailabilityRow,
  ConnectionStatus,
  SkillLevel,
} from './database';

export interface MatchScoreBreakdown {
  hobbyScore: number;       // max 30
  skillScore: number;       // max 20
  timeScore: number;        // max 20
  distanceScore: number;    // max 20
  playstyleScore: number;   // max 10
  totalScore: number;       // max 100
}

export interface SharedHobbyMatch {
  hobbyId: string;
  hobbyName: string;
  candidateSkillLevel?: SkillLevel;
  userSkillLevel?: SkillLevel;
  matchPercentage?: number; // 0-100 compatibility for this specific hobby
}

export interface UserMatchProfile {
  profile: ProfileRow;
  hobbies: (UserHobbyRow & { hobby: HobbyRow })[];
  playstyles: UserHobbyPlaystyleRow[];
  availability: UserAvailabilityRow[];
  city: string | null;
  distanceKm: number | null;
  matchScore: number; // 0 - 100
  breakdown: MatchScoreBreakdown;
  sharedHobbyName?: string;
  sharedSkillLevel?: SkillLevel;
  sharedHobbiesList?: SharedHobbyMatch[];
  availabilitySummary?: string;
  connectionStatus?: ConnectionStatus | null;
  connectionId?: string | null;
  isConnectionRequester?: boolean;
}

export type ExploreTab = 'people' | 'activities';
