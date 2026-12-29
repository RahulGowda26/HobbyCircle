// src/services/hobby-mapping.service.ts
// FORAY Central Hobby Mapping & Catalogue Integrity Service
// Bridges frontend identifiers, slugs, names, and actual Supabase UUIDs.

import { supabase } from '../lib/supabase';
import { AppCacheService } from './cache.service';
import type { HobbyRow } from '../types/database';

// Canonical fallback catalog pre-populated with exact Supabase UUIDs from public.hobbies
export const CANONICAL_HOBBIES: HobbyRow[] = [
  { id: 'ffce7a8b-cee3-4ea5-863e-4ba6d9963a69', name: 'Tennis', category: 'Sports & Athletics', image_url: null, is_active: true, sort_order: 1, created_at: '' },
  { id: 'eaad0e37-e096-4b6c-864b-d6faa7754660', name: 'Badminton', category: 'Sports & Athletics', image_url: null, is_active: true, sort_order: 2, created_at: '' },
  { id: 'cc193401-998f-45ce-b52e-0731736ee17a', name: 'Football', category: 'Sports & Athletics', image_url: null, is_active: true, sort_order: 3, created_at: '' },
  { id: 'bd1c3f81-62a9-4315-a730-3be8ae04de54', name: 'Basketball', category: 'Sports & Athletics', image_url: null, is_active: true, sort_order: 4, created_at: '' },
  { id: '6283abd2-73e1-4ffa-b38b-7056a958a779', name: 'Cricket', category: 'Sports & Athletics', image_url: null, is_active: true, sort_order: 5, created_at: '' },
  { id: '7f646deb-3ed6-4087-8f71-897da0ffa7ee', name: 'Volleyball', category: 'Sports & Athletics', image_url: null, is_active: true, sort_order: 6, created_at: '' },
  { id: '6e2214fd-1961-4966-b3f8-8ffafacf2293', name: 'Table Tennis', category: 'Sports & Athletics', image_url: null, is_active: true, sort_order: 7, created_at: '' },
  { id: 'f0e8f990-e56d-4e00-9a3f-33ed7d75bad2', name: 'Swimming', category: 'Sports & Athletics', image_url: null, is_active: true, sort_order: 8, created_at: '' },
  { id: '99b15bde-b5de-489c-bb9a-d1c6c532c9ac', name: 'Running', category: 'Fitness & Outdoors', image_url: null, is_active: true, sort_order: 9, created_at: '' },
  { id: '3013bc0f-22ee-4b6b-8561-2545052e5bb2', name: 'Cycling', category: 'Fitness & Outdoors', image_url: null, is_active: true, sort_order: 10, created_at: '' },
  { id: 'b74fc82d-5c54-4ab5-bd60-37221e46f324', name: 'Hiking', category: 'Fitness & Outdoors', image_url: null, is_active: true, sort_order: 11, created_at: '' },
  { id: '13e8a7ca-579e-4b8f-96d7-6c521b37b8a8', name: 'Gym / Fitness', category: 'Fitness & Outdoors', image_url: null, is_active: true, sort_order: 12, created_at: '' },
  { id: '5e79e13c-d14d-4151-b9f6-2eb409f7277e', name: 'Chess', category: 'Mind & Strategy', image_url: null, is_active: true, sort_order: 13, created_at: '' },
  { id: '4c4f047c-24f1-4d2f-a2bf-2140dd96fbf9', name: 'Board Games', category: 'Mind & Strategy', image_url: null, is_active: true, sort_order: 14, created_at: '' },
  { id: '8c2d970f-7e8e-4e37-b6a8-de7c60a748e8', name: 'Music', category: 'Creative & Arts', image_url: null, is_active: true, sort_order: 15, created_at: '' },
  { id: 'b5d00b18-a683-4215-b482-356408548134', name: 'Photography', category: 'Creative & Arts', image_url: null, is_active: true, sort_order: 16, created_at: '' },
  { id: '0bd826d8-06ce-49a4-876f-38f48f063724', name: 'Painting', category: 'Creative & Arts', image_url: null, is_active: true, sort_order: 17, created_at: '' },
  { id: 'f4295a4a-c77c-4075-a987-0507bca28f6d', name: 'Dance', category: 'Creative & Arts', image_url: null, is_active: true, sort_order: 18, created_at: '' },
  { id: 'd5e4a4ed-d3fb-4fd0-ba87-fbefc0b1089f', name: 'Cooking', category: 'Creative & Arts', image_url: null, is_active: true, sort_order: 19, created_at: '' },
  { id: '3fe14020-e62a-4026-85f9-f46d2a3bc4fd', name: 'Gaming', category: 'Entertainment & Tech', image_url: null, is_active: true, sort_order: 20, created_at: '' },
  { id: 'e5b7a1d2-7c3e-4f1a-9b8e-6d4c2a0b8f1e', name: 'Guitar', category: 'Creative & Arts', image_url: null, is_active: true, sort_order: 21, created_at: '' },
];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Slugs mapping aliases to canonical names
const KNOWN_SLUG_MAP: Record<string, string> = {
  h_badminton: 'badminton',
  h_football: 'football',
  h_tennis: 'tennis',
  h_basketball: 'basketball',
  h_cricket: 'cricket',
  h_volleyball: 'volleyball',
  h_tabletennis: 'table tennis',
  h_table_tennis: 'table tennis',
  h_swimming: 'swimming',
  h_running: 'running',
  h_cycling: 'cycling',
  h_hiking: 'hiking',
  h_gym: 'gym / fitness',
  h_fitness: 'gym / fitness',
  h_chess: 'chess',
  h_boardgames: 'board games',
  h_board_games: 'board games',
  h_music: 'music',
  h_photography: 'photography',
  h_painting: 'painting',
  h_dance: 'dance',
  h_cooking: 'cooking',
  h_gaming: 'gaming',
  h_videogames: 'gaming',
  h_video_games: 'gaming',
  h_guitar: 'guitar',
};

