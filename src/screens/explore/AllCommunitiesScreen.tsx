// src/screens/explore/AllCommunitiesScreen.tsx
// FORAY — Discover Communities Redesign matching Screenshot Reference
// Monochromatic UI, adaptive Light/Dark crystal-clear glass surfaces,
// Header with Back, Communities title, Create (+) and Options (•••),
// "Search communities...", Horizontal Category Filter Pills,
// "My Communities" horizontal row (Circle logos, names, member counts, strictly NO descriptions),
// "Explore Communities" 2-column visual grid with cover image, logo overlay, title, member count, and Join button.

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Image,
  Alert,
  ScrollView,
  StatusBar,
  Dimensions,
  Platform,
  Modal,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../types/navigation';
import { FontFamily } from '../../theme';
import { GlassSurface, useGlassTokens } from '../../components/ui';
import { getBottomScrollPadding } from '../../components/navigation/GlassmorphicTabBar';
import { CommunityService } from '../../services/community.service';
import { SyncService } from '../../services/sync.service';
import { ProfileService } from '../../services/profile.service';
import { useAuth } from '../../hooks/useAuth';
import type { CommunityWithDetails, CommunityInviteWithProfiles } from '../../types/community';
import type { HobbyRow } from '../../types/database';
import { CreateCommunityModal } from '../communities/CreateCommunityModal';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type AllCommunitiesRouteProp = RouteProp<AppStackParamList, 'AllCommunities'>;
type AllCommunitiesNavProp = NativeStackNavigationProp<AppStackParamList>;

// Curated category list matching the design specification
const STANDARD_CATEGORIES = [
  'All',
  'Sports',
  'Arts',
  'Music',
  'Gaming',
  'Fitness',
  'Outdoors',
  'Technology',
];

// Curated high-resolution covers for popular hobby categories
const HOBBY_CATEGORY_COVERS: Record<string, string> = {
  outdoors: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80',
  trekking: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80',
  hiking: 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=800&q=80',
  music: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=800&q=80',
  concert: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=800&q=80',
  photography: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80',
  gaming: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?auto=format&fit=crop&w=800&q=80',
  fitness: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80',
  gym: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80',
  food: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=800&q=80',
  cooking: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=800&q=80',
  sports: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=800&q=80',
  basketball: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=800&q=80',
  badminton: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=800&q=80',
  football: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=800&q=80',
  cricket: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=800&q=80',
  arts: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=800&q=80',
  technology: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=800&q=80',
};

function getCommunityCoverUrl(comm: CommunityWithDetails): string {
  if (comm.cover_url && typeof comm.cover_url === 'string' && comm.cover_url.trim().length > 0) {
    return comm.cover_url.trim();
  }
  const term = `${comm.hobby?.category || ''} ${comm.hobby?.name || ''} ${comm.name || ''}`.toLowerCase();
  for (const [key, url] of Object.entries(HOBBY_CATEGORY_COVERS)) {
    if (term.includes(key)) return url;
  }
  return HOBBY_CATEGORY_COVERS.sports;
}

