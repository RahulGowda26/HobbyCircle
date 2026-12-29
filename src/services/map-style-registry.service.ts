// src/services/map-style-registry.service.ts
// Central Map-Style Registry for HobbyCircle
// Manages real MapLibre styles: Dark Streets (Default), Light Streets, Outdoor (Topo), and Satellite Hybrid
// Handles persistence via AsyncStorage, style fallbacks, and real tile provider specifications.

export const MAP_PROVIDERS = {
  OPEN_FREE_MAP_DARK: 'https://tiles.openfreemap.org/styles/dark',
  OPEN_FREE_MAP_LIBERTY: 'https://tiles.openfreemap.org/styles/liberty',
  CARTO_DARK_MATTER: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
};

// Resilient AsyncStorage loader (uses @react-native-async-storage/async-storage in React Native and in-memory Map in tests)
let storageEngine: {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, val: string) => Promise<void>;
};

try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const asyncStorageMod = require('@react-native-async-storage/async-storage');
  storageEngine = asyncStorageMod.default || asyncStorageMod;
} catch {
  const memStore = new Map<string, string>();
  storageEngine = {
    getItem: async (key: string) => memStore.get(key) || null,
    setItem: async (key: string, val: string) => {
      memStore.set(key, val);
    },
  };
}

export type MapStyleId = 'dark_streets' | 'light_streets' | 'outdoor' | 'satellite';

export interface MapStylePreviewTheme {
  bg: string;
  road: string;
  water: string;
  park: string;
  label: string;
  route: string;
  casing: string;
}

export interface MapStyleDefinition {
  id: MapStyleId;
  name: string;
  tagline: string;
  description: string;
  providerName: string;
  attribution: string;
  /** Style spec can be a URL string or a MapLibre v8 StyleSpecification JSON object */
  styleSpec: string | Record<string, any>;
  availability: 'available' | 'unavailable' | 'key_required';
  routeColor: string;
  casingColor: string;
  accentColor: string;
  maxZoom: number;
  previewTheme: MapStylePreviewTheme;
}

const STORAGE_KEY = '@hobbicircle:preferred_map_style';
export const DEFAULT_MAP_STYLE_ID: MapStyleId = 'dark_streets';

// ─────────────────────────────────────────────────────────────────────────────
// Real MapLibre v8 Style Specifications for Raster Providers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * OpenTopoMap Style Specification (MapLibre v8)
 * Topographic contour ridges, hillshading, and green space / trail emphasis.
 */
export const OUTDOOR_MAPLIBRE_STYLE_SPEC = {
  version: 8,
  name: 'Outdoor Topo',
  sources: {
    'opentopomap-raster': {
      type: 'raster',
      tiles: [
        'https://a.tile.opentopomap.org/{z}/{x}/{y}.png',
        'https://b.tile.opentopomap.org/{z}/{x}/{y}.png',
        'https://c.tile.opentopomap.org/{z}/{x}/{y}.png',
      ],
      tileSize: 256,
      maxzoom: 17,
      attribution: 'Map data: © OpenStreetMap contributors, SRTM | Map style: © OpenTopoMap (CC-BY-SA)',
    },
  },
  layers: [
    {
      id: 'opentopomap-layer',
      type: 'raster',
      source: 'opentopomap-raster',
      minzoom: 0,
      maxzoom: 17,
    },
  ],
};

/**
 * ESRI World Imagery + World Boundaries & Places Reference Labels (MapLibre v8)
 * Genuine high-resolution satellite imagery with overlaid hybrid labels and roads.
 */
