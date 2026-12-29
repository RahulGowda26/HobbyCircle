// GlobalSearchModal — Categorized global search across People, Hobbies, Activities, Communities, and Places
// Matching Section 4 specifications from HobbyCircle complete app flow.

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, Radii, Shadows } from '../../../theme';
import { ProfileService } from '../../../services/profile.service';
import { MatchingService } from '../../../services/matching.service';
import { ActivityService } from '../../../services/activity.service';
import { CommunityService } from '../../../services/community.service';
import { RewardsService } from '../../../services/rewards.service';
import type { UserMatchProfile } from '../../../types/explore';
import type { ActivityWithDetails, HobbyRow } from '../../../types/database';
import type { CommunityWithDetails } from '../../../types/community';
import type { RewardPartner } from '../../../types/rewards';
import { getAvatarImageUrl, getHobbyImageUrl } from '../../../constants/images';

interface GlobalSearchModalProps {
  visible: boolean;
  currentUserId: string;
  onClose: () => void;
  onSelectPerson: (person: UserMatchProfile) => void;
  onSelectActivity: (activity: ActivityWithDetails) => void;
  onSelectCommunity: (community: CommunityWithDetails) => void;
  onSelectHobby: (hobby: HobbyRow) => void;
  onSelectTurf: (turf: RewardPartner) => void;
}

type SearchCategory = 'All' | 'People' | 'Hobbies' | 'Activities' | 'Communities' | 'Places';

const QUICK_SEARCH_CHIPS = ['Badminton', 'Photography', 'BMSIT', 'Cubbon Park', 'Gaming', 'Running'];

