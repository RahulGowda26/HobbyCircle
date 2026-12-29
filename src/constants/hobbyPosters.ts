// HobbyCircle — Complete Default Hobby Poster Library
// Exactly 3 distinct, high-resolution, landscape photography posters for every supported hobby.
// Cohesive with HobbyCircle's premium dark aesthetic.

export interface HobbyPoster {
  id: string;
  url: string;
  label: string;
}

export const HOBBY_POSTERS: Record<string, [HobbyPoster, HobbyPoster, HobbyPoster]> = {
  Badminton: [
    {
      id: 'badminton_1',
      url: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1200&q=80',
      label: 'Shuttlecock Court',
    },
    {
      id: 'badminton_2',
      url: 'https://images.unsplash.com/photo-1613918108466-292b78a8ef95?auto=format&fit=crop&w=1200&q=80',
      label: 'Indoor Arena Serve',
    },
    {
      id: 'badminton_3',
      url: 'https://images.unsplash.com/photo-1521537634581-0dced2fee2ef?auto=format&fit=crop&w=1200&q=80',
      label: 'Wood Court Racket',
    },
  ],
  Basketball: [
    {
      id: 'basketball_1',
      url: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1200&q=80',
      label: 'Outdoor Sunset Court',
    },
    {
      id: 'basketball_2',
      url: 'https://images.unsplash.com/photo-1519766304817-4f37bda74a29?auto=format&fit=crop&w=1200&q=80',
      label: 'Evening Hoop Dunk',
    },
    {
      id: 'basketball_3',
      url: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80',
      label: 'Streetball Pickup',
    },
  ],
  'Board Games': [
    {
      id: 'board_games_1',
      url: 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=1200&q=80',
      label: 'Tabletop Game Night',
    },
    {
      id: 'board_games_2',
      url: 'https://images.unsplash.com/photo-1632516643720-e7f5d7d6ecc9?auto=format&fit=crop&w=1200&q=80',
      label: 'Strategy Pieces',
    },
    {
      id: 'board_games_3',
      url: 'https://images.unsplash.com/photo-1606503153255-59d8b8b82176?auto=format&fit=crop&w=1200&q=80',
      label: 'Cafe Social Games',
    },
  ],
  Chess: [
    {
      id: 'chess_1',
      url: 'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&w=1200&q=80',
      label: 'Classic Wooden Board',
    },
    {
      id: 'chess_2',
      url: 'https://images.unsplash.com/photo-1586165368502-1bad197a6461?auto=format&fit=crop&w=1200&q=80',
      label: 'Tournament Play',
    },
    {
      id: 'chess_3',
      url: 'https://images.unsplash.com/photo-1560174038-da43ac74f01b?auto=format&fit=crop&w=1200&q=80',
      label: 'Dramatic Pieces',
    },
  ],
  Climbing: [
    {
      id: 'climbing_1',
      url: 'https://images.unsplash.com/photo-1522163182402-834f871fd851?auto=format&fit=crop&w=1200&q=80',
      label: 'Bouldering Wall',
    },
    {
      id: 'climbing_2',
      url: 'https://images.unsplash.com/photo-1564769625905-50e93615e769?auto=format&fit=crop&w=1200&q=80',
      label: 'Outdoor Rock Cliff',
    },
    {
      id: 'climbing_3',
      url: 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=1200&q=80',
      label: 'Chalk & Holds',
    },
  ],
  Cooking: [
    {
      id: 'cooking_1',
      url: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1200&q=80',
      label: 'Modern Kitchen Prep',
    },
    {
      id: 'cooking_2',
      url: 'https://images.unsplash.com/photo-1507048331197-7d4ac70811cf?auto=format&fit=crop&w=1200&q=80',
      label: 'Culinary Workshop',
    },
    {
      id: 'cooking_3',
      url: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=80',
      label: 'Chef Masterclass Table',
    },
  ],
  Cricket: [
    {
      id: 'cricket_1',
      url: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80',
      label: 'Floodlit Stadium Pitch',
    },
    {
      id: 'cricket_2',
      url: 'https://images.unsplash.com/photo-1531415074868-036b1c57e329?auto=format&fit=crop&w=1200&q=80',
      label: 'Batsman Drive',
    },
    {
      id: 'cricket_3',
      url: 'https://images.unsplash.com/photo-1624526267942-ab0ff8a3e972?auto=format&fit=crop&w=1200&q=80',
      label: 'Leather Ball & Turf',
    },
  ],
  Cycling: [
    {
      id: 'cycling_1',
      url: 'https://images.unsplash.com/photo-1541625602330-2277a4c46182?auto=format&fit=crop&w=1200&q=80',
      label: 'Morning Peloton Ride',
    },
    {
      id: 'cycling_2',
      url: 'https://images.unsplash.com/photo-1517649763962-0c623266ddc0?auto=format&fit=crop&w=1200&q=80',
      label: 'Urban Night Cruise',
    },
    {
      id: 'cycling_3',
      url: 'https://images.unsplash.com/photo-1474962558142-9ca83af74bb7?auto=format&fit=crop&w=1200&q=80',
      label: 'Gravel Trail Adventure',
    },
  ],
  Dance: [
    {
      id: 'dance_1',
      url: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=1200&q=80',
      label: 'Studio Spotlight',
    },
    {
      id: 'dance_2',
      url: 'https://images.unsplash.com/photo-1547153760-18fc86324498?auto=format&fit=crop&w=1200&q=80',
      label: 'Hip Hop Crew',
    },
    {
      id: 'dance_3',
      url: 'https://images.unsplash.com/photo-1518834107812-67b0b7c58434?auto=format&fit=crop&w=1200&q=80',
      label: 'Social Salsa Night',
    },
  ],
  Food: [
    {
      id: 'food_1',
      url: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80',
      label: 'Artisanal Spread',
    },
    {
      id: 'food_2',
      url: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80',
      label: 'Bistro Friends Table',
    },
    {
      id: 'food_3',
      url: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80',
      label: 'Rooftop Dining Meetup',
    },
  ],
  Football: [
    {
      id: 'football_1',
      url: 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=1200&q=80',
      label: 'Night Floodlit Turf',
    },
    {
      id: 'football_2',
      url: 'https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=1200&q=80',
      label: 'Goal Net Finish',
    },
    {
      id: 'football_3',
      url: 'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=1200&q=80',
      label: '5v5 Under Lights',
    },
  ],
  Gaming: [
    {
      id: 'gaming_1',
      url: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80',
      label: 'LAN Arena Battle',
    },
    {
      id: 'gaming_2',
      url: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80',
      label: 'Neon Esports Setup',
    },
    {
      id: 'gaming_3',
      url: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?auto=format&fit=crop&w=1200&q=80',
      label: 'Console Co-op Lounge',
    },
  ],
  'Gym / Fitness': [
    {
      id: 'fitness_1',
      url: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1200&q=80',
      label: 'Strength Training Iron',
    },
    {
      id: 'fitness_2',
      url: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=1200&q=80',
      label: 'Crossfit Conditioning',
    },
    {
      id: 'fitness_3',
      url: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=1200&q=80',
      label: 'Athletic Mobility Lab',
    },
  ],
  Hiking: [
    {
      id: 'hiking_1',
      url: 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=1200&q=80',
      label: 'Mountain Ridge Trail',
    },
    {
      id: 'hiking_2',
      url: 'https://images.unsplash.com/photo-1501555088652-021faa106b9b?auto=format&fit=crop&w=1200&q=80',
      label: 'Sunrise Peak Trek',
    },
    {
      id: 'hiking_3',
      url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80',
      label: 'Forest Canopy Trail',
    },
  ],
  Music: [
    {
      id: 'music_1',
      url: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1200&q=80',
      label: 'Acoustic Jam Studio',
    },
    {
      id: 'music_2',
      url: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80',
      label: 'Live Indie Gig',
    },
    {
      id: 'music_3',
      url: 'https://images.unsplash.com/photo-1520523839898-50712825e617?auto=format&fit=crop&w=1200&q=80',
      label: 'Piano & Records Lounge',
    },
  ],
  Painting: [
    {
      id: 'painting_1',
      url: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=1200&q=80',
      label: 'Oil Canvas Studio',
    },
    {
      id: 'painting_2',
      url: 'https://images.unsplash.com/photo-1460661419201-fd4cecdf8a8b?auto=format&fit=crop&w=1200&q=80',
      label: 'Palette & Easel Meetup',
    },
    {
      id: 'painting_3',
      url: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1200&q=80',
      label: 'Watercolor Workshop',
    },
  ],
  Photography: [
    {
      id: 'photography_1',
      url: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1200&q=80',
      label: 'Urban Photowalk',
    },
    {
      id: 'photography_2',
      url: 'https://images.unsplash.com/photo-1452780212940-6f5c0d14d848?auto=format&fit=crop&w=1200&q=80',
      label: 'Golden Hour Expedition',
    },
    {
      id: 'photography_3',
      url: 'https://images.unsplash.com/photo-1502982720700-bfff97f2ecac?auto=format&fit=crop&w=1200&q=80',
      label: 'Classic 35mm Gear',
    },
  ],
  Running: [
    {
      id: 'running_1',
      url: 'https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=1200&q=80',
      label: 'City Park Boulevard Run',
    },
    {
      id: 'running_2',
      url: 'https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?auto=format&fit=crop&w=1200&q=80',
      label: 'Golden Hour Trail Runners',
    },
    {
      id: 'running_3',
      url: 'https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=1200&q=80',
      label: 'Night Running Club',
    },
  ],
  Sports: [
    {
      id: 'sports_1',
      url: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80',
      label: 'Athletic Track Arena',
    },
    {
      id: 'sports_2',
      url: 'https://images.unsplash.com/photo-1517649763962-0c623266ddc0?auto=format&fit=crop&w=1200&q=80',
      label: 'Sports Hub Training',
    },
    {
      id: 'sports_3',
      url: 'https://images.unsplash.com/photo-1526676037777-05a232554f77?auto=format&fit=crop&w=1200&q=80',
      label: 'Sunset Turf Session',
    },
  ],
  Swimming: [
    {
      id: 'swimming_1',
      url: 'https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=1200&q=80',
      label: 'Crystal Lap Pool',
    },
    {
      id: 'swimming_2',
      url: 'https://images.unsplash.com/photo-1519315901367-f34ff9154487?auto=format&fit=crop&w=1200&q=80',
      label: 'Olympic Pool Lanes',
    },
    {
      id: 'swimming_3',
      url: 'https://images.unsplash.com/photo-1560090995-01632a28895b?auto=format&fit=crop&w=1200&q=80',
      label: 'Water Reflections',
    },
  ],
  'Table Tennis': [
    {
      id: 'table_tennis_1',
      url: 'https://images.unsplash.com/photo-1534158914592-062992fbe900?auto=format&fit=crop&w=1200&q=80',
      label: 'Blue Table Rally',
    },
    {
      id: 'table_tennis_2',
      url: 'https://images.unsplash.com/photo-1609710228159-0fa9bd7c0827?auto=format&fit=crop&w=1200&q=80',
      label: 'Club Match Spin',
    },
    {
      id: 'table_tennis_3',
      url: 'https://images.unsplash.com/photo-1558365849-6ebd8b0454b2?auto=format&fit=crop&w=1200&q=80',
      label: 'Paddle Grip Focus',
    },
  ],
  Tennis: [
    {
      id: 'tennis_1',
      url: 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1200&q=80',
      label: 'Clay Court Sunset',
    },
    {
      id: 'tennis_2',
      url: 'https://images.unsplash.com/photo-1587280501635-68a0e82cd5ff?auto=format&fit=crop&w=1200&q=80',
      label: 'Player Return Stance',
    },
    {
      id: 'tennis_3',
      url: 'https://images.unsplash.com/photo-1622279457486-62dcc4a431d6?auto=format&fit=crop&w=1200&q=80',
      label: 'Racket & Tennis Balls',
    },
  ],
  Volleyball: [
    {
      id: 'volleyball_1',
      url: 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?auto=format&fit=crop&w=1200&q=80',
      label: 'Beach Sunset Spike',
    },
    {
      id: 'volleyball_2',
      url: 'https://images.unsplash.com/photo-1592656094267-764a45160876?auto=format&fit=crop&w=1200&q=80',
      label: 'Indoor League Jump',
    },
    {
      id: 'volleyball_3',
      url: 'https://images.unsplash.com/photo-1588497859490-85d1c17db96d?auto=format&fit=crop&w=1200&q=80',
      label: 'Net Ball Action',
    },
  ],
  Yoga: [
    {
      id: 'yoga_1',
      url: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=1200&q=80',
      label: 'Sunset Asana Flow',
    },
    {
      id: 'yoga_2',
      url: 'https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=1200&q=80',
      label: 'Minimalist Studio Mat',
    },
    {
      id: 'yoga_3',
      url: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1200&q=80',
      label: 'Morning Sunbeams Stretch',
    },
  ],
};

