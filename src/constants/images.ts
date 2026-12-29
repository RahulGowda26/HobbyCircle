// HobbyCircle — Realistic Photography System
// Curated high-resolution, authentic sports and outdoor photography matching Image 2 mobile screens.

export const DEFAULT_ACTIVITY_BANNER =
  'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=800&q=80';

export const HOBBY_IMAGES: Record<string, string> = {
  Tennis: 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=800&q=80',
  Badminton: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=800&q=80',
  Football: 'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=800&q=80',
  Basketball: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=800&q=80',
  Cricket: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=800&q=80',
  Volleyball: 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?auto=format&fit=crop&w=800&q=80',
  'Table Tennis': 'https://images.unsplash.com/photo-1534158914592-062992fbe900?auto=format&fit=crop&w=800&q=80',
  Swimming: 'https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=800&q=80',
  Running: 'https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=800&q=80',
  Cycling: 'https://images.unsplash.com/photo-1541625602330-2277a4c46182?auto=format&fit=crop&w=800&q=80',
  Hiking: 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=800&q=80',
  'Gym / Fitness': 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80',
  Chess: 'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&w=800&q=80',
  'Board Games': 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=800&q=80',
  Music: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80',
  Photography: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80',
  Painting: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=800&q=80',
  Dance: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=800&q=80',
  Cooking: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=800&q=80',
  Gaming: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?auto=format&fit=crop&w=800&q=80',
  Yoga: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=800&q=80',
  Climbing: 'https://images.unsplash.com/photo-1522163182402-834f871fd851?auto=format&fit=crop&w=800&q=80',
};

// Aliases for matching common variants
const HOBBY_ALIASES: Record<string, string> = {
  batminton: 'Badminton',
  gym: 'Gym / Fitness',
  fitness: 'Gym / Fitness',
  workout: 'Gym / Fitness',
  'table tennis': 'Table Tennis',
  tt: 'Table Tennis',
  pingpong: 'Table Tennis',
  'board games': 'Board Games',
  boardgame: 'Board Games',
};

/**
 * Returns a canonical, realistic photography URL for a given hobby name or title.
 * Never falls back to Tennis for unrelated hobbies.
 */
export function getHobbyImageUrl(hobbyName?: string | null, titleFallback?: string | null): string {
  // 1. Direct match on hobbyName
  if (hobbyName) {
    const trimmed = hobbyName.trim();
    const exact = Object.keys(HOBBY_IMAGES).find(
      (k) => k.toLowerCase() === trimmed.toLowerCase()
    );
    if (exact) return HOBBY_IMAGES[exact];

    const aliasTarget = HOBBY_ALIASES[trimmed.toLowerCase()];
    if (aliasTarget && HOBBY_IMAGES[aliasTarget]) return HOBBY_IMAGES[aliasTarget];

    // Substring match on hobbyName
    for (const key of Object.keys(HOBBY_IMAGES)) {
      if (trimmed.toLowerCase().includes(key.toLowerCase()) || key.toLowerCase().includes(trimmed.toLowerCase())) {
        return HOBBY_IMAGES[key];
      }
    }
  }

  // 2. Keyword scan on titleFallback (e.g., "Sunday Box Cricket" -> Cricket)
  if (titleFallback) {
    const titleLower = titleFallback.toLowerCase();
    for (const key of Object.keys(HOBBY_IMAGES)) {
      if (titleLower.includes(key.toLowerCase())) {
        return HOBBY_IMAGES[key];
      }
    }
    for (const [alias, target] of Object.entries(HOBBY_ALIASES)) {
      if (titleLower.includes(alias)) {
        return HOBBY_IMAGES[target];
      }
    }
  }

  return DEFAULT_ACTIVITY_BANNER;
}

export const ACTIVITY_BANNERS = {
  tennisMatch: 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=800&q=80',
  sunsetHike: 'https://images.unsplash.com/photo-1501555088652-021faa106b9b?auto=format&fit=crop&w=800&q=80',
  badmintonGame: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=800&q=80',
  morningRun: 'https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?auto=format&fit=crop&w=800&q=80',
  cyclingGroup: 'https://images.unsplash.com/photo-1541625602330-2277a4c46182?auto=format&fit=crop&w=800&q=80',
  friendlyMatch: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80',
};

export const VENUE_IMAGES: Record<string, string> = {
  'Ace Tennis Club': 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=800&q=80',
  'Smash Arena': 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=800&q=80',
  'PlayAll Sports Center': 'https://images.unsplash.com/photo-1519766304817-4f37bda74a29?auto=format&fit=crop&w=800&q=80',
  'GamePoint Turf': 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=800&q=80',
  'NES Football': 'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=800&q=80',
  default: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80',
};

import {
  AVATAR_IMAGES,
  DEFAULT_AVATARS,
  getCanonicalAvatarUrl,
  isIllustrationUrl,
  isRealPhotoUrl,
  getInitials,
  getAvatarCacheKey,
} from '../utils/avatar';

export {
  AVATAR_IMAGES,
  DEFAULT_AVATARS,
  getCanonicalAvatarUrl,
  isIllustrationUrl,
  isRealPhotoUrl,
  getInitials,
  getAvatarCacheKey,
};

/**
 * Returns a realistic portrait photo URL for a user given their display name or ID.
 * Uses the canonical avatar resolution system.
 */
export function getAvatarImageUrl(nameOrId?: string): string {
  return getCanonicalAvatarUrl(nameOrId);
}

/**
 * Returns a realistic venue photo URL.
 */
export function getVenueImageUrl(venueName?: string): string {
  if (!venueName) return VENUE_IMAGES.default;
  const match = Object.keys(VENUE_IMAGES).find((k) =>
    venueName.toLowerCase().includes(k.toLowerCase())
  );
  return match ? VENUE_IMAGES[match] : VENUE_IMAGES.default;
}