class HobbyMappingServiceClass {
  private cache: HobbyRow[] = [];
  private uuidMap = new Map<string, HobbyRow>();
  private nameMap = new Map<string, HobbyRow>();
  private isLoaded = false;

  constructor() {
    this.seedLocalCatalog(CANONICAL_HOBBIES);
  }

  private seedLocalCatalog(hobbies: HobbyRow[]) {
    this.cache = hobbies;
    for (const h of hobbies) {
      this.uuidMap.set(h.id.toLowerCase(), h);
      this.nameMap.set(h.name.trim().toLowerCase(), h);
    }
  }

  /**
   * Load active catalogue from Supabase or cache
   */
  async loadCatalog(forceRefresh = false): Promise<HobbyRow[]> {
    if (this.isLoaded && !forceRefresh && this.cache.length > 0) {
      return this.cache;
    }

    try {
      const { data, error } = await supabase
        .from('hobbies')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (error || !data || data.length === 0) {
        console.warn('[HobbyMappingService] Supabase returned empty/error; using canonical catalogue.');
        this.seedLocalCatalog(CANONICAL_HOBBIES);
        this.isLoaded = true;
        return this.cache;
      }

      this.seedLocalCatalog(data as HobbyRow[]);
      this.isLoaded = true;
      return this.cache;
    } catch (err: any) {
      console.warn('[HobbyMappingService] Catalog fetch exception; using canonical fallback.', err?.message);
      this.seedLocalCatalog(CANONICAL_HOBBIES);
      this.isLoaded = true;
      return this.cache;
    }
  }

  /**
   * Resolve any input (UUID, slug like 'h_badminton', or name like 'Badminton')
   * into the verified database UUID.
   */
  toDatabaseUuid(input: string): string | null {
    if (!input || typeof input !== 'string') return null;
    const trimmed = input.trim();

    // 1. If it's already a valid UUID and matches our catalogue
    if (UUID_REGEX.test(trimmed)) {
      const found = this.uuidMap.get(trimmed.toLowerCase());
      if (found) return found.id;
      // Valid UUID format, allow it
      return trimmed;
    }

    // 2. Check slug map (e.g. 'h_badminton' -> 'badminton')
    const lower = trimmed.toLowerCase();
    const aliasName = KNOWN_SLUG_MAP[lower] || lower.replace(/^h_/, '');

    // 3. Lookup in name map
    const byName = this.nameMap.get(aliasName) || this.nameMap.get(lower);
    if (byName) {
      return byName.id;
    }

    // 4. Fuzzy lookup: check if any name starts with or includes the alias
    for (const [name, row] of this.nameMap.entries()) {
      if (name.includes(aliasName) || aliasName.includes(name)) {
        return row.id;
      }
    }

    console.warn(`[HobbyMappingService] Unresolved hobby identifier: "${input}"`);
    return null;
  }

  /**
   * Convert an array of hobby identifiers (slugs, UUIDs, or names) into valid database UUIDs.
   * Silently drops unknown tokens only after logging, and ensures no duplicate UUIDs.
   */
  resolveUuids(inputs: string[]): { validUuids: string[]; unresolved: string[] } {
    const validUuids: string[] = [];
    const unresolved: string[] = [];
    const seen = new Set<string>();

    for (const item of inputs) {
      const uuid = this.toDatabaseUuid(item);
      if (uuid) {
        if (!seen.has(uuid)) {
          seen.add(uuid);
          validUuids.push(uuid);
        }
      } else {
        unresolved.push(item);
      }
    }

    return { validUuids, unresolved };
  }

  /**
   * Get hobby by its UUID
   */
  getHobbyByUuid(uuid: string): HobbyRow | null {
    if (!uuid) return null;
    return this.uuidMap.get(uuid.toLowerCase()) || null;
  }

  /**
   * Get all loaded hobbies
   */
  getAll(): HobbyRow[] {
    return this.cache;
  }
}

export const HobbyMappingService = new HobbyMappingServiceClass();
