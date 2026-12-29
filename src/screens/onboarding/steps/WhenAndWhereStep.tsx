// WhenAndWhereStep (Step 5) — Clean, uncluttered layout with Availability Presets, Location, and Radius

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  TextInput,
  FlatList,
  KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Colors, FontFamily, FontSize, Spacing } from '../../../theme';
import { PrimaryButton } from '../../../components/ui/PrimaryButton';
import { ErrorMessage } from '../../../components/ui/ErrorMessage';
import { AppAlert } from '../../../components/ui';
import {
  AVAILABILITY_PRESETS,
  DAYS_OF_WEEK,
  TIME_PERIODS,
  DISCOVERY_RADIUS_OPTIONS,
  type AvailabilityPreset,
  type DiscoveryRadius,
} from '../../../types/onboarding';
import type { TimePeriod, UserLocationRow } from '../../../types/database';

interface WhenAndWhereStepProps {
  initialSlots: { day_of_week: number; time_period: TimePeriod }[];
  initialLocation: UserLocationRow | null;
  initialRadius: number;
  onSave: (data: {
    slots: { day_of_week: number; time_period: TimePeriod }[];
    location: {
      latitude: number;
      longitude: number;
      city?: string | null;
      country?: string | null;
    };
    radiusKm: number;
  }) => Promise<void>;
  isLoading: boolean;
}

const POPULAR_CITIES = [
  { city: 'Bengaluru', country: 'India', latitude: 12.9716, longitude: 77.5946 },
  { city: 'Mumbai', country: 'India', latitude: 19.076, longitude: 72.8777 },
  { city: 'Delhi', country: 'India', latitude: 28.6139, longitude: 77.209 },
  { city: 'Hyderabad', country: 'India', latitude: 17.385, longitude: 78.4867 },
  { city: 'Pune', country: 'India', latitude: 18.5204, longitude: 73.8567 },
  { city: 'Chennai', country: 'India', latitude: 13.0827, longitude: 80.2707 },
  { city: 'Kolkata', country: 'India', latitude: 22.5726, longitude: 88.3639 },
  { city: 'London', country: 'United Kingdom', latitude: 51.5074, longitude: -0.1278 },
  { city: 'New York', country: 'United States', latitude: 40.7128, longitude: -74.006 },
  { city: 'San Francisco', country: 'United States', latitude: 37.7749, longitude: -122.4194 },
  { city: 'Singapore', country: 'Singapore', latitude: 1.3521, longitude: 103.8198 },
];