export function GlobalSearchModal({
  visible,
  currentUserId,
  onClose,
  onSelectPerson,
  onSelectActivity,
  onSelectCommunity,
  onSelectHobby,
  onSelectTurf,
}: GlobalSearchModalProps) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<SearchCategory>('All');
  const [isLoading, setIsLoading] = useState(false);

  // Raw datasets
  const [allPeople, setAllPeople] = useState<UserMatchProfile[]>([]);
  const [allHobbies, setAllHobbies] = useState<HobbyRow[]>([]);
  const [allActivities, setAllActivities] = useState<ActivityWithDetails[]>([]);
  const [allCommunities, setAllCommunities] = useState<CommunityWithDetails[]>([]);
  const [allTurfs, setAllTurfs] = useState<RewardPartner[]>([]);

  // Load baseline search data once modal becomes visible
  useEffect(() => {
    if (!visible || !currentUserId) return;
    let isCancelled = false;

    async function loadData() {
      setIsLoading(true);
      try {
        const [peopleData, hobbiesData, activitiesData, commsData, turfsData] = await Promise.all([
          MatchingService.getExploreMatches(currentUserId).catch(() => []),
          ProfileService.getActiveHobbies().catch(() => []),
          ActivityService.getActivities(currentUserId).catch(() => []),
          CommunityService.getCommunities({ limit: 30 }, currentUserId).catch(() => []),
          RewardsService.getPartners().catch(() => []),
        ]);

        if (!isCancelled) {
          setAllPeople(peopleData);
          setAllHobbies(hobbiesData);
          setAllActivities(activitiesData);
          setAllCommunities(commsData);
          setAllTurfs(turfsData);
        }
      } catch (err) {
        console.warn('[GlobalSearchModal] load error:', err);
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    }

    loadData();
    return () => {
      isCancelled = true;
    };
  }, [visible, currentUserId]);

  const cleanQuery = query.trim().toLowerCase();

  // Filtered results
  const filteredPeople = useMemo(() => {
    if (!cleanQuery) return allPeople.slice(0, 4);
    return allPeople.filter((p) => {
      const name = (p.profile.first_name || '').toLowerCase();
      const shared = p.sharedHobbyName?.toLowerCase() || '';
      const hobbiesList = p.hobbies?.map((h) => h.hobby?.name?.toLowerCase() || '').join(' ') || '';
      return name.includes(cleanQuery) || shared.includes(cleanQuery) || hobbiesList.includes(cleanQuery);
    });
  }, [allPeople, cleanQuery]);

  const filteredHobbies = useMemo(() => {
    if (!cleanQuery) return allHobbies.slice(0, 6);
    return allHobbies.filter((h) => {
      return (
        h.name.toLowerCase().includes(cleanQuery) ||
        (h.category && h.category.toLowerCase().includes(cleanQuery))
      );
    });
  }, [allHobbies, cleanQuery]);

  const filteredActivities = useMemo(() => {
    if (!cleanQuery) return allActivities.slice(0, 4);
    return allActivities.filter((a) => {
      return (
        a.title.toLowerCase().includes(cleanQuery) ||
        (a.hobby?.name && a.hobby.name.toLowerCase().includes(cleanQuery)) ||
        (a.location_name && a.location_name.toLowerCase().includes(cleanQuery))
      );
    });
  }, [allActivities, cleanQuery]);

  const filteredCommunities = useMemo(() => {
    if (!cleanQuery) return allCommunities.slice(0, 4);
    return allCommunities.filter((c) => {
      return (
        c.name.toLowerCase().includes(cleanQuery) ||
        (c.hobby?.name && c.hobby.name.toLowerCase().includes(cleanQuery)) ||
        (c.city && c.city.toLowerCase().includes(cleanQuery))
      );
    });
  }, [allCommunities, cleanQuery]);

  const filteredTurfs = useMemo(() => {
    if (!cleanQuery) return allTurfs.slice(0, 4);
    return allTurfs.filter((t) => {
      const vName = (t.venue_name || t.business_name || '').toLowerCase();
      const sports = (t.sports || []).join(' ').toLowerCase();
      const addr = (t.address || '').toLowerCase();
      return vName.includes(cleanQuery) || sports.includes(cleanQuery) || addr.includes(cleanQuery);
    });
  }, [allTurfs, cleanQuery]);

  const totalResultsCount =
    filteredPeople.length +
    filteredHobbies.length +
    filteredActivities.length +
    filteredCommunities.length +
    filteredTurfs.length;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={[styles.container, { backgroundColor: '#000000' }]}
        behavior="padding"
      >
        {/* Header Search Bar */}
        <View
          style={[
            styles.header,
            {
              backgroundColor: '#000000',
              paddingTop: Math.max(insets.top, Spacing[4]),
            },
          ]}
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={onClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.searchInputContainer}>
            <Ionicons name="search" size={18} color="#94A3B8" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search people, hobbies, activities..."
              placeholderTextColor="#64748B"
              value={query}
              onChangeText={setQuery}
              autoFocus
              returnKeyType="search"
            />
            {query.length > 0 && (
              <TouchableOpacity
                onPress={() => setQuery('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={18} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Category Filter Chips */}
        <View style={styles.categoryRowWrapper}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryRow}
          >
            {(['All', 'People', 'Hobbies', 'Activities', 'Communities', 'Places'] as SearchCategory[]).map(
              (cat) => {
                const isSelected = selectedCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.categoryChip, isSelected && styles.categoryChipSelected]}
                    onPress={() => setSelectedCategory(cat)}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        isSelected && styles.categoryChipTextSelected,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              }
            )}
          </ScrollView>
        </View>

        {/* Quick Suggestion Chips (when no text typed) */}
        {query.length === 0 && (
          <View style={styles.quickPicksRow}>
            <Text style={styles.quickPicksLabel}>Popular:</Text>
            {QUICK_SEARCH_CHIPS.map((chip) => (
              <TouchableOpacity
                key={chip}
                style={styles.quickChip}
                onPress={() => setQuery(chip)}
                activeOpacity={0.7}
              >
                <Text style={styles.quickChipText}>{chip}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Search Results Body */}
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#087BFF" />
            <Text style={styles.loadingText}>Searching FORAY...</Text>
          </View>
        ) : totalResultsCount === 0 && query.length > 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="search-outline" size={48} color="#64748B" />
            <Text style={styles.emptyTitle}>No results for "{query}"</Text>
            <Text style={styles.emptySubtitle}>
              Try searching for a different hobby, person, campus, or club name.
            </Text>
          </View>
        ) : (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={styles.resultsScroll}
            contentContainerStyle={styles.resultsContent}
            showsVerticalScrollIndicator={false}
          >
            {/* 1. PEOPLE */}
            {(selectedCategory === 'All' || selectedCategory === 'People') && filteredPeople.length > 0 && (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>People</Text>
                  <Text style={styles.sectionCount}>{filteredPeople.length}</Text>
                </View>
                {filteredPeople.map((p) => {
                  const avatar = p.profile.avatar_url || getAvatarImageUrl(p.profile.first_name);
                  const hobbiesStr = p.hobbies?.map((h) => h.hobby?.name).filter(Boolean).slice(0, 2).join(' · ') || 'Active Explorer';
                  return (
                    <TouchableOpacity
                      key={p.profile.id}
                      style={styles.personRow}
                      onPress={() => onSelectPerson(p)}
                      activeOpacity={0.7}
                    >
                      <Image source={{ uri: avatar }} style={styles.personAvatar} />
                      <View style={styles.personInfo}>
                        <Text style={styles.personName}>{p.profile.first_name}</Text>
                        <Text style={styles.personSub}>{hobbiesStr}</Text>
                      </View>
                      <View style={styles.matchPill}>
                        <Text style={styles.matchText}>{p.matchScore}% Match</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* 2. HOBBIES */}
            {(selectedCategory === 'All' || selectedCategory === 'Hobbies') && filteredHobbies.length > 0 && (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Hobbies</Text>
                  <Text style={styles.sectionCount}>{filteredHobbies.length}</Text>
                </View>
                <View style={styles.hobbyGrid}>
                  {filteredHobbies.map((h) => {
                    return (
                      <TouchableOpacity
                        key={h.id}
                        style={styles.hobbyChipCard}
                        onPress={() => onSelectHobby(h)}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="sparkles" size={14} color="#087BFF" />
                        <Text style={styles.hobbyChipCardText}>{h.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* 3. ACTIVITIES */}
            {(selectedCategory === 'All' || selectedCategory === 'Activities') && filteredActivities.length > 0 && (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Activities</Text>
                  <Text style={styles.sectionCount}>{filteredActivities.length}</Text>
                </View>
                {filteredActivities.map((act) => {
                  const hobbyImg = getHobbyImageUrl(act.hobby?.name, act.title);
                  let timeStr = 'Upcoming';
                  try {
                    const d = new Date(act.scheduled_at);
                    timeStr = `${d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} · ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
                  } catch {}

                  return (
                    <TouchableOpacity
                      key={act.id}
                      style={styles.activityRow}
                      onPress={() => onSelectActivity(act)}
                      activeOpacity={0.7}
                    >
                      <Image source={{ uri: hobbyImg }} style={styles.activityThumb} />
                      <View style={styles.activityInfo}>
                        <Text style={styles.activityTitle} numberOfLines={1}>{act.title}</Text>
                        <Text style={styles.activityMeta}>{timeStr}</Text>
                        <Text style={styles.activityVenue} numberOfLines={1}>📍 {act.location_name}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color="#64748B" />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* 4. COMMUNITIES */}
            {(selectedCategory === 'All' || selectedCategory === 'Communities') && filteredCommunities.length > 0 && (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Communities</Text>
                  <Text style={styles.sectionCount}>{filteredCommunities.length}</Text>
                </View>
                {filteredCommunities.map((c) => {
                  const img = c.avatar_url || getHobbyImageUrl(c.hobby?.name, c.name);
                  return (
                    <TouchableOpacity
                      key={c.id}
                      style={styles.communityRow}
                      onPress={() => onSelectCommunity(c)}
                      activeOpacity={0.7}
                    >
                      <Image source={{ uri: img }} style={styles.communityThumb} />
                      <View style={styles.communityInfo}>
                        <Text style={styles.communityName}>{c.name}</Text>
                        <Text style={styles.communityMeta}>
                          {c.hobby?.name || 'Hobby'} · {c.member_count} {c.member_count === 1 ? 'member' : 'members'}
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color="#64748B" />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* 5. PLACES & TURFS */}
            {(selectedCategory === 'All' || selectedCategory === 'Places') && filteredTurfs.length > 0 && (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Places & Venues</Text>
                  <Text style={styles.sectionCount}>{filteredTurfs.length}</Text>
                </View>
                {filteredTurfs.map((t, idx) => {
                  const name = t.venue_name || t.business_name || 'Hobby Venue';
                  const sportsStr = (t.sports || []).join(', ') || 'Multi-sport venue';
                  return (
                    <TouchableOpacity
                      key={t.id || String(idx)}
                      style={styles.placeRow}
                      onPress={() => onSelectTurf(t)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.placeIconBox}>
                        <Ionicons name="navigate-circle-outline" size={24} color="#087BFF" />
                      </View>
                      <View style={styles.placeInfo}>
                        <Text style={styles.placeTitle}>{name}</Text>
                        <Text style={styles.placeSub}>{sportsStr}</Text>
                        <Text style={styles.placeAddr} numberOfLines={1}>{t.address || 'Bengaluru'}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color="#64748B" />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#12141C',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing[4],
    paddingTop: Spacing[6],
    paddingBottom: Spacing[2],
    gap: Spacing[2],
    backgroundColor: '#12141C',
  },
  backButton: {
    padding: Spacing[1],
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: Radii.full,
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[2],
    gap: Spacing[2],
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
    paddingVertical: 0,
  },
  categoryRowWrapper: {
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
    paddingVertical: Spacing[2],
  },
  categoryRow: {
    paddingHorizontal: Spacing[4],
    gap: Spacing[2],
  },
  categoryChip: {
    paddingHorizontal: Spacing[3],
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  categoryChipSelected: {
    backgroundColor: '#252A33',
    borderColor: '#303A49',
  },
  categoryChipText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#94A3B8',
  },
  categoryChipTextSelected: {
    color: '#F5F7FA',
    fontFamily: FontFamily.bold,
  },
  quickPicksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[2],
    gap: Spacing[2],
  },
  quickPicksLabel: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#94A3B8',
  },
  quickChip: {
    paddingHorizontal: Spacing[2],
    paddingVertical: 3,
    borderRadius: Radii.sm,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  quickChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#F5F7FA',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing[3],
  },
  loadingText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: '#94A3B8',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing[6],
    gap: Spacing[2],
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: '#FFFFFF',
    marginTop: Spacing[2],
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 18,
  },
  resultsScroll: {
    flex: 1,
  },
  resultsContent: {
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[3],
    paddingBottom: Spacing[8],
  },
  sectionBlock: {
    marginBottom: Spacing[5],
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing[2],
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionCount: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: '#F5F7FA',
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
    gap: Spacing[3],
  },
  personAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#12141C',
  },
  personInfo: {
    flex: 1,
  },
  personName: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
  },
  personSub: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#94A3B8',
    marginTop: 1,
  },
  matchPill: {
    paddingHorizontal: Spacing[2],
    paddingVertical: 3,
    borderRadius: Radii.full,
    backgroundColor: 'rgba(22, 163, 74, 0.15)',
  },
  matchText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#4ADE80',
  },
  hobbyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing[2],
  },
  hobbyChipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[2],
    borderRadius: Radii.md,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  hobbyChipCardText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#FFFFFF',
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
    gap: Spacing[3],
  },
  activityThumb: {
    width: 44,
    height: 44,
    borderRadius: Radii.sm,
    backgroundColor: '#12141C',
  },
  activityInfo: {
    flex: 1,
  },
  activityTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
  },
  activityMeta: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#94A3B8',
    marginTop: 1,
  },
  activityVenue: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 1,
  },
  communityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
    gap: Spacing[3],
  },
  communityThumb: {
    width: 44,
    height: 44,
    borderRadius: Radii.sm,
    backgroundColor: '#12141C',
  },
  communityInfo: {
    flex: 1,
  },
  communityName: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
  },
  communityMeta: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#94A3B8',
    marginTop: 1,
  },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
    gap: Spacing[3],
  },
  placeIconBox: {
    width: 44,
    height: 44,
    borderRadius: Radii.sm,
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeInfo: {
    flex: 1,
  },
  placeTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
  },
  placeSub: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#94A3B8',
    marginTop: 1,
  },
  placeAddr: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 1,
  },
});