// Aliases lookup to normalize hobby name variants
const POSTER_ALIASES: Record<string, string> = {
  gym: 'Gym / Fitness',
  fitness: 'Gym / Fitness',
  workout: 'Gym / Fitness',
  'table tennis': 'Table Tennis',
  tt: 'Table Tennis',
  pingpong: 'Table Tennis',
  'board games': 'Board Games',
  boardgame: 'Board Games',
  trekking: 'Hiking',
  hike: 'Hiking',
  arts: 'Painting',
  art: 'Painting',
  craft: 'Painting',
  crafts: 'Painting',
};

/**
 * Returns the canonical hobby key in HOBBY_POSTERS
 */
export function getCanonicalHobbyName(hobbyName?: string | null): string {
  if (!hobbyName) return 'Sports';
  const trimmed = hobbyName.trim();
  const lower = trimmed.toLowerCase();

  const exact = Object.keys(HOBBY_POSTERS).find(
    (k) => k.toLowerCase() === lower
  );
  if (exact) return exact;

  const aliasTarget = POSTER_ALIASES[lower];
  if (aliasTarget && HOBBY_POSTERS[aliasTarget]) return aliasTarget;

  for (const key of Object.keys(HOBBY_POSTERS)) {
    if (lower.includes(key.toLowerCase()) || key.toLowerCase().includes(lower)) {
      return key;
    }
  }

  return 'Sports';
}

/**
 * Returns exactly 3 distinct default posters for the requested hobby.
 */
export function getHobbyPosters(hobbyName?: string | null): [HobbyPoster, HobbyPoster, HobbyPoster] {
  const canonical = getCanonicalHobbyName(hobbyName);
  return HOBBY_POSTERS[canonical] || HOBBY_POSTERS['Sports'];
}

/**
 * Returns a specific default poster URL for a hobby by index (0, 1, or 2).
 */
export function getDefaultHobbyPoster(hobbyName?: string | null, index = 0): string {
  const posters = getHobbyPosters(hobbyName);
  const safeIdx = Math.abs(index) % 3;
  return posters[safeIdx].url;
}

/**
 * Returns true if a given URL is one of the bundled default posters.
 */
export function isDefaultPosterUrl(url?: string | null): boolean {
  if (!url) return false;
  for (const list of Object.values(HOBBY_POSTERS)) {
    if (list.some((p) => p.url === url)) return true;
  }
  return false;
}
