// src/screens/people/PeopleHomeView.tsx
// FORAY — People Discovery Screen (2-Column Grid matching Screenshot Reference)
// Strictly monochromatic adaptive Light/Dark glass UI,
// Header with Back (<), Title ("People"), Filter sliders (tune) and Sparkles (recommendations),
// Search ("Search people, hobbies or location..."),
// Category Filter Pills: For You, Nearby, Same Hobbies, Recently Active,
// 2-Column Grid of People Cards with portrait photos, name, hobbies capsules, and circular connect button.

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Share,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../types/navigation';
import { FontFamily } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import { MatchingService } from '../../services/matching.service';
import { ConnectionService } from '../../services/connection.service';
import { ProfileService } from '../../services/profile.service';
import type { UserMatchProfile } from '../../types/explore';
import type { HobbyRow } from '../../types/database';
import { PeoplePortraitCard } from './components/PeoplePortraitCard';
import { AppDialog, GlassSurface, useGlassTokens } from '../../components/ui';
import { getBottomScrollPadding } from '../../components/navigation/GlassmorphicTabBar';
import { calculateHobbyCompatibility } from '../../utils/compatibility';

type PeopleFilterTab = 'for_you' | 'nearby' | 'same_hobbies' | 'active';

const FILTER_TABS: { id: PeopleFilterTab; label: string }[] = [
  { id: 'for_you', label: 'For You' },
  { id: 'nearby', label: 'Nearby' },
  { id: 'same_hobbies', label: 'Same Hobbies' },
  { id: 'active', label: 'Recent' },
];

interface PeopleHomeViewProps {
  userCity?: string;
  onBackToDiscover?: () => void;
  onOpenProfile?: (match: UserMatchProfile) => void;
  onOpenRecommended?: (params?: { hobbyName?: string; hobbyId?: string }) => void;
  onOpenLocationModal?: () => void;
}

