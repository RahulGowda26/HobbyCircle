// AppCacheService — Centralized in-memory cache with in-flight deduplication & stale-while-revalidate freshness
// Ensures instant tab switching and zero duplicate API requests across tabs.

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttlMs: number;
}

export class AppCacheService {
  private static cache = new Map<string, CacheEntry<any>>();
  private static inFlight = new Map<string, Promise<any>>();
  private static generations = new Map<string, number>();

  // Default TTLs in milliseconds
  public static readonly TTL = {
    STATIC: 5 * 60 * 1000, // 5 min (hobbies, partners)
    PROFILE: 2 * 60 * 1000, // 2 min (user profile, location)
    FEED: 45 * 1000, // 45 sec (home feed, explore feed, profile screen)
    CHAT: 30 * 1000, // 30 sec (chat list)
  };

  /**
   * Synchronously retrieve cached data if it exists and has not expired.
   */
  static get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    const now = Date.now();
    if (now - entry.timestamp > entry.ttlMs) {
      return null;
    }
    return entry.data as T;
  }

  /**
   * Synchronously retrieve cached data even if expired (stale-while-revalidate).
   * Allows screens to render instantly from memory while background fetch is running.
   */
  static getStale<T>(key: string): { data: T | null; isStale: boolean } {
    const entry = this.cache.get(key);
    if (!entry) return { data: null, isStale: true };
    const now = Date.now();
    const isStale = now - entry.timestamp > entry.ttlMs;
    return { data: entry.data as T, isStale };
  }

  /**
   * Set or update cached entry.
   */
  static set<T>(key: string, data: T, ttlMs: number = this.TTL.FEED): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttlMs,
    });
  }

  /**
   * Fetch with in-flight promise deduplication and automatic caching.
   * Multiple simultaneous calls for the same key share the same Promise.
   */
  static async fetch<T>(
    key: string,
    fetcher: () => Promise<T>,
    options?: { ttlMs?: number; forceRefresh?: boolean }
  ): Promise<T> {
    const ttlMs = options?.ttlMs ?? this.TTL.FEED;
    const forceRefresh = options?.forceRefresh ?? false;

    // 1. Return fresh cached data if valid and forceRefresh is false
    if (!forceRefresh) {
      const cached = this.get<T>(key);
      if (cached !== null) {
        return cached;
      }
    }

    // 2. Return in-flight promise if one is already executing
    const existingPromise = this.inFlight.get(key);
    if (existingPromise) {
      return existingPromise as Promise<T>;
    }

    // 3. Launch new fetch with deduplication tracking
    const generation = this.generations.get(key) ?? 0;
    const promiseRef: { current?: Promise<T> } = {};
    promiseRef.current = (async () => {
      try {
        const result = await fetcher();
        // A user/session invalidation may happen while the request is pending.
        // Do not repopulate private cache entries with a prior user's response.
        if ((this.generations.get(key) ?? 0) === generation) {
          this.set<T>(key, result, ttlMs);
        }
        return result;
      } finally {
        if (this.inFlight.get(key) === promiseRef.current) {
          this.inFlight.delete(key);
        }
      }
    })();

    this.inFlight.set(key, promiseRef.current);
    return promiseRef.current;
  }

  /**
   * Invalidate cached keys matching a prefix or regex pattern.
   */
  static invalidate(pattern: string | RegExp): void {
    const keys = new Set([...this.cache.keys(), ...this.inFlight.keys()]);
    for (const key of keys) {
      const matches = typeof pattern === 'string'
        ? key.startsWith(pattern) || key.includes(pattern)
        : pattern.test(key);
      if (matches) {
        this.cache.delete(key);
        if (this.inFlight.has(key)) {
          this.generations.set(key, (this.generations.get(key) ?? 0) + 1);
          this.inFlight.delete(key);
        }
      }
    }
  }

  /**
   * Clear all cache entries (e.g. on user logout).
   */
  static clear(): void {
    for (const key of this.inFlight.keys()) {
      this.generations.set(key, (this.generations.get(key) ?? 0) + 1);
    }
    this.cache.clear();
    this.inFlight.clear();
  }
}
