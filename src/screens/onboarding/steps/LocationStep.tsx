// LocationStep (Step 6) — "Find your local circle."
// FORAY design: GPS device location + real dynamic locality/city search (expo-location)
// + discovery radius selector + privacy explanation guarantee.

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Modal,
  FlatList,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import { OnboardingBottomAction } from '../../../components/ui/OnboardingBottomAction';
import { InlineErrorState } from '../../../components/ui/InlineErrorState';
import { AppAlert } from '../../../components/ui';
import type { UserLocationRow } from '../../../types/database';

interface LocationStepProps {
  initialLocation: UserLocationRow | null;
  initialRadius?: number;
  onSave: (data: {
    location: {
      latitude: number;
      longitude: number;
      city?: string | null;
      country?: string | null;
    };
    radiusKm: number;
  }) => Promise<void>;
  onSkip?: () => Promise<void>;
  isLoading: boolean;
}

const RADIUS_OPTIONS = [2, 5, 10, 20, 50];

interface GeocodedResult {
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  displayName: string;
}

export function LocationStep({
  initialLocation,
  initialRadius = 10,
  onSave,
  onSkip,
  isLoading,
}: LocationStepProps) {
  const insets = useSafeAreaInsets();
  const [selectedLocation, setSelectedLocation] = useState<{
    latitude: number;
    longitude: number;
    city?: string | null;
    country?: string | null;
  } | null>(initialLocation);

  const [radiusKm, setRadiusKm] = useState<number>(initialRadius);
  const [isLocating, setIsLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search modal state
  const [isSearchModalVisible, setIsSearchModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchingCity, setIsSearchingCity] = useState(false);
  const [searchResults, setSearchResults] = useState<GeocodedResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  // ─── A. Use Device GPS Location ───────────────────────────────────────────
  const handleUseDeviceLocation = async () => {
    setError(null);
    setIsLocating(true);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== 'granted') {
        setError(
          'Location permission was denied. Tap "Choose my area" below to search your locality.'
        );
        setIsLocating(false);
        return;
      }

      // Check if location services are enabled on device
      const isEnabled = await Location.hasServicesEnabledAsync();
      if (!isEnabled) {
        setError(
          'Device GPS is turned off. Please turn on location services or search your city manually.'
        );
        setIsLocating(false);
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const { latitude, longitude } = position.coords;

      // Reverse geocode to get friendly city, district or neighbourhood name
      let city: string | null = null;
      let country: string | null = null;

      try {
        const addresses = await Location.reverseGeocodeAsync({ latitude, longitude });
        if (addresses && addresses.length > 0) {
          const addr = addresses[0];
          city = addr.district || addr.city || addr.subregion || addr.region || 'Local Area';
          country = addr.country || 'India';
        }
      } catch (geoErr) {
        console.warn('[LocationStep] Reverse geocode error:', geoErr);
        city = 'Current Location';
        country = 'India';
      }

      setSelectedLocation({ latitude, longitude, city, country });
    } catch (err: any) {
      console.warn('[LocationStep] GPS fetch failed:', err);
      setError(
        err?.message ?? 'Could not retrieve device location. Please search your area manually.'
      );
    } finally {
      setIsLocating(false);
    }
  };

  // ─── B. Real City / Locality Search ───────────────────────────────────────
  const handlePerformSearch = async () => {
    const query = searchQuery.trim();
    if (!query || query.length < 2) {
      setSearchError('Please type at least 2 characters to search.');
      return;
    }

    setSearchError(null);
    setIsSearchingCity(true);

    try {
      const results = await Location.geocodeAsync(query);

      if (!results || results.length === 0) {
        setSearchResults([]);
        setSearchError(`No matching locations found for "${query}". Try another city or locality.`);
        return;
      }

      // Reverse geocode top 3 results to obtain clean administrative names
      const topResults = results.slice(0, 3);
      const mapped: GeocodedResult[] = [];

      for (const res of topResults) {
        try {
          const rev = await Location.reverseGeocodeAsync({
            latitude: res.latitude,
            longitude: res.longitude,
          });
          if (rev && rev.length > 0) {
            const addr = rev[0];
            const primaryName = addr.district || addr.city || addr.subregion || query;
            const regionName = addr.region ? `, ${addr.region}` : '';
            const countryName = addr.country ? ` (${addr.country})` : '';

            mapped.push({
              city: primaryName,
              country: addr.country || '',
              latitude: res.latitude,
              longitude: res.longitude,
              displayName: `${primaryName}${regionName}${countryName}`,
            });
          } else {
            mapped.push({
              city: query,
              country: '',
              latitude: res.latitude,
              longitude: res.longitude,
              displayName: query,
            });
          }
        } catch {
          mapped.push({
            city: query,
            country: '',
            latitude: res.latitude,
            longitude: res.longitude,
            displayName: query,
          });
        }
      }

      setSearchResults(mapped);
    } catch (err: any) {
      console.warn('[LocationStep] Search geocode error:', err);
      setSearchError('Search failed. Check your internet connection.');
    } finally {
      setIsSearchingCity(false);
    }
  };

  const handleSelectSearchResult = (item: GeocodedResult) => {
    setSelectedLocation({
      latitude: item.latitude,
      longitude: item.longitude,
      city: item.city,
      country: item.country,
    });
    setIsSearchModalVisible(false);
    setSearchQuery('');
    setSearchResults([]);
    setError(null);
  };

  // ─── Persistence ───────────────────────────────────────────────────────────
  const handleContinue = async () => {
    if (!selectedLocation) {
      setError('Please choose your location or tap "Skip for now" to continue.');
      return;
    }

    try {
      await onSave({
        location: selectedLocation,
        radiusKm,
      });
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save location preferences.');
    }
  };

  const handleSkipAction = async () => {
    if (onSkip) {
      await onSkip();
    } else {
      // Default fallback
      await onSave({
        location: {
          latitude: 12.9716,
          longitude: 77.5946,
          city: 'Bengaluru',
          country: 'India',
        },
        radiusKm: 10,
      });
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerArea}>
          <Text style={styles.title} accessibilityRole="header">
            Find your local circle.
          </Text>
          <Text style={styles.subtitle}>
            Discover people and activities around places you can reach.
          </Text>
        </View>

        <InlineErrorState error={error} onRetry={handleContinue} />

        {/* Selected Location Confirmation Card */}
        {selectedLocation && (
          <View style={styles.confirmedLocationCard}>
            <View style={styles.confirmedIconCol}>
              <View style={styles.locationPinCircle}>
                <Ionicons name="location" size={20} color="#FFFFFF" />
              </View>
            </View>

            <View style={styles.confirmedTextCol}>
              <Text style={styles.confirmedBadge}>SELECTED LOCATION</Text>
              <Text style={styles.confirmedCity}>{selectedLocation.city || 'Your Area'}</Text>
              {selectedLocation.country ? (
                <Text style={styles.confirmedCountry}>{selectedLocation.country}</Text>
              ) : null}
            </View>

            <TouchableOpacity
              onPress={() => setIsSearchModalVisible(true)}
              style={styles.changeLocBtn}
              activeOpacity={0.7}
            >
              <Text style={styles.changeLocText}>Change</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Two Options: Use My Location OR Choose My Area */}
        <View style={styles.selectionOptions}>
          {/* Method A: GPS */}
          <TouchableOpacity
            style={[styles.methodCard, isLocating && styles.methodCardActive]}
            onPress={handleUseDeviceLocation}
            disabled={isLocating}
            activeOpacity={0.75}
          >
            <View style={styles.methodIconWrapper}>
              {isLocating ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="navigate-outline" size={22} color="#FFFFFF" />
              )}
            </View>

            <View style={styles.methodTextCol}>
              <Text style={styles.methodTitle}>Use my current location</Text>
              <Text style={styles.methodDesc}>
                {isLocating
                  ? 'Detecting your coordinates...'
                  : 'Fast and accurate via device GPS.'}
              </Text>
            </View>

            <Ionicons name="chevron-forward" size={18} color="#64748B" />
          </TouchableOpacity>

          {/* Method B: Search Locality */}
          <TouchableOpacity
            style={styles.methodCard}
            onPress={() => setIsSearchModalVisible(true)}
            activeOpacity={0.75}
          >
            <View style={styles.methodIconWrapper}>
              <Ionicons name="search-outline" size={22} color="#CBD5E1" />
            </View>

            <View style={styles.methodTextCol}>
              <Text style={styles.methodTitle}>Choose my area</Text>
              <Text style={styles.methodDesc}>
                Search by city, neighbourhood or pin.
              </Text>
            </View>

            <Ionicons name="chevron-forward" size={18} color="#64748B" />
          </TouchableOpacity>
        </View>

        {/* Discovery Radius */}
        <View style={styles.radiusCard}>
          <View style={styles.radiusHeaderRow}>
            <View>
              <Text style={styles.radiusSectionTitle}>DISCOVERY RADIUS</Text>
              <Text style={styles.radiusSectionSubtitle}>
                How far are you willing to travel for activities?
              </Text>
            </View>
            <View style={styles.activeRadiusBadge}>
              <Text style={styles.activeRadiusBadgeText}>{radiusKm} km</Text>
            </View>
          </View>

          <View style={styles.radiusPillsRow}>
            {RADIUS_OPTIONS.map((km) => {
              const isSelected = radiusKm === km;
              return (
                <TouchableOpacity
                  key={km}
                  style={[styles.radiusPill, isSelected && styles.radiusPillActive]}
                  onPress={() => setRadiusKm(km)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.radiusPillText,
                      isSelected && styles.radiusPillTextActive,
                    ]}
                  >
                    {km} km
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Privacy Note */}
        <View style={styles.privacyNote}>
          <Ionicons name="shield-checkmark-outline" size={16} color="#94A3B8" />
          <Text style={styles.privacyText}>
            Your exact GPS coordinates are strictly private and never shared with other users.
            We only display your general locality and approximate distance.
          </Text>
        </View>
      </ScrollView>

      {/* Shared Bottom Action */}
      <OnboardingBottomAction
        primaryTitle="Continue"
        onPrimaryPress={handleContinue}
        skipTitle="Skip for now"
        onSkipPress={handleSkipAction}
        isLoading={isLoading}
      />

      {/* Manual Locality Search Modal */}
      <Modal
        visible={isSearchModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        statusBarTranslucent
        onRequestClose={() => setIsSearchModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={[
            styles.modalContainer,
            { paddingTop: Platform.OS === 'ios' ? Spacing[6] : Math.max(insets.top, Spacing[4]) },
          ]}
          behavior="padding"
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Search your area</Text>
            <TouchableOpacity
              onPress={() => setIsSearchModalVisible(false)}
              style={styles.modalCloseBtn}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.modalSearchRow}>
            <View style={styles.modalInputWrap}>
              <Ionicons name="search" size={18} color="#64748B" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Search city, district, neighbourhood..."
                placeholderTextColor="#64748B"
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={handlePerformSearch}
                returnKeyType="search"
                autoFocus
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={16} color="#64748B" />
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              onPress={handlePerformSearch}
              style={styles.searchSubmitBtn}
              disabled={isSearchingCity}
              activeOpacity={0.8}
            >
              {isSearchingCity ? (
                <ActivityIndicator size="small" color="#000000" />
              ) : (
                <Text style={styles.searchSubmitText}>Search</Text>
              )}
            </TouchableOpacity>
          </View>

          {searchError && (
            <View style={styles.searchErrorBox}>
              <Ionicons name="alert-circle" size={16} color="#EF4444" />
              <Text style={styles.searchErrorText}>{searchError}</Text>
            </View>
          )}

          {/* Results List */}
          <FlatList
            data={searchResults}
            keyExtractor={(item, idx) => `${item.latitude}_${item.longitude}_${idx}`}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.resultsListContent}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.resultItem}
                onPress={() => handleSelectSearchResult(item)}
                activeOpacity={0.7}
              >
                <View style={styles.resultIconWrap}>
                  <Ionicons name="location-outline" size={18} color="#FFFFFF" />
                </View>
                <View style={styles.resultTextCol}>
                  <Text style={styles.resultTitle}>{item.displayName}</Text>
                  <Text style={styles.resultCoords}>
                    {item.latitude.toFixed(3)}, {item.longitude.toFixed(3)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color="#64748B" />
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              !isSearchingCity && !searchError ? (
                <View style={styles.emptyResultsBox}>
                  <Ionicons name="map-outline" size={36} color="#334155" />
                  <Text style={styles.emptyResultsText}>
                    Type your city or neighbourhood and tap Search.
                  </Text>
                </View>
              ) : null
            }
          />
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  scrollContent: {
    paddingHorizontal: Spacing[6],
    paddingTop: Spacing[4],
    paddingBottom: Spacing[8],
  },
  headerArea: {
    marginBottom: Spacing[5],
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xxl,
    color: '#FFFFFF',
    letterSpacing: -0.4,
    marginBottom: Spacing[1],
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#94A3B8',
    lineHeight: 20,
  },
  confirmedLocationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    borderRadius: Radii.lg,
    padding: Spacing[4],
    marginBottom: Spacing[5],
  },
  confirmedIconCol: {
    marginRight: Spacing[3],
  },
  locationPinCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmedTextCol: {
    flex: 1,
  },
  confirmedBadge: {
    fontFamily: FontFamily.bold,
    fontSize: 9,
    color: '#FFFFFF',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  confirmedCity: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: '#FFFFFF',
  },
  confirmedCountry: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#94A3B8',
    marginTop: 1,
  },
  changeLocBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#12141C',
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: '#262933',
  },
  changeLocText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xs,
    color: '#FFFFFF',
  },
  selectionOptions: {
    gap: 10,
    marginBottom: Spacing[5],
  },
  methodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: Radii.lg,
    padding: Spacing[4],
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  methodCardActive: {
    borderColor: '#FFFFFF',
  },
  methodIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#262933',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing[3],
  },
  methodTextCol: {
    flex: 1,
  },
  methodTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  methodDesc: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#94A3B8',
  },
  radiusCard: {
    backgroundColor: '#12141C',
    borderRadius: Radii.lg,
    padding: Spacing[4],
    borderWidth: 1,
    borderColor: '#1E2330',
    marginBottom: Spacing[4],
  },
  radiusHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[3],
  },
  radiusSectionTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#CBD5E1',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  radiusSectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#94A3B8',
  },
  activeRadiusBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  activeRadiusBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: '#FFFFFF',
  },
  radiusPillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  radiusPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radii.md,
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#262933',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radiusPillActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  radiusPillText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#CBD5E1',
  },
  radiusPillTextActive: {
    fontFamily: FontFamily.bold,
    color: '#000000',
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: Radii.md,
    padding: Spacing[3],
    gap: 8,
  },
  privacyText: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#94A3B8',
    lineHeight: 16,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#08090C',
    paddingHorizontal: Spacing[6],
    paddingTop: Platform.OS === 'android' ? Spacing[4] : Spacing[6],
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[4],
  },
  modalTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    color: '#FFFFFF',
  },
  modalCloseBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#161922',
  },
  modalSearchRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: Spacing[4],
  },
  modalInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#262933',
    borderRadius: Radii.md,
    paddingHorizontal: Spacing[3],
    height: 48,
  },
  modalSearchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
  },
  searchSubmitBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    borderRadius: Radii.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchSubmitText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: '#000000',
  },
  searchErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1215',
    padding: Spacing[3],
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    gap: 8,
    marginBottom: Spacing[3],
  },
  searchErrorText: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#CBD5E1',
  },
  resultsListContent: {
    paddingBottom: Spacing[8],
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: Spacing[3],
    backgroundColor: '#12141C',
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: '#1E2330',
    marginBottom: 8,
  },
  resultIconWrap: {
    marginRight: Spacing[3],
  },
  resultTextCol: {
    flex: 1,
  },
  resultTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  resultCoords: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#64748B',
  },
  emptyResultsBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyResultsText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#64748B',
    textAlign: 'center',
  },
});
