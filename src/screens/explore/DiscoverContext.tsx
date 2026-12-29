// DiscoverContext — Shared discovery state between home, map and feed
// Single source of truth for search, location, filters and selection state.

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import type { ActivityWithDetails } from '../../types/database';
import type { UserMatchProfile } from '../../types/explore';
import type { CommunityWithDetails } from '../../types/community';
import type { VenueGroup } from '../../utils/mapClustering';
import {
  DEFAULT_POI_CATEGORIES,
  type MapPoiItem,
  type PoiCategory,
} from './components/DiscoveryPoiLayers';

export type DiscoveryType = 'all' | 'activities' | 'people' | 'communities' | 'places';

export interface DiscoveryLocation {
  city: string;
  latitude: number;
  longitude: number;
  radiusKm?: number;
}

export interface DiscoveryFilters {
  hobbyId?: string | null;
  hobbyName?: string | null;
  date?: 'today' | 'this_week' | 'this_weekend' | null;
  maxDistanceKm?: number | null;
  skillLevel?: string | null;
  hasAvailability?: boolean;
}

export type BottomSheetItem =
  | { kind: 'activity'; data: ActivityWithDetails }
  | { kind: 'venue'; data: VenueGroup }
  | { kind: 'poi'; data: MapPoiItem }
  | { kind: 'person'; data: UserMatchProfile }
  | { kind: 'community'; data: CommunityWithDetails };

interface DiscoverContextValue {
  // Search
  searchQuery: string;
  setSearchQuery: (q: string) => void;

  // Discovery type (tab)
  activeType: DiscoveryType;
  setActiveType: (t: DiscoveryType) => void;

  // Location
  discoveryLocation: DiscoveryLocation;
  setDiscoveryLocation: (loc: DiscoveryLocation) => void;

  // Filters
  filters: DiscoveryFilters;
  setFilters: (f: DiscoveryFilters) => void;
  clearFilters: () => void;

  // Map state
  mapCenter: [number, number]; // [lng, lat]
  setMapCenter: (c: [number, number]) => void;
  userCoordinates: [number, number] | null; // [lng, lat] when GPS permitted
  setUserCoordinates: (c: [number, number] | null) => void;
  cameraTrigger: number;
  bumpCameraTrigger: () => void;
  mapZoom: number;
  setMapZoom: (z: number) => void;

  // Bottom sheet selected item
  selectedItem: BottomSheetItem | null;
  setSelectedItem: React.Dispatch<React.SetStateAction<BottomSheetItem | null>>;

  // Full screen map visibility
  isFullMapOpen: boolean;
  setIsFullMapOpen: (open: boolean) => void;

  // Filter sheet visibility
  isFilterSheetOpen: boolean;
  setIsFilterSheetOpen: (open: boolean) => void;

  // POI layer category toggles
  activePoiCategories: PoiCategory[];
  togglePoiCategory: (category: PoiCategory) => void;
}

const DEFAULT_LOCATION: DiscoveryLocation = {
  city: 'Bengaluru',
  latitude: 12.9716,
  longitude: 77.5946,
  radiusKm: 25,
};

const DiscoverContext = createContext<DiscoverContextValue | null>(null);

export function DiscoverProvider({ children }: { children: React.ReactNode }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeType, setActiveType] = useState<DiscoveryType>('all');
  const [discoveryLocation, setDiscoveryLocation] = useState<DiscoveryLocation>(DEFAULT_LOCATION);
  const [filters, setFilters] = useState<DiscoveryFilters>({});
  const [mapCenter, setMapCenter] = useState<[number, number]>([
    DEFAULT_LOCATION.longitude,
    DEFAULT_LOCATION.latitude,
  ]);
  const [userCoordinates, setUserCoordinates] = useState<[number, number] | null>(null);
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [mapZoom, setMapZoom] = useState(13);
  const [selectedItem, setSelectedItem] = useState<BottomSheetItem | null>(null);
  const [isFullMapOpen, setIsFullMapOpen] = useState(false);
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [activePoiCategories, setActivePoiCategories] = useState<PoiCategory[]>(
    DEFAULT_POI_CATEGORIES
  );

  const clearFilters = useCallback(() => setFilters({}), []);
  const bumpCameraTrigger = useCallback(() => setCameraTrigger((n) => n + 1), []);
  const togglePoiCategory = useCallback((cat: PoiCategory) => {
    setActivePoiCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  }, []);

  const handleSetDiscoveryLocation = useCallback((loc: DiscoveryLocation) => {
    setDiscoveryLocation(loc);
    setMapCenter([loc.longitude, loc.latitude]);
    setCameraTrigger((n) => n + 1);
  }, []);

  const value = useMemo<DiscoverContextValue>(
    () => ({
      searchQuery,
      setSearchQuery,
      activeType,
      setActiveType,
      discoveryLocation,
      setDiscoveryLocation: handleSetDiscoveryLocation,
      filters,
      setFilters,
      clearFilters,
      mapCenter,
      setMapCenter,
      userCoordinates,
      setUserCoordinates,
      cameraTrigger,
      bumpCameraTrigger,
      mapZoom,
      setMapZoom,
      selectedItem,
      setSelectedItem,
      isFullMapOpen,
      setIsFullMapOpen,
      isFilterSheetOpen,
      setIsFilterSheetOpen,
      activePoiCategories,
      togglePoiCategory,
    }),
    [
      searchQuery,
      activeType,
      discoveryLocation,
      filters,
      mapCenter,
      userCoordinates,
      cameraTrigger,
      mapZoom,
      selectedItem,
      isFullMapOpen,
      isFilterSheetOpen,
      activePoiCategories,
      handleSetDiscoveryLocation,
      clearFilters,
      bumpCameraTrigger,
      togglePoiCategory,
    ]
  );

  return <DiscoverContext.Provider value={value}>{children}</DiscoverContext.Provider>;
}

export function useDiscover(): DiscoverContextValue {
  const ctx = useContext(DiscoverContext);
  if (!ctx) throw new Error('useDiscover must be used within DiscoverProvider');
  return ctx;
}
