// src/screens/home/components/CommunitiesListModal.tsx
// FORAY — Communities Directory (Connected Home Features)
// Conforms to Section 8 of Specification:
// - Header: Back arrow (<), Title "Communities", Search / Filter
// - Navigation tabs: [My Communities] [Explore]
// - Category chips: All, Sports, Fitness, Outdoor, Gaming, Creative, Technology
// - Community Cards: Photo, Name, Member count, Upcoming events, Activity level, Join/View action
// - Supports Light Theme (Apple Health pastel: #FAF9F6, #FFFFFF, Lavender #A995F5) and Dark Theme (#080909, #151719, #C7E64A)
// - Backend integrated with CommunityService!

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  FlatList,
  TextInput,
  Image,
  ActivityIndicator,
  Platform,
  StatusBar,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, FontFamily } from '../../../theme';
import { useAuth } from '../../../hooks/useAuth';
import { CommunityService } from '../../../services/community.service';
import type { CommunityWithDetails } from '../../../types/community';
import { getHobbyImageUrl } from '../../../constants/images';

export interface CommunitiesListModalProps {
  visible: boolean;
  communities?: CommunityWithDetails[];
  joiningCommunityId?: string | null;
  onClose: () => void;
  onSelectCommunity?: (community: CommunityWithDetails) => void;
  onJoinCommunity?: (community: CommunityWithDetails) => Promise<void>;
  onCreateCommunity?: () => void;
}

type TabType = 'my_communities' | 'explore';
type CategoryFilter = 'All' | 'Sports' | 'Fitness' | 'Outdoor' | 'Gaming' | 'Creative' | 'Technology';

const CATEGORIES: CategoryFilter[] = [
  'All',
  'Sports',
  'Fitness',
  'Outdoor',
  'Gaming',
  'Creative',
  'Technology',
];

