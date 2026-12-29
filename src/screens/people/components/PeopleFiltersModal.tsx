// src/screens/people/components/PeopleFiltersModal.tsx
// People Filter Modal matching Screen 3 in reference design
// Strictly neutral monochrome aesthetic: #000000, #0D0D0D, #151515, #292929, #FFFFFF, #B3B3B3, #777777

import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Dimensions,
  PanResponder,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface PeopleFilterCriteria {
  maxDistanceKm: number | null; // null = Any, 5, 10, 20
  minAge: number;
  maxAge: number;
  gender: string | null; // null = Any, 'female', 'male', 'non_binary'
  selectedHobbies: string[];
  selectedHobby?: string | null;
  matchAllHobbies?: boolean;
}

export const DEFAULT_PEOPLE_FILTERS: PeopleFilterCriteria = {
  maxDistanceKm: null,
  minAge: 18,
  maxAge: 35,
  gender: null,
  selectedHobbies: [],
  selectedHobby: null,
  matchAllHobbies: false,
};

interface PeopleFiltersModalProps {
  visible: boolean;
  filters?: PeopleFilterCriteria;
  initialCriteria?: PeopleFilterCriteria;
  onApply: (filters: PeopleFilterCriteria) => void;
  onReset?: () => void;
  onClose: () => void;
}

const DISTANCE_OPTIONS = [
  { label: 'Any', value: null },
  { label: 'Within 5 km', value: 5 },
  { label: 'Within 10 km', value: 10 },
  { label: 'Within 20 km', value: 20 },
];

const GENDER_OPTIONS = [
  { label: 'Any', value: null },
  { label: 'Women', value: 'female' },
  { label: 'Men', value: 'male' },
  { label: 'Non-binary', value: 'non_binary' },
];

const ALL_HOBBIES = [
  'Badminton',
  'Football',
  'Gaming',
  'Music',
  'Photography',
  'Travel',
  'Food',
  'Art',
  'Dance',
  'Books',
  'Tennis',
  'Café',
  'Fitness',
  'Hiking',
  'Cycling',
  'Movies',
  'Board Games',
  'Cricket',
  'Cooking',
  'Yoga',
];

