// DiscoveryPoiLayers — Native MapLibre vector-tile POI layers using OpenFreeMap's
// built-in `openmaptiles` source (`poi` source-layer) and `ofm` sprite icons.
// Zero React marker overhead, zoom-gated visibility, non-overlapping labels.

import React, { useMemo } from 'react';
import { Layer, type FilterSpecification } from '@maplibre/maplibre-react-native';

export type PoiCategory = 'sports' | 'shops_food' | 'parks' | 'entertainment';

export interface MapPoiItem {
  id: string;
  name: string;
  category: PoiCategory;
  categoryLabel: string;
  subclass: string;
  address?: string | null;
  source: string;
  latitude: number;
  longitude: number;
}

export const POI_CATEGORIES: { id: PoiCategory; label: string }[] = [
  { id: 'sports', label: 'Sports' },
  { id: 'shops_food', label: 'Shops & Food' },
  { id: 'parks', label: 'Parks' },
  { id: 'entertainment', label: 'Culture' },
];

export const DEFAULT_POI_CATEGORIES: PoiCategory[] = [
  'sports',
  'parks',
  'entertainment',
  'shops_food',
];

export const POI_INTERACTIVE_LAYER_IDS = [
  'foray-poi-sports-circle',
  'foray-poi-parks-circle',
  'foray-poi-culture-circle',
  'foray-poi-shops-circle',
  'foray-poi-sports-symbol',
  'foray-poi-parks-symbol',
  'foray-poi-culture-symbol',
  'foray-poi-shops-symbol',
];

// OpenMapTiles `poi` class & subclass sets (verified against OpenFreeMap schema)
const SPORTS_CLASSES = ['stadium', 'swimming_pool', 'pitch', 'sports_centre', 'fitness_centre'];
const SPORTS_SUBCLASSES = [
  'stadium',
  'sports_centre',
  'fitness_centre',
  'swimming_pool',
  'pitch',
  'badminton',
  'tennis',
  'basketball',
  'soccer',
  'cricket',
  'golf_course',
];

const SHOPS_FOOD_CLASSES = [
  'cafe',
  'restaurant',
  'fast_food',
  'bakery',
  'grocery',
  'supermarket',
  'shop',
  'mall',
  'department_store',
  'convenience',
];
const SHOPS_FOOD_SUBCLASSES = [
  'cafe',
  'restaurant',
  'fast_food',
  'bakery',
  'supermarket',
  'convenience',
  'mall',
  'department_store',
  'clothes',
  'electronics',
  'books',
  'sports',
  'bicycle',
];

const PARKS_CLASSES = [
  'park',
  'garden',
  'playground',
  'recreation_ground',
  'dog_park',
  'nature_reserve',
];
const PARKS_SUBCLASSES = [
  'park',
  'garden',
  'playground',
  'skatepark',
  'recreation_ground',
  'dog_park',
];

const CULTURE_CLASSES = [
  'cinema',
  'theatre',
  'music',
  'art_gallery',
  'museum',
  'arts_centre',
  'attraction',
];
const CULTURE_SUBCLASSES = [
  'cinema',
  'theatre',
  'music_venue',
  'art_gallery',
  'museum',
  'arts_centre',
  'cultural_centre',
  'community_centre',
];

function buildCategoryFilter(classes: string[], subclasses: string[]): FilterSpecification {
  return [
    'all',
    ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false],
    ['has', 'name'],
    [
      'any',
      ['in', ['get', 'class'], ['literal', classes]],
      ['in', ['get', 'subclass'], ['literal', subclasses]],
    ],
  ] as unknown as FilterSpecification;
}

const SPORTS_FILTER = buildCategoryFilter(SPORTS_CLASSES, SPORTS_SUBCLASSES);
const PARKS_FILTER = buildCategoryFilter(PARKS_CLASSES, PARKS_SUBCLASSES);
const CULTURE_FILTER = buildCategoryFilter(CULTURE_CLASSES, CULTURE_SUBCLASSES);
const SHOPS_FILTER = buildCategoryFilter(SHOPS_FOOD_CLASSES, SHOPS_FOOD_SUBCLASSES);

