// src/screens/explore/components/UniversalSearchModal.tsx
// FORAY — Full-Screen Universal Search Experience
// Searches Activities, Communities, and People with debouncing, request cancellation,
// persistent search terms across tabs, recent searches, recently viewed items,
// contextual hobby suggestions, and recommendation preference reset.

import React, { useState, useEffect, useCallback, useRef } from 'react';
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
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import { GlassSurface, useGlassTokens } from '../../../components/ui';
import {
  SearchService,
  type SearchHistoryEntry,
  type ViewedDiscoveryItem,
  type UniversalSearchResults,
} from '../../../services/search.service';
import { ProfileService } from '../../../services/profile.service';
import { getHobbyImageUrl, getAvatarImageUrl } from '../../../constants/images';
import { formatActivitySchedule } from './DiscoveryActivityCard';
import type { ActivityWithDetails, HobbyRow } from '../../../types/database';
import type { CommunityWithDetails } from '../../../types/community';
import type { UserMatchProfile } from '../../../types/explore';

export type UniversalSearchTab = 'all' | 'activities' | 'communities' | 'people';

export interface UniversalSearchModalProps {
  visible: boolean;
  currentUserId?: string;
  initialQuery?: string;
  initialTab?: UniversalSearchTab;
  onClose: () => void;
  onSelectActivity: (activity: ActivityWithDetails) => void;
  onSelectCommunity: (community: CommunityWithDetails) => void;
  onSelectPerson: (person: UserMatchProfile) => void;
  onNavigateViewedItem?: (item: ViewedDiscoveryItem) => void;
  onPreferencesReset?: () => void;
}

const TABS: { key: UniversalSearchTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'activities', label: 'Activities' },
  { key: 'communities', label: 'Communities' },
  { key: 'people', label: 'People' },
];

