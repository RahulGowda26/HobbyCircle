// Curated Activity Categories for HobbyCircle
// Defines the 7 image-led categories matching the locked design specification

export interface ActivityCategoryConfig {
  id: string;
  name: string;
  tagline: string;
  description: string;
  image: string;
  icon: string;
  hobbies: string[];
  sampleActivityCount: number;
}

export const ACTIVITY_CATEGORIES: ActivityCategoryConfig[] = [
  {
    id: 'casual_hangouts',
    name: 'Casual Hangouts',
    tagline: 'Coffee, board games & low-pressure chill',
    description: 'Low-pressure coffee chats, board game nights, cafe hops, and casual park strolls with friendly locals.',
    image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80',
    icon: 'cafe-outline',
    hobbies: ['Coffee', 'Board Games', 'Chess', 'Cooking'],
    sampleActivityCount: 14,
  },
  {
    id: 'sports_games',
    name: 'Sports & Games',
    tagline: 'Court matches, turf games & gaming',
    description: 'Competitive & casual matches across badminton, turf football, tennis, pickleball, cricket & console gaming.',
    image: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=900&q=80',
    icon: 'football-outline',
    hobbies: ['Badminton', 'Football', 'Tennis', 'Cricket', 'Table Tennis', 'Gaming', 'Basketball', 'Volleyball'],
    sampleActivityCount: 28,
  },
  {
    id: 'outdoor_adventures',
    name: 'Outdoor Adventures',
    tagline: 'Treks, trail runs & sunrise rides',
    description: 'Weekend treks, sunrise cycling, trail runs, nature walks, and stargazing escapes around the city.',
    image: 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=900&q=80',
    icon: 'compass-outline',
    hobbies: ['Hiking', 'Cycling', 'Running', 'Climbing', 'Swimming'],
    sampleActivityCount: 19,
  },
  {
    id: 'creative_sessions',
    name: 'Creative Sessions',
    tagline: 'Sketching, crafts, photography & jams',
    description: 'Pottery workshops, urban sketching, indie jam sessions, photography walks, and crafting meetups.',
    image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=80',
    icon: 'color-palette-outline',
    hobbies: ['Photography', 'Painting', 'Music', 'Dance'],
    sampleActivityCount: 16,
  },
  {
    id: 'learn_together',
    name: 'Learn Something Together',
    tagline: 'Workshops, hackathons & skill swaps',
    description: 'Skill swaps, language exchange, coding hackathons, book circles, and hands-on cooking classes.',
    image: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=900&q=80',
    icon: 'school-outline',
    hobbies: ['Cooking', 'Music', 'Chess', 'Gaming'],
    sampleActivityCount: 12,
  },
  {
    id: 'social_events',
    name: 'Social Events',
    tagline: 'Mixers, dinners & community gatherings',
    description: 'Mixers, live music evenings, food crawls, trivia pub nights, and vibrant community weekend festivals.',
    image: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=900&q=80',
    icon: 'sparkles-outline',
    hobbies: ['Music', 'Coffee', 'Gaming', 'Dance'],
    sampleActivityCount: 22,
  },
  {
    id: 'challenges_competitions',
    name: 'Challenges & Competitions',
    tagline: 'Tournaments, 10Ks & bracket shootouts',
    description: 'Tournaments, fitness leaderboards, 10k runs, bracket shootouts, and esport competitions.',
    image: 'https://images.unsplash.com/photo-1517649763962-0c623266ddc0?auto=format&fit=crop&w=900&q=80',
    icon: 'trophy-outline',
    hobbies: ['Badminton', 'Football', 'Running', 'Gym / Fitness', 'Gaming'],
    sampleActivityCount: 11,
  },
];

/**
 * Returns the matching category config for a given hobby name or activity title
 */
export function getCategoryForActivity(hobbyName?: string | null, title?: string | null): ActivityCategoryConfig {
  const hName = (hobbyName || '').toLowerCase();
  const tStr = (title || '').toLowerCase();

  if (tStr.includes('tournament') || tStr.includes('cup') || tStr.includes('challenge') || tStr.includes('championship')) {
    return ACTIVITY_CATEGORIES[6]; // Challenges & Competitions
  }
  if (tStr.includes('hike') || tStr.includes('trek') || tStr.includes('ride') || tStr.includes('trail') || hName.includes('hiking') || hName.includes('climbing')) {
    return ACTIVITY_CATEGORIES[2]; // Outdoor Adventures
  }
  if (tStr.includes('sketch') || tStr.includes('photo') || tStr.includes('pottery') || tStr.includes('paint') || hName.includes('photography') || hName.includes('painting')) {
    return ACTIVITY_CATEGORIES[3]; // Creative Sessions
  }
  if (tStr.includes('learn') || tStr.includes('workshop') || tStr.includes('masterclass') || tStr.includes('hackathon')) {
    return ACTIVITY_CATEGORIES[4]; // Learn Something Together
  }
  if (tStr.includes('party') || tStr.includes('festival') || tStr.includes('mixer') || tStr.includes('social')) {
    return ACTIVITY_CATEGORIES[5]; // Social Events
  }
  if (hName.includes('coffee') || tStr.includes('coffee') || tStr.includes('cafe') || tStr.includes('hangout') || hName.includes('board games') || hName.includes('chess')) {
    return ACTIVITY_CATEGORIES[0]; // Casual Hangouts
  }

  // Default to Sports & Games or Outdoor Adventures based on hobby
  return ACTIVITY_CATEGORIES[1];
}