export const PeopleHomeView = React.memo(function PeopleHomeView({
  onBackToDiscover,
  onOpenProfile,
  onOpenRecommended,
}: PeopleHomeViewProps) {
  const glass = useGlassTokens();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<PeopleFilterTab>('for_you');
  const [searchQuery, setSearchQuery] = useState('');
  const [matches, setMatches] = useState<UserMatchProfile[]>([]);
  const [currentUserHobbies, setCurrentUserHobbies] = useState<any[]>([]);
  const [, setActiveHobbiesList] = useState<HobbyRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [connectingUserId, setConnectingUserId] = useState<string | null>(null);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (!user?.id) return;
      if (isRefresh) setIsRefreshing(true);
      else setIsLoading(true);
      setErrorMsg(null);

      try {
        const [matchesData, myHobbiesData, hobbiesData] = await Promise.all([
          MatchingService.getExploreMatches(user.id),
          ProfileService.getUserHobbies(user.id).catch(() => []),
          ProfileService.getActiveHobbies().catch(() => []),
        ]);
        // Privacy guard: exclude profiles opted out of discovery
        const visibleMatches = (matchesData || []).filter(
          (m) => m.profile.open_to_new_people !== false
        );
        setMatches(visibleMatches);
        setCurrentUserHobbies(myHobbiesData || []);
        setActiveHobbiesList(hobbiesData || []);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to load people right now.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [user?.id]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleConnect = useCallback(
    async (targetMatch: UserMatchProfile) => {
      if (!user?.id || connectingUserId) return;
      if (targetMatch.profile.open_to_new_people === false) return;

      const targetUserId = targetMatch.profile.id;
      setConnectingUserId(targetUserId);

      try {
        if (targetMatch.connectionStatus === 'pending' && targetMatch.isConnectionRequester === false) {
          if (targetMatch.connectionId) {
            await ConnectionService.acceptRequest(targetMatch.connectionId);
          }
          setMatches((prev) =>
            prev.map((m) =>
              m.profile.id === targetUserId ? { ...m, connectionStatus: 'accepted' } : m
            )
          );
          AppDialog.success(
            'Friends',
            `You and ${targetMatch.profile.first_name || 'this member'} are now friends.`
          );
        } else if (targetMatch.connectionStatus === 'accepted') {
          AppDialog.info(
            'Friends',
            `You are already friends with ${targetMatch.profile.first_name || 'this member'}.`
          );
        } else if (targetMatch.connectionStatus === 'pending') {
          if (targetMatch.connectionId) {
            await ConnectionService.cancelRequest(targetMatch.connectionId);
          }
          setMatches((prev) =>
            prev.map((m) =>
              m.profile.id === targetUserId
                ? { ...m, connectionStatus: null, isConnectionRequester: false }
                : m
            )
          );
          AppDialog.info('Request Withdrawn', 'Friend request cancelled.');
        } else {
          const res = await ConnectionService.sendRequest(user.id, targetUserId);
          setMatches((prev) =>
            prev.map((m) =>
              m.profile.id === targetUserId
                ? {
                    ...m,
                    connectionStatus: res.status,
                    connectionId: res.id,
                    isConnectionRequester: true,
                  }
                : m
            )
          );
          AppDialog.success(
            'Request Sent',
            `Friend request sent to ${targetMatch.profile.first_name || 'member'}.`
          );
        }
      } catch (err: any) {
        AppDialog.error('Notice', err?.message || 'Failed to update friendship.');
      } finally {
        setConnectingUserId(null);
      }
    },
    [user?.id, connectingUserId]
  );

  const handleOpenDetail = useCallback(
    (match: UserMatchProfile) => {
      if (onOpenProfile) {
        onOpenProfile(match);
      } else {
        navigation.navigate('PersonProfile', {
          userId: match.profile.id,
          match,
        });
      }
    },
    [onOpenProfile, navigation]
  );

  const handleOpenDirectory = useCallback(
    (hobbyName?: string, hobbyId?: string) => {
      const params = hobbyName ? { hobbyName, hobbyId } : undefined;
      if (onOpenRecommended) {
        onOpenRecommended(params);
      } else {
        navigation.navigate('RecommendedPeople', params);
      }
    },
    [onOpenRecommended, navigation]
  );

  const filteredMatches = useMemo(() => {
    let list = [...matches];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((m) => {
        const name = (
          (m.profile as any).full_name ||
          `${m.profile.first_name || ''} ${(m.profile as any).last_name || ''}`
        ).toLowerCase();
        const cityStr = (m.city || m.profile.city || '').toLowerCase();
        const bioStr = (m.profile.bio || '').toLowerCase();
        const hobbyHit = m.hobbies.some((h) =>
          (h.hobby?.name || (h as any).name || '').toLowerCase().includes(q)
        );
        return name.includes(q) || cityStr.includes(q) || bioStr.includes(q) || hobbyHit;
      });
    }

    if (activeTab === 'nearby') {
      list.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    } else if (activeTab === 'same_hobbies') {
      list = list.filter(
        (m) => calculateHobbyCompatibility(currentUserHobbies, m.hobbies).sharedCount > 0
      );
      list.sort((a, b) => {
        const compA = calculateHobbyCompatibility(currentUserHobbies, a.hobbies);
        const compB = calculateHobbyCompatibility(currentUserHobbies, b.hobbies);
        return compB.sharedCount - compA.sharedCount;
      });
    } else if (activeTab === 'active') {
      list.sort((a, b) => {
        const aUp = new Date(a.profile.updated_at || 0).getTime();
        const bUp = new Date(b.profile.updated_at || 0).getTime();
        return bUp - aUp;
      });
    } else {
      // 'for_you': shared hobby count + compatibility
      list.sort((a, b) => {
        const compA = calculateHobbyCompatibility(currentUserHobbies, a.hobbies);
        const compB = calculateHobbyCompatibility(currentUserHobbies, b.hobbies);
        if (compB.sharedCount !== compA.sharedCount) {
          return compB.sharedCount - compA.sharedCount;
        }
        return (b.matchScore || 0) - (a.matchScore || 0);
      });
    }

    return list;
  }, [matches, searchQuery, activeTab, currentUserHobbies]);

  const cardWidth = Math.floor((width - 32 - 12) / 2);

  return (
    <View style={[styles.container, { backgroundColor: glass.canvasBg }]}>
      {/* A. Header: Back (<), Title ("People"), Filter sliders & Sparkles */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={onBackToDiscover ? onBackToDiscover : () => navigation.goBack()}
            activeOpacity={0.75}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="arrow-back" size={24} color={glass.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: glass.textPrimary }]}>People</Text>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.headerActionBtn}
            onPress={() => handleOpenDirectory()}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Filters"
          >
            <Ionicons name="options-outline" size={20} color={glass.textPrimary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerActionBtn}
            onPress={() => handleOpenDirectory()}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Recommendations"
          >
            <Ionicons name="sparkles-outline" size={19} color={glass.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* B. Search Field: "Search people, hobbies or location..." */}
      <View style={styles.searchWrap}>
        <GlassSurface level="control" borderRadius={16} contentStyle={styles.searchInner}>
          <Ionicons name="search-outline" size={18} color={glass.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: glass.textPrimary }]}
            placeholder="Search people, hobbies or location..."
            placeholderTextColor={glass.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-circle" size={18} color={glass.textMuted} />
            </TouchableOpacity>
          )}
        </GlassSurface>
      </View>

      {/* C. Horizontally Scrollable Filter Pills */}
      <View style={styles.filterTabsWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterTabsRow}
        >
          {FILTER_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return isActive ? (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                style={styles.filterPillActive}
                accessibilityRole="tab"
                accessibilityState={{ selected: true }}
              >
                <Text style={styles.filterTextActive}>{tab.label}</Text>
              </TouchableOpacity>
            ) : (
              <GlassSurface
                key={tab.id}
                level="control"
                borderRadius={999}
                onPress={() => setActiveTab(tab.id)}
                contentStyle={styles.filterPillGlass}
                accessibilityRole="tab"
                accessibilityState={{ selected: false }}
              >
                <Text style={[styles.filterText, { color: glass.textSecondary }]}>
                  {tab.label}
                </Text>
              </GlassSurface>
            );
          })}
        </ScrollView>
      </View>

      {/* D. Main Body 2-Column Grid */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.contentContainer,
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
        {isLoading ? (
          <View style={styles.gridContainer}>
            {[1, 2, 3, 4].map((k) => (
              <GlassSurface
                key={k}
                level="secondary"
                borderRadius={18}
                style={{ width: cardWidth, height: Math.round(cardWidth * 1.44), marginBottom: 12 }}
              />
            ))}
          </View>
        ) : errorMsg ? (
          <GlassSurface level="secondary" borderRadius={16} style={styles.emptyWrap} contentStyle={styles.emptyInner}>
            <Ionicons name="alert-circle-outline" size={24} color={glass.textSecondary} />
            <Text style={[styles.emptyTitle, { color: glass.textPrimary }]}>Could not load people</Text>
            <Text style={[styles.emptySub, { color: glass.textSecondary }]}>{errorMsg}</Text>
            <TouchableOpacity
              onPress={() => void loadData()}
              style={[styles.retryBtn, { backgroundColor: glass.controlActiveBg }]}
            >
              <Text style={[styles.retryText, { color: glass.controlActiveText }]}>Retry</Text>
            </TouchableOpacity>
          </GlassSurface>
        ) : filteredMatches.length === 0 ? (
          <GlassSurface level="secondary" borderRadius={16} style={styles.emptyWrap} contentStyle={styles.emptyInner}>
            <Ionicons name="people-outline" size={24} color={glass.textSecondary} />
            <Text style={[styles.emptyTitle, { color: glass.textPrimary }]}>No people found</Text>
            <Text style={[styles.emptySub, { color: glass.textSecondary }]}>
              Try switching discovery filters or adjusting your search query.
            </Text>
          </GlassSurface>
        ) : (
          <View style={styles.gridContainer}>
            {filteredMatches.map((match) => (
              <PeoplePortraitCard
                key={match.profile.id}
                match={match}
                cardWidth={cardWidth}
                onPress={() => handleOpenDetail(match)}
                onConnect={() => void handleConnect(match)}
                isConnecting={connectingUserId === match.profile.id}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1 },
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
  backButton: {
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
  filterTabsWrap: {
    height: 38,
    marginBottom: 12,
  },
  filterTabsRow: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterTextActive: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#050505',
  },
  filterPillGlass: {
    paddingHorizontal: 16,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  scrollView: { flex: 1 },
  contentContainer: {
    paddingHorizontal: 16,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  emptyWrap: {
    width: '100%',
    padding: 20,
    marginTop: 10,
  },
  emptyInner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    gap: 8,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
  },
  emptySub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  retryBtn: {
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
});

export default PeopleHomeView;
