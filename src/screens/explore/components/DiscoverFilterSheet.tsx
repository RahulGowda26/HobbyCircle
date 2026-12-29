// src/screens/explore/components/DiscoverFilterSheet.tsx
// FORAY — Advanced Activity Filter Bottom Sheet
// Uses draft filter state: Apply commits all selections, Close discards unsaved changes, Clear All resets.
// Previews matching activity count efficiently in-memory without repeated backend queries.

import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import { GlassSurface, useGlassTokens } from '../../../components/ui';
import {
  DEFAULT_ACTIVITY_FILTERS,
  filterActivities,
  type ActivityFilterState,
  type NearbyDateChip,
  type ComingUpDateChip,
  type GroupSizeOption,
  type ParticipationTypeOption,
  type AvailabilityOption,
  type PriceFilterOption,
} from '../../../utils/activityDiscovery';
import type { ActivityWithDetails } from '../../../types/database';

export interface DiscoverFilterSheetProps {
  visible: boolean;
  filters: ActivityFilterState;
  categories: string[];
  activities: ActivityWithDetails[];
  selectedCity: string;
  onApply: (nextFilters: ActivityFilterState) => void;
  onClose: () => void;
  onOpenLocation: () => void;
}

const DATE_OPTIONS: { key: NearbyDateChip | ComingUpDateChip; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'tomorrow', label: 'Tomorrow' },
  { key: 'this_weekend', label: 'This weekend' },
  { key: 'this_week', label: 'This week' },
  { key: 'next_week', label: 'Next week' },
];

const DISTANCE_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: 'Any' },
  { value: 5, label: '5 km' },
  { value: 10, label: '10 km' },
  { value: 25, label: '25 km' },
  { value: 50, label: '50 km' },
];

const PRICE_OPTIONS: { key: PriceFilterOption; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'free', label: 'Free' },
  { key: 'paid', label: 'Paid' },
];

const SKILL_OPTIONS: { key: string; label: string }[] = [
  { key: 'beginner', label: 'Beginner' },
  { key: 'intermediate', label: 'Intermediate' },
  { key: 'advanced', label: 'Advanced' },
];

const GROUP_SIZE_OPTIONS: { key: GroupSizeOption; label: string }[] = [
  { key: 'solo', label: 'Solo' },
  { key: '2_5', label: '2–5' },
  { key: '6_10', label: '6–10' },
  { key: '11_20', label: '11–20' },
  { key: '20_plus', label: '20+' },
];

const PARTICIPATION_OPTIONS: { key: ParticipationTypeOption; label: string }[] = [
  { key: 'open', label: 'Open Join' },
  { key: 'approval', label: 'Approval Required' },
  { key: 'application', label: 'Application Required' },
  { key: 'invite_only', label: 'Invite Only' },
];

const AVAILABILITY_OPTIONS: { key: AvailabilityOption; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'open_spots', label: 'Open spots' },
  { key: 'limited_spots', label: 'Limited spots' },
  { key: 'waitlist', label: 'Waitlist available' },
];