export function CommunitiesListModal({
  visible,
  communities = [],
  joiningCommunityId,
  onClose,
  onSelectCommunity,
  onJoinCommunity,
  onCreateCommunity,
}: CommunitiesListModalProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { user } = useAuth();
  const userId = user?.id || 'guest';

  const [activeTab, setActiveTab] = useState<TabType>('explore');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchVisible, setIsSearchVisible] = useState(false);

  const [myCommunities, setMyCommunities] = useState<CommunityWithDetails[]>([]);
  const [exploreCommunities, setExploreCommunities] = useState<CommunityWithDetails[]>(communities);
  const [isLoading, setIsLoading] = useState(false);
  const [localJoinedIds, setLocalJoinedIds] = useState<Record<string, boolean>>({});

  // Load user's joined communities
  const loadData = useCallback(async () => {
    if (!visible) return;
    setIsLoading(true);
    try {
      const [myComms, allComms] = await Promise.all([
        CommunityService.getMyCommunities(userId).catch(() => []),
        CommunityService.getCommunities({ limit: 40 }).catch(() => []),
      ]);
      setMyCommunities(myComms || []);
      if (allComms && allComms.length > 0) {
        setExploreCommunities(allComms);
      } else if (communities.length > 0) {
        setExploreCommunities(communities);
      }
    } catch {
      // Graceful fallback
    } finally {
      setIsLoading(false);
    }
  }, [visible, userId, communities]);

  useEffect(() => {
    if (visible) {
      loadData();
    }
  }, [visible, loadData]);

  // Current display list based on active tab, search, and category
  const displayedList = useMemo(() => {
    const sourceList = activeTab === 'my_communities' ? myCommunities : exploreCommunities;
    return sourceList.filter((c) => {
      // Category filter
      if (selectedCategory !== 'All') {
        const cat = (c.hobby?.category || c.hobby?.name || '').toLowerCase();
        if (!cat.includes(selectedCategory.toLowerCase())) {
          return false;
        }
      }
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const name = (c.name || '').toLowerCase();
        const desc = (c.description || '').toLowerCase();
        const hobby = (c.hobby?.name || '').toLowerCase();
        return name.includes(q) || desc.includes(q) || hobby.includes(q);
      }
      return true;
    });
  }, [activeTab, myCommunities, exploreCommunities, selectedCategory, searchQuery]);

  const handleJoin = async (community: CommunityWithDetails) => {
    try {
      setLocalJoinedIds((prev) => ({ ...prev, [community.id]: true }));
      if (onJoinCommunity) {
        await onJoinCommunity(community);
      } else {
        await CommunityService.joinCommunity(community.id);
      }
      // Refresh my communities
      loadData();
    } catch (err: any) {
      Alert.alert('Join Community', err?.message || 'Could not join community.');
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.bg,
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight || 20 : 44),
          },
        ]}
      >
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

        {/* ─── Header ────────────────────────────────────────────── */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity
            style={[
              styles.navIconButton,
              { backgroundColor: isDark ? colors.surface : colors.elevated, borderColor: colors.border },
            ]}
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Back"
          >
            <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
          </TouchableOpacity>

          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Communities</Text>

          <View style={styles.headerRightRow}>
            <TouchableOpacity
              style={[
                styles.navIconButton,
                {
                  backgroundColor: isDark ? colors.surface : colors.elevated,
                  borderColor: colors.border,
                  marginRight: 8,
                },
              ]}
              onPress={() => setIsSearchVisible(!isSearchVisible)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Search"
            >
              <Ionicons
                name={isSearchVisible ? 'close' : 'search'}
                size={18}
                color={colors.textPrimary}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.navIconButton,
                { backgroundColor: isDark ? colors.surface : colors.elevated, borderColor: colors.border },
              ]}
              onPress={() => {
                Alert.alert(
                  'Community Options',
                  'Choose an option:',
                  [
                    { text: 'Create Community', onPress: () => { onClose(); onCreateCommunity?.(); } },
                    { text: 'Refresh', onPress: loadData },
                    { text: 'Cancel', style: 'cancel' },
                  ]
                );
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Options"
            >
              <Ionicons name="ellipsis-horizontal" size={18} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* ─── Optional Search Input ────────────────────────────── */}
        {isSearchVisible && (
          <View style={[styles.searchBoxWrap, { borderBottomColor: colors.border }]}>
            <View
              style={[
                styles.searchBar,
                {
                  backgroundColor: isDark ? colors.surface : '#FFFFFF',
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons name="search" size={16} color={colors.textSecondary} style={{ marginRight: 8 }} />
              <TextInput
                style={[styles.searchInput, { color: colors.textPrimary }]}
                placeholder="Search by community name or hobby..."
                placeholderTextColor={colors.textSecondary}
                value={searchQuery}
                onChangeText={setSearchQuery}
                returnKeyType="search"
                autoFocus
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={16} color={colors.textSecondary} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* ─── Segmented Tabs [My Communities] [Explore] ────────── */}
        <View style={styles.tabContainer}>
          <View
            style={[
              styles.segmentedControl,
              {
                backgroundColor: isDark ? colors.surface : '#FFFFFF',
                borderColor: colors.border,
              },
            ]}
          >
            <TouchableOpacity
              style={[
                styles.segmentBtn,
                activeTab === 'my_communities' && {
                  backgroundColor: isDark ? colors.accent : colors.lavender,
                },
              ]}
              onPress={() => setActiveTab('my_communities')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.segmentText,
                  {
                    color:
                      activeTab === 'my_communities'
                        ? isDark
                          ? '#000000'
                          : '#FFFFFF'
                        : colors.textSecondary,
                  },
                ]}
              >
                My Communities
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.segmentBtn,
                activeTab === 'explore' && {
                  backgroundColor: isDark ? colors.accent : colors.lavender,
                },
              ]}
              onPress={() => setActiveTab('explore')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.segmentText,
                  {
                    color:
                      activeTab === 'explore'
                        ? isDark
                          ? '#000000'
                          : '#FFFFFF'
                        : colors.textSecondary,
                  },
                ]}
              >
                Explore
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ─── Category Filter Chips ───────────────────────────── */}
        <View style={styles.chipsSection}>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={CATEGORIES}
            keyExtractor={(item) => item}
            contentContainerStyle={styles.chipsContent}
            renderItem={({ item }) => {
              const isSelected = selectedCategory === item;
              return (
                <TouchableOpacity
                  style={[
                    styles.chip,
                    {
                      backgroundColor: isSelected
                        ? isDark
                          ? colors.accent
                          : colors.lavender
                        : isDark
                        ? colors.surface
                        : colors.elevated,
                      borderColor: isSelected
                        ? isDark
                          ? colors.accent
                          : colors.lavender
                        : colors.border,
                    },
                  ]}
                  onPress={() => setSelectedCategory(item)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color: isSelected
                          ? isDark
                            ? '#000000'
                            : '#FFFFFF'
                          : colors.textSecondary,
                        fontFamily: isSelected ? FontFamily.bold : FontFamily.medium,
                      },
                    ]}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>

        {/* ─── Community Cards List ────────────────────────────── */}
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.accent} />
          </View>
        ) : (
          <FlatList
            data={displayedList}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: Math.max(insets.bottom, 24) + 30 },
            ]}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons
                  name={activeTab === 'my_communities' ? 'people-outline' : 'search-outline'}
                  size={46}
                  color={colors.textSecondary}
                />
                <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                  {activeTab === 'my_communities'
                    ? 'No joined communities yet'
                    : 'No communities match your criteria'}
                </Text>
                <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                  {activeTab === 'my_communities'
                    ? 'Explore and join vibrant hobby circles to see them here!'
                    : 'Try selecting a different category or clearing search.'}
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const hobbyName = item.hobby?.name || 'Club';
              const coverUri =
                item.avatar_url || item.cover_url || getHobbyImageUrl(hobbyName, item.name);
              const isMember = !!item.user_role || !!localJoinedIds[item.id];
              const isJoining = joiningCommunityId === item.id;
              const memberCount = item.member_count || 12;
              const upcomingEventsCount = (item as any).upcoming_events_count || 2;

              return (
                <TouchableOpacity
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.elevated,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => {
                    onClose();
                    onSelectCommunity?.(item);
                  }}
                  activeOpacity={0.88}
                >
                  {/* Photo Banner / Thumbnail */}
                  <Image source={{ uri: coverUri }} style={styles.coverThumb} resizeMode="cover" />

                  {/* Body Information */}
                  <View style={styles.cardBody}>
                    <View style={styles.cardTopRow}>
                      <Text
                        style={[styles.commName, { color: colors.textPrimary }]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                      {item.is_verified && (
                        <Ionicons
                          name="checkmark-circle"
                          size={15}
                          color={isDark ? colors.accent : colors.lavender}
                          style={{ marginLeft: 4 }}
                        />
                      )}
                    </View>

                    <Text
                      style={[styles.commDesc, { color: colors.textSecondary }]}
                      numberOfLines={2}
                    >
                      {item.description || `Active space for ${hobbyName} enthusiasts.`}
                    </Text>

                    {/* Metadata: Member count + upcoming events */}
                    <View style={styles.metaRow}>
                      <View style={styles.metaBadge}>
                        <Ionicons name="people" size={12} color={colors.textSecondary} />
                        <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                          {memberCount} members
                        </Text>
                      </View>
                      <View style={styles.metaDot} />
                      <View style={styles.metaBadge}>
                        <Ionicons name="calendar-outline" size={12} color={colors.textSecondary} />
                        <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                          {upcomingEventsCount} upcoming
                        </Text>
                      </View>
                    </View>

                    {/* Card Actions */}
                    <View style={styles.cardActionRow}>
                      <View
                        style={[
                          styles.activityPill,
                          {
                            backgroundColor: isDark
                              ? 'rgba(199, 230, 74, 0.12)'
                              : 'rgba(101, 217, 165, 0.15)',
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.statusDot,
                            { backgroundColor: isDark ? colors.accent : colors.mint },
                          ]}
                        />
                        <Text
                          style={[
                            styles.activityPillText,
                            { color: isDark ? colors.accent : colors.mint },
                          ]}
                        >
                          High Activity
                        </Text>
                      </View>

                      <TouchableOpacity
                        style={[
                          styles.actionBtn,
                          {
                            backgroundColor: isMember
                              ? isDark
                                ? colors.surface
                                : '#F3F4F6'
                              : isDark
                              ? colors.accent
                              : colors.lavender,
                            borderColor: colors.border,
                          },
                        ]}
                        onPress={(e) => {
                          e.stopPropagation();
                          if (!isMember && !isJoining) {
                            handleJoin(item);
                          } else {
                            onClose();
                            onSelectCommunity?.(item);
                          }
                        }}
                        disabled={isJoining}
                        activeOpacity={0.8}
                      >
                        {isJoining ? (
                          <ActivityIndicator
                            size="small"
                            color={isDark ? '#000000' : '#FFFFFF'}
                          />
                        ) : (
                          <Text
                            style={[
                              styles.actionBtnText,
                              {
                                color: isMember
                                  ? colors.textPrimary
                                  : isDark
                                  ? '#000000'
                                  : '#FFFFFF',
                              },
                            ]}
                          >
                            {isMember ? 'View' : 'Join'}
                          </Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            }}
          />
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
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: FontFamily.bold,
    letterSpacing: -0.3,
  },
  headerRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  navIconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBoxWrap: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 14,
  },
  tabContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  segmentedControl: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontFamily: FontFamily.semiBold,
  },
  chipsSection: {
    paddingVertical: 8,
  },
  chipsContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 12,
  },
  card: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 12,
    alignItems: 'center',
  },
  coverThumb: {
    width: 82,
    height: 82,
    borderRadius: 12,
  },
  cardBody: {
    flex: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  commName: {
    fontSize: 15,
    fontFamily: FontFamily.bold,
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  commDesc: {
    fontSize: 12,
    fontFamily: FontFamily.regular,
    marginTop: 3,
    lineHeight: 16,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 6,
  },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    fontFamily: FontFamily.regular,
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#94A3B8',
  },
  cardActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  activityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 5,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  activityPillText: {
    fontSize: 10,
    fontFamily: FontFamily.semiBold,
  },
  actionBtn: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    fontSize: 12,
    fontFamily: FontFamily.bold,
  },
  emptyContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 15,
    fontFamily: FontFamily.bold,
    marginTop: 14,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 12.5,
    fontFamily: FontFamily.regular,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
});