function getActualCommunityLogo(comm: CommunityWithDetails): string | null {
  const raw = comm.avatar_url || (comm as any).logo_url;
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getCommunityIcon(comm: CommunityWithDetails): keyof typeof Ionicons.glyphMap {
  const txt = `${comm.name || ''} ${comm.hobby?.name || ''} ${comm.hobby?.category || ''}`.toLowerCase();
  if (txt.includes('run') || txt.includes('jog') || txt.includes('marathon')) return 'walk-outline';
  if (txt.includes('cycl') || txt.includes('bike')) return 'bicycle-outline';
  if (txt.includes('badminton')) return 'tennisball-outline';
  if (txt.includes('tennis')) return 'tennisball-outline';
  if (txt.includes('football') || txt.includes('soccer')) return 'football-outline';
  if (txt.includes('basketball')) return 'basketball-outline';
  if (txt.includes('cricket')) return 'baseball-outline';
  if (txt.includes('film') || txt.includes('movie')) return 'film-outline';
  if (txt.includes('music') || txt.includes('vibe') || txt.includes('jam')) return 'musical-notes-outline';
  if (txt.includes('photo') || txt.includes('camera')) return 'camera-outline';
  if (txt.includes('game') || txt.includes('gaming')) return 'game-controller-outline';
  if (txt.includes('fit') || txt.includes('gym')) return 'barbell-outline';
  if (txt.includes('food') || txt.includes('cook') || txt.includes('dine')) return 'restaurant-outline';
  if (txt.includes('hike') || txt.includes('trek') || txt.includes('outdoor')) return 'compass-outline';
  if (txt.includes('code') || txt.includes('tech') || txt.includes('dev')) return 'code-slash-outline';
  return 'people-outline';
}

function formatMemberCount(count?: number | null): string {
  const n = count && count > 0 ? count : 1;
  if (n >= 1000) {
    return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k members`;
  }
  return `${n} ${n === 1 ? 'member' : 'members'}`;
}

export function AllCommunitiesScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<AllCommunitiesNavProp>();
  const route = useRoute<AllCommunitiesRouteProp>();
  const { user } = useAuth();
  const glass = useGlassTokens();

  const {
    type = 'all',
    hobbyName: initialHobbyName,
    title: initialTitle,
  } = route.params || {};

  const [selectedCategory, setSelectedCategory] = useState<string>(
    initialHobbyName || 'All'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [communities, setCommunities] = useState<CommunityWithDetails[]>([]);
  const [invites, setInvites] = useState<CommunityInviteWithProfiles[]>([]);
  const [userHobbies, setUserHobbies] = useState<HobbyRow[]>([]);
  const [failedLogoIds, setFailedLogoIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);

  // Modals
  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
  const [isOptionsModalVisible, setIsOptionsModalVisible] = useState(false);

  const screenTitle = useMemo(() => {
    if (initialTitle && initialTitle !== 'Discover Communities') return initialTitle;
    return 'Communities';
  }, [initialTitle]);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setIsRefreshing(true);
      else setIsLoading(true);
      setErrorMsg(null);

      try {
        const [allCommunities, userInvites, hobbies] = await Promise.all([
          type === 'for_you' || type === 'recommended'
            ? CommunityService.getRecommendedCommunities(user?.id || '', undefined, 60)
            : CommunityService.getCommunities({ limit: 60, offset: 0 }, user?.id),
          user?.id ? CommunityService.getUserInvites(user.id) : Promise.resolve([]),
          ProfileService.getActiveHobbies().catch(() => []),
        ]);

        setCommunities(allCommunities || []);
        setInvites(userInvites || []);
        setUserHobbies(hobbies || []);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to load communities. Please try again.');
        setCommunities([]);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [user?.id, type]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const unsub = SyncService.subscribe('communities_changed', () => {
      void loadData(true);
    });
    return unsub;
  }, [loadData]);

  // Derived category pills: combine standard with dynamic categories
  const categoriesList = useMemo(() => {
    const dynamicSet = new Set<string>(STANDARD_CATEGORIES);
    for (const c of communities) {
      const cat = c.hobby?.category || (c as any).category;
      if (cat && typeof cat === 'string' && cat.trim()) {
        const titleCase = cat.trim().charAt(0).toUpperCase() + cat.trim().slice(1).toLowerCase();
        dynamicSet.add(titleCase);
      }
    }
    return Array.from(dynamicSet);
  }, [communities]);

  const invitedCommunityIds = useMemo(
    () => new Set(invites.map((i) => i.community_id)),
    [invites]
  );

  // Filtered "My Communities" (user is joined member or owner)
  const myCommunities = useMemo(() => {
    return communities.filter((c) => c.user_membership_status === 'joined' || c.user_role === 'owner');
  }, [communities]);

  // Filtered "Explore Communities" (exclude joined communities unless intentionally filtered/searched)
  const exploreCommunities = useMemo(() => {
    const isDefaultUnfilteredBrowse = selectedCategory === 'All' && !searchQuery.trim();
    let list = isDefaultUnfilteredBrowse
      ? communities.filter((c) => c.user_membership_status !== 'joined' && c.user_role !== 'owner')
      : [...communities];

    // Category filter
    if (selectedCategory !== 'All') {
      const catLower = selectedCategory.toLowerCase();
      list = list.filter((c) => {
        const cCat = (c.hobby?.category || (c as any).category || '').toLowerCase();
        const cHobby = (c.hobby?.name || '').toLowerCase();
        const cName = (c.name || '').toLowerCase();
        return cCat.includes(catLower) || cHobby.includes(catLower) || cName.includes(catLower);
      });
    }

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((c) => {
        const nameMatch = c.name.toLowerCase().includes(q);
        const descMatch = (c.description || '').toLowerCase().includes(q);
        const catMatch = (c.hobby?.category || (c as any).category || '').toLowerCase().includes(q);
        const hobbyMatch = (c.hobby?.name || '').toLowerCase().includes(q);
        const locMatch = `${c.location_name || ''} ${c.city || ''}`.toLowerCase().includes(q);
        return nameMatch || descMatch || catMatch || hobbyMatch || locMatch;
      });
    }

    return list;
  }, [communities, selectedCategory, searchQuery]);

  const handleLogoError = useCallback((commId: string) => {
    setFailedLogoIds((prev) => {
      if (prev.has(commId)) return prev;
      const next = new Set(prev);
      next.add(commId);
      return next;
    });
  }, []);

  const handleActionPress = useCallback(
    async (item: CommunityWithDetails) => {
      if (actionId) return;

      if (item.user_membership_status === 'joined' || item.user_membership_status === 'requested') {
        navigation.navigate('CommunityDetail', { communityId: item.id });
        return;
      }

      if (invitedCommunityIds.has(item.id)) {
        setIsOptionsModalVisible(true);
        return;
      }

      setActionId(item.id);
      try {
        if (item.join_rule === 'request_to_join' || item.visibility === 'private') {
          const res = await CommunityService.requestToJoin(item.id);
          if (res.success) {
            Alert.alert('Request Sent', `Your request to join ${item.name} has been submitted.`);
            setCommunities((prev) =>
              prev.map((c) => (c.id === item.id ? { ...c, user_membership_status: 'requested' } : c))
            );
          }
        } else {
          const res = await CommunityService.joinCommunity(item.id);
          if (res.success) {
            Alert.alert('Joined', `You are now a member of ${item.name}.`);
            setCommunities((prev) =>
              prev.map((c) =>
                c.id === item.id
                  ? { ...c, user_membership_status: 'joined', member_count: (c.member_count || 0) + 1 }
                  : c
              )
            );
          }
        }
      } catch {
        Alert.alert('Error', 'Unable to update community membership.');
      } finally {
        setActionId(null);
      }
    },
    [actionId, invitedCommunityIds, navigation]
  );

  const handleInviteResponse = useCallback(
    async (invite: CommunityInviteWithProfiles, accept: boolean) => {
      if (actionId) return;
      setActionId(invite.id);

      try {
        await CommunityService.respondToInvite(
          invite.id,
          accept,
          invite.community_id,
          user?.id || ''
        );
        setInvites((prev) => prev.filter((i) => i.id !== invite.id));
        if (accept) {
          Alert.alert('Accepted', `You have joined ${invite.community.name}.`);
          void loadData(true);
        }
      } catch {
        Alert.alert('Error', 'Unable to respond to invitation.');
      } finally {
        setActionId(null);
      }
    },
    [actionId, user?.id, loadData]
  );

  const cardWidth = Math.floor((SCREEN_WIDTH - 32 - 12) / 2);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: glass.canvasBg }]} edges={['top']}>
      <StatusBar barStyle={glass.statusBarStyle} />

      {/* A. Header: Back (<), Title ("Communities"), Create (+), More (•••) */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityLabel="Back"
          >
            <Ionicons name="arrow-back" size={24} color={glass.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: glass.textPrimary }]}>{screenTitle}</Text>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.headerActionBtn}
            onPress={() => setIsCreateModalVisible(true)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Create Community"
          >
            <Ionicons name="add" size={24} color={glass.textPrimary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerActionBtn}
            onPress={() => setIsOptionsModalVisible(true)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="More options"
          >
            <Ionicons name="ellipsis-horizontal" size={20} color={glass.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* B. Search Field: "Search communities..." */}
      <View style={styles.searchWrap}>
        <GlassSurface level="control" borderRadius={16} contentStyle={styles.searchInner}>
          <Ionicons name="search-outline" size={18} color={glass.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search communities..."
            placeholderTextColor={glass.textMuted}
            style={[styles.searchInput, { color: glass.textPrimary }]}
            autoCorrect={false}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-circle" size={18} color={glass.textMuted} />
            </TouchableOpacity>
          )}
        </GlassSurface>
      </View>

      {/* C. Horizontal Category Filter Pills */}
      <View style={styles.categoryScrollWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {categoriesList.map((cat) => {
            const isActive = selectedCategory === cat;
            return isActive ? (
              <TouchableOpacity
                key={cat}
                onPress={() => setSelectedCategory(cat)}
                style={styles.categoryPillActive}
                accessibilityRole="tab"
                accessibilityState={{ selected: true }}
              >
                <Text style={styles.categoryTextActive}>{cat}</Text>
              </TouchableOpacity>
            ) : (
              <GlassSurface
                key={cat}
                level="control"
                borderRadius={999}
                onPress={() => setSelectedCategory(cat)}
                contentStyle={styles.categoryPillGlass}
                accessibilityRole="tab"
                accessibilityState={{ selected: false }}
              >
                <Text style={[styles.categoryText, { color: glass.textSecondary }]}>{cat}</Text>
              </GlassSurface>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Body Scrollable View */}
      <ScrollView
        style={styles.bodyScroll}
        contentContainerStyle={[
          styles.bodyContent,
          { paddingBottom: getBottomScrollPadding(insets.bottom) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void loadData(true)}
            tintColor={glass.textPrimary}
          />
        }
      >
        {/* Section 1: My Communities */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>My Communities</Text>
          <TouchableOpacity
            onPress={() => setSelectedCategory('All')}
            activeOpacity={0.75}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={[styles.seeAllText, { color: glass.textSecondary }]}>See all →</Text>
          </TouchableOpacity>
        </View>

        {myCommunities.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.myCommunitiesScroll}
          >
            {myCommunities.map((comm) => {
              const rawLogo = getActualCommunityLogo(comm);
              const logoUrl = rawLogo && !failedLogoIds.has(comm.id) ? rawLogo : null;
              const iconName = getCommunityIcon(comm);

              return (
                <TouchableOpacity
                  key={comm.id}
                  style={styles.myCommunityItem}
                  activeOpacity={0.82}
                  onPress={() => navigation.navigate('CommunityDetail', { communityId: comm.id })}
                >
                  <View style={[styles.myCommunityCircle, { borderColor: glass.borderColor.primary }]}>
                    {logoUrl ? (
                      <Image
                        source={{ uri: logoUrl }}
                        style={styles.myCommunityImg}
                        resizeMode="contain"
                        onError={() => handleLogoError(comm.id)}
                      />
                    ) : (
                      <Ionicons name={iconName} size={24} color="#E9E4DC" />
                    )}
                  </View>
                  <Text style={[styles.myCommunityName, { color: glass.textPrimary }]} numberOfLines={1}>
                    {comm.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : (
          <View style={[styles.emptyMyCommunitiesBox, { borderColor: glass.borderColor.secondary }]}>
            <Text style={[styles.emptyMyCommunitiesText, { color: glass.textSecondary }]}>
              Join communities below to stay connected with your clubs
            </Text>
          </View>
        )}

        {/* Section 2: Explore Communities */}
        <View style={[styles.sectionHeaderRow, { marginTop: 24 }]}>
          <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>Explore Communities</Text>
          <TouchableOpacity
            onPress={() => setSelectedCategory('All')}
            activeOpacity={0.75}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={[styles.seeAllText, { color: glass.textSecondary }]}>See all →</Text>
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <View style={styles.gridContainer}>
            {[1, 2, 3, 4].map((k) => (
              <GlassSurface
                key={k}
                level="secondary"
                borderRadius={14}
                style={{ width: cardWidth, height: 196, marginBottom: 12 }}
              />
            ))}
          </View>
        ) : errorMsg ? (
          <GlassSurface level="secondary" borderRadius={16} style={styles.emptyCard} contentStyle={styles.emptyCardInner}>
            <Ionicons name="alert-circle-outline" size={24} color={glass.textSecondary} />
            <Text style={[styles.emptyTitle, { color: glass.textPrimary }]}>Could not load communities</Text>
            <Text style={[styles.emptySub, { color: glass.textSecondary }]}>{errorMsg}</Text>
            <TouchableOpacity
              onPress={() => void loadData()}
              style={[styles.retryBtn, { backgroundColor: glass.controlActiveBg }]}
            >
              <Text style={[styles.retryText, { color: glass.controlActiveText }]}>Retry</Text>
            </TouchableOpacity>
          </GlassSurface>
        ) : exploreCommunities.length === 0 ? (
          <GlassSurface level="secondary" borderRadius={16} style={styles.emptyCard} contentStyle={styles.emptyCardInner}>
            <Ionicons name="people-outline" size={24} color={glass.textSecondary} />
            <Text style={[styles.emptyTitle, { color: glass.textPrimary }]}>No communities found</Text>
            <Text style={[styles.emptySub, { color: glass.textSecondary }]}>
              Try selecting another category or adjusting your search term.
            </Text>
          </GlassSurface>
        ) : (
          <View style={styles.gridContainer}>
            {exploreCommunities.map((item) => {
              const isJoined = item.user_membership_status === 'joined' || item.user_role === 'owner';
              const isRequested = item.user_membership_status === 'requested';
              const isInvited = invitedCommunityIds.has(item.id) || item.user_membership_status === 'invited';
              const isRequestToJoin = item.join_rule === 'request_to_join' || item.visibility === 'private';

              const coverUri = getCommunityCoverUrl(item);
              const memberText = formatMemberCount(item.member_count);

              let actionLabel = 'Join';
              if (isJoined) actionLabel = 'Joined';
              else if (isRequested) actionLabel = 'Pending';
              else if (isInvited) actionLabel = 'Invited';
              else if (isRequestToJoin) actionLabel = 'Request to Join';

              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.gridTile, { width: cardWidth }]}
                  activeOpacity={0.88}
                  onPress={() => navigation.navigate('CommunityDetail', { communityId: item.id })}
                >
                  {/* Unobstructed Community Cover Image */}
                  <Image source={{ uri: coverUri }} style={styles.tileCoverImage} resizeMode="cover" />

                  {/* Clean Editorial Footer below Image */}
                  <View style={styles.tileFooter}>
                    <View>
                      <Text style={styles.tileName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={styles.tileMembers} numberOfLines={1}>
                        {memberText}
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.tileActionBtn,
                        isJoined && styles.tileActionBtnJoined,
                        isRequested && styles.tileActionBtnPending,
                      ]}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        void handleActionPress(item);
                      }}
                      disabled={actionId === item.id}
                      activeOpacity={0.82}
                    >
                      {actionId === item.id ? (
                        <ActivityIndicator size="small" color={isJoined || isRequested ? '#E9E4DC' : '#050505'} />
                      ) : (
                        <Text
                          style={[
                            styles.tileActionText,
                            isJoined && styles.tileActionTextMuted,
                            isRequested && styles.tileActionTextPending,
                          ]}
                          numberOfLines={1}
                        >
                          {actionLabel === 'Request to Join' ? 'Join' : actionLabel}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Create Community Full Guided Modal */}
      <CreateCommunityModal
        visible={isCreateModalVisible}
        hobbies={userHobbies}
        currentUserId={user?.id || ''}
        defaultCity="Bengaluru"
        onClose={() => setIsCreateModalVisible(false)}
        onCreated={(communityId) => {
          setIsCreateModalVisible(false);
          SyncService.emitCommunitiesChanged({ action: 'create', communityId });
          void loadData(true);
          if (communityId) {
            navigation.navigate('CommunityDetail', { communityId });
          }
        }}
      />

      {/* Options & Invites Modal */}
      <Modal
        visible={isOptionsModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOptionsModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setIsOptionsModalVisible(false)}
        >
          <View style={[styles.optionsSheet, { backgroundColor: glass.isDark ? '#10141D' : '#FFFFFF' }]}>
            <View style={styles.optionsSheetHeader}>
              <Text style={[styles.optionsSheetTitle, { color: glass.textPrimary }]}>Community Options</Text>
              <TouchableOpacity onPress={() => setIsOptionsModalVisible(false)}>
                <Ionicons name="close" size={20} color={glass.textPrimary} />
              </TouchableOpacity>
            </View>

            {invites.length > 0 && (
              <View style={styles.invitesSection}>
                <Text style={[styles.optionsSubTitle, { color: glass.textSecondary }]}>
                  Pending Invites ({invites.length})
                </Text>
                {invites.map((invite) => (
                  <View key={invite.id} style={styles.inviteItem}>
                    <View style={styles.inviteInfo}>
                      <Text style={[styles.inviteName, { color: glass.textPrimary }]} numberOfLines={1}>
                        {invite.community.name}
                      </Text>
                      <Text style={[styles.inviteFrom, { color: glass.textMuted }]} numberOfLines={1}>
                        Invited by {invite.inviter.first_name}
                      </Text>
                    </View>
                    <View style={styles.inviteBtns}>
                      <TouchableOpacity
                        onPress={() => void handleInviteResponse(invite, false)}
                        style={styles.inviteDeclineBtn}
                      >
                        <Text style={styles.inviteDeclineText}>Decline</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => void handleInviteResponse(invite, true)}
                        style={styles.inviteAcceptBtn}
                      >
                        <Text style={styles.inviteAcceptText}>Accept</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}

            <TouchableOpacity
              style={styles.optionsRow}
              onPress={() => {
                setIsOptionsModalVisible(false);
                setIsCreateModalVisible(true);
              }}
            >
              <Ionicons name="add-circle-outline" size={20} color={glass.textPrimary} />
              <Text style={[styles.optionsRowText, { color: glass.textPrimary }]}>Create New Community</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.optionsRow}
              onPress={() => {
                setIsOptionsModalVisible(false);
                void loadData(true);
              }}
            >
              <Ionicons name="refresh-outline" size={20} color={glass.textPrimary} />
              <Text style={[styles.optionsRowText, { color: glass.textPrimary }]}>Refresh Communities</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontFamily: FontFamily.extraBold,
    fontSize: 28,
    letterSpacing: -0.6,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  searchInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 44,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    paddingVertical: 0,
  },
  categoryScrollWrap: {
    height: 38,
    marginBottom: 12,
  },
  categoryScroll: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  categoryPillActive: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryTextActive: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#050505',
  },
  categoryPillGlass: {
    paddingHorizontal: 16,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  bodyScroll: {
    flex: 1,
  },
  bodyContent: {
    paddingHorizontal: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    letterSpacing: -0.2,
  },
  seeAllText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  myCommunitiesScroll: {
    paddingRight: 16,
    gap: 14,
  },
  myCommunityItem: {
    width: 72,
    alignItems: 'center',
  },
  myCommunityCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#111216',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 6,
  },
  myCommunityImg: {
    width: '100%',
    height: '100%',
  },
  myCommunityName: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    textAlign: 'center',
    width: '100%',
  },
  emptyMyCommunitiesBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 14,
    paddingVertical: 18,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyMyCommunitiesText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    textAlign: 'center',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  gridTile: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.10)',
    backgroundColor: '#111216',
  },
  tileCoverImage: {
    width: '100%',
    height: 102,
    backgroundColor: '#191B20',
  },
  tileFooter: {
    padding: 10,
    gap: 8,
  },
  tileName: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: '#E9E4DC',
    marginBottom: 2,
  },
  tileMembers: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#9E9A93',
  },
  tileActionBtn: {
    backgroundColor: '#E9E4DC',
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileActionBtnJoined: {
    backgroundColor: '#191B20',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.16)',
  },
  tileActionBtnPending: {
    backgroundColor: '#191B20',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(229, 196, 154, 0.30)',
  },
  tileActionText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#050505',
  },
  tileActionTextMuted: {
    color: '#9E9A93',
  },
  tileActionTextPending: {
    color: '#E5C49A',
  },
  emptyCard: {
    width: '100%',
    padding: 16,
    marginTop: 8,
  },
  emptyCardInner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 6,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  emptySub: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  retryBtn: {
    marginTop: 10,
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 8,
  },
  retryText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  optionsSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 16,
  },
  optionsSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionsSheetTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
  },
  optionsSubTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    marginBottom: 8,
  },
  invitesSection: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    paddingBottom: 14,
  },
  inviteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  inviteInfo: {
    flex: 1,
    marginRight: 10,
  },
  inviteName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
  inviteFrom: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
  },
  inviteBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  inviteDeclineBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  inviteDeclineText: {
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  inviteAcceptBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  inviteAcceptText: {
    fontSize: 11.5,
    color: '#050505',
    fontFamily: FontFamily.semiBold,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  optionsRowText: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
  },
});

export default AllCommunitiesScreen;
