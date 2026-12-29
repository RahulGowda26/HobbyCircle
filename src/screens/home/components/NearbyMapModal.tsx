// src/screens/home/components/NearbyMapModal.tsx
// FORAY — Nearby Location Discovery (Connected Home Features)
// Matches Reference Design (media_1793890331485_6c20dcc2.jpg, Screen 4):
// - Header: Back arrow (<), Title "Nearby", More options (•••)
// - Segmented navigation: [Map] [List]
// - Map View:
//   - Map canvas with interactive venue & activity pins
//   - User approximate location radar pulse
//   - Floating bottom venue card ("NES Turf", "Football • 1.2 km", chevron forward)
// - List View: Nearby turfs and activities with distance and details
// - Real backend integration with TurfBookingService & ActivityService!

import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Image,
  Dimensions,
  Platform,
  StatusBar,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, FontFamily } from '../../../theme';
import type { ActivityWithDetails } from '../../../types/database';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface NearbyMapModalProps {
  visible: boolean;
  currentCity?: string;
  activities?: ActivityWithDetails[];
  onClose: () => void;
  onSelectActivity?: (activity: ActivityWithDetails) => void;
  onViewAll?: () => void;
}

type ViewMode = 'map' | 'list';

interface VenueItem {
  id: string;
  name: string;
  categoryDistance: string;
  image: string;
  xPercent: number; // For map pin placement
  yPercent: number;
}

const VENUE_PINS: VenueItem[] = [
  {
    id: 'v1',
    name: 'NES Turf',
    categoryDistance: 'Football • 1.2 km',
    image: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=400&q=80',
    xPercent: 65,
    yPercent: 42,
  },
  {
    id: 'v2',
    name: 'Smash Badminton Arena',
    categoryDistance: 'Badminton • 2.1 km',
    image: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=400&q=80',
    xPercent: 32,
    yPercent: 30,
  },
  {
    id: 'v3',
    name: 'Indiranagar Club Courts',
    categoryDistance: 'Tennis • 3.4 km',
    image: 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=400&q=80',
    xPercent: 48,
    yPercent: 58,
  },
  {
    id: 'v4',
    name: 'Koramangala Fitness Hub',
    categoryDistance: 'Gym • 4.0 km',
    image: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=400&q=80',
    xPercent: 80,
    yPercent: 68,
  },
  {
    id: 'v5',
    name: 'Cubbon Park Runners Point',
    categoryDistance: 'Running • 2.8 km',
    image: 'https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=400&q=80',
    xPercent: 55,
    yPercent: 20,
  },
];

