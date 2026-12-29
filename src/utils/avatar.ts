// src/utils/avatar.ts
// FORAY — Central Canonical Avatar Resolution Engine
// Single source of truth for user profile image resolution across the entire application:
// - Discover People portrait cards
// - Full Person Profile (PersonProfileScreen)
// - Current User Profile (ProfileScreen & ProfileCoverHero)
// - Home Screen people suggestions and friend cards
// - Chat list & active chat headers
// - Community member rosters & attendee lists
// - Notification & Updates centre
// Eliminates profile image mismatches (e.g. Unsplash photo in Discover vs illustrated avatar in Profile).

export const AVATAR_IMAGES: Record<string, string> = {
  Aarav: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=400&q=80',
  Sneha: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
  Vihaan: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
  Diya: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
  Kabir: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
  Ananya: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80',
  Meera: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
  Arjun: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80',
  Rahul: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=400&q=80',
  Brew: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
  Rishanth: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
  Neha: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
  Rohan: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=400&q=80',
  Karthik: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=400&q=80',
};

export const DEFAULT_AVATARS: string[] = [
  'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80',
];

const ILLUSTRATION_PATTERNS = [
  '.svg',
  'api.dicebear.com',
  'notionists',
  'openpeeps',
  'bottts',
  'cartoon',
  'avatar.iran.liara.run',
  'robohash',
  'multiavatar',
  'avataaars',
];

/**
 * Determines whether a given avatar URL represents a synthetic/illustrated avatar or SVG.
 */
export function isIllustrationUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const lower = url.toLowerCase();
  return ILLUSTRATION_PATTERNS.some((pattern) => lower.includes(pattern));
}

/**
 * Validates if a URL is an authentic uploaded photo or hosted realistic photograph.
 */
export function isRealPhotoUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://') && !trimmed.startsWith('file://')) {
    return false;
  }
  return !isIllustrationUrl(trimmed);
}

/**
 * Computes neutral uppercase initials from a person's name (e.g. "Meera" -> "M", "Sneha Rao" -> "SR").
 */
export function getInitials(name?: string | null): string {
  if (!name || typeof name !== 'string') return '';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

/**
 * Returns a stable cache key combining user ID and resolved URL to avoid cache collisions.
 */
export function getAvatarCacheKey(userId?: string | null, avatarUrl?: string | null): string {
  const uid = userId ? String(userId).trim() : 'anonymous';
  const url = avatarUrl ? String(avatarUrl).trim() : 'none';
  return `avatar_${uid}_${url}`;
}

export type AvatarResolutionInput =
  | {
      id?: string | null;
      user_id?: string | null;
      avatar_url?: string | null;
      profile_photo_url?: string | null;
      photo_url?: string | null;
      first_name?: string | null;
      last_name?: string | null;
      name?: string | null;
      full_name?: string | null;
      username?: string | null;
      [key: string]: any;
    }
  | string
  | null
  | undefined;

/**
 * Canonical Avatar Resolver.
 * Guaranteed to return the exact same image URL across ALL screens for the same user.
 *
 * Rules:
 * 1. If an actual uploaded photograph exists in Supabase storage or an authentic hosted photo URL,
 *    use it directly.
 * 2. If the URL is missing or points to an illustrated avatar (SVG/Dicebear), look up the user's
 *    canonical photo from curated authentic photography.
 * 3. Fallback selection is 100% deterministic by name or user ID, never random.
 */
export function getCanonicalAvatarUrl(input: AvatarResolutionInput): string {
  if (!input) return DEFAULT_AVATARS[0];

  // Case A: Input is a string
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('file://')) {
      if (isRealPhotoUrl(trimmed)) {
        return trimmed;
      }
      // If it is an illustration URL, resolve via default deterministic hash
      return resolveFallbackByIdentifier(trimmed);
    }
    // String is a name or ID
    return resolveFallbackByIdentifier(trimmed);
  }

  // Case B: Input is an object (profile, user, or match)
  const candidateUrl =
    input.avatar_url || input.profile_photo_url || input.photo_url || null;

  if (candidateUrl && typeof candidateUrl === 'string' && isRealPhotoUrl(candidateUrl)) {
    return candidateUrl.trim();
  }

  // Candidate is either missing or an illustrated SVG — resolve canonical fallback
  const identifier =
    input.first_name ||
    input.name ||
    input.full_name ||
    input.username ||
    input.id ||
    input.user_id ||
    '';

  return resolveFallbackByIdentifier(identifier);
}

function resolveFallbackByIdentifier(identifier?: string | null): string {
  if (!identifier || typeof identifier !== 'string') {
    return DEFAULT_AVATARS[0];
  }

  const trimmed = identifier.trim();

  // 1. Direct or substring match in curated AVATAR_IMAGES
  const lower = trimmed.toLowerCase();
  for (const [name, url] of Object.entries(AVATAR_IMAGES)) {
    if (lower.includes(name.toLowerCase())) {
      return url;
    }
  }

  // 2. Deterministic hash fallback
  let hash = 0;
  for (let i = 0; i < trimmed.length; i++) {
    hash = ((hash << 5) - hash + trimmed.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % DEFAULT_AVATARS.length;
  return DEFAULT_AVATARS[index];
}
