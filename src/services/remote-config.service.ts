// RemoteConfigService — Centralized remote application configuration management
// Fetches versioned app experiences published via FORAY Control, caches to AsyncStorage
// for instant offline startup, and safely handles unknown or disabled components.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { AppCacheService } from './cache.service';
import { getAppEnvironment, type AppEnvironment } from '../config/environment';

export type SectionComponentType =
  | 'header'
  | 'search_bar'
  | 'quick_access'
  | 'friends_circle'
  | 'spotlight_carousel'
  | 'your_plans'
  | 'made_for_you'
  | 'community_highlights'
  | 'map_preview'
  | 'people_cards'
  | 'joined_communities'
  | 'social_feed'
  | 'closing_banner'
  | 'custom_banner';

export interface AppSectionTargeting {
  audience: 'all' | 'verified' | 'new_users' | 'unverified';
  min_app_version?: string;
  location_city?: string;
}

export interface AppSectionConfig {
  id: string;
  type: SectionComponentType | string;
  title: string;
  subtitle?: string;
  enabled: boolean;
  order: number;
  is_system?: boolean;
  config?: Record<string, any>;
  targeting?: AppSectionTargeting;
}

export interface AppBannerConfig {
  id: string;
  title: string;
  subtitle?: string;
  image_url?: string;
  action_url?: string;
  action_label?: string;
  background_color?: string;
  enabled: boolean;
  placement?: 'top' | 'middle' | 'bottom';
}

export interface RemoteAppConfig {
  config_id?: string;
  version: number;
  scope: string;
  environment: string;
  title: string;
  published_at: string;
  is_fallback: boolean;
  sections: AppSectionConfig[];
  banners: AppBannerConfig[];
  theme_overrides?: {
    seasonal_mode?: string;
    accent_color?: string;
    [key: string]: any;
  };
}

/**
 * Standard Canonical Fallback Configuration
 * Used when offline before first sync or if remote retrieval fails.
 */
export const DEFAULT_HOME_CONFIG: RemoteAppConfig = {
  version: 1,
  scope: 'home_screen',
  environment: 'dev',
  title: 'Canonical Fallback Experience',
  published_at: new Date().toISOString(),
  is_fallback: true,
  sections: [
    {
      id: 'sec_header',
      type: 'header',
      title: 'Brand Header & Profile',
      enabled: true,
      order: 1,
      is_system: true,
    },
    {
      id: 'sec_quick_access',
      type: 'quick_access',
      title: 'Quick Access Controls',
      enabled: true,
      order: 2,
    },
    {
      id: 'sec_friends_circle',
      type: 'friends_circle',
      title: 'Friends Circle',
      enabled: true,
      order: 3,
    },
    {
      id: 'sec_my_activities',
      type: 'my_activities',
      title: 'My Activities',
      enabled: true,
      order: 4,
    },
    {
      id: 'sec_joined_communities',
      type: 'joined_communities',
      title: 'My Communities',
      enabled: true,
      order: 5,
    },
    {
      id: 'sec_community_highlights',
      type: 'community_highlights',
      title: 'Community Highlights',
      enabled: true,
      order: 6,
    },
  ],
  banners: [],
  theme_overrides: {
    seasonal_mode: 'default',
  },
};

export const SUPPORTED_COMPONENT_TYPES = new Set<string>([
  'header',
  'search_bar',
  'quick_access',
  'friends_circle',
  'spotlight_carousel',
  'your_plans',
  'people_cards',
  'for_you',
  'discover_for_you',
  'made_for_you',
  'activities_around_you',
  'community_highlights',
  'places_to_explore',
  'your_circle',
  'joined_communities',
  'map_preview',
  'social_feed',
  'closing_banner',
  'custom_banner',
]);

export const CANONICAL_SECTION_ORDER: Record<string, number> = {
  header: 1,
  quick_access: 2,
  spotlight_carousel: 3,
  your_plans: 4,
  community_highlights: 5,
  for_you: 6,
  discover_for_you: 6,
  made_for_you: 6,
  activities_around_you: 6,
  people_cards: 7,
  places_to_explore: 8,
  your_circle: 9,
  joined_communities: 9,
  social_feed: 10,
  closing_banner: 11,
};

const STORAGE_KEY_PREFIX = 'foray_remote_config_';
const CACHE_KEY_PREFIX = 'cache_remote_config_';

