// src/constants/forayVenues.ts
// FORAY Verified Venues & Hangout Spots Catalog
// Reusable across Activity, Group Plan, and Hangout creation flows.

export interface ForayVenue {
  id: string;
  name: string;
  type: 'sports_venue' | 'hangout_spot';
  category: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  pricePerHour?: number;
  rating: number;
  reviewCount: number;
  imageUrl: string;
  facilities: string[];
  bookable?: boolean;
}

export const REGISTERED_FORAY_VENUES: ForayVenue[] = [
  {
    id: 'venue_smash_arena',
    name: 'Smash Arena Badminton',
    type: 'sports_venue',
    category: 'Badminton',
    address: '100 Feet Rd, Indiranagar',
    city: 'Bengaluru',
    latitude: 12.9719,
    longitude: 77.6412,
    pricePerHour: 500,
    rating: 4.8,
    reviewCount: 342,
    imageUrl: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=600&q=80',
    facilities: ['Wooden Courts', 'Changing Rooms', 'Showers', 'Equipment Rental', 'Parking'],
    bookable: true,
  },
  {
    id: 'venue_nes_turf',
    name: 'NES Football Arena',
    type: 'sports_venue',
    category: 'Football',
    address: '80 Feet Rd, Koramangala',
    city: 'Bengaluru',
    latitude: 12.9352,
    longitude: 77.6245,
    pricePerHour: 1200,
    rating: 4.7,
    reviewCount: 512,
    imageUrl: 'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?auto=format&fit=crop&w=600&q=80',
    facilities: ['FIFA-grade Turf', 'Floodlights', 'Bibs & Balls', 'Seating', 'Cafe'],
    bookable: true,
  },
  {
    id: 'venue_climb_hub',
    name: 'ClimbHub Bouldering',
    type: 'sports_venue',
    category: 'Climbing',
    address: 'Sector 4, HSR Layout',
    city: 'Bengaluru',
    latitude: 12.9121,
    longitude: 77.6446,
    pricePerHour: 450,
    rating: 4.9,
    reviewCount: 220,
    imageUrl: 'https://images.unsplash.com/photo-1522163182402-834f871fd851?auto=format&fit=crop&w=600&q=80',
    facilities: ['Bouldering Wall', 'Shoe Rental', 'Crash Pads', 'Instructors', 'Locker Room'],
    bookable: true,
  },
  {
    id: 'venue_play_arena',
    name: 'Play Arena Multi-Sport Complex',
    type: 'sports_venue',
    category: 'Multi-sport',
    address: 'Sarjapur Main Rd, Kasavanahalli',
    city: 'Bengaluru',
    latitude: 12.9088,
    longitude: 77.6826,
    pricePerHour: 800,
    rating: 4.6,
    reviewCount: 780,
    imageUrl: 'https://images.unsplash.com/photo-1519766304817-4f37bda74a29?auto=format&fit=crop&w=600&q=80',
    facilities: ['Turf Football', 'Badminton', 'Paintball', 'Skatepark', 'Food Court'],
    bookable: true,
  },
  {
    id: 'venue_sattva_yoga',
    name: 'Sattva Yoga & Wellness Studio',
    type: 'sports_venue',
    category: 'Yoga',
    address: '4th Block, Koramangala',
    city: 'Bengaluru',
    latitude: 12.9344,
    longitude: 77.6291,
    pricePerHour: 350,
    rating: 4.9,
    reviewCount: 164,
    imageUrl: 'https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=600&q=80',
    facilities: ['Air Conditioned', 'Mats Provided', 'Meditation Hall', 'Herbal Tea Bar'],
    bookable: false,
  },
];

export const POPULAR_HANGOUT_SPOTS: ForayVenue[] = [
  {
    id: 'hangout_third_wave',
    name: 'Third Wave Coffee',
    type: 'hangout_spot',
    category: 'Cafe',
    address: '12th Main Rd, Indiranagar',
    city: 'Bengaluru',
    latitude: 12.9716,
    longitude: 77.6418,
    rating: 4.7,
    reviewCount: 890,
    imageUrl: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=600&q=80',
    facilities: ['High-speed Wi-Fi', 'Specialty Coffee', 'Outdoor Patio', 'Power Outlets'],
  },
  {
    id: 'hangout_cubbon_park',
    name: 'Cubbon Park Bandstand',
    type: 'hangout_spot',
    category: 'Park',
    address: 'Kasturba Road, Sampangi Rama Nagara',
    city: 'Bengaluru',
    latitude: 12.9763,
    longitude: 77.5929,
    rating: 4.8,
    reviewCount: 1420,
    imageUrl: 'https://images.unsplash.com/photo-1519331379826-f10be5486c6f?auto=format&fit=crop&w=600&q=80',
    facilities: ['Lush Lawns', 'Walking Trails', 'Pet Friendly', 'Public Restrooms'],
  },
  {
    id: 'hangout_glens_bakehouse',
    name: "Glen's Bakehouse",
    type: 'hangout_spot',
    category: 'Bakery & Cafe',
    address: 'Lavelle Road, Shanthala Nagar',
    city: 'Bengaluru',
    latitude: 12.9698,
    longitude: 77.5996,
    rating: 4.6,
    reviewCount: 650,
    imageUrl: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=600&q=80',
    facilities: ['Artisan Pastries', 'Red Velvet Cake', 'Cozy Ambiance', 'Outdoor Seating'],
  },
  {
    id: 'hangout_dice_n_dine',
    name: "Dice N Dine Board Game Cafe",
    type: 'hangout_spot',
    category: 'Board Games Cafe',
    address: '5th Block, Koramangala',
    city: 'Bengaluru',
    latitude: 12.9351,
    longitude: 77.6189,
    rating: 4.7,
    reviewCount: 430,
    imageUrl: 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=600&q=80',
    facilities: ['500+ Board Games', 'Game Masters', 'Comfort Food', 'Large Group Tables'],
  },
  {
    id: 'hangout_nandi_hills',
    name: 'Nandi Hills Viewpoint',
    type: 'hangout_spot',
    category: 'Outing & Nature',
    address: 'Nandi Hills, Chikkaballapur',
    city: 'Bengaluru Outskirts',
    latitude: 13.3702,
    longitude: 77.6835,
    rating: 4.7,
    reviewCount: 2300,
    imageUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80',
    facilities: ['Sunrise Viewpoint', 'Cafe & Snacks', 'Scenic Drive', 'Parking Area'],
  },
];

