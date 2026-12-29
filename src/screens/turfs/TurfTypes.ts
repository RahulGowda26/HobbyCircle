// TurfTypes — Common types, filters, and sport categories for Turfs & Venues
import { Ionicons } from '@expo/vector-icons';
import type { RewardPartner } from '../../types/rewards';

export type TurfMainTab = 'turfs' | 'play' | 'my_bookings';

export interface TurfFilterCriteria {
  sport: string; // 'All' or specific sport
  locationMode: 'current' | 'select';
  selectedArea: string;
  distanceRadiusKm: number; // 2, 5, 10, 20
  priceMin: number;
  priceMax: number;
  venueType: 'indoor' | 'outdoor' | 'rooftop' | 'any';
  amenities: string[];
  availability: 'any' | 'today' | 'weekend';
}

export const DEFAULT_TURF_FILTERS: TurfFilterCriteria = {
  sport: 'All',
  locationMode: 'current',
  selectedArea: 'Bengaluru',
  distanceRadiusKm: 10,
  priceMin: 0,
  priceMax: 3000,
  venueType: 'any',
  amenities: [],
  availability: 'any',
};

export interface TurfSportCategory {
  id: string;
  name: string;
  icon: keyof typeof Ionicons.glyphMap;
}

export const TURF_SPORT_CATEGORIES: TurfSportCategory[] = [
  { id: 'football', name: 'Football', icon: 'football-outline' },
  { id: 'cricket', name: 'Cricket', icon: 'baseball-outline' },
  { id: 'badminton', name: 'Badminton', icon: 'tennisball-outline' },
  { id: 'basketball', name: 'Basketball', icon: 'basketball-outline' },
  { id: 'tennis', name: 'Tennis', icon: 'fitness-outline' },
  { id: 'table_tennis', name: 'Table Tennis', icon: 'radio-button-on-outline' },
  { id: 'volleyball', name: 'Volleyball', icon: 'football-outline' },
  { id: 'more', name: 'More', icon: 'grid-outline' },
];

export const TURF_AMENITIES = [
  { id: 'Floodlights', label: 'Floodlights', icon: 'sunny-outline' },
  { id: 'Parking', label: 'Parking', icon: 'car-outline' },
  { id: 'Washrooms', label: 'Washrooms', icon: 'water-outline' },
  { id: 'Changing Rooms', label: 'Changing Rooms', icon: 'shirt-outline' },
  { id: 'Drinking Water', label: 'Drinking Water', icon: 'pint-outline' },
  { id: 'Seating Area', label: 'Seating Area', icon: 'people-outline' },
  { id: 'Equipment Rental', label: 'Equipment Rental', icon: 'bag-handle-outline' },
  { id: 'Cafeteria', label: 'Cafeteria', icon: 'cafe-outline' },
];

export interface EnrichedVenue extends RewardPartner {
  rating: number;
  review_count: number;
  distance_km: number;
  starting_price: number;
  area_name: string;
  latitude: number;
  longitude: number;
  format_tags: string[];
  amenities?: string[];
  description?: string;
}