const POI_ICON_EXPR: any = [
  'match',
  ['get', 'class'],
  'stadium', 'stadium_11',
  'sports_centre', 'stadium_11',
  'fitness_centre', 'stadium_11',
  'swimming_pool', 'swimming_11',
  'pitch', 'tennis_11',
  'cafe', 'cafe_11',
  'restaurant', 'restaurant_11',
  'fast_food', 'restaurant_11',
  'bakery', 'cafe_11',
  'grocery', 'grocery_11',
  'supermarket', 'grocery_11',
  'convenience', 'grocery_11',
  'shop', 'shop_11',
  'mall', 'shop_11',
  'department_store', 'shop_11',
  'park', 'park_11',
  'garden', 'park_11',
  'playground', 'park_11',
  'recreation_ground', 'park_11',
  'dog_park', 'dog_park_11',
  'cinema', 'cinema_11',
  'theatre', 'theatre_11',
  'music', 'music_11',
  'art_gallery', 'art_gallery_11',
  'museum', 'museum_11',
  'park_11',
];

function makeSymbolLayout(minLabelZoom: number): any {
  return {
    'icon-image': POI_ICON_EXPR,
    'icon-size': 0.9,
    'icon-allow-overlap': false,
    'icon-padding': [4, 4, 4, 4],
    'symbol-sort-key': ['coalesce', ['get', 'rank'], 20],
    'text-field': [
      'step',
      ['zoom'],
      '',
      minLabelZoom,
      ['coalesce', ['get', 'name:en'], ['get', 'name']],
    ],
    'text-font': ['Noto Sans Italic'],
    'text-size': 10.5,
    'text-anchor': 'top',
    'text-offset': [0, 0.95],
    'text-max-width': 8,
    'text-optional': true,
    'text-allow-overlap': false,
  };
}

const POI_LABEL_PAINT: any = {
  'icon-opacity': 0.88,
  'text-color': '#CBD5E1',
  'text-halo-color': '#050505',
  'text-halo-width': 1.25,
};

function makeCirclePaint(strokeColor: string): any {
  return {
    'circle-color': '#0C111A',
    'circle-opacity': 0.88,
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 6, 15, 9, 17, 11],
    'circle-stroke-color': strokeColor,
    'circle-stroke-width': 1,
  };
}

