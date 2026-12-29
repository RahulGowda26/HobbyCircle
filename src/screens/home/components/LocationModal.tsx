// src/screens/home/components/LocationModal.tsx
// FORAY — Apple-Inspired Location, Campus, and Discovery Radius Selector
// Premium Apple design language with consistent Dark/Light theme support,
// soft mint-green accent (#63B99A), high-speed GPS detection, and strict privacy protection.

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { FontFamily, useAppTheme } from '../../../theme';
import { AppAlert } from '../../../components/ui';
import { ProfileService } from '../../../services/profile.service';

export interface LocationModalProps {
  visible: boolean;
  currentUserId: string;
  initialCity?: string;
  initialRadiusKm?: number;
  onClose: () => void;
  onLocationSaved: (city: string, radiusKm: number) => void;
}

const MINT_ACCENT = '#63B99A';
const MINT_ACCENT_DARK = '#4F9E82';
const MINT_TINT = 'rgba(99, 185, 154, 0.12)';
const MINT_BORDER = 'rgba(99, 185, 154, 0.28)';

export const POPULAR_CITIES = [
  { city: 'Bengaluru', state: 'Karnataka', latitude: 12.9716, longitude: 77.5946 },
  { city: 'Mumbai', state: 'Maharashtra', latitude: 19.076, longitude: 72.8777 },
  { city: 'Delhi NCR', state: 'Delhi', latitude: 28.6139, longitude: 77.209 },
  { city: 'Hyderabad', state: 'Telangana', latitude: 17.385, longitude: 78.4867 },
  { city: 'Pune', state: 'Maharashtra', latitude: 18.5204, longitude: 73.8567 },
  { city: 'Chennai', state: 'Tamil Nadu', latitude: 13.0827, longitude: 80.2707 },
  { city: 'Kolkata', state: 'West Bengal', latitude: 22.5726, longitude: 88.3639 },
  { city: 'Chandigarh', state: 'Punjab / Haryana', latitude: 30.7333, longitude: 76.7794 },
];

export const POPULAR_CAMPUSES = [
  { name: 'BMSIT (Yelahanka)', city: 'Bengaluru', latitude: 13.1332, longitude: 77.5684 },
  { name: 'RVCE (Mysore Road)', city: 'Bengaluru', latitude: 12.9237, longitude: 77.4987 },
  { name: 'PES University (RR Campus)', city: 'Bengaluru', latitude: 12.9344, longitude: 77.5345 },
  { name: 'Ramaiah Institute of Tech', city: 'Bengaluru', latitude: 13.0306, longitude: 77.5649 },
  { name: 'Christ University (Central)', city: 'Bengaluru', latitude: 12.9343, longitude: 77.6061 },
  { name: 'Jain University (JGI Global)', city: 'Bengaluru', latitude: 12.6394, longitude: 77.4447 },
  { name: 'IIIT Bangalore (Electronic City)', city: 'Bengaluru', latitude: 12.8440, longitude: 77.6632 },
  { name: 'Dayananda Sagar (DSI)', city: 'Bengaluru', latitude: 12.9081, longitude: 77.5663 },
  { name: 'IIT Bombay (Powai)', city: 'Mumbai', latitude: 19.1334, longitude: 72.9133 },
  { name: 'IIT Delhi (Hauz Khas)', city: 'Delhi NCR', latitude: 28.5450, longitude: 77.1926 },
  { name: 'BITS Pilani (Hyderabad)', city: 'Hyderabad', latitude: 17.5449, longitude: 78.5718 },
];

export const RADIUS_OPTIONS = [
  { km: 1, label: '1 km', desc: 'Campus & Walking' },
  { km: 3, label: '3 km', desc: 'Neighborhood' },
  { km: 5, label: '5 km', desc: 'Suburbs' },
  { km: 10, label: '10 km', desc: 'Across City' },
  { km: 25, label: '25 km', desc: 'Metro Area' },
];

