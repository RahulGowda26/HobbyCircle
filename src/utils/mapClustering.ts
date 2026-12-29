// src/utils/mapClustering.ts
// FORAY — Spatial Clustering & Venue Grouping Engine
// Implements Case 1 (Geographic Clustering) and Case 2 (Same-Venue Grouping)
// Compliant with FORAY's locked design system:
// - Near-black dark smoked styling
// - Distinct venue markers (squircle + building icon + count badge + name pill)
// - Cluster markers (dark circular pin + bold count + green dot badge)
// - Single activity pins (photo circle + pointer pin + category dot)
// - Strict avoidance of double counting or duplicate markers

import type { ActivityWithDetails } from '../types/database';
import { isValidCoordinate } from '../services/maplibre.config';
import { calculateDistanceKm } from '../services/matching.service';

export interface ExploreActivityItem {
  id: string;
  title: string;
  category: string;
  venueId?: string;
  venueName: string;
  venueAddress: string;
  venueImage?: string;
  latitude: number;
  longitude: number;
  scheduledAt: string;
  endAt?: string;
  dateStr: string;
  timeStr: string;
  photoUrl?: string;
  participantsCount: number;
  maxParticipants: number;
  isUserJoined: boolean;
  participantAvatars: string[];
  distanceKm?: number;
  isFull: boolean;
  rating?: number;
  phone?: string;
  rawItem?: ActivityWithDetails;
}

export interface VenueGroup {
  venueId: string;
  venueName: string;
  venueAddress: string;
  venueImage: string;
  latitude: number;
  longitude: number;
  phone?: string;
  distanceKm?: number;
  activities: ExploreActivityItem[];
}

export interface MapCluster {
  id: string;
  latitude: number;
  longitude: number;
  count: number;
  allActivities: ExploreActivityItem[];
  venues: VenueGroup[];
  standaloneActivities: ExploreActivityItem[];
}

export type RenderedMarker =
  | {
      kind: 'cluster';
      id: string;
      latitude: number;
      longitude: number;
      count: number;
      cluster: MapCluster;
    }
  | {
      kind: 'venue';
      id: string;
      latitude: number;
      longitude: number;
      count: number;
      venue: VenueGroup;
    }
  | {
      kind: 'single';
      id: string;
      latitude: number;
      longitude: number;
      activity: ExploreActivityItem;
    };

// ─────────────────────────────────────────────────────────────────────────────
// BASELINE SEED ACTIVITIES (Guarantees reference match in dev & offline modes)
// ─────────────────────────────────────────────────────────────────────────────

export const BASELINE_EXPLORE_ACTIVITIES: ExploreActivityItem[] = [];

// ─────────────────────────────────────────────────────────────────────────────
// CONVERSION HELPER: DATABASE ACTIVITY -> EXPLORE ITEM
// ─────────────────────────────────────────────────────────────────────────────

