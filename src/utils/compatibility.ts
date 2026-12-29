// src/utils/compatibility.ts
// Deterministic Hobby Compatibility Calculation
// Formula: Match % = (Number of shared unique hobbies / Number of unique hobbies across both users) * 100

export interface HobbyItemLike {
  hobby_id?: string;
  id?: string;
  name?: string;
  hobby?: {
    id?: string;
    name?: string;
  } | null;
}

export function normalizeHobbyName(name?: string | null): string {
  if (!name) return '';
  return name.trim().toLowerCase();
}

/**
 * Extracts a normalized unique list of hobby names from a list of hobbies.
 */
export function extractUniqueHobbyNames(hobbies: (string | HobbyItemLike)[] = []): string[] {
  const uniqueNames = new Set<string>();
  for (const item of hobbies) {
    if (!item) continue;
    if (typeof item === 'string') {
      const norm = normalizeHobbyName(item);
      if (norm) uniqueNames.add(norm);
    } else {
      const name = item.hobby?.name || item.name;
      const norm = normalizeHobbyName(name);
      if (norm) {
        uniqueNames.add(norm);
      } else if (item.hobby_id || item.id) {
        uniqueNames.add(normalizeHobbyName(item.hobby_id || item.id));
      }
    }
  }
  return Array.from(uniqueNames);
}

export interface HobbyCompatibilityResult {
  matchPercentage: number | null; // null if either profile has no hobbies
  sharedHobbies: string[];
  sharedCount: number;
  totalUniqueHobbies: number;
  displayText: string;
}

/**
 * Deterministic compatibility score:
 * (Number of shared unique hobbies / Number of unique hobbies across both users) * 100
 */
export function calculateHobbyCompatibility(
  currentUserHobbies: (string | HobbyItemLike)[] = [],
  candidateHobbies: (string | HobbyItemLike)[] = []
): HobbyCompatibilityResult {
  const userSet = new Set(extractUniqueHobbyNames(currentUserHobbies));
  const candidateSet = new Set(extractUniqueHobbyNames(candidateHobbies));

  if (userSet.size === 0 || candidateSet.size === 0) {
    return {
      matchPercentage: null,
      sharedHobbies: [],
      sharedCount: 0,
      totalUniqueHobbies: userSet.size + candidateSet.size,
      displayText: 'Add hobbies to improve your match',
    };
  }

  const sharedHobbies: string[] = [];
  userSet.forEach((h) => {
    if (candidateSet.has(h)) {
      sharedHobbies.push(h);
    }
  });

  const unionSize = new Set([...userSet, ...candidateSet]).size;
  const matchPercentage = unionSize > 0 ? Math.round((sharedHobbies.length / unionSize) * 100) : 0;

  return {
    matchPercentage,
    sharedHobbies,
    sharedCount: sharedHobbies.length,
    totalUniqueHobbies: unionSize,
    displayText: `${matchPercentage}% match`,
  };
}