export const LocationModal = React.memo(function LocationModal({
  visible,
  currentUserId,
  initialCity = 'Bengaluru',
  initialRadiusKm = 10,
  onClose,
  onLocationSaved,
}: LocationModalProps) {
  const { colors, isDark } = useAppTheme();

  const [selectedCity, setSelectedCity] = useState(initialCity || 'Bengaluru');
  const [selectedCampus, setSelectedCampus] = useState<string | null>(null);
  const [selectedRadius, setSelectedRadius] = useState<number>(initialRadiusKm || 10);
  const [searchQuery, setSearchQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'campuses' | 'cities'>('all');
  const [coords, setCoords] = useState<{ latitude: number; longitude: number }>({
    latitude: 12.9716,
    longitude: 77.5946,
  });
  const [isLocating, setIsLocating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setSelectedCity(initialCity || 'Bengaluru');
      setSelectedRadius(initialRadiusKm || 10);
      setSearchQuery('');
      setPermissionError(null);
    }
  }, [visible, initialCity, initialRadiusKm]);

  // Non-blocking, fast GPS detection with cached position fallback
  const handleUseCurrentLocation = useCallback(async () => {
    setIsLocating(true);
    setPermissionError(null);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPermissionError('Location permission was denied. You can select your city or campus manually below.');
        setIsLocating(false);
        return;
      }

      // Fast check: last known position first
      let position = await Location.getLastKnownPositionAsync().catch(() => null);
      if (!position) {
        position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
      }

      const { latitude, longitude } = position.coords;
      setCoords({ latitude, longitude });

      let detectedCity = 'Bengaluru';
      try {
        const addresses = await Location.reverseGeocodeAsync({ latitude, longitude });
        if (addresses && addresses.length > 0) {
          detectedCity =
            addresses[0].city ||
            addresses[0].subregion ||
            addresses[0].district ||
            addresses[0].region ||
            detectedCity;
        }
      } catch (geoErr) {
        console.warn('[LocationModal] Reverse geocode notice:', geoErr);
      }

      setSelectedCity(detectedCity);
      setSelectedCampus(null);
    } catch (err: any) {
      console.warn('[LocationModal] GPS error:', err);
      setPermissionError('Could not detect GPS position. Please pick a city or campus below.');
    } finally {
      setIsLocating(false);
    }
  }, []);

  const handleSelectCity = useCallback((c: (typeof POPULAR_CITIES)[0]) => {
    setSelectedCity(c.city);
    setSelectedCampus(null);
    setCoords({ latitude: c.latitude, longitude: c.longitude });
  }, []);

  const handleSelectCampus = useCallback((campus: (typeof POPULAR_CAMPUSES)[0]) => {
    setSelectedCampus(campus.name);
    setSelectedCity(campus.city);
    setCoords({ latitude: campus.latitude, longitude: campus.longitude });
  }, []);

  const handleSave = useCallback(async () => {
    if (!currentUserId) {
      onLocationSaved(selectedCity, selectedRadius);
      onClose();
      return;
    }

    try {
      setIsSaving(true);
      await Promise.all([
        ProfileService.saveUserLocation(currentUserId, {
          latitude: coords.latitude,
          longitude: coords.longitude,
          city: selectedCity,
          country: 'India',
        }).catch((err) => console.warn('[LocationModal] saveUserLocation:', err?.message || err)),
        ProfileService.updateDiscoveryRadius(currentUserId, selectedRadius).catch((err) =>
          console.warn('[LocationModal] updateDiscoveryRadius:', err?.message || err)
        ),
      ]);

      onLocationSaved(selectedCity, selectedRadius);
      onClose();
    } catch (err: any) {
      console.warn('[LocationModal] save error:', err);
      AppAlert.alert('Save Failed', err?.message || 'Could not save location preferences.');
    } finally {
      setIsSaving(false);
    }
  }, [currentUserId, selectedCity, selectedRadius, coords, onLocationSaved, onClose]);

  // Filtered lists based on search query
  const filteredCampuses = useMemo(() => {
    if (!searchQuery.trim()) return POPULAR_CAMPUSES;
    const q = searchQuery.toLowerCase();
    return POPULAR_CAMPUSES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.city.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const filteredCities = useMemo(() => {
    if (!searchQuery.trim()) return POPULAR_CITIES;
    const q = searchQuery.toLowerCase();
    return POPULAR_CITIES.filter(
      (c) => c.city.toLowerCase().includes(q) || c.state.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.bg }]}
        edges={['top', 'bottom']}
      >
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

        {/* Apple Navigation Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity
            style={[
              styles.closeBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            activeOpacity={0.7}
            accessibilityLabel="Close location modal"
          >
            <Ionicons name="close" size={19} color={colors.textPrimary} />
          </TouchableOpacity>
          <View style={styles.headerTitleCol}>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Your Location</Text>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
              Find activities, spots and people around you
            </Text>
          </View>
          <View style={{ width: 36 }} />
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Permission / GPS Notice Banner */}
          {permissionError && (
            <View
              style={[
                styles.noticeBanner,
                {
                  backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : '#FEF2F2',
                  borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : '#FCA5A5',
                },
              ]}
            >
              <Ionicons name="information-circle" size={18} color="#EF4444" />
              <Text
                style={[
                  styles.noticeText,
                  { color: isDark ? '#FCA5A5' : '#B91C1C' },
                ]}
              >
                {permissionError}
              </Text>
            </View>
          )}

          {/* Active Selection Summary Card */}
          <View
            style={[
              styles.activeLocationCard,
              {
                backgroundColor: colors.surface,
                borderColor: MINT_BORDER,
              },
            ]}
          >
            <View
              style={[
                styles.activeLocationIconBox,
                { backgroundColor: MINT_TINT },
              ]}
            >
              <Ionicons name="location" size={22} color={MINT_ACCENT} />
            </View>
            <View style={styles.activeLocationInfo}>
              <View style={styles.activeBadgeRow}>
                <View style={[styles.activeDot, { backgroundColor: MINT_ACCENT }]} />
                <Text style={[styles.activeBadgeText, { color: MINT_ACCENT }]}>
                  ACTIVE LOCATION
                </Text>
              </View>
              <Text style={[styles.activeLocationName, { color: colors.textPrimary }]}>
                {selectedCampus ? `${selectedCampus}` : selectedCity}
              </Text>
              <Text style={[styles.activeLocationDetail, { color: colors.textSecondary }]}>
                {selectedCampus ? `${selectedCity} · ` : ''}Discovery radius: {selectedRadius} km
              </Text>
            </View>
          </View>

          {/* Use Current GPS Location Button */}
          <TouchableOpacity
            style={[
              styles.gpsButton,
              {
                backgroundColor: MINT_TINT,
                borderColor: MINT_BORDER,
              },
            ]}
            onPress={handleUseCurrentLocation}
            disabled={isLocating}
            activeOpacity={0.8}
            accessibilityLabel="Detect current device location"
          >
            {isLocating ? (
              <ActivityIndicator size="small" color={MINT_ACCENT} />
            ) : (
              <Ionicons name="navigate" size={17} color={MINT_ACCENT} />
            )}
            <Text style={[styles.gpsButtonText, { color: isDark ? MINT_ACCENT : MINT_ACCENT_DARK }]}>
              {isLocating ? 'Detecting current position…' : 'Use Current Device Location'}
            </Text>
          </TouchableOpacity>

          {/* Location Search Bar */}
          <View
            style={[
              styles.searchContainer,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons
              name="search"
              size={18}
              color={colors.textSecondary}
              style={styles.searchIcon}
            />
            <TextInput
              style={[styles.searchInput, { color: colors.textPrimary }]}
              placeholder="Search city, area or college campus…"
              placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCorrect={false}
              clearButtonMode="while-editing"
            />
            {searchQuery.length > 0 && Platform.OS === 'android' && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          {/* Discovery Radius Section */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Discovery Radius
              </Text>
              <Text style={[styles.sectionValueHighlight, { color: MINT_ACCENT }]}>
                {selectedRadius} km
              </Text>
            </View>
            <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
              Activities and recommendations will be shown within this range
            </Text>
            <View style={styles.radiusRow}>
              {RADIUS_OPTIONS.map((item) => {
                const isSelected = selectedRadius === item.km;
                return (
                  <TouchableOpacity
                    key={item.km}
                    style={[
                      styles.radiusChip,
                      {
                        backgroundColor: isSelected ? MINT_TINT : colors.surface,
                        borderColor: isSelected ? MINT_ACCENT : colors.border,
                      },
                    ]}
                    onPress={() => setSelectedRadius(item.km)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.radiusChipLabel,
                        {
                          color: isSelected
                            ? isDark
                              ? MINT_ACCENT
                              : MINT_ACCENT_DARK
                            : colors.textPrimary,
                          fontFamily: isSelected ? FontFamily.bold : FontFamily.semiBold,
                        },
                      ]}
                    >
                      {item.label}
                    </Text>
                    <Text
                      style={[
                        styles.radiusChipDesc,
                        {
                          color: isSelected
                            ? isDark
                              ? MINT_ACCENT
                              : MINT_ACCENT_DARK
                            : colors.textSecondary,
                        },
                      ]}
                    >
                      {item.desc}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Privacy Notice Banner */}
          <View
            style={[
              styles.privacyCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons name="shield-checkmark" size={18} color={MINT_ACCENT} />
            <Text style={[styles.privacyText, { color: colors.textSecondary }]}>
              <Text style={[styles.privacyBold, { color: colors.textPrimary }]}>
                Privacy Protected:{' '}
              </Text>
              Exact coordinates are never visible to others. Other users only see approximate relative distance (e.g. “1.2 km away”).
            </Text>
          </View>

          {/* Segmented Filter Pills (All / Cities / Campuses) */}
          <View style={styles.tabFilterRow}>
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'cities', label: `Cities (${filteredCities.length})` },
                { key: 'campuses', label: `Campuses (${filteredCampuses.length})` },
              ] as const
            ).map((t) => {
              const isActive = tab === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  style={[
                    styles.tabFilterBtn,
                    {
                      backgroundColor: isActive
                        ? isDark
                          ? '#FFFFFF'
                          : '#111827'
                        : colors.surface,
                      borderColor: isActive
                        ? isDark
                          ? '#FFFFFF'
                          : '#111827'
                        : colors.border,
                    },
                  ]}
                  onPress={() => setTab(t.key)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.tabFilterText,
                      {
                        color: isActive
                          ? isDark
                            ? '#0F172A'
                            : '#FFFFFF'
                          : colors.textSecondary,
                        fontFamily: isActive ? FontFamily.bold : FontFamily.medium,
                      },
                    ]}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* College Campuses Group */}
          {(tab === 'all' || tab === 'campuses') && filteredCampuses.length > 0 && (
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                College Campuses
              </Text>
              <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
                Connect with students and circles at your campus
              </Text>
              <View
                style={[
                  styles.listContainer,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                {filteredCampuses.map((campus, idx) => {
                  const isSelected = selectedCampus === campus.name;
                  const isLast = idx === filteredCampuses.length - 1;
                  return (
                    <TouchableOpacity
                      key={campus.name}
                      style={[
                        styles.listItem,
                        {
                          borderBottomColor: isLast ? 'transparent' : colors.border,
                          backgroundColor: isSelected ? MINT_TINT : 'transparent',
                        },
                      ]}
                      onPress={() => handleSelectCampus(campus)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.listItemLeft}>
                        <View
                          style={[
                            styles.listIconBox,
                            {
                              backgroundColor: isSelected
                                ? MINT_TINT
                                : isDark
                                ? colors.elevated
                                : '#F1F5F9',
                            },
                          ]}
                        >
                          <Ionicons
                            name="school-outline"
                            size={18}
                            color={isSelected ? MINT_ACCENT : colors.textSecondary}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              styles.listItemTitle,
                              {
                                color: isSelected ? MINT_ACCENT : colors.textPrimary,
                                fontFamily: isSelected ? FontFamily.bold : FontFamily.semiBold,
                              },
                            ]}
                          >
                            {campus.name}
                          </Text>
                          <Text style={[styles.listItemSub, { color: colors.textSecondary }]}>
                            {campus.city}
                          </Text>
                        </View>
                      </View>
                      {isSelected ? (
                        <Ionicons name="checkmark-circle" size={20} color={MINT_ACCENT} />
                      ) : (
                        <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Cities Group */}
          {(tab === 'all' || tab === 'cities') && filteredCities.length > 0 && (
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Cities & Hubs
              </Text>
              <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
                Discover activities across major student and hobby communities
              </Text>
              <View
                style={[
                  styles.listContainer,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                {filteredCities.map((c, idx) => {
                  const isSelected =
                    !selectedCampus && selectedCity.toLowerCase() === c.city.toLowerCase();
                  const isLast = idx === filteredCities.length - 1;
                  return (
                    <TouchableOpacity
                      key={c.city}
                      style={[
                        styles.listItem,
                        {
                          borderBottomColor: isLast ? 'transparent' : colors.border,
                          backgroundColor: isSelected ? MINT_TINT : 'transparent',
                        },
                      ]}
                      onPress={() => handleSelectCity(c)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.listItemLeft}>
                        <View
                          style={[
                            styles.listIconBox,
                            {
                              backgroundColor: isSelected
                                ? MINT_TINT
                                : isDark
                                ? colors.elevated
                                : '#F1F5F9',
                            },
                          ]}
                        >
                          <Ionicons
                            name="business-outline"
                            size={18}
                            color={isSelected ? MINT_ACCENT : colors.textSecondary}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              styles.listItemTitle,
                              {
                                color: isSelected ? MINT_ACCENT : colors.textPrimary,
                                fontFamily: isSelected ? FontFamily.bold : FontFamily.semiBold,
                              },
                            ]}
                          >
                            {c.city}
                          </Text>
                          <Text style={[styles.listItemSub, { color: colors.textSecondary }]}>
                            {c.state}
                          </Text>
                        </View>
                      </View>
                      {isSelected ? (
                        <Ionicons name="checkmark-circle" size={20} color={MINT_ACCENT} />
                      ) : (
                        <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Sticky Apple Save Footer */}
        <View
          style={[
            styles.footer,
            {
              backgroundColor: colors.bg,
              borderTopColor: colors.border,
            },
          ]}
        >
          <TouchableOpacity
            style={[styles.saveButton, { backgroundColor: MINT_ACCENT }]}
            onPress={handleSave}
            disabled={isSaving}
            activeOpacity={0.85}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#0F172A" />
            ) : (
              <>
                <Ionicons name="checkmark" size={18} color="#0F172A" />
                <Text style={styles.saveButtonText}>Save & Apply Location</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  headerTitleCol: {
    alignItems: 'center',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 2,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 28,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  noticeText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
  },
  activeLocationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    marginBottom: 14,
  },
  activeLocationIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  activeLocationInfo: {
    flex: 1,
  },
  activeBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  activeBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10.5,
    letterSpacing: 0.8,
  },
  activeLocationName: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    marginTop: 1,
  },
  activeLocationDetail: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 2,
  },
  gpsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 13,
    marginBottom: 16,
  },
  gpsButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 20,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    height: '100%',
  },
  sectionBlock: {
    marginBottom: 24,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    letterSpacing: -0.2,
  },
  sectionValueHighlight: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 2,
    marginBottom: 12,
  },
  radiusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  radiusChip: {
    flex: 1,
    minWidth: '30%',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radiusChipLabel: {
    fontSize: 13,
  },
  radiusChipDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    marginTop: 2,
    textAlign: 'center',
  },
  privacyCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 20,
  },
  privacyText: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    lineHeight: 16,
  },
  privacyBold: {
    fontFamily: FontFamily.semiBold,
  },
  tabFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  tabFilterBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
  },
  tabFilterText: {
    fontSize: 12,
  },
  listContainer: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  listItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 8,
  },
  listIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listItemTitle: {
    fontSize: 13.5,
  },
  listItemSub: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    marginTop: 1,
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    height: 48,
  },
  saveButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#0F172A',
  },
});