export function toExploreActivityItem(
  dbActivity: ActivityWithDetails,
  userLocation?: { latitude: number; longitude: number }
): ExploreActivityItem | null {
  if (!isValidCoordinate(dbActivity.latitude, dbActivity.longitude)) {
    return null;
  }

  const lat = Number(dbActivity.latitude);
  const lng = Number(dbActivity.longitude);

  let distKm = dbActivity.distance_km ?? undefined;
  if (distKm === undefined && userLocation) {
    distKm = calculateDistanceKm(userLocation.latitude, userLocation.longitude, lat, lng);
  }

  const d = new Date(dbActivity.scheduled_at);
  const isToday = d.toDateString() === new Date().toDateString();
  const dateStr = isToday ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
  const timeStr = `${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;

  const avatars: string[] = (dbActivity.accepted_participants || [])
    .map((p) => p.profile?.avatar_url)
    .filter((url): url is string => Boolean(url));

  const count = (dbActivity.accepted_participants?.length || 0) + 1; // including host
  const max = dbActivity.max_participants || 10;

  return {
    id: dbActivity.id,
    title: dbActivity.title,
    category: dbActivity.hobby?.category || dbActivity.hobby?.name || 'Sports',
    venueId: (dbActivity as any).venue_id || (dbActivity as any).venueId || undefined,
    venueName: dbActivity.location_name || 'Sports Arena',
    venueAddress: dbActivity.location_name || 'Bengaluru',
    venueImage: dbActivity.photo_url || undefined,
    latitude: lat,
    longitude: lng,
    scheduledAt: dbActivity.scheduled_at,
    endAt: dbActivity.end_at,
    dateStr,
    timeStr,
    photoUrl: dbActivity.photo_url || undefined,
    participantsCount: count,
    maxParticipants: max,
    isUserJoined: Boolean(dbActivity.is_user_joined),
    participantAvatars: avatars,
    distanceKm: distKm !== undefined ? Number(distKm.toFixed(1)) : undefined,
    isFull: count >= max,
    rawItem: dbActivity,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// SPATIAL CLUSTERING & VENUE GROUPING ALGORITHM
// ─────────────────────────────────────────────────────────────────────────────

export function computeClusteredMarkers(
  items: ExploreActivityItem[],
  zoomLevel: number,
  categoryFilter: string = 'All',
  searchQuery: string = ''
): {
  markers: RenderedMarker[];
  totalActivitiesCount: number;
} {
  // Step 1: Filter by category & search query
  const normalizedCat = categoryFilter.toLowerCase().trim();
  const normalizedQuery = searchQuery.toLowerCase().trim();

  const filtered = items.filter((act) => {
    // Category filter
    if (normalizedCat !== 'all') {
      const c = act.category.toLowerCase();
      if (normalizedCat === 'sports' && !c.includes('sport') && !c.includes('badminton') && !c.includes('foot') && !c.includes('cricket') && !c.includes('basket')) {
        return false;
      } else if (normalizedCat === 'outdoor' && !c.includes('outdoor') && !c.includes('trail') && !c.includes('hike') && !c.includes('walk') && !c.includes('kayak')) {
        return false;
      } else if (normalizedCat === 'gaming' && !c.includes('game') && !c.includes('chess') && !c.includes('board')) {
        return false;
      } else if (normalizedCat === 'food' && !c.includes('food') && !c.includes('cafe') && !c.includes('coffee') && !c.includes('dine')) {
        return false;
      } else if (normalizedCat === 'fitness' && !c.includes('fit') && !c.includes('yoga') && !c.includes('gym')) {
        return false;
      } else if (normalizedCat === 'creative' && !c.includes('creat') && !c.includes('photo') && !c.includes('art') && !c.includes('music')) {
        return false;
      }
    }

    // Search query filter
    if (normalizedQuery) {
      const matchTitle = act.title.toLowerCase().includes(normalizedQuery);
      const matchVenue = act.venueName.toLowerCase().includes(normalizedQuery);
      const matchCat = act.category.toLowerCase().includes(normalizedQuery);
      if (!matchTitle && !matchVenue && !matchCat) {
        return false;
      }
    }

    return true;
  });

  const totalActivitiesCount = filtered.length;
  if (filtered.length === 0) {
    return { markers: [], totalActivitiesCount: 0 };
  }

  // Step 2: Group activities taking place at the exact same venue (CASE 2: Same-Venue Grouping)
  // Key: venueId if present, else fallback to canonicalized venueName + rounded coordinate (0.001 deg ~ 100m)
  const venueBuckets = new Map<string, ExploreActivityItem[]>();
  const standaloneActivities: ExploreActivityItem[] = [];

  for (const act of filtered) {
    const key = act.venueId
      ? `id:${act.venueId}`
      : act.venueName
      ? `name:${act.venueName.toLowerCase().trim()}:${act.latitude.toFixed(3)},${act.longitude.toFixed(3)}`
      : null;

    if (key) {
      const existing = venueBuckets.get(key) || [];
      existing.push(act);
      venueBuckets.set(key, existing);
    } else {
      standaloneActivities.push(act);
    }
  }

  // Convert buckets into VenueGroup entities (when multiple activities share venue)
  // or individual standalone activities (when only 1 activity at that venue)
  const venueGroups: VenueGroup[] = [];

  venueBuckets.forEach((bucketActivities, groupKey) => {
    if (bucketActivities.length > 1) {
      // Multiple activities at this venue -> Case 2 Venue Group!
      const first = bucketActivities[0];
      venueGroups.push({
        venueId: first.venueId || groupKey,
        venueName: first.venueName,
        venueAddress: first.venueAddress,
        venueImage: first.venueImage || first.photoUrl || 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=1000&auto=format&fit=crop&q=80',
        latitude: first.latitude,
        longitude: first.longitude,
        phone: first.phone || '+91 80 2846 1900',
        distanceKm: first.distanceKm,
        activities: bucketActivities,
      });
    } else {
      // Just 1 activity at this venue -> Standalone activity
      standaloneActivities.push(bucketActivities[0]);
    }
  });

  // Step 3: Geographic Clustering (CASE 1)
  // If zoom is very close (e.g. >= 14.5), separate geographic clusters so venue markers and individual pins are clear
  // If zoom is broader (e.g. < 14.5), combine nearby venues and standalone activities into geographic cluster pins!

  // Cluster radius in degrees scaled inversely with zoom level:
  // At zoom 11: ~0.035 deg (~3.8 km)
  // At zoom 13: ~0.009 deg (~1 km)
  // At zoom 15: ~0.002 deg (~220 m)
  const clusterRadius = 0.035 / Math.pow(2, Math.max(0, zoomLevel - 11));

  // Merge candidates: each candidate is either a VenueGroup or an individual ExploreActivityItem
  type ClusterCandidate =
    | { type: 'venue'; entity: VenueGroup; lat: number; lng: number; count: number }
    | { type: 'activity'; entity: ExploreActivityItem; lat: number; lng: number; count: number };

  const candidates: ClusterCandidate[] = [
    ...venueGroups.map((v) => ({
      type: 'venue' as const,
      entity: v,
      lat: v.latitude,
      lng: v.longitude,
      count: v.activities.length,
    })),
    ...standaloneActivities.map((a) => ({
      type: 'activity' as const,
      entity: a,
      lat: a.latitude,
      lng: a.longitude,
      count: 1,
    })),
  ];

  const processed = new Set<number>();
  const clusters: MapCluster[] = [];
  const unclusteredVenues: VenueGroup[] = [];
  const unclusteredActivities: ExploreActivityItem[] = [];

  for (let i = 0; i < candidates.length; i++) {
    if (processed.has(i)) continue;
    processed.add(i);

    const primary = candidates[i];
    const nearbyIndexes: number[] = [];

    for (let j = i + 1; j < candidates.length; j++) {
      if (processed.has(j)) continue;
      const other = candidates[j];

      // Approximate Euclidean distance in degrees
      const dLat = primary.lat - other.lat;
      const dLng = primary.lng - other.lng;
      const dist = Math.sqrt(dLat * dLat + dLng * dLng);

      if (dist <= clusterRadius) {
        nearbyIndexes.push(j);
      }
    }

    if (nearbyIndexes.length > 0) {
      // Form a Case 1 geographic cluster!
      const groupCandidates = [primary, ...nearbyIndexes.map((idx) => candidates[idx])];
      nearbyIndexes.forEach((idx) => processed.add(idx));

      let totalActivities = 0;
      let sumLat = 0;
      let sumLng = 0;
      const allActs: ExploreActivityItem[] = [];
      const groupVenues: VenueGroup[] = [];
      const groupStandalones: ExploreActivityItem[] = [];

      for (const cand of groupCandidates) {
        sumLat += cand.lat * cand.count;
        sumLng += cand.lng * cand.count;
        totalActivities += cand.count;

        if (cand.type === 'venue') {
          groupVenues.push(cand.entity);
          allActs.push(...cand.entity.activities);
        } else {
          groupStandalones.push(cand.entity);
          allActs.push(cand.entity);
        }
      }

      clusters.push({
        id: `cluster-${primary.lat.toFixed(4)}-${primary.lng.toFixed(4)}-${totalActivities}`,
        latitude: sumLat / totalActivities,
        longitude: sumLng / totalActivities,
        count: totalActivities,
        allActivities: allActs,
        venues: groupVenues,
        standaloneActivities: groupStandalones,
      });
    } else {
      // Single unclustered item
      if (primary.type === 'venue') {
        unclusteredVenues.push(primary.entity);
      } else {
        unclusteredActivities.push(primary.entity);
      }
    }
  }

  // Step 4: Assemble final RenderedMarker list
  const markers: RenderedMarker[] = [];

  // 1. Clusters
  for (const c of clusters) {
    markers.push({
      kind: 'cluster',
      id: c.id,
      latitude: c.latitude,
      longitude: c.longitude,
      count: c.count,
      cluster: c,
    });
  }

  // 2. Venue markers (Case 2: Same-Venue Grouping)
  for (const v of unclusteredVenues) {
    markers.push({
      kind: 'venue',
      id: `venue-${v.venueId}`,
      latitude: v.latitude,
      longitude: v.longitude,
      count: v.activities.length,
      venue: v,
    });
  }

  // 3. Standalone activity pins
  for (const a of unclusteredActivities) {
    markers.push({
      kind: 'single',
      id: `act-${a.id}`,
      latitude: a.latitude,
      longitude: a.longitude,
      activity: a,
    });
  }

  return {
    markers,
    totalActivitiesCount,
  };
}

