// TurfFiltersModal — Comprehensive, Strict Monochrome Filter Modal
// Conforms to Screen 3 in reference design:
// Sport Type, Location, Distance Radius, Price Range, Venue Type, Amenities, Availability

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  TurfFilterCriteria,
  DEFAULT_TURF_FILTERS,
  TURF_SPORT_CATEGORIES,
  TURF_AMENITIES,
} from './TurfTypes';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// STRICT MONOCHROME PALETTE
const BG_COLOR = '#090A0B';
const CARD_BG = '#141618';
const CARD_BORDER = '#202428';
const CARD_BORDER_ACTIVE = '#FFFFFF';
const TEXT_PRIMARY = '#FFFFFF';
const TEXT_SECONDARY = '#94A3B8';
const TEXT_MUTED = '#64748B';
const PILL_ACTIVE_BG = '#FFFFFF';
const PILL_ACTIVE_TEXT = '#090A0B';
const PILL_INACTIVE_BG = '#141618';
const PILL_INACTIVE_BORDER = '#202428';

interface TurfFiltersModalProps {
  visible: boolean;
  filters: TurfFilterCriteria;
  resultCount: number;
  onClose: () => void;
  onApply: (filters: TurfFilterCriteria) => void;
  onReset: () => void;
}

export const TurfFiltersModal = React.memo(function TurfFiltersModal({
  visible,
  filters,
  resultCount,
  onClose,
  onApply,
  onReset,
}: TurfFiltersModalProps) {
  const [localFilters, setLocalFilters] = useState<TurfFilterCriteria>(filters);

  useEffect(() => {
    setLocalFilters(filters);
  }, [filters, visible]);

  const handleToggleSport = (sportName: string) => {
    setLocalFilters((prev) => ({
      ...prev,
      sport: prev.sport === sportName ? 'All' : sportName,
    }));
  };

  const handleToggleAmenity = (amenityId: string) => {
    setLocalFilters((prev) => {
      const exists = prev.amenities.includes(amenityId);
      return {
        ...prev,
        amenities: exists
          ? prev.amenities.filter((a) => a !== amenityId)
          : [...prev.amenities, amenityId],
      };
    });
  };

  const handlePricePreset = (min: number, max: number) => {
    setLocalFilters((prev) => ({
      ...prev,
      priceMin: min,
      priceMax: max,
    }));
  };

  const handleResetInternal = () => {
    setLocalFilters(DEFAULT_TURF_FILTERS);
    onReset();
  };

  const handleApplyInternal = () => {
    onApply(localFilters);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="close" size={22} color={TEXT_PRIMARY} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Filters</Text>
          <TouchableOpacity
            onPress={handleResetInternal}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.resetText}>Reset</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* 1. Sport Type */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Sport Type</Text>
            <View style={styles.sportGrid}>
              {TURF_SPORT_CATEGORIES.map((sport) => {
                const isSelected =
                  localFilters.sport.toLowerCase() === sport.name.toLowerCase() ||
                  (sport.id === 'more' && localFilters.sport === 'All');
                return (
                  <TouchableOpacity
                    key={sport.id}
                    style={[
                      styles.sportCard,
                      isSelected && styles.sportCardActive,
                    ]}
                    onPress={() => handleToggleSport(sport.name)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={sport.icon}
                      size={24}
                      color={isSelected ? PILL_ACTIVE_TEXT : TEXT_PRIMARY}
                    />
                    <Text
                      style={[
                        styles.sportLabel,
                        isSelected && styles.sportLabelActive,
                      ]}
                      numberOfLines={1}
                    >
                      {sport.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 2. Location & Radius */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Location</Text>
            <View style={styles.radioRow}>
              <TouchableOpacity
                style={styles.radioItem}
                onPress={() =>
                  setLocalFilters((prev) => ({ ...prev, locationMode: 'current' }))
                }
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.radioCircle,
                    localFilters.locationMode === 'current' && styles.radioCircleActive,
                  ]}
                >
                  {localFilters.locationMode === 'current' && (
                    <View style={styles.radioDot} />
                  )}
                </View>
                <Text style={styles.radioLabel}>Current location</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.radioItem}
                onPress={() =>
                  setLocalFilters((prev) => ({ ...prev, locationMode: 'select' }))
                }
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.radioCircle,
                    localFilters.locationMode === 'select' && styles.radioCircleActive,
                  ]}
                >
                  {localFilters.locationMode === 'select' && (
                    <View style={styles.radioDot} />
                  )}
                </View>
                <Text style={styles.radioLabel}>Select area</Text>
              </TouchableOpacity>
            </View>

            {/* Distance Radius Pills */}
            <View style={styles.pillRow}>
              {[2, 5, 10, 20].map((radius) => {
                const isSelected = localFilters.distanceRadiusKm === radius;
                return (
                  <TouchableOpacity
                    key={radius}
                    style={[styles.radiusPill, isSelected && styles.radiusPillActive]}
                    onPress={() =>
                      setLocalFilters((prev) => ({
                        ...prev,
                        distanceRadiusKm: radius,
                      }))
                    }
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.radiusPillText,
                        isSelected && styles.radiusPillTextActive,
                      ]}
                    >
                      {radius === 2 ? 'Within 2 km' : radius === 20 ? '20+ km' : `${radius} km`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 3. Price Range (per hour) */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Price Range (per hour)</Text>
              <Text style={styles.priceValueText}>
                ₹{localFilters.priceMin} - ₹{localFilters.priceMax >= 3000 ? '3,000+' : localFilters.priceMax}
              </Text>
            </View>

            {/* Price Presets */}
            <View style={styles.pillRow}>
              {[
                { label: 'Under ₹500', min: 0, max: 500 },
                { label: '₹500 - ₹1,000', min: 500, max: 1000 },
                { label: '₹1,000 - ₹2,000', min: 1000, max: 2000 },
                { label: '₹2,000+', min: 2000, max: 3000 },
              ].map((p, idx) => {
                const isSelected =
                  localFilters.priceMin === p.min && localFilters.priceMax === p.max;
                return (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.pricePill, isSelected && styles.pricePillActive]}
                    onPress={() => handlePricePreset(p.min, p.max)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.pricePillText,
                        isSelected && styles.pricePillTextActive,
                      ]}
                    >
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 4. Venue Type */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Venue Type</Text>
            <View style={styles.venueTypeRow}>
              {[
                { id: 'indoor', label: 'Indoor', icon: 'home-outline' as const },
                { id: 'outdoor', label: 'Outdoor', icon: 'sunny-outline' as const },
                { id: 'rooftop', label: 'Rooftop', icon: 'business-outline' as const },
                { id: 'any', label: 'Any', icon: 'grid-outline' as const },
              ].map((vt) => {
                const isSelected = localFilters.venueType === vt.id;
                return (
                  <TouchableOpacity
                    key={vt.id}
                    style={[
                      styles.venueTypeCard,
                      isSelected && styles.venueTypeCardActive,
                    ]}
                    onPress={() =>
                      setLocalFilters((prev) => ({
                        ...prev,
                        venueType: vt.id as any,
                      }))
                    }
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={vt.icon}
                      size={20}
                      color={isSelected ? PILL_ACTIVE_TEXT : TEXT_PRIMARY}
                    />
                    <Text
                      style={[
                        styles.venueTypeLabel,
                        isSelected && styles.venueTypeLabelActive,
                      ]}
                    >
                      {vt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 5. Amenities */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Amenities</Text>
            <View style={styles.amenitiesGrid}>
              {TURF_AMENITIES.map((am) => {
                const isChecked = localFilters.amenities.includes(am.id);
                return (
                  <TouchableOpacity
                    key={am.id}
                    style={styles.amenityRow}
                    onPress={() => handleToggleAmenity(am.id)}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        isChecked && styles.checkboxChecked,
                      ]}
                    >
                      {isChecked && (
                        <Ionicons name="checkmark" size={13} color="#090A0B" />
                      )}
                    </View>
                    <Text style={styles.amenityLabel}>{am.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 6. Availability */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Availability</Text>
            <View style={styles.segmentedRow}>
              {[
                { id: 'any', label: 'Any Day' },
                { id: 'today', label: 'Today' },
                { id: 'weekend', label: 'This Weekend' },
              ].map((av) => {
                const isSelected = localFilters.availability === av.id;
                return (
                  <TouchableOpacity
                    key={av.id}
                    style={[
                      styles.segmentBtn,
                      isSelected && styles.segmentBtnActive,
                    ]}
                    onPress={() =>
                      setLocalFilters((prev) => ({
                        ...prev,
                        availability: av.id as any,
                      }))
                    }
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.segmentBtnText,
                        isSelected && styles.segmentBtnTextActive,
                      ]}
                    >
                      {av.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>

        {/* Sticky Apply Button */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.applyBtn}
            onPress={handleApplyInternal}
            activeOpacity={0.88}
          >
            <Text style={styles.applyBtnText}>
              Show {resultCount > 0 ? `${resultCount} ` : ''}Turfs
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG_COLOR,
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: CARD_BORDER,
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    letterSpacing: -0.3,
  },
  resetText: {
    fontSize: 14,
    fontWeight: '600',
    color: TEXT_SECONDARY,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    marginBottom: 12,
    letterSpacing: -0.2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  priceValueText: {
    fontSize: 13,
    fontWeight: '600',
    color: TEXT_SECONDARY,
  },
  // Sport Grid: 2 rows of 4
  sportGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  sportCard: {
    width: (SCREEN_WIDTH - 40 - 30) / 4,
    height: 72,
    backgroundColor: CARD_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  sportCardActive: {
    backgroundColor: PILL_ACTIVE_BG,
    borderColor: CARD_BORDER_ACTIVE,
  },
  sportLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: TEXT_SECONDARY,
    marginTop: 6,
    textAlign: 'center',
  },
  sportLabelActive: {
    color: PILL_ACTIVE_TEXT,
    fontWeight: '700',
  },
  // Location
  radioRow: {
    flexDirection: 'row',
    gap: 20,
    marginBottom: 14,
  },
  radioItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: TEXT_MUTED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: {
    borderColor: TEXT_PRIMARY,
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: TEXT_PRIMARY,
  },
  radioLabel: {
    fontSize: 13,
    color: TEXT_PRIMARY,
    fontWeight: '500',
  },
  // Pills
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  radiusPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: PILL_INACTIVE_BG,
    borderWidth: 1,
    borderColor: PILL_INACTIVE_BORDER,
  },
  radiusPillActive: {
    backgroundColor: PILL_ACTIVE_BG,
    borderColor: CARD_BORDER_ACTIVE,
  },
  radiusPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: TEXT_SECONDARY,
  },
  radiusPillTextActive: {
    color: PILL_ACTIVE_TEXT,
    fontWeight: '700',
  },
  pricePill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: PILL_INACTIVE_BG,
    borderWidth: 1,
    borderColor: PILL_INACTIVE_BORDER,
  },
  pricePillActive: {
    backgroundColor: PILL_ACTIVE_BG,
    borderColor: CARD_BORDER_ACTIVE,
  },
  pricePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: TEXT_SECONDARY,
  },
  pricePillTextActive: {
    color: PILL_ACTIVE_TEXT,
    fontWeight: '700',
  },
  // Venue Type
  venueTypeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  venueTypeCard: {
    flex: 1,
    height: 64,
    backgroundColor: CARD_BG,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  venueTypeCardActive: {
    backgroundColor: PILL_ACTIVE_BG,
    borderColor: CARD_BORDER_ACTIVE,
  },
  venueTypeLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: TEXT_SECONDARY,
    marginTop: 4,
  },
  venueTypeLabelActive: {
    color: PILL_ACTIVE_TEXT,
    fontWeight: '700',
  },
  // Amenities
  amenitiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 14,
  },
  amenityRow: {
    width: '50%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#3A404A',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CARD_BG,
  },
  checkboxChecked: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  amenityLabel: {
    fontSize: 13,
    color: TEXT_PRIMARY,
    fontWeight: '500',
  },
  // Segmented
  segmentedRow: {
    flexDirection: 'row',
    backgroundColor: CARD_BG,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  segmentBtnActive: {
    backgroundColor: PILL_ACTIVE_BG,
  },
  segmentBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: TEXT_SECONDARY,
  },
  segmentBtnTextActive: {
    color: PILL_ACTIVE_TEXT,
    fontWeight: '700',
  },
  // Footer
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: CARD_BORDER,
    backgroundColor: BG_COLOR,
  },
  applyBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#090A0B',
    letterSpacing: -0.2,
  },
});
