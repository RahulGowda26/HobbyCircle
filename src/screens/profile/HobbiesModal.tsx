// HobbiesModal — Hobbies & Interests selection matching Screen 4 of the reference
// Strict HobbyCircle Monochrome UI (#000000 background, #141414 / #1C1C1C cards)
// Searchable catalog, category filtering, photographic grid cards, and skill level selector

import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppDialog } from '../../components/ui';
import { ProfileService } from '../../services/profile.service';
import { SyncService } from '../../services/sync.service';
import { getHobbyImageUrl } from '../../constants/images';
import type { HobbyRow, UserHobbyWithDetails, SkillLevel } from '../../types/database';

interface HobbiesModalProps {
  visible: boolean;
  userId: string;
  currentHobbies: UserHobbyWithDetails[];
  onClose: () => void;
  onHobbiesUpdated: () => void;
}

const CATEGORIES = ['All', 'Sports', 'Outdoor', 'Creative', 'Indoor', 'Gaming'];
const SKILL_LEVELS: { id: SkillLevel; label: string }[] = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'expert', label: 'Expert' },
];

export function HobbiesModal({
  visible,
  userId,
  currentHobbies,
  onClose,
  onHobbiesUpdated,
}: HobbiesModalProps) {
  const [catalog, setCatalog] = useState<HobbyRow[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedHobbies, setSelectedHobbies] = useState<
    { hobbyId: string; hobbyName: string; skillLevel: SkillLevel }[]
  >([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setSelectedHobbies(
        currentHobbies.map((h) => ({
          hobbyId: h.hobby_id,
          hobbyName: h.hobby?.name || 'Hobby',
          skillLevel: h.skill_level || 'intermediate',
        }))
      );
      loadCatalog();
    }
  }, [visible, currentHobbies]);

  const loadCatalog = async () => {
    try {
      setIsLoadingCatalog(true);
      const hobbies = await ProfileService.getActiveHobbies();
      setCatalog(hobbies);
    } catch (err) {
      console.warn('[HobbiesModal] loadCatalog error:', err);
    } finally {
      setIsLoadingCatalog(false);
    }
  };

  const filteredHobbies = useMemo(() => {
    return catalog.filter((h) => {
      const matchesSearch =
        !searchQuery.trim() ||
        h.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
        h.category.toLowerCase().includes(searchQuery.trim().toLowerCase());

      if (!matchesSearch) return false;
      if (selectedCategory === 'All') return true;

      const catLower = h.category.toLowerCase();
      const filterLower = selectedCategory.toLowerCase();
      if (filterLower === 'sports') return catLower.includes('sport') || catLower.includes('athletic');
      if (filterLower === 'outdoor') return catLower.includes('outdoor') || catLower.includes('nature');
      if (filterLower === 'creative') return catLower.includes('creative') || catLower.includes('art') || catLower.includes('music');
      if (filterLower === 'indoor') return catLower.includes('indoor') || catLower.includes('table');
      if (filterLower === 'gaming') return catLower.includes('game') || catLower.includes('gaming');
      return catLower.includes(filterLower);
    });
  }, [catalog, searchQuery, selectedCategory]);

  const toggleHobby = (hobby: HobbyRow) => {
    setSelectedHobbies((prev) => {
      const exists = prev.find((h) => h.hobbyId === hobby.id);
      if (exists) {
        return prev.filter((h) => h.hobbyId !== hobby.id);
      } else {
        return [
          ...prev,
          {
            hobbyId: hobby.id,
            hobbyName: hobby.name,
            skillLevel: 'intermediate',
          },
        ];
      }
    });
  };

  const updateSkillLevel = (hobbyId: string, level: SkillLevel) => {
    setSelectedHobbies((prev) =>
      prev.map((h) => (h.hobbyId === hobbyId ? { ...h, skillLevel: level } : h))
    );
  };

  const handleSave = async () => {
    if (selectedHobbies.length === 0) {
      AppDialog.warning('Select Hobbies', 'Please select at least one hobby to display on your profile.');
      return;
    }

    try {
      setIsSaving(true);
      await ProfileService.saveUserHobbies(
        userId,
        selectedHobbies.map((h) => ({
          hobbyId: h.hobbyId,
          skillLevel: h.skillLevel,
        }))
      );
      SyncService.emit('profile_updated');
      AppDialog.success('Hobbies Saved', 'Your hobbies and skill levels have been updated.');
      onHobbiesUpdated();
      onClose();
    } catch (err: any) {
      console.warn('[HobbiesModal] handleSave error:', err);
      AppDialog.error('Save Failed', err?.message || 'Could not save hobbies.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {/* Navigation Header */}
        <View style={styles.navBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="chevron-back" size={26} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.navTitle}>Hobbies & Interests</Text>
          <TouchableOpacity
            style={[styles.saveNavBtn, isSaving && { opacity: 0.5 }]}
            onPress={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.saveNavText}>Save</Text>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header Title */}
          <View style={styles.titleSection}>
            <Text style={styles.mainTitle}>My Hobbies</Text>
            <Text style={styles.subtitle}>(Select all that apply)</Text>
          </View>

          {/* Search Bar */}
          <View style={styles.searchRow}>
            <Ionicons name="search" size={18} color="#777777" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search hobbies..."
              placeholderTextColor="#666666"
              autoCapitalize="none"
              clearButtonMode="while-editing"
            />
          </View>

          {/* Category Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.categoryScroll}
            contentContainerStyle={styles.categoryContent}
          >
            {CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[styles.categoryChip, isSelected && styles.categoryChipActive]}
                  onPress={() => setSelectedCategory(cat)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.categoryChipText,
                      isSelected && styles.categoryChipTextActive,
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Photographic Cards Grid */}
          {isLoadingCatalog ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={styles.loadingText}>Loading hobbies...</Text>
            </View>
          ) : (
            <View style={styles.gridContainer}>
              {filteredHobbies.map((hobby) => {
                const isSelected = selectedHobbies.some((sh) => sh.hobbyId === hobby.id);
                const photoUrl = getHobbyImageUrl(hobby.name);

                return (
                  <TouchableOpacity
                    key={hobby.id}
                    style={[styles.hobbyCard, isSelected && styles.hobbyCardSelected]}
                    onPress={() => toggleHobby(hobby)}
                    activeOpacity={0.85}
                  >
                    <Image source={{ uri: photoUrl }} style={styles.cardImage} />
                    <View style={styles.cardOverlay} />

                    {/* Top Right Checkbox Badge */}
                    <View
                      style={[
                        styles.checkCircle,
                        isSelected && styles.checkCircleSelected,
                      ]}
                    >
                      {isSelected ? (
                        <Ionicons name="checkmark" size={14} color="#08090C" />
                      ) : null}
                    </View>

                    {/* Bottom Title */}
                    <View style={styles.cardFooter}>
                      <Text style={styles.hobbyName} numberOfLines={1}>
                        {hobby.name}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Skill Level Section */}
          {selectedHobbies.length > 0 && (
            <View style={styles.skillSection}>
              <View style={styles.skillSectionHeader}>
                <Text style={styles.skillSectionTitle}>Skill Level</Text>
                <Text style={styles.skillSectionCount}>
                  {selectedHobbies.length} selected
                </Text>
              </View>

              {selectedHobbies.map((sh) => (
                <View key={sh.hobbyId} style={styles.skillRowCard}>
                  <View style={styles.skillHobbyInfo}>
                    <Ionicons name="game-controller-outline" size={18} color="#888888" style={{ marginRight: 8 }} />
                    <Text style={styles.skillHobbyTitle}>{sh.hobbyName}</Text>
                  </View>

                  <View style={styles.skillLevelPills}>
                    {SKILL_LEVELS.map((lvl) => {
                      const isLevelActive = sh.skillLevel === lvl.id;
                      return (
                        <TouchableOpacity
                          key={lvl.id}
                          style={[
                            styles.skillPill,
                            isLevelActive && styles.skillPillActive,
                          ]}
                          onPress={() => updateSkillLevel(sh.hobbyId, lvl.id)}
                        >
                          <Text
                            style={[
                              styles.skillPillText,
                              isLevelActive && styles.skillPillTextActive,
                            ]}
                          >
                            {lvl.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Bottom Save Action */}
          <TouchableOpacity
            style={[styles.bottomSaveBtn, isSaving && { opacity: 0.5 }]}
            onPress={handleSave}
            disabled={isSaving}
            activeOpacity={0.85}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#08090C" />
            ) : (
              <Text style={styles.bottomSaveBtnText}>Save Hobbies & Skills</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#161922',
    backgroundColor: '#08090C',
  },
  backButton: {
    padding: 4,
  },
  navTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  saveNavBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  saveNavText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  titleSection: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 10,
  },
  mainTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
    color: '#888888',
    marginTop: 2,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#262626',
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 15,
    color: '#FFFFFF',
  },
  categoryScroll: {
    marginBottom: 16,
  },
  categoryContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#12141C',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#262626',
  },
  categoryChipActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#888888',
  },
  categoryChipTextActive: {
    color: '#08090C',
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  loadingText: {
    color: '#777777',
    fontSize: 13,
    marginTop: 10,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 12,
  },
  hobbyCard: {
    width: '47.8%',
    height: 110,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#161922',
  },
  hobbyCardSelected: {
    borderColor: '#FFFFFF',
    borderWidth: 2,
  },
  cardImage: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#161922',
  },
  cardOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  checkCircle: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.7)',
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  cardFooter: {
    position: 'absolute',
    bottom: 8,
    left: 10,
    right: 10,
  },
  hobbyName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  skillSection: {
    marginTop: 28,
    paddingHorizontal: 20,
  },
  skillSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  skillSectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  skillSectionCount: {
    fontSize: 13,
    color: '#888888',
  },
  skillRowCard: {
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#161922',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  skillHobbyInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  skillHobbyTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  skillLevelPills: {
    flexDirection: 'row',
    gap: 6,
  },
  skillPill: {
    flex: 1,
    paddingVertical: 7,
    backgroundColor: '#161922',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2C2C2C',
    alignItems: 'center',
  },
  skillPillActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  skillPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#888888',
  },
  skillPillTextActive: {
    color: '#08090C',
  },
  bottomSaveBtn: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginTop: 24,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSaveBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#08090C',
  },
});