export function WhenAndWhereStep({
  initialSlots,
  initialLocation,
  initialRadius,
  onSave,
  isLoading,
}: WhenAndWhereStepProps) {
  const insets = useSafeAreaInsets();
  // ─── 1. Availability ────────────────────────────────────────────────────────
  const [selectedSlots, setSelectedSlots] = useState<Set<string>>(() => {
    const set = new Set<string>();
    if (initialSlots.length > 0) {
      initialSlots.forEach((s) => set.add(`${s.day_of_week}_${s.time_period}`));
    } else {
      [0, 1, 2, 3, 4, 5, 6].forEach((day) => set.add(`${day}_evening`));
    }
    return set;
  });

  const [activePresetId, setActivePresetId] = useState<string>('mostly_evenings');
  const [showCustomAvailability, setShowCustomAvailability] = useState(false);

  const applyPreset = (preset: AvailabilityPreset) => {
    setActivePresetId(preset.id);
    const slots = preset.generateSlots();
    const set = new Set<string>();
    slots.forEach((s) => set.add(`${s.day_of_week}_${s.time_period}`));
    setSelectedSlots(set);
  };

  const toggleSlot = (dayIndex: number, period: TimePeriod) => {
    setActivePresetId('custom');
    const key = `${dayIndex}_${period}`;
    setSelectedSlots((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  // ─── 2. Location ────────────────────────────────────────────────────────────
  const [selectedLocation, setSelectedLocation] = useState<{
    latitude: number;
    longitude: number;
    city?: string | null;
    country?: string | null;
  } | null>(initialLocation);

  const [isLocating, setIsLocating] = useState(false);
  const [isManualModalVisible, setIsManualModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchingCity, setIsSearchingCity] = useState(false);

  // ─── 3. Radius ──────────────────────────────────────────────────────────────
  const [selectedRadius, setSelectedRadius] = useState<number>(
    initialRadius && DISCOVERY_RADIUS_OPTIONS.includes(initialRadius as DiscoveryRadius)
      ? initialRadius
      : 10
  );

  const [error, setError] = useState<string | null>(null);

  const handleUseDeviceLocation = async () => {
    setError(null);
    setIsLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError('Location permission was denied. You can pick your city below.');
        setIsLocating(false);
        return;
      }

      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = pos.coords;

      let city: string | null = null;
      let country: string | null = null;
      try {
        const addresses = await Location.reverseGeocodeAsync({ latitude, longitude });
        if (addresses && addresses.length > 0) {
          const addr = addresses[0];
          city = addr.city || addr.subregion || addr.region || null;
          country = addr.country || null;
        }
      } catch (e) {}

      setSelectedLocation({ latitude, longitude, city, country });
      setIsManualModalVisible(false);
    } catch (err: any) {
      setError(err?.message ?? 'Could not retrieve device location. Please pick your city manually.');
    } finally {
      setIsLocating(false);
    }
  };

  const handleSelectCity = (item: {
    city: string;
    country: string;
    latitude: number;
    longitude: number;
  }) => {
    setIsManualModalVisible(false);
    setSelectedLocation({
      latitude: item.latitude,
      longitude: item.longitude,
      city: item.city,
      country: item.country,
    });
  };

  const handleSearchCustomCity = async () => {
    if (!searchQuery.trim()) return;
    setIsSearchingCity(true);
    try {
      const results = await Location.geocodeAsync(searchQuery.trim());
      if (results && results.length > 0) {
        const { latitude, longitude } = results[0];
        let city = searchQuery.trim();
        let country: string | null = null;
        try {
          const reverse = await Location.reverseGeocodeAsync({ latitude, longitude });
          if (reverse && reverse.length > 0) {
            city = reverse[0].city || reverse[0].region || searchQuery.trim();
            country = reverse[0].country || null;
          }
        } catch (e) {}

        setSelectedLocation({ latitude, longitude, city, country });
        setIsManualModalVisible(false);
      } else {
        AppAlert.alert('City Not Found', 'Could not locate that city. Please try another name.');
      }
    } catch (err: any) {
      AppAlert.alert('Search Error', err?.message ?? 'Could not search city.');
    } finally {
      setIsSearchingCity(false);
    }
  };

  const handleContinue = async () => {
    setError(null);

    if (selectedSlots.size === 0) {
      setError('Please select at least one time preference.');
      return;
    }

    if (!selectedLocation) {
      setError('Please set your location to find people and activities nearby.');
      return;
    }

    const slots: { day_of_week: number; time_period: TimePeriod }[] = [];
    selectedSlots.forEach((key) => {
      const [dayStr, period] = key.split('_');
      slots.push({
        day_of_week: parseInt(dayStr, 10),
        time_period: period as TimePeriod,
      });
    });

    try {
      await onSave({
        slots,
        location: selectedLocation,
        radiusKm: selectedRadius,
      });
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save your preferences. Please try again.');
    }
  };

  const filteredCities = POPULAR_CITIES.filter((c) =>
    c.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.country.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerContainer}>
          <Text style={styles.title}>When & where</Text>
          <Text style={styles.supportingText}>
            Set your schedule and search area so we can match you with nearby circles.
          </Text>
        </View>

        {error ? <ErrorMessage message={error} /> : null}

        {/* ─── 1. AVAILABILITY PRESETS ────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>When do you usually play?</Text>

          <View style={styles.presetsGrid}>
            {AVAILABILITY_PRESETS.map((preset) => {
              const isSelected = activePresetId === preset.id;

              return (
                <TouchableOpacity
                  key={preset.id}
                  style={[styles.presetCard, isSelected && styles.presetCardSelected]}
                  onPress={() => applyPreset(preset)}
                  activeOpacity={0.7}
                >
                  <View style={styles.presetHeader}>
                    <Text style={styles.presetIcon}>{preset.icon}</Text>
                    <Text style={[styles.presetLabel, isSelected && styles.presetLabelSelected]}>
                      {preset.label}
                    </Text>
                    {isSelected && <Text style={styles.presetCheck}>✓</Text>}
                  </View>
                  <Text style={styles.presetSubtitle}>{preset.subtitle}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Toggle Custom Availability Grid */}
          <TouchableOpacity
            style={styles.customScheduleToggle}
            onPress={() => setShowCustomAvailability(!showCustomAvailability)}
            activeOpacity={0.7}
          >
            <Text style={styles.customScheduleToggleText}>
              {showCustomAvailability ? '▲ Hide detailed schedule' : 'Fine-tune your availability →'}
            </Text>
          </TouchableOpacity>

          {showCustomAvailability && (
            <View style={styles.customScheduleTable}>
              {DAYS_OF_WEEK.map((day) => (
                <View key={day.dayIndex} style={styles.dayRow}>
                  <Text style={styles.dayName}>{day.short}</Text>
                  <View style={styles.periodsRow}>
                    {TIME_PERIODS.map((period) => {
                      const key = `${day.dayIndex}_${period.id}`;
                      const isSelected = selectedSlots.has(key);

                      return (
                        <TouchableOpacity
                          key={period.id}
                          style={[styles.periodChip, isSelected && styles.periodChipSelected]}
                          onPress={() => toggleSlot(day.dayIndex, period.id)}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.periodText, isSelected && styles.periodTextSelected]}>
                            {period.label.slice(0, 3)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          )}

          <Text style={styles.slotsSummaryText}>
            ✓ {selectedSlots.size} time preferences selected
          </Text>
        </View>

        <View style={styles.divider} />

        {/* ─── 2. LOCATION ────────────────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>Where should we look?</Text>
          <Text style={styles.privacyNoticeText}>
            Your exact location is never shown to other members. We only use an approximate area to find nearby activities.
          </Text>

          {selectedLocation ? (
            <View style={styles.locationSavedCard}>
              <Text style={styles.pinEmoji}>📍</Text>
              <View style={styles.locDetails}>
                <Text style={styles.locCity}>{selectedLocation.city || 'Coordinates set'}</Text>
                <Text style={styles.locCountry}>{selectedLocation.country || 'Approximate area'}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsManualModalVisible(true)}
                style={styles.changeLocBtn}
              >
                <Text style={styles.changeLocBtnText}>Change</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.locationActionsRow}>
              <TouchableOpacity
                style={styles.gpsButton}
                onPress={handleUseDeviceLocation}
                disabled={isLocating}
                activeOpacity={0.8}
              >
                {isLocating ? (
                  <ActivityIndicator size="small" color={Colors.neutral.white} />
                ) : (
                  <Text style={styles.gpsButtonText}>🧭 Use my current location</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.manualButton}
                onPress={() => setIsManualModalVisible(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.manualButtonText}>🏙️ Pick city</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.divider} />

        {/* ─── 3. RADIUS ──────────────────────────────────────────────────────── */}
        <View style={styles.section}>
          <View style={styles.radiusHeaderRow}>
            <Text style={styles.sectionHeading}>Search radius</Text>
            <Text style={styles.radiusBadgeText}>Within {selectedRadius} km</Text>
          </View>

          <View style={styles.radiusPillsRow}>
            {DISCOVERY_RADIUS_OPTIONS.map((km) => {
              const isSelected = selectedRadius === km;

              return (
                <TouchableOpacity
                  key={km}
                  style={[styles.radiusPill, isSelected && styles.radiusPillSelected]}
                  onPress={() => setSelectedRadius(km)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.radiusPillText, isSelected && styles.radiusPillTextSelected]}>
                    {km} km
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Bottom Continue Bar */}
      <View style={styles.bottomBar}>
        <PrimaryButton
          title="Continue"
          onPress={handleContinue}
          isLoading={isLoading || isLocating}
        />
      </View>

      {/* Search-First City Picker Modal */}
      <Modal
        visible={isManualModalVisible}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setIsManualModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={[styles.modalContainer, { paddingTop: Math.max(insets.top, Spacing[4]) }]}
          behavior="padding"
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>📍 Choose your city</Text>
            <TouchableOpacity onPress={() => setIsManualModalVisible(false)} style={styles.modalClose}>
              <Text style={styles.modalCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>

          {/* Search field primary interaction */}
          <View style={styles.searchRow}>
            <TextInput
              style={styles.modalSearchInput}
              placeholder="Search city (e.g. Bengaluru, Delhi)..."
              placeholderTextColor={Colors.neutral.gray400}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
              onSubmitEditing={handleSearchCustomCity}
              autoFocus
            />
            {searchQuery.trim().length > 2 && (
              <TouchableOpacity
                style={styles.searchSubmitBtn}
                onPress={handleSearchCustomCity}
                disabled={isSearchingCity}
              >
                {isSearchingCity ? (
                  <ActivityIndicator size="small" color={Colors.neutral.white} />
                ) : (
                  <Text style={styles.searchSubmitText}>Find</Text>
                )}
              </TouchableOpacity>
            )}
          </View>

          {/* Current Location Quick Option */}
          <TouchableOpacity
            style={styles.currentLocOption}
            onPress={handleUseDeviceLocation}
            disabled={isLocating}
            activeOpacity={0.7}
          >
            <Text style={styles.currentLocIcon}>🧭</Text>
            <View style={styles.currentLocTextCol}>
              <Text style={styles.currentLocTitle}>Use my current location</Text>
              <Text style={styles.currentLocSub}>Fastest & most accurate</Text>
            </View>
          </TouchableOpacity>

          <Text style={styles.popularCitiesHeading}>Popular Cities</Text>

          <FlatList
            data={filteredCities}
            keyExtractor={(item) => `${item.city}_${item.country}`}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.cityItem}
                onPress={() => handleSelectCity(item)}
                activeOpacity={0.7}
              >
                <View>
                  <Text style={styles.cityName}>{item.city}</Text>
                  <Text style={styles.cityCountry}>{item.country}</Text>
                </View>
                <Text style={styles.citySelectArrow}>›</Text>
              </TouchableOpacity>
            )}
          />
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surface.base,
  },
  scrollContent: {
    paddingHorizontal: Spacing[6],
    paddingTop: Spacing[5],
    paddingBottom: 100, // 100dp bottom padding
  },
  headerContainer: {
    marginBottom: Spacing[5],
  },
  title: {
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.displaySm,
    color: Colors.neutral.white,
    marginBottom: Spacing[2],
  },
  supportingText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: Colors.neutral.gray400,
    lineHeight: 22,
  },
  section: {
    marginBottom: Spacing[4],
  },
  sectionHeading: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.h3,
    color: Colors.neutral.white,
    marginBottom: Spacing[2],
  },
  privacyNoticeText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray400,
    lineHeight: 20,
    marginBottom: Spacing[4],
  },
  divider: {
    height: 1,
    backgroundColor: Colors.neutral.gray200,
    marginVertical: Spacing[4],
  },
  presetsGrid: {
    gap: Spacing[2],
  },
  presetCard: {
    backgroundColor: Colors.surface.card,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    borderRadius: 14,
    padding: Spacing[3],
  },
  presetCardSelected: {
    borderColor: Colors.brand.selectionBorder,
    backgroundColor: Colors.brand.selection,
  },
  presetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  presetIcon: {
    fontSize: 16,
    marginRight: Spacing[2],
  },
  presetLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.base,
    color: Colors.neutral.white,
    flex: 1,
  },
  presetLabelSelected: {
    color: Colors.neutral.white,
    fontFamily: FontFamily.bold,
  },
  presetCheck: {
    color: Colors.neutral.white,
    fontWeight: 'bold',
    fontSize: 14,
  },
  presetSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray400,
    marginLeft: 24,
  },
  customScheduleToggle: {
    marginTop: Spacing[3],
    paddingVertical: Spacing[2],
    alignItems: 'center',
  },
  customScheduleToggleText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xs,
    color: Colors.neutral.white,
  },
  customScheduleTable: {
    backgroundColor: Colors.surface.card,
    borderRadius: 14,
    padding: Spacing[3],
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    marginTop: Spacing[2],
    gap: Spacing[2],
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayName: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: Colors.neutral.white,
    width: 38,
  },
  periodsRow: {
    flexDirection: 'row',
    flex: 1,
    gap: Spacing[1],
  },
  periodChip: {
    flex: 1,
    paddingVertical: 6,
    backgroundColor: Colors.surface.card,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
  },
  periodChipSelected: {
    borderColor: Colors.brand.selectionBorder,
    backgroundColor: Colors.brand.selection,
  },
  periodText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Colors.neutral.gray400,
  },
  periodTextSelected: {
    fontFamily: FontFamily.bold,
    color: Colors.neutral.white,
  },
  slotsSummaryText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: Colors.neutral.white,
    marginTop: Spacing[3],
  },
  locationSavedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    borderRadius: 14,
    padding: Spacing[4],
  },
  pinEmoji: {
    fontSize: 24,
    marginRight: Spacing[3],
  },
  locDetails: {
    flex: 1,
  },
  locCity: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: Colors.neutral.white,
  },
  locCountry: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray400,
  },
  changeLocBtn: {
    paddingVertical: Spacing[1],
    paddingHorizontal: Spacing[3],
    backgroundColor: Colors.surface.card,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#303A49',
  },
  changeLocBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: Colors.neutral.white,
  },
  locationActionsRow: {
    flexDirection: 'row',
    gap: Spacing[3],
  },
  gpsButton: {
    flex: 1.4,
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingVertical: Spacing[3],
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: Colors.neutral.white,
  },
  manualButton: {
    flex: 1,
    backgroundColor: Colors.surface.card,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    paddingVertical: Spacing[3],
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manualButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: Colors.neutral.white,
  },
  radiusHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[3],
  },
  radiusBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: Colors.brand.primary,
  },
  radiusPillsRow: {
    flexDirection: 'row',
    gap: Spacing[2],
  },
  radiusPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing[3],
    backgroundColor: Colors.surface.card,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    borderRadius: 12,
  },
  radiusPillSelected: {
    borderColor: Colors.brand.selectionBorder,
    backgroundColor: Colors.brand.selection,
  },
  radiusPillText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray700,
  },
  radiusPillTextSelected: {
    color: Colors.neutral.white,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: Spacing[6],
    paddingTop: Spacing[3],
    paddingBottom: Spacing[6],
    backgroundColor: Colors.surface.card,
    borderTopWidth: 1,
    borderTopColor: Colors.neutral.gray200,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.neutral.offWhite,
    paddingTop: Spacing[10],
    paddingHorizontal: Spacing[6],
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[4],
  },
  modalTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.h3,
    color: Colors.neutral.white,
  },
  modalClose: {
    padding: Spacing[2],
  },
  modalCloseText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.base,
    color: Colors.neutral.white,
  },
  searchRow: {
    flexDirection: 'row',
    gap: Spacing[2],
    marginBottom: Spacing[4],
  },
  modalSearchInput: {
    flex: 1,
    backgroundColor: Colors.surface.card,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    borderRadius: 12,
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[3],
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: Colors.neutral.white,
  },
  searchSubmitBtn: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    borderRadius: 12,
    paddingHorizontal: Spacing[4],
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchSubmitText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: Colors.neutral.white,
  },
  currentLocOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    borderRadius: 12,
    padding: Spacing[3],
    marginBottom: Spacing[4],
  },
  currentLocIcon: {
    fontSize: 22,
    marginRight: Spacing[3],
  },
  currentLocTextCol: {
    flex: 1,
  },
  currentLocTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: Colors.neutral.white,
  },
  currentLocSub: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray400,
  },
  popularCitiesHeading: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray400,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: Spacing[2],
  },
  cityItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.surface.card,
    padding: Spacing[4],
    borderRadius: 12,
    marginBottom: Spacing[2],
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
  },
  cityName: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.base,
    color: Colors.neutral.white,
  },
  cityCountry: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray400,
    marginTop: 2,
  },
  citySelectArrow: {
    fontSize: 20,
    color: Colors.neutral.gray400,
  },
});
