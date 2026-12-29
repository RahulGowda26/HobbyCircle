// HobbiesStep (Step 2) — Clean categories without nested box containers, search bar, and 100dp bottom padding

import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import { OnboardingBottomAction } from '../../../components/ui/OnboardingBottomAction';
import { InlineErrorState } from '../../../components/ui/InlineErrorState';
import { HobbyMappingService } from '../../../services/hobby-mapping.service';
import type { HobbyRow } from '../../../types/database';

interface HobbiesStepProps {
  allHobbies: HobbyRow[];
  selectedHobbyIds: string[];
  isLoadingCatalog: boolean;
  catalogError: string | null;
  onRetryCatalog: () => void;
  onSave: (selectedIds: string[]) => Promise<void>;
  isLoading: boolean;
}

const CATEGORY_ORDER = [
  'Sports',
  'Games',
  'Wellness',
  'Adventure',
  'Technology & Innovation',
  'Art & Creativity',
  'Music & Dance',
  'Travel & Exploration',
  'Social & Community',
];

const EXCLUDED_HOBBIES = new Set(['sports', 'food']);
const MIN_HOBBIES = 3;
const MAX_HOBBIES = 15;

export function HobbiesStep({
  allHobbies,
  selectedHobbyIds: initialSelected,
  isLoadingCatalog,
  catalogError,
  onRetryCatalog,
  onSave,
  isLoading,
}: HobbiesStepProps) {
  // Normalize initial selections using HobbyMappingService to ensure pure UUIDs
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const { validUuids } = HobbyMappingService.resolveUuids(initialSelected || []);
    return validUuids;
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    Sports: true,
  });

  const toggleCategory = (category: string) => {
    setExpandedCategories((prev) => ({ ...prev, [category]: !prev[category] }));
  };

  useEffect(() => {
    if (initialSelected && initialSelected.length > 0) {
      const { validUuids } = HobbyMappingService.resolveUuids(initialSelected);
      setSelectedIds((prev) => (prev.length === 0 ? validUuids : prev));
    }
  }, [initialSelected]);

  // Filter out redundant/generic single tags like 'sports', 'food' and normalize category
  const visibleHobbies = useMemo(() => {
    return allHobbies
      .filter((h) => {
        const name = (h.name || '').trim().toLowerCase();
        const category = (h.category || '').trim().toLowerCase();
        if (EXCLUDED_HOBBIES.has(name)) return false;
        if (category === 'sports' && name === 'sports') return false;
        if (category === 'food' && name === 'food') return false;
        return true;
      })
      .map((h) => ({
        ...h,
        category: (h.category || '').trim(),
      }));
  }, [allHobbies]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(visibleHobbies.map((h) => h.category)));
    return unique
      .filter((cat) => visibleHobbies.some((h) => h.category === cat))
      .sort((a, b) => {
        const ia = CATEGORY_ORDER.indexOf(a);
        const ib = CATEGORY_ORDER.indexOf(b);
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      });
  }, [visibleHobbies]);

  const toggleHobby = (hobbyId: string) => {
    setError(null);
    const resolved = HobbyMappingService.toDatabaseUuid(hobbyId) || hobbyId;
    setSelectedIds((prev) => {
      if (prev.includes(resolved)) {
        return prev.filter((id) => id !== resolved);
      }
      if (prev.length >= MAX_HOBBIES) {
        setError(`You can select up to ${MAX_HOBBIES} hobbies. Remove one to add another.`);
        return prev;
      }
      return [...prev, resolved];
    });
  };

  const handleContinue = async () => {
    if (isLoading || isSubmitting) return;

    if (selectedIds.length < MIN_HOBBIES) {
      setError(`Please choose at least ${MIN_HOBBIES} hobbies (up to ${MAX_HOBBIES}).`);
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const { validUuids } = HobbyMappingService.resolveUuids(selectedIds);
      if (validUuids.length === 0) {
        throw new Error('Please select at least 1 valid hobby.');
      }
      await onSave(validUuids);
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (msg.includes('uuid')) {
        setError('Could not map selected hobby identifiers. Please retry.');
      } else if (msg.includes('network') || msg.includes('fetch')) {
        setError('Network error while saving. Please check connection and retry.');
      } else {
        setError(msg || 'Failed to save hobbies. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredHobbies = useMemo(() => {
    if (!searchQuery.trim()) return null;
    const query = searchQuery.toLowerCase().trim();
    return visibleHobbies.filter((h) => h.name.toLowerCase().includes(query));
  }, [visibleHobbies, searchQuery]);

  if (isLoadingCatalog) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#FFFFFF" />
        <Text style={styles.loadingText}>Loading hobbies...</Text>
      </View>
    );
  }

  if (catalogError) {
    return (
      <View style={styles.centerContainer}>
        <InlineErrorState error={catalogError} onRetry={onRetryCatalog} />
      </View>
    );
  }

  const buttonTitle =
    selectedIds.length > 0 ? `Continue · ${selectedIds.length}` : 'Continue';

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerContainer}>
          <Text style={styles.title} accessibilityRole="header">
            What do you love doing?
          </Text>
          <Text style={styles.supportingText}>
            Choose {MIN_HOBBIES}–{MAX_HOBBIES} things you enjoy ({selectedIds.length}/{MAX_HOBBIES} selected).
          </Text>
        </View>

        <InlineErrorState error={error} />

        {/* Clean Search Field */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color="#94A3B8" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search hobbies..."
            placeholderTextColor="#64748B"
            value={searchQuery}
            onChangeText={(text) => {
              setSearchQuery(text);
              setError(null);
            }}
            clearButtonMode="while-editing"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearBtn}>
              <Ionicons name="close-circle" size={16} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        {/* Search Results if active */}
        {filteredHobbies !== null ? (
          <View style={styles.categoryBlock}>
            <Text style={styles.categoryTitle}>
              Search Results · {filteredHobbies.length}
            </Text>
            {filteredHobbies.length === 0 ? (
              <Text style={styles.emptySearchText}>No hobbies found matching "{searchQuery}"</Text>
            ) : (
              <View style={styles.hobbyPillsWrap}>
                {filteredHobbies.map((hobby) => {
                  const resolvedId = HobbyMappingService.toDatabaseUuid(hobby.id) || hobby.id;
                  const isSelected = selectedIds.includes(resolvedId);
                  return (
                    <TouchableOpacity
                      key={hobby.id}
                      style={[styles.pill, isSelected && styles.pillSelected]}
                      onPress={() => toggleHobby(resolvedId)}
                      activeOpacity={0.7}
                    >
                      {isSelected ? <Text style={styles.checkIcon}>✓</Text> : null}
                      <Text style={[styles.pillText, isSelected && styles.pillTextSelected]}>
                        {hobby.name} · {hobby.category}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        ) : (
          /* Clean Expandable Categories — NO box-in-box nesting */
          categories.map((category) => {
            const hobbiesInCategory = visibleHobbies.filter((h) => h.category === category);
            const selectedCount = hobbiesInCategory.filter((h) => {
              const resId = HobbyMappingService.toDatabaseUuid(h.id) || h.id;
              return selectedIds.includes(resId);
            }).length;
            const isExpanded = !!expandedCategories[category] || selectedCount > 0;

            return (
              <View key={category} style={styles.categoryBlock}>
                <TouchableOpacity
                  style={styles.categoryHeaderRow}
                  onPress={() => toggleCategory(category)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.categoryTitle}>{category}</Text>
                  <Text style={styles.categoryTotalBadge}>({hobbiesInCategory.length})</Text>
                  {selectedCount > 0 ? (
                    <Text style={styles.categoryCountBadge}>· {selectedCount} selected</Text>
                  ) : null}
                  <Ionicons
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color="#94A3B8"
                    style={{ marginLeft: 'auto' }}
                  />
                </TouchableOpacity>

                {isExpanded && (
                <View style={styles.hobbyPillsWrap}>
                  {hobbiesInCategory.map((hobby) => {
                    const resolvedId = HobbyMappingService.toDatabaseUuid(hobby.id) || hobby.id;
                    const isSelected = selectedIds.includes(resolvedId);

                    return (
                      <TouchableOpacity
                        key={hobby.id}
                        style={[styles.pill, isSelected && styles.pillSelected]}
                        onPress={() => toggleHobby(resolvedId)}
                        activeOpacity={0.7}
                      >
                        {isSelected ? <Text style={styles.checkIcon}>✓</Text> : null}
                        <Text style={[styles.pillText, isSelected && styles.pillTextSelected]}>
                          {hobby.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Shared bottom action */}
      <OnboardingBottomAction
        primaryTitle={buttonTitle}
        onPrimaryPress={handleContinue}
        isLoading={isLoading || isSubmitting}
        disabled={selectedIds.length === 0}
      />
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
    paddingBottom: 120, // Generous bottom padding so fixed CTA never obscures content
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing[6],
    backgroundColor: '#08090C',
  },
  loadingText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.base,
    color: '#8E8E93',
    marginTop: Spacing[4],
  },
  headerContainer: {
    marginBottom: Spacing[4],
  },
  title: {
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.h1,
    color: '#FFFFFF',
    marginBottom: Spacing[2],
  },
  supportingText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: '#8E8E93',
    lineHeight: 22,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111620',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 14,
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[5],
    height: 48,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: '#FFFFFF',
  },
  clearBtn: {
    padding: Spacing[1],
  },
  categoryBlock: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  categoryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    paddingVertical: 10,
  },
  categoryTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#F8FAFC',
    letterSpacing: 0.15,
  },
  categoryTotalBadge: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8E8E93',
    marginLeft: 6,
  },
  categoryCountBadge: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#83A9FF',
    marginLeft: 6,
  },
  hobbyPillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing[2],
    paddingTop: 4,
    paddingBottom: 14,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161D26',
    borderWidth: 1,
    borderColor: '#232F3E',
    borderRadius: 22,
    paddingVertical: 8,
    paddingHorizontal: Spacing[3.5] || 14,
  },
  pillSelected: {
    borderColor: '#356FE6',
    backgroundColor: '#356FE6',
  },
  pillText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: '#CBD5E1',
  },
  pillTextSelected: {
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  checkIcon: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    marginRight: 6,
  },
  emptySearchText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#64748B',
    marginVertical: Spacing[4],
  },
});