export const DiscoveryPoiLayers = React.memo(function DiscoveryPoiLayers({
  activeCategories,
  compact = false,
}: {
  activeCategories: PoiCategory[];
  compact?: boolean;
}) {
  const showSports = activeCategories.includes('sports');
  const showParks = activeCategories.includes('parks');
  const showCulture = activeCategories.includes('entertainment');
  const showShops = activeCategories.includes('shops_food');

  const sportsLayout = useMemo(() => makeSymbolLayout(compact ? 14.5 : 13.8), [compact]);
  const parksLayout = useMemo(() => makeSymbolLayout(compact ? 14.5 : 13.8), [compact]);
  const cultureLayout = useMemo(() => makeSymbolLayout(compact ? 14.5 : 14.0), [compact]);
  const shopsLayout = useMemo(() => makeSymbolLayout(compact ? 15.2 : 14.6), [compact]);

  return (
    <>
      {showSports && (
        <>
          <Layer
            id="foray-poi-sports-circle"
            type="circle"
            source="openmaptiles"
            source-layer="poi"
            minzoom={12.5}
            filter={SPORTS_FILTER}
            paint={makeCirclePaint('rgba(255,255,255,0.42)')}
          />
          <Layer
            id="foray-poi-sports-symbol"
            type="symbol"
            source="openmaptiles"
            source-layer="poi"
            minzoom={12.5}
            filter={SPORTS_FILTER}
            layout={sportsLayout}
            paint={POI_LABEL_PAINT}
          />
        </>
      )}

      {showParks && (
        <>
          <Layer
            id="foray-poi-parks-circle"
            type="circle"
            source="openmaptiles"
            source-layer="poi"
            minzoom={12.5}
            filter={PARKS_FILTER}
            paint={makeCirclePaint('rgba(209,213,219,0.34)')}
          />
          <Layer
            id="foray-poi-parks-symbol"
            type="symbol"
            source="openmaptiles"
            source-layer="poi"
            minzoom={12.5}
            filter={PARKS_FILTER}
            layout={parksLayout}
            paint={POI_LABEL_PAINT}
          />
        </>
      )}

      {showCulture && (
        <>
          <Layer
            id="foray-poi-culture-circle"
            type="circle"
            source="openmaptiles"
            source-layer="poi"
            minzoom={13}
            filter={CULTURE_FILTER}
            paint={makeCirclePaint('rgba(229,231,235,0.36)')}
          />
          <Layer
            id="foray-poi-culture-symbol"
            type="symbol"
            source="openmaptiles"
            source-layer="poi"
            minzoom={13}
            filter={CULTURE_FILTER}
            layout={cultureLayout}
            paint={POI_LABEL_PAINT}
          />
        </>
      )}

      {showShops && (
        <>
          <Layer
            id="foray-poi-shops-circle"
            type="circle"
            source="openmaptiles"
            source-layer="poi"
            minzoom={14.2}
            filter={SHOPS_FILTER}
            paint={makeCirclePaint('rgba(156,163,175,0.3)')}
          />
          <Layer
            id="foray-poi-shops-symbol"
            type="symbol"
            source="openmaptiles"
            source-layer="poi"
            minzoom={14.2}
            filter={SHOPS_FILTER}
            layout={shopsLayout}
            paint={POI_LABEL_PAINT}
          />
        </>
      )}
    </>
  );
});

export function extractPoiFromFeature(
  feature: GeoJSON.Feature,
  fallbackLngLat?: [number, number]
): MapPoiItem | null {
  const props = (feature?.properties || {}) as Record<string, any>;
  const name = props['name:en'] || props.name || props['name:latin'];
  if (!name || typeof name !== 'string') return null;

  const cls = String(props.class || '').toLowerCase();
  const sub = String(props.subclass || cls || '').toLowerCase();

  let category: PoiCategory = 'shops_food';
  let categoryLabel = 'Place';

  if (SPORTS_CLASSES.includes(cls) || SPORTS_SUBCLASSES.includes(sub)) {
    category = 'sports';
    categoryLabel = 'Sports & Fitness';
  } else if (PARKS_CLASSES.includes(cls) || PARKS_SUBCLASSES.includes(sub)) {
    category = 'parks';
    categoryLabel = 'Parks & Recreation';
  } else if (CULTURE_CLASSES.includes(cls) || CULTURE_SUBCLASSES.includes(sub)) {
    category = 'entertainment';
    categoryLabel = 'Entertainment & Culture';
  } else if (SHOPS_CLASSES_MATCH(cls, sub)) {
    category = 'shops_food';
    categoryLabel = 'Shops & Food';
  }

  let lng = fallbackLngLat?.[0] ?? 0;
  let lat = fallbackLngLat?.[1] ?? 0;
  if (feature.geometry?.type === 'Point' && Array.isArray(feature.geometry.coordinates)) {
    lng = Number(feature.geometry.coordinates[0]);
    lat = Number(feature.geometry.coordinates[1]);
  }
  if (!lat || !lng) return null;

  const formattedSub = sub ? sub.replace(/_/g, ' ') : categoryLabel;

  return {
    id: `poi-${name}-${lat.toFixed(5)}-${lng.toFixed(5)}`,
    name,
    category,
    categoryLabel,
    subclass: formattedSub,
    address: props['addr:full'] || props['addr:street'] || null,
    source: 'OpenStreetMap · OpenFreeMap',
    latitude: lat,
    longitude: lng,
  };
}

function SHOPS_CLASSES_MATCH(cls: string, sub: string): boolean {
  return SHOPS_FOOD_CLASSES.includes(cls) || SHOPS_FOOD_SUBCLASSES.includes(sub);
}