export class RemoteConfigService {
  /**
   * Clears the in-memory cache for a given scope and environment.
   */
  static invalidateCache(scope = 'home_screen', environment?: AppEnvironment): void {
    const resolvedEnv = environment || getAppEnvironment();
    const memoryKey = `${CACHE_KEY_PREFIX}${scope}_${resolvedEnv}`;
    AppCacheService.invalidate(memoryKey);
  }

  /**
   * Retrieves active published configuration for the given scope.
   * Priority: In-Memory Cache -> Remote Supabase RPC -> Persistent AsyncStorage -> Hardcoded Fallback.
   */
  static async getActiveConfig(
    scope = 'home_screen',
    environment?: AppEnvironment,
    userId?: string,
    forceRefresh = false
  ): Promise<RemoteAppConfig> {
    const resolvedEnv = environment || getAppEnvironment();
    const memoryKey = `${CACHE_KEY_PREFIX}${scope}_${resolvedEnv}`;
    const storageKey = `${STORAGE_KEY_PREFIX}${scope}_${resolvedEnv}`;

    // 1. Invalidate or inspect in-memory cache
    if (forceRefresh) {
      AppCacheService.invalidate(memoryKey);
    } else {
      const memoryCached = AppCacheService.get<RemoteAppConfig>(memoryKey);
      if (memoryCached) {
        if (__DEV__) {
          console.log('[RemoteConfig][DIAGNOSTIC] Cache hit (in-memory):', {
            environment: resolvedEnv,
            version: memoryCached.version,
          });
        }
        return memoryCached;
      }
    }

    try {
      // 2. Fetch remote published configuration from Supabase
      const { data, error } = await supabase.rpc('foray_get_active_app_config', {
        p_scope: scope,
        p_environment: resolvedEnv,
        p_app_version: '1.0.0',
        p_user_id: userId || null,
      });

      if (!error && data && Array.isArray((data as any).sections)) {
        const validatedSections = this.validateAndSortSections(data.sections, data.version);
        const remoteConfig: RemoteAppConfig = {
          config_id: data.config_id,
          version: data.version || 1,
          scope: data.scope || scope,
          environment: data.environment || resolvedEnv,
          title: data.title || 'Published Configuration',
          published_at: data.published_at || new Date().toISOString(),
          is_fallback: Boolean(data.is_fallback),
          sections: validatedSections,
          banners: Array.isArray(data.banners) ? data.banners : [],
          theme_overrides: data.theme_overrides || {},
        };

        const existingCached = AppCacheService.get<RemoteAppConfig>(memoryKey);
        if (__DEV__ && existingCached && existingCached.version !== remoteConfig.version) {
          console.log(
            `[RemoteConfig][DIAGNOSTIC] Configuration version transition detected: v${existingCached.version} -> v${remoteConfig.version}. Replacing cache.`
          );
        }

        if (__DEV__) {
          console.log('[RemoteConfig][DIAGNOSTIC] Network fetch success:', {
            environment: resolvedEnv,
            version: remoteConfig.version,
          });
        }

        // Cache in memory (TTL: 30 seconds for responsive updates)
        AppCacheService.set(memoryKey, remoteConfig, 30 * 1000);

        // Asynchronously persist to AsyncStorage for offline startup (replaces stale offline cache)
        AsyncStorage.setItem(storageKey, JSON.stringify(remoteConfig)).catch(() => {});

        return remoteConfig;
      } else if (error) {
        console.warn('[RemoteConfig] Supabase RPC returned error:', error.message);
      }
    } catch (fetchErr) {
      console.warn('[RemoteConfig] Remote fetch failed, using cached storage:', fetchErr);
    }

    // 3. Fallback to persisted AsyncStorage cache if offline
    try {
      const rawStored = await AsyncStorage.getItem(storageKey);
      if (rawStored) {
        const parsed = JSON.parse(rawStored) as RemoteAppConfig;
        if (parsed && Array.isArray(parsed.sections)) {
          parsed.sections = this.validateAndSortSections(parsed.sections, parsed.version);
          console.log('[RemoteConfig][DIAGNOSTIC] Offline storage fallback hit:', {
            environment: resolvedEnv,
            version: parsed.version,
            fetchTimestamp: new Date().toISOString(),
            publishedAt: parsed.published_at,
            sectionsCount: parsed.sections.length,
            components: parsed.sections.map((s) => s.type),
            cacheState: 'async_storage_offline',
          });
          AppCacheService.set(memoryKey, parsed, 60 * 1000);
          return parsed;
        }
      }
    } catch (storageErr) {
      console.warn('[RemoteConfig] AsyncStorage retrieval failed:', storageErr);
    }

    // 4. Safe hardcoded fallback
    console.warn('[RemoteConfig][DIAGNOSTIC] Reverting to hardcoded default fallback experience');
    return DEFAULT_HOME_CONFIG;
  }