export const SATELLITE_HYBRID_MAPLIBRE_STYLE_SPEC = {
  version: 8,
  name: 'Satellite Hybrid',
  sources: {
    'esri-satellite-imagery': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution:
        'Tiles © Esri — Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
    },
    'esri-reference-labels': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: 'Esri, HERE, Garmin, © OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'esri-satellite-layer',
      type: 'raster',
      source: 'esri-satellite-imagery',
      minzoom: 0,
      maxzoom: 19,
    },
    {
      id: 'esri-reference-layer',
      type: 'raster',
      source: 'esri-reference-labels',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Map Style Definitions Registry
// ─────────────────────────────────────────────────────────────────────────────

export const MAP_STYLE_REGISTRY: Record<MapStyleId, MapStyleDefinition> = {
  dark_streets: {
    id: 'dark_streets',
    name: 'Dark Streets',
    tagline: 'Default • Low Glare',
    description:
      'Deep charcoal and navy background with clearly visible roads, readable street names, subtle waterways, and high-contrast route overlay.',
    providerName: 'OpenFreeMap',
    attribution: '© OpenStreetMap contributors, © OpenFreeMap',
    styleSpec: MAP_PROVIDERS.OPEN_FREE_MAP_DARK,
    availability: 'available',
    routeColor: '#00E676', // High-contrast electric green
    casingColor: '#000000',
    accentColor: '#00E676',
    maxZoom: 20,
    previewTheme: {
      bg: '#12141A',
      road: '#232936',
      water: '#14283D',
      park: '#13281E',
      label: '#7E8B9B',
      route: '#00E676',
      casing: '#000000',
    },
  },
  light_streets: {
    id: 'light_streets',
    name: 'Light Streets',
    tagline: 'Bright Outdoors • Crisp',
    description:
      'Clean light-grey and off-white background with distinct roads, parks, waterways, and labels. Optimized for bright outdoor conditions.',
    providerName: 'OpenFreeMap Liberty',
    attribution: '© OpenStreetMap contributors, © OpenFreeMap',
    styleSpec: MAP_PROVIDERS.OPEN_FREE_MAP_LIBERTY,
    availability: 'available',
    routeColor: '#0284C7', // Deep sky blue with dark casing
    casingColor: '#0F172A',
    accentColor: '#0284C7',
    maxZoom: 20,
    previewTheme: {
      bg: '#F1F5F9',
      road: '#FFFFFF',
      water: '#BAE6FD',
      park: '#DCFCE7',
      label: '#475569',
      route: '#0284C7',
      casing: '#0F172A',
    },
  },
  outdoor: {
    id: 'outdoor',
    name: 'Outdoor',
    tagline: 'Topographic • Trails',
    description:
      'Terrain and green-space emphasis with elevation contours, hillshading, trails, and waterways. Suitable for walking, hiking, and cycling.',
    providerName: 'OpenTopoMap',
    attribution: 'Map data: © OpenStreetMap contributors, SRTM | Map style: © OpenTopoMap (CC-BY-SA)',
    styleSpec: OUTDOOR_MAPLIBRE_STYLE_SPEC,
    availability: 'available',
    routeColor: '#00E5FF', // Bright cyan pops strongly against green/brown topography
    casingColor: '#0B132B',
    accentColor: '#10B981',
    maxZoom: 17,
    previewTheme: {
      bg: '#EAF3DE',
      road: '#CBD5E1',
      water: '#93C5FD',
      park: '#86EFAC',
      label: '#334155',
      route: '#00E5FF',
      casing: '#0B132B',
    },
  },
  satellite: {
    id: 'satellite',
    name: 'Satellite',
    tagline: 'High-Res Aerial • Hybrid',
    description:
      'Genuine satellite and aerial imagery with readable place labels and road boundaries. Complete real-world photographic detail.',
    providerName: 'Esri World Imagery',
    attribution:
      'Tiles © Esri — Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Aerogrid, IGN, IGP, and the GIS User Community',
    styleSpec: SATELLITE_HYBRID_MAPLIBRE_STYLE_SPEC,
    availability: 'available',
    routeColor: '#00E676', // Electric green route is razor sharp over satellite photography
    casingColor: '#000000',
    accentColor: '#38BDF8',
    maxZoom: 19,
    previewTheme: {
      bg: '#1C281F',
      road: '#374151',
      water: '#0B2238',
      park: '#143820',
      label: '#E5E7EB',
      route: '#00E676',
      casing: '#000000',
    },
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Service State & Event Bus
// ─────────────────────────────────────────────────────────────────────────────

type StyleChangeListener = (styleId: MapStyleId, definition: MapStyleDefinition) => void;

class MapStyleRegistryService {
  private currentStyleId: MapStyleId = DEFAULT_MAP_STYLE_ID;
  private isLoadedFromStorage = false;
  private listeners: Set<StyleChangeListener> = new Set();
  private pendingLoadPromise: Promise<MapStyleId> | null = null;

  constructor() {
    // Initiate background load immediately
    this.pendingLoadPromise = this.loadFromStorage();
  }

  /**
   * Load preferred map style from AsyncStorage
   */
  private async loadFromStorage(): Promise<MapStyleId> {
    try {
      const stored = await storageEngine.getItem(STORAGE_KEY);
      if (stored && stored in MAP_STYLE_REGISTRY) {
        this.currentStyleId = stored as MapStyleId;
      } else {
        this.currentStyleId = DEFAULT_MAP_STYLE_ID;
      }
    } catch {
      this.currentStyleId = DEFAULT_MAP_STYLE_ID;
    } finally {
      this.isLoadedFromStorage = true;
    }
    return this.currentStyleId;
  }

  /**
   * Get all registered style definitions in display order
   */
  public getAllStyles(): MapStyleDefinition[] {
    return [
      MAP_STYLE_REGISTRY.dark_streets,
      MAP_STYLE_REGISTRY.light_streets,
      MAP_STYLE_REGISTRY.outdoor,
      MAP_STYLE_REGISTRY.satellite,
    ];
  }

  /**
   * Get current style definition synchronously (using in-memory cached state)
   */
  public getCurrentStyleDefinition(): MapStyleDefinition {
    return MAP_STYLE_REGISTRY[this.currentStyleId] || MAP_STYLE_REGISTRY.dark_streets;
  }

  /**
   * Get current style ID synchronously
   */
  public getCurrentStyleId(): MapStyleId {
    return this.currentStyleId;
  }

  /**
   * Asynchronously get saved style ID, ensuring storage read has completed
   */
  public async getSavedStyleId(): Promise<MapStyleId> {
    if (!this.isLoadedFromStorage && this.pendingLoadPromise) {
      return this.pendingLoadPromise;
    }
    return this.currentStyleId;
  }

  /**
   * Get specific style definition by ID with fallback to Dark Streets
   */
  public getStyleDefinition(styleId: string | null | undefined): MapStyleDefinition {
    if (styleId && styleId in MAP_STYLE_REGISTRY) {
      return MAP_STYLE_REGISTRY[styleId as MapStyleId];
    }
    return MAP_STYLE_REGISTRY.dark_streets;
  }

  /**
   * Set and persist preferred map style
   * Notifies all registered listeners immediately
   */
  public async setPreferredStyle(styleId: MapStyleId): Promise<void> {
    if (!(styleId in MAP_STYLE_REGISTRY)) {
      console.warn(`[MapStyleRegistry] Invalid styleId: "${styleId}", defaulting to dark_streets`);
      styleId = DEFAULT_MAP_STYLE_ID;
    }

    if (this.currentStyleId === styleId) {
      return;
    }

    this.currentStyleId = styleId;
    const def = this.getCurrentStyleDefinition();

    // Persist to storage asynchronously
    try {
      await storageEngine.setItem(STORAGE_KEY, styleId);
    } catch (err) {
      console.warn('[MapStyleRegistry] Failed to persist preferred style to storage:', err);
    }

    // Notify listeners
    this.listeners.forEach((listener) => {
      try {
        listener(styleId, def);
      } catch (err) {
        console.error('[MapStyleRegistry] Error in style listener:', err);
      }
    });
  }

  /**
   * Subscribe to map style changes
   * @param listener Callback invoked whenever style changes
   * @returns Unsubscribe function
   */
  public subscribe(listener: StyleChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const mapStyleRegistry = new MapStyleRegistryService();