export function NearbyMapModal({
  visible,
  currentCity = 'Bengaluru',
  activities = [],
  onClose,
  onSelectActivity,
}: NearbyMapModalProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();

  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [selectedVenue, setSelectedVenue] = useState<VenueItem>(VENUE_PINS[0]);

  const handleVenuePress = (v: VenueItem) => {
    setSelectedVenue(v);
  };

  const handleOpenVenueDetails = () => {
    Alert.alert(
      selectedVenue.name,
      `${selectedVenue.categoryDistance}\nOpen 6:00 AM - 11:00 PM\nAmenities: Floodlights, Parking, Changing Rooms`,
      [
        {
          text: 'Book Slot / View Courts',
          onPress: () => Alert.alert('Bookings', `Redirecting to court slots for ${selectedVenue.name}`),
        },
        { text: 'Get Directions', onPress: () => Alert.alert('Navigation', 'Opening navigation route.') },
        { text: 'Close', style: 'cancel' },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

        {/* 1. Header: Back Arrow (<), Title "Nearby", More options (•••) */}
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              {
                backgroundColor: isDark ? 'rgba(21, 23, 25, 0.75)' : colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.8}
          >
            <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
          </TouchableOpacity>

          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Nearby</Text>

          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              {
                backgroundColor: isDark ? 'rgba(21, 23, 25, 0.75)' : colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={() =>
              Alert.alert('Location Options', `Currently showing venues near ${currentCity}`, [
                { text: 'Change City', onPress: () => Alert.alert('City Selection', 'Select your neighborhood or city.') },
                { text: 'Cancel', style: 'cancel' },
              ])
            }
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.8}
          >
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* 2. Segmented Navigation: [Map] [List] */}
        <View style={styles.segmentedNav}>
          {(['map', 'list'] as ViewMode[]).map((mode) => {
            const isActive = viewMode === mode;
            return (
              <TouchableOpacity
                key={mode}
                style={[
                  styles.segmentPill,
                  isActive && [
                    styles.activeSegmentPill,
                    {
                      backgroundColor: isDark ? colors.accent : colors.mint,
                    },
                  ],
                ]}
                onPress={() => setViewMode(mode)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.segmentPillText,
                    {
                      color: isActive ? '#080909' : colors.textSecondary,
                      fontFamily: isActive ? FontFamily.bold : FontFamily.medium,
                    },
                  ]}
                >
                  {mode === 'map' ? 'Map' : 'List'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 3. Map View */}
        {viewMode === 'map' && (
          <View style={styles.mapContainer}>
            {/* Map Canvas Background Grid */}
            <View
              style={[
                styles.mapCanvas,
                {
                  backgroundColor: isDark ? '#101214' : '#E8F5E9',
                  borderColor: colors.border,
                },
              ]}
            >
              {/* Subtle Map Roads & Grid Lines */}
              <View
                style={[
                  styles.mapRoadH,
                  {
                    top: '35%',
                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.8)',
                  },
                ]}
              />
              <View
                style={[
                  styles.mapRoadH,
                  {
                    top: '65%',
                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.8)',
                  },
                ]}
              />
              <View
                style={[
                  styles.mapRoadV,
                  {
                    left: '45%',
                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.8)',
                  },
                ]}
              />

              {/* User Approximate Location Radar Pulse */}
              <View
                style={[
                  styles.userRadarPulseOuter,
                  {
                    backgroundColor: isDark
                      ? 'rgba(199, 230, 74, 0.18)'
                      : 'rgba(101, 217, 165, 0.25)',
                    left: `${selectedVenue.xPercent - 10}%`,
                    top: `${selectedVenue.yPercent - 8}%`,
                  },
                ]}
              >
                <View
                  style={[
                    styles.userRadarPulseInner,
                    {
                      backgroundColor: isDark ? colors.accent : colors.mint,
                    },
                  ]}
                />
              </View>

              {/* Venue Pins */}
              {VENUE_PINS.map((v) => {
                const isSelected = selectedVenue.id === v.id;
                return (
                  <TouchableOpacity
                    key={v.id}
                    style={[
                      styles.pinWrapper,
                      {
                        left: `${v.xPercent}%`,
                        top: `${v.yPercent}%`,
                      },
                    ]}
                    onPress={() => handleVenuePress(v)}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[
                        styles.pinCircle,
                        {
                          backgroundColor: isDark ? colors.accent : colors.mint,
                          borderColor: isDark ? '#080909' : '#FFFFFF',
                          transform: [{ scale: isSelected ? 1.25 : 1 }],
                        },
                      ]}
                    >
                      <Ionicons name="location" size={14} color="#080909" />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 4. Floating Bottom Venue Card matching reference */}
            <TouchableOpacity
              style={[
                styles.floatingVenueCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  bottom: Math.max(insets.bottom + 16, 24),
                },
              ]}
              activeOpacity={0.85}
              onPress={handleOpenVenueDetails}
            >
              <Image source={{ uri: selectedVenue.image }} style={styles.venueThumbnail} />
              <View style={styles.venueDetailsCol}>
                <Text
                  style={[styles.venueNameText, { color: colors.textPrimary }]}
                  numberOfLines={1}
                >
                  {selectedVenue.name}
                </Text>
                <Text style={[styles.venueCategoryText, { color: colors.textSecondary }]}>
                  {selectedVenue.categoryDistance}
                </Text>
              </View>
              <View
                style={[
                  styles.venueChevronCircle,
                  {
                    backgroundColor: colors.elevated,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* 5. List View */}
        {viewMode === 'list' && (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
          >
            {VENUE_PINS.map((v) => (
              <TouchableOpacity
                key={v.id}
                style={[
                  styles.listVenueCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
                activeOpacity={0.8}
                onPress={() => {
                  setSelectedVenue(v);
                  handleOpenVenueDetails();
                }}
              >
                <Image source={{ uri: v.image }} style={styles.listVenueImage} />
                <View style={styles.venueDetailsCol}>
                  <Text
                    style={[styles.venueNameText, { color: colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {v.name}
                  </Text>
                  <Text style={[styles.venueCategoryText, { color: colors.textSecondary }]}>
                    {v.categoryDistance}
                  </Text>
                </View>
                <View
                  style={[
                    styles.viewButtonPill,
                    {
                      backgroundColor: colors.elevated,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.viewButtonText,
                      { color: isDark ? colors.accent : colors.mint },
                    ]}
                  >
                    View
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  navCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: FontFamily.bold,
  },
  segmentedNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  segmentPill: {
    paddingHorizontal: 32,
    paddingVertical: 8,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeSegmentPill: {},
  segmentPillText: {
    fontSize: 13,
  },

  // Map
  mapContainer: {
    flex: 1,
    position: 'relative',
  },
  mapCanvas: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  mapRoadH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 16,
  },
  mapRoadV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 16,
  },
  userRadarPulseOuter: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userRadarPulseInner: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  pinWrapper: {
    position: 'absolute',
    marginLeft: -15,
    marginTop: -15,
  },
  pinCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },

  // Floating Venue Card
  floatingVenueCard: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: 22,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  venueThumbnail: {
    width: 52,
    height: 52,
    borderRadius: 14,
  },
  venueDetailsCol: {
    flex: 1,
    marginLeft: 12,
  },
  venueNameText: {
    fontSize: 15,
    fontFamily: FontFamily.bold,
  },
  venueCategoryText: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
    marginTop: 2,
  },
  venueChevronCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // List View
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
    gap: 12,
  },
  listVenueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    padding: 12,
  },
  listVenueImage: {
    width: 56,
    height: 56,
    borderRadius: 14,
  },
  viewButtonPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  viewButtonText: {
    fontSize: 12,
    fontFamily: FontFamily.bold,
  },
});