  /**
   * Reconciles remote configuration with the approved 12-section FORAY Home specification:
   * 1. Header -> 2. Quick Access -> 3. Spotlight -> 4. Your Next Plan -> 5. People ->
   * 6. Recommended for You -> 7. Activities Around You -> 8. Community Highlights ->
   * 9. Places to Explore -> 10. Your Communities -> 11. Around FORAY -> 12. Closing Banner.
   *
   * Preserves:
   * - Remote enable/disable toggles (if a section has enabled === false in remote config, it is disabled)
   * - Remote configuration parameters (config, targeting)
   * - Dynamic remote reordering for modern configs (version >= 7)
   * - Gracefully normalizes legacy configs (version < 7, which lacked the 12-section layout)
   */
  private static validateAndSortSections(sections: any[], version = 1): AppSectionConfig[] {
    const isLegacyConfig =
      Number(version) < 7 || !sections.some((s) => s?.type === 'for_you' || s?.type === 'discover_for_you');

    // Filter out unsupported components and map by type
    const remoteSectionsByType = new Map<string, any>();
    for (const s of sections) {
      if (!s || typeof s.type !== 'string') continue;
      if (!SUPPORTED_COMPONENT_TYPES.has(s.type)) {
        console.warn(
          `[RemoteConfig][DIAGNOSTIC] Unsupported component warning: "${s.type}" (id: ${s.id}) is not supported. Skipping.`
        );
        continue;
      }
      remoteSectionsByType.set(s.type, s);
    }

    const mergedList: AppSectionConfig[] = [];

    // Reconcile all canonical sections
    for (const defaultSec of DEFAULT_HOME_CONFIG.sections) {
      const remoteSec =
        remoteSectionsByType.get(defaultSec.type) ||
        (defaultSec.type === 'for_you'
          ? remoteSectionsByType.get('discover_for_you') ||
            remoteSectionsByType.get('made_for_you') ||
            remoteSectionsByType.get('activities_around_you')
          : undefined) ||
        (defaultSec.type === 'your_circle'
          ? remoteSectionsByType.get('joined_communities')
          : undefined);

      if (remoteSec) {
        // If explicitly disabled remotely, skip
        if (remoteSec.enabled === false) {
          continue;
        }

        const resolvedOrder = isLegacyConfig
          ? CANONICAL_SECTION_ORDER[defaultSec.type] ?? defaultSec.order
          : Number(remoteSec.order) || (CANONICAL_SECTION_ORDER[defaultSec.type] ?? defaultSec.order);

        mergedList.push({
          id: remoteSec.id || defaultSec.id,
          type: defaultSec.type,
          title:
            defaultSec.type === 'for_you'
              ? 'For You'
              : defaultSec.type === 'your_circle'
              ? 'Your Circle'
              : remoteSec.title || defaultSec.title,
          subtitle: remoteSec.subtitle || defaultSec.subtitle,
          enabled: true,
          order: resolvedOrder,
          is_system: Boolean(remoteSec.is_system ?? defaultSec.is_system),
          config: { ...defaultSec.config, ...remoteSec.config },
          targeting: remoteSec.targeting || defaultSec.targeting,
        });
      } else {
        // Canonical section missing from remote config -> add with canonical order
        mergedList.push({
          ...defaultSec,
          order: CANONICAL_SECTION_ORDER[defaultSec.type] ?? defaultSec.order,
        });
      }
    }

    // Include any additional supported custom sections from remote config
    for (const s of sections) {
      if (!s || typeof s.type !== 'string' || s.enabled === false) continue;
      if (!SUPPORTED_COMPONENT_TYPES.has(s.type)) continue;

      const isCanonical = DEFAULT_HOME_CONFIG.sections.some(
        (def) =>
          def.type === s.type ||
          (def.type === 'for_you' &&
            (s.type === 'discover_for_you' || s.type === 'made_for_you' || s.type === 'activities_around_you')) ||
          (def.type === 'your_circle' && s.type === 'joined_communities')
      );
      if (isCanonical) continue;

      mergedList.push({
        id: s.id || `sec_${s.type}`,
        type: s.type,
        title: s.title || '',
        subtitle: s.subtitle,
        enabled: true,
        order: Number(s.order) || 99,
        is_system: Boolean(s.is_system),
        config: s.config || {},
        targeting: s.targeting,
      });
    }

    return mergedList.sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  }
}