function toggleInArray<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export const DiscoverFilterSheet = React.memo(function DiscoverFilterSheet({
  visible,
  filters,
  categories,
  activities,
  selectedCity,
  onApply,
  onClose,
  onOpenLocation,
}: DiscoverFilterSheetProps) {
  const glass = useGlassTokens();
  const [draft, setDraft] = useState<ActivityFilterState>(filters);

  useEffect(() => {
    if (visible) {
      setDraft(filters);
    }
  }, [visible, filters]);

  const hasPaidActivities = useMemo(
    () => activities.some((a) => Boolean((a as any).is_paid) && Number((a as any).ticket_price_inr ?? (a as any).price ?? 0) > 0),
    [activities]
  );

  const matchingCount = useMemo(
    () => filterActivities(activities, draft).length,
    [activities, draft]
  );

  // Efficiently compute per-category counts from current activities
  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const cat of categories) {
      map[cat] = filterActivities(activities, { ...draft, categories: [cat] }).length;
    }
    return map;
  }, [activities, categories, draft]);

  const handleClearAll = () => {
    setDraft(DEFAULT_ACTIVITY_FILTERS);
  };

  const handleApply = () => {
    onApply(draft);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: glass.canvasBg,
              borderColor: glass.borderColor.primary,
            },
          ]}
        >
          <SafeAreaView edges={['bottom']} style={styles.safeSheet}>
            {/* Drag Handle */}
            <View style={styles.handleRow}>
              <View style={[styles.handle, { backgroundColor: glass.divider }]} />
            </View>

            {/* Sheet Header */}
            <View style={[styles.header, { borderBottomColor: glass.divider }]}>
              <TouchableOpacity onPress={handleClearAll} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={[styles.headerAction, { color: glass.textSecondary }]}>Clear All</Text>
              </TouchableOpacity>
              <Text style={[styles.headerTitle, { color: glass.textPrimary }]}>Filters</Text>
              <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={22} color={glass.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Location Shortcut */}
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: glass.textPrimary }]}>Location</Text>
                <GlassSurface
                  level="secondary"
                  borderRadius={12}
                  onPress={() => {
                    onClose();
                    onOpenLocation();
                  }}
                  contentStyle={styles.locationRow}
                >
                  <Ionicons name="location-outline" size={18} color={glass.textPrimary} />
                  <Text style={[styles.locationText, { color: glass.textPrimary }]} numberOfLines={1}>
                    {selectedCity}
                  </Text>
                  <Text style={[styles.changeText, { color: glass.textSecondary }]}>Change</Text>
                </GlassSurface>
              </View>

              {/* 1. Category */}
              {categories.length > 0 && (
                <View style={styles.section}>
                  <Text style={[styles.sectionLabel, { color: glass.textPrimary }]}>Category</Text>
                  <View style={styles.chipsWrap}>
                    <TouchableOpacity
                      onPress={() => setDraft((d) => ({ ...d, categories: [] }))}
                      style={[
                        styles.chip,
                        {
                          backgroundColor:
                            draft.categories.length === 0 ? glass.controlActiveBg : glass.pillTint,
                          borderColor: glass.pillBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          {
                            color:
                              draft.categories.length === 0
                                ? glass.controlActiveText
                                : glass.textPrimary,
                          },
                        ]}
                      >
                        All
                      </Text>
                    </TouchableOpacity>
                    {categories.map((cat) => {
                      const active = draft.categories.includes(cat);
                      const count = categoryCounts[cat] ?? 0;
                      return (
                        <TouchableOpacity
                          key={cat}
                          onPress={() =>
                            setDraft((d) => ({
                              ...d,
                              categories: toggleInArray(d.categories, cat),
                            }))
                          }
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? glass.controlActiveBg : glass.pillTint,
                              borderColor: glass.pillBorder,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              { color: active ? glass.controlActiveText : glass.textPrimary },
                            ]}
                          >
                            {cat} ({count})
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* 2. Date & Time */}
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: glass.textPrimary }]}>Date & Time</Text>
                <View style={styles.chipsWrap}>
                  {DATE_OPTIONS.map((opt) => {
                    const active = draft.dateChips.includes(opt.key);
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        onPress={() =>
                          setDraft((d) => ({
                            ...d,
                            dateChips: toggleInArray(d.dateChips, opt.key),
                          }))
                        }
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? glass.controlActiveBg : glass.pillTint,
                            borderColor: glass.pillBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? glass.controlActiveText : glass.textPrimary },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 3. Distance */}
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: glass.textPrimary }]}>Distance</Text>
                <View style={styles.chipsWrap}>
                  {DISTANCE_OPTIONS.map((opt) => {
                    const active = draft.maxDistanceKm === opt.value;
                    return (
                      <TouchableOpacity
                        key={String(opt.value)}
                        onPress={() =>
                          setDraft((d) => ({
                            ...d,
                            maxDistanceKm: opt.value,
                            strictDistance: opt.value != null,
                          }))
                        }
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? glass.controlActiveBg : glass.pillTint,
                            borderColor: glass.pillBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? glass.controlActiveText : glass.textPrimary },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 4. Price (only show Paid option if real paid data exists) */}
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: glass.textPrimary }]}>Price</Text>
                <View style={styles.chipsWrap}>
                  {PRICE_OPTIONS.filter((p) => p.key !== 'paid' || hasPaidActivities).map((opt) => {
                    const active = draft.price === opt.key;
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        onPress={() => setDraft((d) => ({ ...d, price: opt.key }))}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? glass.controlActiveBg : glass.pillTint,
                            borderColor: glass.pillBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? glass.controlActiveText : glass.textPrimary },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 5. Skill Level */}
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: glass.textPrimary }]}>Skill Level</Text>
                <View style={styles.chipsWrap}>
                  {SKILL_OPTIONS.map((opt) => {
                    const active = draft.skillLevels.includes(opt.key);
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        onPress={() =>
                          setDraft((d) => ({
                            ...d,
                            skillLevels: toggleInArray(d.skillLevels, opt.key),
                          }))
                        }
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? glass.controlActiveBg : glass.pillTint,
                            borderColor: glass.pillBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? glass.controlActiveText : glass.textPrimary },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 6. Group Size */}
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: glass.textPrimary }]}>Group Size</Text>
                <View style={styles.chipsWrap}>
                  {GROUP_SIZE_OPTIONS.map((opt) => {
                    const active = draft.groupSizes.includes(opt.key);
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        onPress={() =>
                          setDraft((d) => ({
                            ...d,
                            groupSizes: toggleInArray(d.groupSizes, opt.key),
                          }))
                        }
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? glass.controlActiveBg : glass.pillTint,
                            borderColor: glass.pillBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? glass.controlActiveText : glass.textPrimary },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 7. Participation Type */}
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: glass.textPrimary }]}>
                  Participation Type
                </Text>
                <View style={styles.chipsWrap}>
                  {PARTICIPATION_OPTIONS.map((opt) => {
                    const active = draft.participationTypes.includes(opt.key);
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        onPress={() =>
                          setDraft((d) => ({
                            ...d,
                            participationTypes: toggleInArray(d.participationTypes, opt.key),
                          }))
                        }
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? glass.controlActiveBg : glass.pillTint,
                            borderColor: glass.pillBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? glass.controlActiveText : glass.textPrimary },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 8. Availability */}
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: glass.textPrimary }]}>Availability</Text>
                <View style={styles.chipsWrap}>
                  {AVAILABILITY_OPTIONS.map((opt) => {
                    const active = draft.availability === opt.key;
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        onPress={() => setDraft((d) => ({ ...d, availability: opt.key }))}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? glass.controlActiveBg : glass.pillTint,
                            borderColor: glass.pillBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? glass.controlActiveText : glass.textPrimary },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </ScrollView>

            {/* Footer Apply Button */}
            <View style={[styles.footer, { borderTopColor: glass.divider }]}>
              <TouchableOpacity
                onPress={handleApply}
                style={[styles.applyBtn, { backgroundColor: glass.controlActiveBg }]}
                activeOpacity={0.85}
              >
                <Text style={[styles.applyBtnText, { color: glass.controlActiveText }]}>
                  Apply Filters ({matchingCount})
                </Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.56)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  safeSheet: {
    maxHeight: '100%',
  },
  handleRow: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerAction: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 20,
  },
  section: {
    gap: 10,
  },
  sectionLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    letterSpacing: -0.1,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  locationText: {
    flex: 1,
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
  changeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  applyBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
});

export default DiscoverFilterSheet;