export function PeopleFiltersModal({
  visible,
  filters,
  initialCriteria,
  onApply,
  onReset,
  onClose,
}: PeopleFiltersModalProps) {
  const effectiveFilters = filters || initialCriteria || DEFAULT_PEOPLE_FILTERS;
  const [localFilters, setLocalFilters] = useState<PeopleFilterCriteria>(effectiveFilters);
  const [hobbySearch, setHobbySearch] = useState('');

  // Sync when opened
  useEffect(() => {
    if (visible) {
      setLocalFilters(effectiveFilters);
      setHobbySearch('');
    }
  }, [visible, filters, initialCriteria]);

  const handleReset = () => {
    setLocalFilters(DEFAULT_PEOPLE_FILTERS);
    setHobbySearch('');
    if (onReset) {
      onReset();
    }
  };

  const handleApply = () => {
    onApply(localFilters);
    onClose();
  };

  const toggleHobby = (hobby: string) => {
    setLocalFilters((prev) => {
      const exists = prev.selectedHobbies.includes(hobby);
      const next = exists
        ? prev.selectedHobbies.filter((h) => h !== hobby)
        : [...prev.selectedHobbies, hobby];
      return { ...prev, selectedHobbies: next };
    });
  };

  const filteredHobbies = useMemo(() => {
    if (!hobbySearch.trim()) return ALL_HOBBIES;
    const q = hobbySearch.toLowerCase().trim();
    return ALL_HOBBIES.filter((h) => h.toLowerCase().includes(q));
  }, [hobbySearch]);

  // Age slider track width calculations
  const sliderWidth = SCREEN_WIDTH - 48; // padding 24 each side
  const MIN_POSSIBLE_AGE = 18;
  const MAX_POSSIBLE_AGE = 50;
  const ageSpan = MAX_POSSIBLE_AGE - MIN_POSSIBLE_AGE;

  const minPercent = ((localFilters.minAge - MIN_POSSIBLE_AGE) / ageSpan) * 100;
  const maxPercent = ((localFilters.maxAge - MIN_POSSIBLE_AGE) / ageSpan) * 100;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel="Close filters"
          >
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleReset}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel="Reset filters"
          >
            <Text style={styles.resetText}>Reset</Text>
          </TouchableOpacity>
        </View>

        {/* Scrollable Filter Form */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Section 1: Distance */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="location-outline" size={18} color="#FFFFFF" style={styles.sectionIcon} />
              <Text style={styles.sectionTitle}>Distance</Text>
            </View>

            <View style={styles.pillRow}>
              {DISTANCE_OPTIONS.map((opt) => {
                const isSelected = localFilters.maxDistanceKm === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    style={[styles.pill, isSelected && styles.pillSelected]}
                    onPress={() => setLocalFilters((prev) => ({ ...prev, maxDistanceKm: opt.value }))}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.pillText, isSelected && styles.pillTextSelected]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Section 2: Age Range */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderBetween}>
              <View style={styles.sectionHeaderLeft}>
                <Ionicons name="gift-outline" size={18} color="#FFFFFF" style={styles.sectionIcon} />
                <Text style={styles.sectionTitle}>Age range</Text>
              </View>
              <Text style={styles.ageValueText}>
                {localFilters.minAge} – {localFilters.maxAge >= MAX_POSSIBLE_AGE ? '50+' : localFilters.maxAge}
              </Text>
            </View>

            {/* Custom Dual Slider Control */}
            <View style={styles.sliderContainer}>
              <View style={styles.sliderTrackBackground}>
                <View
                  style={[
                    styles.sliderTrackActive,
                    {
                      left: `${Math.max(0, minPercent)}%`,
                      width: `${Math.max(0, maxPercent - minPercent)}%`,
                    },
                  ]}
                />
              </View>

              {/* Slider thumb for Min Age */}
              <View
                style={[
                  styles.sliderThumb,
                  { left: `${Math.min(94, Math.max(0, minPercent))}%` },
                ]}
              />

              {/* Slider thumb for Max Age */}
              <View
                style={[
                  styles.sliderThumb,
                  { left: `${Math.min(94, Math.max(0, maxPercent))}%` },
                ]}
              />
            </View>

            {/* Age Quick Adjust Controls */}
            <View style={styles.ageAdjustRow}>
              <TouchableOpacity
                style={styles.ageAdjustBtn}
                onPress={() =>
                  setLocalFilters((p) => ({
                    ...p,
                    minAge: Math.max(18, p.minAge - 1),
                  }))
                }
              >
                <Text style={styles.ageAdjustText}>Min -</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.ageAdjustBtn}
                onPress={() =>
                  setLocalFilters((p) => ({
                    ...p,
                    minAge: Math.min(p.maxAge - 1, p.minAge + 1),
                  }))
                }
              >
                <Text style={styles.ageAdjustText}>Min +</Text>
              </TouchableOpacity>
              <View style={{ flex: 1 }} />
              <TouchableOpacity
                style={styles.ageAdjustBtn}
                onPress={() =>
                  setLocalFilters((p) => ({
                    ...p,
                    maxAge: Math.max(p.minAge + 1, p.maxAge - 1),
                  }))
                }
              >
                <Text style={styles.ageAdjustText}>Max -</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.ageAdjustBtn}
                onPress={() =>
                  setLocalFilters((p) => ({
                    ...p,
                    maxAge: Math.min(MAX_POSSIBLE_AGE, p.maxAge + 1),
                  }))
                }
              >
                <Text style={styles.ageAdjustText}>Max +</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Section 3: Gender */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="person-outline" size={18} color="#FFFFFF" style={styles.sectionIcon} />
              <Text style={styles.sectionTitle}>Gender</Text>
            </View>

            <View style={styles.pillRow}>
              {GENDER_OPTIONS.map((opt) => {
                const isSelected = localFilters.gender === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    style={[styles.pill, isSelected && styles.pillSelected]}
                    onPress={() => setLocalFilters((prev) => ({ ...prev, gender: opt.value }))}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.pillText, isSelected && styles.pillTextSelected]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Section 4: Common Hobbies */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.hashIcon}>#</Text>
              <Text style={styles.sectionTitle}>Common hobbies</Text>
            </View>

            {/* Search Input */}
            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={16} color="#777777" style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search hobbies..."
                placeholderTextColor="#777777"
                value={hobbySearch}
                onChangeText={setHobbySearch}
              />
              {hobbySearch.length > 0 && (
                <TouchableOpacity onPress={() => setHobbySearch('')}>
                  <Ionicons name="close-circle" size={16} color="#777777" />
                </TouchableOpacity>
              )}
            </View>

            {/* Chips Grid */}
            <View style={styles.hobbyChipsGrid}>
              {filteredHobbies.map((hobby) => {
                const isSelected = localFilters.selectedHobbies.includes(hobby);
                return (
                  <TouchableOpacity
                    key={hobby}
                    style={[styles.hobbyChip, isSelected && styles.hobbyChipSelected]}
                    onPress={() => toggleHobby(hobby)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.hobbyChipText, isSelected && styles.hobbyChipTextSelected]}>
                      {hobby}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>

        {/* Bottom Apply Action */}
        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={styles.applyBtn}
            onPress={handleApply}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel="Apply filters"
          >
            <Text style={styles.applyBtnText}>Apply Filters</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  closeBtn: {
    padding: 4,
  },
  resetText: {
    fontSize: 14,
    color: '#B3B3B3',
    fontWeight: '500',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionIcon: {
    marginRight: 8,
  },
  hashIcon: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginRight: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  ageValueText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#151515',
    borderWidth: 1,
    borderColor: '#292929',
  },
  pillSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  pillText: {
    fontSize: 13,
    color: '#B3B3B3',
    fontWeight: '500',
  },
  pillTextSelected: {
    color: '#050505',
    fontWeight: '600',
  },
  sliderContainer: {
    height: 40,
    justifyContent: 'center',
    position: 'relative',
    marginVertical: 4,
  },
  sliderTrackBackground: {
    height: 4,
    backgroundColor: '#101722',
    borderRadius: 2,
    position: 'relative',
    overflow: 'hidden',
  },
  sliderTrackActive: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
  },
  sliderThumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 3,
    elevation: 3,
  },
  ageAdjustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 8,
  },
  ageAdjustBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#151515',
    borderWidth: 1,
    borderColor: '#292929',
  },
  ageAdjustText: {
    fontSize: 11,
    color: '#B3B3B3',
    fontWeight: '500',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 22,
    paddingHorizontal: 14,
    height: 44,
    marginBottom: 16,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#FFFFFF',
    padding: 0,
  },
  hobbyChipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  hobbyChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#151515',
    borderWidth: 1,
    borderColor: '#292929',
  },
  hobbyChipSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  hobbyChipText: {
    fontSize: 13,
    color: '#B3B3B3',
    fontWeight: '500',
  },
  hobbyChipTextSelected: {
    color: '#050505',
    fontWeight: '600',
  },
  bottomBar: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: '#050505',
  },
  applyBtn: {
    backgroundColor: '#FFFFFF',
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#050505',
  },
});