export const UniversalSearchModal = React.memo(function UniversalSearchModal({
  visible,
  currentUserId,
  initialQuery = '',
  initialTab = 'all',
  onClose,
  onSelectActivity,
  onSelectCommunity,
  onSelectPerson,
  onNavigateViewedItem,
  onPreferencesReset,
}: UniversalSearchModalProps) {
  const glass = useGlassTokens();
  const inputRef = useRef<TextInput | null>(null);
  const requestSeqRef = useRef(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [query, setQuery] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState<UniversalSearchTab>(initialTab);
  const [results, setResults] = useState<UniversalSearchResults>({
    activities: [],
    communities: [],
    people: [],
  });
  const [isSearching, setIsSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [recentSearches, setRecentSearches] = useState<SearchHistoryEntry[]>([]);
  const [viewedHistory, setViewedHistory] = useState<ViewedDiscoveryItem[]>([]);
  const [suggestedHobbies, setSuggestedHobbies] = useState<HobbyRow[]>([]);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  const userIdKey = currentUserId || 'anon';

  // Load history & contextual hobby suggestions when opened
  useEffect(() => {
    if (!visible) return;
    setResetNotice(null);
    if (initialQuery) setQuery(initialQuery);
    if (initialTab) setActiveTab(initialTab);

    let mounted = true;
    Promise.all([
      SearchService.getRecentSearches(userIdKey),
      SearchService.getViewedHistory(userIdKey),
      ProfileService.getActiveHobbies().catch(() => []),
    ]).then(([searches, viewed, hobbies]) => {
      if (!mounted) return;
      setRecentSearches(searches);
      setViewedHistory(viewed);
      setSuggestedHobbies((hobbies || []).slice(0, 8));
    });

    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 180);

    return () => {
      mounted = false;
      clearTimeout(focusTimer);
    };
  }, [visible, userIdKey, initialQuery, initialTab]);

  // Execute debounced search with stale request cancellation
  const executeSearch = useCallback(
    async (term: string, saveToHistory = false) => {
      const trimmed = term.trim();
      const reqId = ++requestSeqRef.current;

      if (!trimmed) {
        setResults({ activities: [], communities: [], people: [] });
        setIsSearching(false);
        setErrorMsg(null);
        return;
      }

      setIsSearching(true);
      setErrorMsg(null);

      try {
        const res = await SearchService.searchAll(trimmed, currentUserId, { limitPerType: 15 });
        if (reqId !== requestSeqRef.current) return; // Cancel stale result
        setResults(res);

        if (saveToHistory) {
          const updated = await SearchService.addSearchTerm(userIdKey, trimmed);
          if (reqId === requestSeqRef.current) {
            setRecentSearches(updated);
          }
        }
      } catch (err: any) {
        if (reqId !== requestSeqRef.current) return;
        setErrorMsg(err?.message || 'Unable to complete search. Please try again.');
      } finally {
        if (reqId === requestSeqRef.current) {
          setIsSearching(false);
        }
      }
    },
    [currentUserId, userIdKey]
  );

  const handleChangeQuery = useCallback(
    (text: string) => {
      setQuery(text);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (!text.trim()) {
        ++requestSeqRef.current;
        setResults({ activities: [], communities: [], people: [] });
        setIsSearching(false);
        setErrorMsg(null);
        return;
      }
      debounceRef.current = setTimeout(() => {
        void executeSearch(text, false);
      }, 300);
    },
    [executeSearch]
  );

  const handleSubmitQuery = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    Keyboard.dismiss();
    if (query.trim()) {
      void executeSearch(query, true);
    }
  }, [query, executeSearch]);

  const handleSelectChipQuery = useCallback(
    (term: string) => {
      setQuery(term);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      void executeSearch(term, true);
    },
    [executeSearch]
  );

  const handleClearInput = useCallback(() => {
    setQuery('');
    ++requestSeqRef.current;
    setResults({ activities: [], communities: [], people: [] });
    setIsSearching(false);
    setErrorMsg(null);
    inputRef.current?.focus();
  }, []);

  const handleRemoveSearchTerm = useCallback(
    async (id: string) => {
      const updated = await SearchService.removeSearchTerm(userIdKey, id);
      setRecentSearches(updated);
    },
    [userIdKey]
  );

  const handleClearSearchHistory = useCallback(async () => {
    await SearchService.clearSearchHistory(userIdKey);
    setRecentSearches([]);
  }, [userIdKey]);

  const handleRemoveViewed = useCallback(
    async (id: string) => {
      const updated = await SearchService.removeViewedItem(userIdKey, id);
      setViewedHistory(updated);
    },
    [userIdKey]
  );

  const handleClearViewedHistory = useCallback(async () => {
    await SearchService.clearViewedHistory(userIdKey);
    setViewedHistory([]);
  }, [userIdKey]);

  const handleResetRecommendations = useCallback(async () => {
    await SearchService.resetRecommendationPreferences(userIdKey);
    setResetNotice('Recommendation preferences reset.');
    onPreferencesReset?.();
  }, [userIdKey, onPreferencesReset]);

  const handlePickActivity = useCallback(
    (act: ActivityWithDetails) => {
      void SearchService.recordViewedItem(userIdKey, {
        targetId: act.id,
        type: 'activity',
        title: act.title,
        subtitle: act.location_name || act.hobby?.name || null,
        imageUrl: act.photo_url || getHobbyImageUrl(act.hobby?.name, act.title),
      });
      if (query.trim()) {
        void SearchService.addSearchTerm(userIdKey, query.trim());
      }
      onClose();
      onSelectActivity(act);
    },
    [userIdKey, query, onClose, onSelectActivity]
  );

  const handlePickCommunity = useCallback(
    (comm: CommunityWithDetails) => {
      void SearchService.recordViewedItem(userIdKey, {
        targetId: comm.id,
        type: 'community',
        title: comm.name,
        subtitle: comm.city || comm.hobby?.name || null,
        imageUrl: comm.avatar_url || comm.cover_url || null,
      });
      if (query.trim()) {
        void SearchService.addSearchTerm(userIdKey, query.trim());
      }
      onClose();
      onSelectCommunity(comm);
    },
    [userIdKey, query, onClose, onSelectCommunity]
  );

  const handlePickPerson = useCallback(
    (person: UserMatchProfile) => {
      if (query.trim()) {
        void SearchService.addSearchTerm(userIdKey, query.trim());
      }
      onClose();
      onSelectPerson(person);
    },
    [userIdKey, query, onClose, onSelectPerson]
  );

  const hasQuery = query.trim().length > 0;
  const totalCount =
    results.activities.length + results.communities.length + results.people.length;

  const getTabCount = (key: UniversalSearchTab): number => {
    if (key === 'all') return totalCount;
    if (key === 'activities') return results.activities.length;
    if (key === 'communities') return results.communities.length;
    return results.people.length;
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <SafeAreaView
        style={[styles.container, { backgroundColor: glass.canvasBg }]}
        edges={['top', 'bottom']}
      >
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <StatusBar barStyle={glass.statusBarStyle} />

        {/* Top Search Bar */}
        <View style={[styles.topBar, { borderBottomColor: glass.divider }]}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.backBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Close search"
          >
            <Ionicons name="arrow-back" size={22} color={glass.textPrimary} />
          </TouchableOpacity>

          <GlassSurface
            level="control"
            borderRadius={14}
            style={styles.searchInputWrap}
            contentStyle={styles.searchInputInner}
          >
            <Ionicons name="search-outline" size={18} color={glass.textMuted} />
            <TextInput
              ref={inputRef}
              value={query}
              onChangeText={handleChangeQuery}
              onSubmitEditing={handleSubmitQuery}
              placeholder="Search activities, communities, people..."
              placeholderTextColor={glass.textMuted}
              style={[styles.input, { color: glass.textPrimary }]}
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {hasQuery && (
              <TouchableOpacity
                onPress={handleClearInput}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="Clear search query"
              >
                <Ionicons name="close-circle" size={18} color={glass.textMuted} />
              </TouchableOpacity>
            )}
          </GlassSurface>
        </View>

        {/* Result Type Tabs */}
        <View style={[styles.tabsRow, { borderBottomColor: glass.divider }]}>
          {TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            const count = hasQuery ? getTabCount(tab.key) : 0;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={[
                  styles.tabPill,
                  isActive && { backgroundColor: glass.controlActiveBg },
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: isActive ? glass.controlActiveText : glass.controlInactiveText },
                  ]}
                >
                  {tab.label}
                  {hasQuery && !isSearching ? ` (${count})` : ''}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ── EMPTY QUERY: History, Viewed & Contextual Suggestions ── */}
          {!hasQuery && (
            <View style={styles.discoverySections}>
              {/* Recent Searches */}
              {recentSearches.length > 0 && (
                <View style={styles.sectionBlock}>
                  <View style={styles.sectionHeader}>
                    <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>
                      Recent Searches
                    </Text>
                    <TouchableOpacity onPress={handleClearSearchHistory}>
                      <Text style={[styles.clearAction, { color: glass.textSecondary }]}>
                        Clear all
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.chipsWrap}>
                    {recentSearches.map((item) => (
                      <GlassSurface
                        key={item.id}
                        level="secondary"
                        borderRadius={999}
                        contentStyle={styles.historyChipInner}
                      >
                        <TouchableOpacity
                          onPress={() => handleSelectChipQuery(item.query)}
                          style={styles.historyChipTextBtn}
                        >
                          <Ionicons name="time-outline" size={13} color={glass.textMuted} />
                          <Text
                            style={[styles.historyChipText, { color: glass.textPrimary }]}
                            numberOfLines={1}
                          >
                            {item.query}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleRemoveSearchTerm(item.id)}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                          accessibilityLabel={`Remove ${item.query}`}
                        >
                          <Ionicons name="close" size={13} color={glass.textMuted} />
                        </TouchableOpacity>
                      </GlassSurface>
                    ))}
                  </View>
                </View>
              )}

              {/* Contextual Suggestions */}
              {suggestedHobbies.length > 0 && (
                <View style={styles.sectionBlock}>
                  <Text style={[styles.sectionTitle, { color: glass.textPrimary, marginBottom: 10 }]}>
                    Suggested Interests
                  </Text>
                  <View style={styles.chipsWrap}>
                    {suggestedHobbies.map((h) => (
                      <GlassSurface
                        key={h.id}
                        level="secondary"
                        borderRadius={999}
                        onPress={() => handleSelectChipQuery(h.name)}
                        contentStyle={styles.suggestionChipInner}
                      >
                        <Text style={[styles.historyChipText, { color: glass.textPrimary }]}>
                          {h.name}
                        </Text>
                      </GlassSurface>
                    ))}
                  </View>
                </View>
              )}

              {/* Recently Viewed Activities & Communities */}
              {viewedHistory.length > 0 && (
                <View style={styles.sectionBlock}>
                  <View style={styles.sectionHeader}>
                    <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>
                      Recently Viewed
                    </Text>
                    <TouchableOpacity onPress={handleClearViewedHistory}>
                      <Text style={[styles.clearAction, { color: glass.textSecondary }]}>
                        Clear viewed
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.listStack}>
                    {viewedHistory.map((item) => (
                      <GlassSurface
                        key={item.id}
                        level="primary"
                        borderRadius={14}
                        onPress={() => {
                          onClose();
                          onNavigateViewedItem?.(item);
                        }}
                        contentStyle={styles.resultRow}
                      >
                        <Image
                          source={{
                            uri:
                              item.imageUrl ||
                              getHobbyImageUrl(item.subtitle || undefined, item.title),
                          }}
                          style={[styles.resultThumb, { backgroundColor: glass.mediaPlaceholderBg }]}
                          resizeMode="cover"
                        />
                        <View style={styles.resultBody}>
                          <Text style={[styles.resultTitle, { color: glass.textPrimary }]} numberOfLines={1}>
                            {item.title}
                          </Text>
                          <Text style={[styles.resultMeta, { color: glass.textSecondary }]} numberOfLines={1}>
                            {item.type === 'activity' ? 'Activity' : 'Community'}
                            {item.subtitle ? ` · ${item.subtitle}` : ''}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => handleRemoveViewed(item.id)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons name="close" size={16} color={glass.textMuted} />
                        </TouchableOpacity>
                      </GlassSurface>
                    ))}
                  </View>
                </View>
              )}

              {/* Discovery Preferences Control */}
              <View style={[styles.prefsFooter, { borderTopColor: glass.divider }]}>
                <TouchableOpacity
                  onPress={handleResetRecommendations}
                  style={styles.resetPrefsBtn}
                  activeOpacity={0.75}
                >
                  <Ionicons name="refresh-outline" size={15} color={glass.textSecondary} />
                  <Text style={[styles.resetPrefsText, { color: glass.textSecondary }]}>
                    Reset recommendation preferences
                  </Text>
                </TouchableOpacity>
                {resetNotice ? (
                  <Text style={[styles.resetNotice, { color: glass.textMuted }]}>{resetNotice}</Text>
                ) : null}
              </View>
            </View>
          )}

          {/* ── ACTIVE SEARCH: Loading / Error / Empty / Grouped Results ── */}
          {hasQuery && isSearching && (
            <View style={styles.centerState}>
              <ActivityIndicator size="small" color={glass.textPrimary} />
              <Text style={[styles.stateText, { color: glass.textSecondary }]}>
                Searching FORAY...
              </Text>
            </View>
          )}

          {hasQuery && !isSearching && errorMsg && (
            <GlassSurface level="secondary" borderRadius={16} contentStyle={styles.emptyCard}>
              <Ionicons name="alert-circle-outline" size={24} color={glass.textSecondary} />
              <Text style={[styles.emptyTitle, { color: glass.textPrimary }]}>Search failed</Text>
              <Text style={[styles.emptySubtitle, { color: glass.textSecondary }]}>{errorMsg}</Text>
              <TouchableOpacity
                onPress={() => void executeSearch(query, false)}
                style={[styles.retryBtn, { backgroundColor: glass.controlActiveBg }]}
              >
                <Text style={[styles.retryBtnText, { color: glass.controlActiveText }]}>Retry</Text>
              </TouchableOpacity>
            </GlassSurface>
          )}

          {hasQuery && !isSearching && !errorMsg && getTabCount(activeTab) === 0 && (
            <GlassSurface level="secondary" borderRadius={16} contentStyle={styles.emptyCard}>
              <Ionicons name="search-outline" size={24} color={glass.textSecondary} />
              <Text style={[styles.emptyTitle, { color: glass.textPrimary }]}>
                No matching {activeTab === 'all' ? 'results' : activeTab}
              </Text>
              <Text style={[styles.emptySubtitle, { color: glass.textSecondary }]}>
                Try a different keyword, activity name, city, or interest.
              </Text>
            </GlassSurface>
          )}

          {hasQuery && !isSearching && !errorMsg && getTabCount(activeTab) > 0 && (
            <View style={styles.resultsContainer}>
              {/* Activities Results */}
              {(activeTab === 'all' || activeTab === 'activities') &&
                results.activities.length > 0 && (
                  <View style={styles.sectionBlock}>
                    {activeTab === 'all' && (
                      <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>
                          Activities
                        </Text>
                        <TouchableOpacity onPress={() => setActiveTab('activities')}>
                          <Text style={[styles.clearAction, { color: glass.textSecondary }]}>
                            See all ({results.activities.length})
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}
                    <View style={styles.listStack}>
                      {(activeTab === 'all' ? results.activities.slice(0, 4) : results.activities).map(
                        (act) => (
                          <GlassSurface
                            key={act.id}
                            level="primary"
                            borderRadius={14}
                            onPress={() => handlePickActivity(act)}
                            contentStyle={styles.resultRow}
                          >
                            <Image
                              source={{
                                uri:
                                  act.photo_url || getHobbyImageUrl(act.hobby?.name, act.title),
                              }}
                              style={[
                                styles.resultThumb,
                                { backgroundColor: glass.mediaPlaceholderBg },
                              ]}
                              resizeMode="cover"
                            />
                            <View style={styles.resultBody}>
                              <Text
                                style={[styles.resultTitle, { color: glass.textPrimary }]}
                                numberOfLines={1}
                              >
                                {act.title}
                              </Text>
                              <Text
                                style={[styles.resultMeta, { color: glass.textSecondary }]}
                                numberOfLines={1}
                              >
                                {formatActivitySchedule(act.scheduled_at)} · {act.location_name}
                              </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={16} color={glass.textMuted} />
                          </GlassSurface>
                        )
                      )}
                    </View>
                  </View>
                )}

              {/* Communities Results */}
              {(activeTab === 'all' || activeTab === 'communities') &&
                results.communities.length > 0 && (
                  <View style={styles.sectionBlock}>
                    {activeTab === 'all' && (
                      <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>
                          Communities
                        </Text>
                        <TouchableOpacity onPress={() => setActiveTab('communities')}>
                          <Text style={[styles.clearAction, { color: glass.textSecondary }]}>
                            See all ({results.communities.length})
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}
                    <View style={styles.listStack}>
                      {(activeTab === 'all'
                        ? results.communities.slice(0, 4)
                        : results.communities
                      ).map((comm) => (
                        <GlassSurface
                          key={comm.id}
                          level="primary"
                          borderRadius={14}
                          onPress={() => handlePickCommunity(comm)}
                          contentStyle={styles.resultRow}
                        >
                          <View
                            style={[
                              styles.commLogoWrap,
                              { backgroundColor: glass.mediaPlaceholderBg },
                            ]}
                          >
                            {comm.avatar_url ? (
                              <Image
                                source={{ uri: comm.avatar_url }}
                                style={styles.commLogoImg}
                                resizeMode="contain"
                              />
                            ) : (
                              <Ionicons name="people-outline" size={20} color={glass.textPrimary} />
                            )}
                          </View>
                          <View style={styles.resultBody}>
                            <Text
                              style={[styles.resultTitle, { color: glass.textPrimary }]}
                              numberOfLines={1}
                            >
                              {comm.name}
                            </Text>
                            <Text
                              style={[styles.resultMeta, { color: glass.textSecondary }]}
                              numberOfLines={1}
                            >
                              {comm.member_count || 1} members · {comm.city || comm.location_name || 'Local'}
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={16} color={glass.textMuted} />
                        </GlassSurface>
                      ))}
                    </View>
                  </View>
                )}

              {/* People Results */}
              {(activeTab === 'all' || activeTab === 'people') && results.people.length > 0 && (
                <View style={styles.sectionBlock}>
                  {activeTab === 'all' && (
                    <View style={styles.sectionHeader}>
                      <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>
                        People
                      </Text>
                      <TouchableOpacity onPress={() => setActiveTab('people')}>
                        <Text style={[styles.clearAction, { color: glass.textSecondary }]}>
                          See all ({results.people.length})
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                  <View style={styles.listStack}>
                    {(activeTab === 'all' ? results.people.slice(0, 4) : results.people).map(
                      (person) => {
                        const fullName = [person.profile.first_name, person.profile.last_name]
                          .filter(Boolean)
                          .join(' ');
                        const shared = (person.sharedHobbiesList || [])
                          .map((h: any) => h.hobbyName || h.hobby?.name)
                          .filter(Boolean)
                          .slice(0, 2)
                          .join(', ');
                        return (
                          <GlassSurface
                            key={person.profile.id}
                            level="primary"
                            borderRadius={14}
                            onPress={() => handlePickPerson(person)}
                            contentStyle={styles.resultRow}
                          >
                            <Image
                              source={{
                                uri:
                                  person.profile.avatar_url ||
                                  getAvatarImageUrl(person.profile.id),
                              }}
                              style={[
                                styles.personAvatar,
                                { backgroundColor: glass.mediaPlaceholderBg },
                              ]}
                              resizeMode="cover"
                            />
                            <View style={styles.resultBody}>
                              <Text
                                style={[styles.resultTitle, { color: glass.textPrimary }]}
                                numberOfLines={1}
                              >
                                {fullName || 'Member'}
                              </Text>
                              <Text
                                style={[styles.resultMeta, { color: glass.textSecondary }]}
                                numberOfLines={1}
                              >
                                {shared || person.profile.city || 'FORAY member'}
                              </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={16} color={glass.textMuted} />
                          </GlassSurface>
                        );
                      }
                    )}
                  </View>
                </View>
              )}
            </View>
          )}
        </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInputWrap: {
    flex: 1,
    height: 44,
  },
  searchInputInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  input: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 15,
    paddingVertical: Platform.OS === 'ios' ? 8 : 4,
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  tabText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  discoverySections: {
    gap: 22,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    letterSpacing: -0.2,
  },
  clearAction: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  historyChipInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 8,
  },
  historyChipTextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: 180,
  },
  historyChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  suggestionChipInner: {
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  listStack: {
    gap: 10,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
  },
  resultThumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
  },
  commLogoWrap: {
    width: 48,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  commLogoImg: {
    width: '100%',
    height: '100%',
  },
  personAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
  },
  resultBody: {
    flex: 1,
    gap: 2,
  },
  resultTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  resultMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
  },
  prefsFooter: {
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: 'flex-start',
    gap: 6,
  },
  resetPrefsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  resetPrefsText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  resetNotice: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  centerState: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 10,
  },
  stateText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
  },
  emptyCard: {
    padding: 24,
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
  },
  retryBtn: {
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
  },
  retryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  resultsContainer: {
    gap: 22,
  },
});
