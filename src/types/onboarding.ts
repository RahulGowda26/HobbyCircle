// Onboarding domain models, step enumerations, and UI types

import type {
  SkillLevel,
  Playstyle,
  TimePeriod,
  HobbyRow,
  ProfileRow,
  UserHobbyRow,
  UserHobbyPlaystyleRow,
  UserAvailabilityRow,
  UserMotivationRow,
  UserLocationRow,
} from './database';

export const SKILL_LEVEL_OPTIONS: { id: SkillLevel; label: string; description: string }[] = [
  { id: 'new_to_it', label: 'New to it', description: 'Just getting started or want to try' },
  { id: 'beginner', label: 'Beginner', description: 'Know the basics, still learning' },
  { id: 'intermediate', label: 'Intermediate', description: 'Comfortable and play regularly' },
  { id: 'advanced', label: 'Advanced', description: 'High competence and competitive experience' },
  { id: 'expert', label: 'Expert', description: 'Mastery / tournament-level play' },
];

export const PLAYSTYLE_OPTIONS: { id: Playstyle; label: string; subtitle: string }[] = [
  { id: 'casual', label: 'Casual', subtitle: 'Just here to have fun.' },
  { id: 'competitive', label: 'Competitive', subtitle: 'I like a challenge.' },
  { id: 'social', label: 'Social', subtitle: 'The people matter as much as the activity.' },
  { id: 'skill_focused', label: 'Skill-focused', subtitle: "I'm here to improve." },
  { id: 'beginner_friendly', label: 'Beginner-friendly', subtitle: 'Happy to play with anyone.' },
];

export const DAYS_OF_WEEK: { dayIndex: number; name: string; short: string; isWeekend: boolean }[] = [
  { dayIndex: 0, name: 'Monday', short: 'Mon', isWeekend: false },
  { dayIndex: 1, name: 'Tuesday', short: 'Tue', isWeekend: false },
  { dayIndex: 2, name: 'Wednesday', short: 'Wed', isWeekend: false },
  { dayIndex: 3, name: 'Thursday', short: 'Thu', isWeekend: false },
  { dayIndex: 4, name: 'Friday', short: 'Fri', isWeekend: false },
  { dayIndex: 5, name: 'Saturday', short: 'Sat', isWeekend: true },
  { dayIndex: 6, name: 'Sunday', short: 'Sun', isWeekend: true },
];

export const TIME_PERIODS: { id: TimePeriod; label: string; timeRange: string }[] = [
  { id: 'morning', label: 'Morning', timeRange: '6am - 12pm' },
  { id: 'afternoon', label: 'Afternoon', timeRange: '12pm - 5pm' },
  { id: 'evening', label: 'Evening', timeRange: '5pm - 10pm' },
];

// Presets for quick availability selection without 21 taps
export interface AvailabilityPreset {
  id: string;
  label: string;
  subtitle: string;
  icon: string;
  generateSlots: () => { day_of_week: number; time_period: TimePeriod }[];
}

export const AVAILABILITY_PRESETS: AvailabilityPreset[] = [
  {
    id: 'mostly_evenings',
    label: 'Mostly Evenings',
    subtitle: 'Free after work / school across the week (Mon–Sun evenings)',
    icon: '🌙',
    generateSlots: () => [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day_of_week: day, time_period: 'evening' })),
  },
  {
    id: 'weekends_only',
    label: 'Weekends Only',
    subtitle: 'Dedicated time on Saturdays & Sundays (Morning, Afternoon, Evening)',
    icon: '☀️',
    generateSlots: () => [5, 6].flatMap((day) => [
      { day_of_week: day, time_period: 'morning' as TimePeriod },
      { day_of_week: day, time_period: 'afternoon' as TimePeriod },
      { day_of_week: day, time_period: 'evening' as TimePeriod },
    ]),
  },
  {
    id: 'weekday_evenings',
    label: 'Weekday Evenings',
    subtitle: 'Monday through Friday after 5pm',
    icon: '💼',
    generateSlots: () => [0, 1, 2, 3, 4].map((day) => ({ day_of_week: day, time_period: 'evening' as TimePeriod })),
  },
  {
    id: 'flexible',
    label: 'Flexible / Any time',
    subtitle: 'Open to spontaneous and scheduled sessions anytime',
    icon: '🔄',
    generateSlots: () => [0, 1, 2, 3, 4, 5, 6].flatMap((day) => [
      { day_of_week: day, time_period: 'morning' as TimePeriod },
      { day_of_week: day, time_period: 'afternoon' as TimePeriod },
      { day_of_week: day, time_period: 'evening' as TimePeriod },
    ]),
  },
];

export const DISCOVERY_RADIUS_OPTIONS = [2, 5, 10, 20, 50] as const;
export type DiscoveryRadius = (typeof DISCOVERY_RADIUS_OPTIONS)[number];

export const MOTIVATION_OPTIONS: { id: string; label: string; icon: string }[] = [
  { id: 'Find activity partners', label: 'Find activity partners', icon: '🤝' },
  { id: 'Meet new people', label: 'Meet new people', icon: '👋' },
  { id: 'Improve my skills', label: 'Improve my skills', icon: '🎯' },
  { id: 'Try new hobbies', label: 'Try new hobbies', icon: '✨' },
  { id: 'Stay active', label: 'Stay active', icon: '⚡' },
  { id: 'Build a regular group', label: 'Build a regular group', icon: '👥' },
];

export interface OnboardingState {
  profile: ProfileRow | null;
  hobbies: HobbyRow[];
  userHobbies: (UserHobbyRow & { hobby?: HobbyRow })[];
  playstyles: UserHobbyPlaystyleRow[];
  availability: UserAvailabilityRow[];
  motivations: UserMotivationRow[];
  location: UserLocationRow | null;
  isLoading: boolean;
  error: string | null;
}
