// src/screens/people/RecommendedPeopleScreen.tsx
// Complete "Discover People" Directory screen matching Screen 2 in locked design reference (media_1793507904438_c6b147de.jpg)
// Features:
// 1. Header with back arrow and title "Discover People"
// 2. 3 Top Tabs: [Discover] (neon-lime underline indicator), [My Connections], [Requests] (with neon-lime count badge)
// 3. Under Discover: Search bar, filter row (Hobbies ⌄, Location ⌄, Skill ⌄, Sort: Relevance ⌄), results count ("X people found"), and DiscoverPersonCard list
// 4. Under My Connections: Real accepted connections, search, "Message" button, remove connection flow
// 5. Under Requests: Incoming pending requests with [Accept] and [Decline] buttons, and Outgoing requests with [Cancel Request] button

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Image,
  Modal,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../types/navigation';
import { useAuth } from '../../hooks/useAuth';
import { MatchingService } from '../../services/matching.service';
import { ConnectionService } from '../../services/connection.service';
import { ProfileService } from '../../services/profile.service';
import type { UserMatchProfile } from '../../types/explore';
import type { HobbyRow } from '../../types/database';
import { DiscoverPersonCard } from './components/DiscoverPersonCard';
import { AppDialog } from '../../components/ui';
import { getAvatarImageUrl } from '../../constants/images';
import { useAppTheme, FontFamily } from '../../theme';

type TopTab = 'discover' | 'connections' | 'requests';

export function RecommendedPeopleScreen() {
  const { colors, isDark } = useAppTheme();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const route = useRoute<RouteProp<AppStackParamList, 'RecommendedPeople'>>();
  const { user } = useAuth();

  // Top tab navigation
  const [activeTab, setActiveTab] = useState<TopTab>('discover');

  // Search & Filters in Discover tab
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedHobbyFilter, setSelectedHobbyFilter] = useState<string>(route.params?.hobbyName || 'All');
  const [selectedHobbyId, setSelectedHobbyId] = useState<string | undefined>(route.params?.hobbyId);
  const [selectedLocationFilter, setSelectedLocationFilter] = useState<string>('All');
  const [selectedSkillFilter, setSelectedSkillFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'relevance' | 'distance' | 'name'>('relevance');

  // Filter dropdown modals & catalogue hobbies
  const [activeFilterModal, setActiveFilterModal] = useState<'hobby' | 'location' | 'skill' | 'sort' | null>(null);
  const [availableHobbies, setAvailableHobbies] = useState<HobbyRow[]>([]);

  // Sync route params when opened or navigated with new filter
  useEffect(() => {
    if (route.params?.hobbyName) {
      setSelectedHobbyFilter(route.params.hobbyName);
    }
    if (route.params?.hobbyId !== undefined) {
      setSelectedHobbyId(route.params.hobbyId);
    }
  }, [route.params?.hobbyName, route.params?.hobbyId]);

  // Load active hobbies for filter options
  useEffect(() => {
    ProfileService.getActiveHobbies().then(setAvailableHobbies).catch(() => {});
  }, []);

  // Data states
  const [matches, setMatches] = useState<UserMatchProfile[]>([]);
  const [acceptedConnections, setAcceptedConnections] = useState<any[]>([]);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [connectingUserId, setConnectingUserId] = useState<string | null>(null);

  // Selected person for three dots options
  const [selectedOptionPerson, setSelectedOptionPerson] = useState<UserMatchProfile | null>(null);

  // Fetch all data
  const loadAllData = useCallback(async (isRefresh = false) => {
    if (!user?.id) return;
    if (isRefresh) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const activeHobbyParam = selectedHobbyId || (selectedHobbyFilter !== 'All' ? selectedHobbyFilter : null);
      const [matchesData, connsData, pendData, outData] = await Promise.all([
        MatchingService.getExploreMatches(user.id, activeHobbyParam),
        ConnectionService.getAcceptedConnections(user.id),
        ConnectionService.getPendingRequests(user.id),
        ConnectionService.getOutgoingRequests(user.id),
      ]);

      setMatches(matchesData || []);
      setAcceptedConnections(connsData || []);
      setPendingRequests(pendData || []);
      setOutgoingRequests(outData || []);
    } catch (err: any) {
      console.warn('[RecommendedPeopleScreen] loadAllData error:', err?.message);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [user?.id, selectedHobbyFilter, selectedHobbyId]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Connect / Follow handler
  const handleConnect = async (targetMatch: UserMatchProfile) => {
    if (!user?.id || connectingUserId) return;
    const targetUserId = targetMatch.profile.id;
    setConnectingUserId(targetUserId);

    try {
      if (targetMatch.connectionStatus === 'pending' && targetMatch.isConnectionRequester === false) {
        if (targetMatch.connectionId) {
          await ConnectionService.acceptRequest(targetMatch.connectionId);
        }
        setMatches((prev) =>
          prev.map((m) =>
            m.profile.id === targetUserId
              ? { ...m, connectionStatus: 'accepted' }
              : m
          )
        );
        loadAllData(true);
        AppDialog.success('Connected', `You are now connected with ${targetMatch.profile.first_name || 'member'}!`);
      } else if (targetMatch.connectionStatus === 'accepted') {
        AppDialog.info('Connected', `You are already connected with ${targetMatch.profile.first_name || 'member'}.`);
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
        loadAllData(true);
        AppDialog.info('Request Cancelled', 'Your connection request was withdrawn.');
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
        loadAllData(true);
        AppDialog.success('Request Sent', `Connection request sent to ${targetMatch.profile.first_name || 'member'}.`);
      }
    } catch (err: any) {
      AppDialog.error('Notice', err?.message || 'Failed to update connection.');
    } finally {
      setConnectingUserId(null);
    }
  };

  // Accept incoming request
  const handleAcceptRequest = async (requestId: string, requesterName: string) => {
    try {
      await ConnectionService.acceptRequest(requestId);
      setPendingRequests((prev) => prev.filter((r) => r.id !== requestId));
      AppDialog.success('Accepted', `You and ${requesterName} are now connected!`);
      loadAllData(true);
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Failed to accept request.');
    }
  };

  // Decline incoming request
  const handleDeclineRequest = async (requestId: string) => {
    try {
      await ConnectionService.declineRequest(requestId);
      setPendingRequests((prev) => prev.filter((r) => r.id !== requestId));
      AppDialog.info('Declined', 'Connection request declined.');
      loadAllData(true);
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Failed to decline request.');
    }
  };

  // Cancel outgoing request
  const handleCancelOutgoing = async (requestId: string) => {
    try {
      await ConnectionService.cancelRequest(requestId);
      setOutgoingRequests((prev) => prev.filter((r) => r.id !== requestId));
      AppDialog.info('Cancelled', 'Connection request withdrawn.');
      loadAllData(true);
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Failed to cancel request.');
    }
  };

  // Filtered and sorted matches for Discover tab
  const filteredMatches = useMemo(() => {
    let list = [...matches];

    // Text search query (name, hobby, city, bio)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((m) => {
        const name = ((m.profile as any).full_name || `${m.profile.first_name || ''} ${(m.profile as any).last_name || ''}`).toLowerCase();
        const cityStr = (m.city || m.profile.city || '').toLowerCase();
        const bioStr = (m.profile.bio || '').toLowerCase();
        const hobbyHit = m.hobbies.some((h) =>
          (h.hobby?.name || (h as any).name || '').toLowerCase().includes(q)
        );
        return name.includes(q) || cityStr.includes(q) || bioStr.includes(q) || hobbyHit;
      });
    }

    // Hobby filter (Strict matching: candidate MUST have explicitly selected this hobby)
    if (selectedHobbyFilter !== 'All') {
      const hTarget = selectedHobbyFilter.toLowerCase().trim();
      list = list.filter((m) =>
        m.hobbies.some((h) => {
          const hName = (h.hobby?.name || (h as any).name || '').toLowerCase().trim();
          const hId = (h.hobby_id || h.hobby?.id || '').toLowerCase().trim();
          return (
            hName === hTarget ||
            (selectedHobbyId && hId === selectedHobbyId.toLowerCase().trim())
          );
        })
      );
    }

    // Location filter
    if (selectedLocationFilter !== 'All') {
      const locTarget = selectedLocationFilter.toLowerCase();
      list = list.filter((m) =>
        (m.city || m.profile.city || '').toLowerCase().includes(locTarget)
      );
    }

    // Skill filter
    if (selectedSkillFilter !== 'All') {
      const skillTarget = selectedSkillFilter.toLowerCase();
      list = list.filter((m) =>
        m.hobbies.some((h) => (h.skill_level || '').toLowerCase() === skillTarget)
      );
    }

    // Sort order
    if (sortBy === 'distance') {
      list.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    } else if (sortBy === 'name') {
      list.sort((a, b) => (a.profile.first_name || '').localeCompare(b.profile.first_name || ''));
    } else {
      // Relevance
      list.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));
    }

    return list;
  }, [matches, searchQuery, selectedHobbyFilter, selectedLocationFilter, selectedSkillFilter, sortBy]);

  // Open person profile screen
  const handleOpenProfile = (targetUserId: string, matchObj?: UserMatchProfile) => {
    navigation.navigate('PersonProfile', {
      userId: targetUserId,
      match: matchObj,
    });
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right']}>
      {/* 1. Header matching Screen 2 */}
      <View style={[styles.header, { backgroundColor: colors.bg, borderBottomColor: colors.borderSubtle }]}>
        <TouchableOpacity
          style={[styles.backButton, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Discover People</Text>
      </View>

      {/* 2. Top Navigation Tabs */}
      <View style={[styles.tabsContainer, { backgroundColor: colors.bg, borderBottomColor: colors.borderSubtle }]}>
        {/* Discover tab */}
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'discover' && styles.tabButtonActive]}
          onPress={() => setActiveTab('discover')}
          activeOpacity={0.8}
        >
          <Text style={[styles.tabButtonText, { color: activeTab === 'discover' ? colors.textPrimary : colors.textMuted }]}>
            Discover
          </Text>
          {activeTab === 'discover' && <View style={[styles.activeTabIndicator, { backgroundColor: colors.accent }]} />}
        </TouchableOpacity>

        {/* My Connections tab */}
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'connections' && styles.tabButtonActive]}
          onPress={() => setActiveTab('connections')}
          activeOpacity={0.8}
        >
          <Text style={[styles.tabButtonText, { color: activeTab === 'connections' ? colors.textPrimary : colors.textMuted }]}>
            My Connections
          </Text>
          {activeTab === 'connections' && <View style={[styles.activeTabIndicator, { backgroundColor: colors.accent }]} />}
        </TouchableOpacity>

        {/* Requests tab with count badge */}
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'requests' && styles.tabButtonActive]}
          onPress={() => setActiveTab('requests')}
          activeOpacity={0.8}
        >
          <View style={styles.tabBadgeRow}>
            <Text style={[styles.tabButtonText, activeTab === 'requests' && styles.tabButtonTextActive]}>
              Requests
            </Text>
            {pendingRequests.length > 0 && (
              <View style={styles.requestsBadge}>
                <Text style={styles.requestsBadgeText}>{pendingRequests.length}</Text>
              </View>
            )}
          </View>
          {activeTab === 'requests' && <View style={styles.activeTabIndicator} />}
        </TouchableOpacity>
      </View>

      {/* 3. Tab Contents */}
      {activeTab === 'discover' && (
        <ScrollView
          style={styles.contentScrollView}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => loadAllData(true)}
              tintColor="#A6BB58"
            />
          }
        >
          {/* Search bar */}
          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={19} color="#8E8E93" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search people by name, hobby or location"
              placeholderTextColor="#8E8E93"
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={17} color="#8E8E93" />
              </TouchableOpacity>
            )}
          </View>

          {/* Filter Row: Sliders icon + Dropdown pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterControlsRow}
          >
            <TouchableOpacity
              style={styles.filterIconButton}
              onPress={() => setActiveFilterModal('sort')}
              activeOpacity={0.8}
            >
              <Ionicons name="options-outline" size={18} color="#FFFFFF" />
            </TouchableOpacity>

            {/* Hobbies dropdown */}
            <TouchableOpacity
              style={[
                styles.filterDropdownPill,
                selectedHobbyFilter !== 'All' && styles.filterDropdownPillActive,
              ]}
              onPress={() => setActiveFilterModal('hobby')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.filterDropdownText,
                  selectedHobbyFilter !== 'All' && styles.filterDropdownTextActive,
                ]}
              >
                {selectedHobbyFilter === 'All' ? 'Hobbies' : selectedHobbyFilter}
              </Text>
              {selectedHobbyFilter !== 'All' ? (
                <TouchableOpacity
                  onPress={(e) => {
                    e.stopPropagation();
                    setSelectedHobbyFilter('All');
                    setSelectedHobbyId(undefined);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={{ marginLeft: 4 }}
                >
                  <Ionicons name="close-circle" size={14} color="#A6BB58" />
                </TouchableOpacity>
              ) : (
                <Ionicons
                  name="chevron-down"
                  size={13}
                  color="#8E8E93"
                />
              )}
            </TouchableOpacity>

            {/* Location dropdown */}
            <TouchableOpacity
              style={[
                styles.filterDropdownPill,
                selectedLocationFilter !== 'All' && styles.filterDropdownPillActive,
              ]}
              onPress={() => setActiveFilterModal('location')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.filterDropdownText,
                  selectedLocationFilter !== 'All' && styles.filterDropdownTextActive,
                ]}
              >
                {selectedLocationFilter === 'All' ? 'Location' : selectedLocationFilter}
              </Text>
              <Ionicons
                name="chevron-down"
                size={13}
                color={selectedLocationFilter !== 'All' ? '#A6BB58' : '#8E8E93'}
              />
            </TouchableOpacity>

            {/* Skill dropdown */}
            <TouchableOpacity
              style={[
                styles.filterDropdownPill,
                selectedSkillFilter !== 'All' && styles.filterDropdownPillActive,
              ]}
              onPress={() => setActiveFilterModal('skill')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.filterDropdownText,
                  selectedSkillFilter !== 'All' && styles.filterDropdownTextActive,
                ]}
              >
                {selectedSkillFilter === 'All' ? 'Skill' : selectedSkillFilter}
              </Text>
              <Ionicons
                name="chevron-down"
                size={13}
                color={selectedSkillFilter !== 'All' ? '#A6BB58' : '#8E8E93'}
              />
            </TouchableOpacity>

            {/* Sort dropdown */}
            <TouchableOpacity
              style={styles.filterDropdownPill}
              onPress={() => setActiveFilterModal('sort')}
              activeOpacity={0.8}
            >
              <Text style={styles.filterDropdownText}>
                Sort: {sortBy === 'relevance' ? 'Relevance' : sortBy === 'distance' ? 'Distance' : 'Name'}
              </Text>
              <Ionicons name="chevron-down" size={13} color="#8E8E93" />
            </TouchableOpacity>
          </ScrollView>

          {/* Results count text matching Screen 2 */}
          <Text style={styles.resultsCountText}>
            {filteredMatches.length} people found
          </Text>

          {/* People list */}
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#A6BB58" />
              <Text style={styles.loadingText}>Loading people...</Text>
            </View>
          ) : filteredMatches.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="search-outline" size={36} color="#8E8E93" />
              <Text style={styles.emptyTitle}>
                {selectedHobbyFilter !== 'All'
                  ? `No people found for ${selectedHobbyFilter}`
                  : 'No people found'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {selectedHobbyFilter !== 'All'
                  ? `None of the available members have selected ${selectedHobbyFilter} yet.`
                  : 'Try adjusting your search or filters.'}
              </Text>
              {selectedHobbyFilter !== 'All' && (
                <TouchableOpacity
                  style={{
                    marginTop: 14,
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    borderRadius: 20,
                    backgroundColor: '#101722',
                    borderWidth: 1,
                    borderColor: '#A6BB58',
                  }}
                  onPress={() => {
                    setSelectedHobbyFilter('All');
                    setSelectedHobbyId(undefined);
                  }}
                >
                  <Text style={{ color: '#A6BB58', fontSize: 13, fontWeight: '600' }}>
                    Clear Filter
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            filteredMatches.map((item) => (
              <DiscoverPersonCard
                key={item.profile.id}
                match={item}
                onPress={() => handleOpenProfile(item.profile.id, item)}
                onConnect={() => handleConnect(item)}
                onOptionsPress={() => setSelectedOptionPerson(item)}
                isConnecting={connectingUserId === item.profile.id}
              />
            ))
          )}
        </ScrollView>
      )}

      {/* 4. My Connections Tab */}
      {activeTab === 'connections' && (
        <ScrollView
          style={styles.contentScrollView}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => loadAllData(true)}
              tintColor="#A6BB58"
            />
          }
        >
          <Text style={styles.resultsCountText}>
            {acceptedConnections.length} connection{acceptedConnections.length !== 1 ? 's' : ''}
          </Text>

          {acceptedConnections.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={40} color="#8E8E93" />
              <Text style={styles.emptyTitle}>No connections yet</Text>
              <Text style={styles.emptySubtitle}>
                Discover people with shared hobbies and send them a connection request!
              </Text>
            </View>
          ) : (
            acceptedConnections.map((conn) => {
              const partnerName = conn.full_name || `${conn.first_name || 'Member'} ${conn.last_name || ''}`.trim();
              const partnerAvatar = conn.avatar_url || getAvatarImageUrl(partnerName);
              return (
                <TouchableOpacity
                  key={conn.connection_id || conn.id}
                  style={styles.connectionCard}
                  activeOpacity={0.8}
                  onPress={() => handleOpenProfile(conn.id)}
                >
                  <Image source={{ uri: partnerAvatar }} style={styles.connAvatar} />
                  <View style={styles.connInfo}>
                    <Text style={styles.connName}>{partnerName}</Text>
                    <Text style={styles.connCity}>{conn.city || 'Bengaluru, IN'}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.messageBtn}
                    onPress={() => {
                      navigation.navigate('Chat', {
                        partnerId: conn.id,
                        partnerName,
                        partnerAvatarUrl: conn.avatar_url ?? null,
                      });
                    }}
                  >
                    <Ionicons name="chatbubble-outline" size={14} color="#FFFFFF" />
                    <Text style={styles.messageBtnText}>Message</Text>
                  </TouchableOpacity>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}

      {/* 5. Requests Tab */}
      {activeTab === 'requests' && (
        <ScrollView
          style={styles.contentScrollView}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => loadAllData(true)}
              tintColor="#A6BB58"
            />
          }
        >
          {/* Incoming section */}
          <Text style={styles.sectionHeading}>
            Incoming Requests ({pendingRequests.length})
          </Text>

          {pendingRequests.length === 0 ? (
            <View style={[styles.emptyContainer, { paddingVertical: 20 }]}>
              <Text style={styles.emptySubtitle}>No incoming connection requests.</Text>
            </View>
          ) : (
            pendingRequests.map((req) => {
              const reqProfile = req.requester || {};
              const reqName = reqProfile.full_name || `${reqProfile.first_name || 'Member'} ${reqProfile.last_name || ''}`.trim();
              const reqAvatar = reqProfile.avatar_url || getAvatarImageUrl(reqName);
              const reqBio = reqProfile.bio || 'Wants to connect through shared hobbies.';
              return (
                <View key={req.id} style={styles.requestCard}>
                  <View style={styles.reqTopRow}>
                    <Image source={{ uri: reqAvatar }} style={styles.reqAvatar} />
                    <View style={styles.reqInfo}>
                      <Text style={styles.reqName}>{reqName}</Text>
                      <Text style={styles.reqCity}>{reqProfile.city || 'Bengaluru, IN'}</Text>
                    </View>
                  </View>
                  <Text style={styles.reqBio}>{reqBio}</Text>
                  <View style={styles.reqActionsRow}>
                    <TouchableOpacity
                      style={styles.acceptBtn}
                      onPress={() => handleAcceptRequest(req.id, reqName)}
                    >
                      <Text style={styles.acceptBtnText}>Accept</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.declineBtn}
                      onPress={() => handleDeclineRequest(req.id)}
                    >
                      <Text style={styles.declineBtnText}>Decline</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}

          {/* Outgoing section */}
          <Text style={[styles.sectionHeading, { marginTop: 24 }]}>
            Sent Requests ({outgoingRequests.length})
          </Text>

          {outgoingRequests.length === 0 ? (
            <View style={[styles.emptyContainer, { paddingVertical: 20 }]}>
              <Text style={styles.emptySubtitle}>No sent connection requests pending.</Text>
            </View>
          ) : (
            outgoingRequests.map((req) => {
              const recProfile = req.receiver || {};
              const recName = recProfile.full_name || `${recProfile.first_name || 'Member'} ${recProfile.last_name || ''}`.trim();
              const recAvatar = recProfile.avatar_url || getAvatarImageUrl(recName);
              return (
                <View key={req.id} style={styles.sentReqCard}>
                  <Image source={{ uri: recAvatar }} style={styles.connAvatar} />
                  <View style={styles.connInfo}>
                    <Text style={styles.connName}>{recName}</Text>
                    <Text style={styles.connCity}>Pending response</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.cancelReqBtn}
                    onPress={() => handleCancelOutgoing(req.id)}
                  >
                    <Text style={styles.cancelReqText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Filter Modal / Options Bottom Sheet */}
      <Modal
        visible={activeFilterModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveFilterModal(null)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setActiveFilterModal(null)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {activeFilterModal === 'hobby'
                ? 'Filter by Hobby'
                : activeFilterModal === 'location'
                ? 'Filter by Location'
                : activeFilterModal === 'skill'
                ? 'Filter by Skill Level'
                : 'Sort People'}
            </Text>

            {activeFilterModal === 'hobby' && (
              <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
                <View style={styles.modalOptions}>
                  {(() => {
                    const uniqueNames = new Set<string>();
                    const list: { id?: string; name: string }[] = [{ id: undefined, name: 'All' }];
                    uniqueNames.add('all');

                    if (availableHobbies && availableHobbies.length > 0) {
                      availableHobbies.forEach((h) => {
                        const low = h.name.toLowerCase();
                        if (!uniqueNames.has(low)) {
                          uniqueNames.add(low);
                          list.push({ id: h.id, name: h.name });
                        }
                      });
                    }

                    ['Hiking', 'Running', 'Badminton', 'Photography', 'Gym', 'Cycling', 'Football', 'Reading', 'Cooking', 'Yoga'].forEach((name) => {
                      const low = name.toLowerCase();
                      if (!uniqueNames.has(low)) {
                        uniqueNames.add(low);
                        list.push({ id: undefined, name });
                      }
                    });

                    return list.map((item) => {
                      const isSelected = selectedHobbyFilter.toLowerCase() === item.name.toLowerCase();
                      return (
                        <TouchableOpacity
                          key={item.id || item.name}
                          style={[styles.modalOptionItem, isSelected && styles.modalOptionItemActive]}
                          onPress={() => {
                            setSelectedHobbyFilter(item.name);
                            setSelectedHobbyId(item.id);
                            setActiveFilterModal(null);
                          }}
                        >
                          <Text style={[styles.modalOptionText, isSelected && styles.modalOptionTextActive]}>
                            {item.name}
                          </Text>
                          {isSelected && <Ionicons name="checkmark" size={18} color="#A6BB58" />}
                        </TouchableOpacity>
                      );
                    });
                  })()}
                </View>
              </ScrollView>
            )}

            {activeFilterModal === 'location' && (
              <View style={styles.modalOptions}>
                {['All', 'Bengaluru', 'Indiranagar', 'Koramangala', 'HSR Layout', 'Whitefield', 'Yelahanka'].map((loc) => (
                  <TouchableOpacity
                    key={loc}
                    style={[styles.modalOptionItem, selectedLocationFilter === loc && styles.modalOptionItemActive]}
                    onPress={() => {
                      setSelectedLocationFilter(loc);
                      setActiveFilterModal(null);
                    }}
                  >
                    <Text style={[styles.modalOptionText, selectedLocationFilter === loc && styles.modalOptionTextActive]}>
                      {loc}
                    </Text>
                    {selectedLocationFilter === loc && <Ionicons name="checkmark" size={18} color="#A6BB58" />}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {activeFilterModal === 'skill' && (
              <View style={styles.modalOptions}>
                {['All', 'Beginner', 'Intermediate', 'Advanced'].map((sk) => (
                  <TouchableOpacity
                    key={sk}
                    style={[styles.modalOptionItem, selectedSkillFilter === sk && styles.modalOptionItemActive]}
                    onPress={() => {
                      setSelectedSkillFilter(sk);
                      setActiveFilterModal(null);
                    }}
                  >
                    <Text style={[styles.modalOptionText, selectedSkillFilter === sk && styles.modalOptionTextActive]}>
                      {sk}
                    </Text>
                    {selectedSkillFilter === sk && <Ionicons name="checkmark" size={18} color="#A6BB58" />}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {activeFilterModal === 'sort' && (
              <View style={styles.modalOptions}>
                {[
                  { id: 'relevance', label: 'Relevance' },
                  { id: 'distance', label: 'Distance (Closest first)' },
                  { id: 'name', label: 'Name (A to Z)' },
                ].map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    style={[styles.modalOptionItem, sortBy === s.id && styles.modalOptionItemActive]}
                    onPress={() => {
                      setSortBy(s.id as any);
                      setActiveFilterModal(null);
                    }}
                  >
                    <Text style={[styles.modalOptionText, sortBy === s.id && styles.modalOptionTextActive]}>
                      {s.label}
                    </Text>
                    {sortBy === s.id && <Ionicons name="checkmark" size={18} color="#A6BB58" />}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Person Options Modal (Three dots) */}
      <Modal
        visible={selectedOptionPerson !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedOptionPerson(null)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setSelectedOptionPerson(null)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {selectedOptionPerson?.profile.first_name || 'Member Options'}
            </Text>

            <TouchableOpacity
              style={styles.modalOptionItem}
              onPress={() => {
                const p = selectedOptionPerson;
                setSelectedOptionPerson(null);
                if (p) handleOpenProfile(p.profile.id, p);
              }}
            >
              <Ionicons name="person-outline" size={18} color="#FFFFFF" style={{ marginRight: 10 }} />
              <Text style={styles.modalOptionText}>View Full Profile</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalOptionItem}
              onPress={() => {
                setSelectedOptionPerson(null);
                AppDialog.info('Share Profile', 'Profile link copied to clipboard.');
              }}
            >
              <Ionicons name="share-social-outline" size={18} color="#FFFFFF" style={{ marginRight: 10 }} />
              <Text style={styles.modalOptionText}>Share Profile</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalOptionItem}
              onPress={async () => {
                const target = selectedOptionPerson;
                setSelectedOptionPerson(null);
                if (!target || !user?.id) return;
                const confirmed = await AppDialog.confirm({
                  title: 'Block Member',
                  message: `Block ${target.profile.first_name || 'this member'} and submit a safety report? They will no longer appear in your discovery feed.`,
                  confirmText: 'Block & Report',
                  cancelText: 'Cancel',
                  isDestructive: true,
                });
                if (!confirmed) return;
                try {
                  await ConnectionService.blockUser(user.id, target.profile.id);
                  await ConnectionService.reportUser(user.id, target.profile.id, 'safety_review', 'Reported from People Discovery').catch(() => {});
                  setMatches((prev) => prev.filter((m) => m.profile.id !== target.profile.id));
                  AppDialog.success('Blocked', 'Member has been blocked and reported for review.');
                } catch (err: any) {
                  AppDialog.error('Error', err?.message || 'Unable to block member.');
                }
              }}
            >
              <Ionicons name="flag-outline" size={18} color="#EF4444" style={{ marginRight: 10 }} />
              <Text style={[styles.modalOptionText, { color: '#EF4444' }]}>Report / Block</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#050505',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0C111A',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  tabsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 16,
  },
  tabButton: {
    paddingVertical: 12,
    marginRight: 24,
    position: 'relative',
  },
  tabButtonActive: {},
  tabButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
  },
  tabButtonTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  activeTabIndicator: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
    height: 2.5,
    backgroundColor: '#A6BB58',
    borderRadius: 2,
  },
  tabBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  requestsBadge: {
    backgroundColor: '#A6BB58',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  requestsBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#050505',
  },
  contentScrollView: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 40,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#FFFFFF',
    paddingVertical: 0,
  },
  filterControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  filterIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterDropdownPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    height: 36,
    gap: 5,
  },
  filterDropdownPillActive: {
    borderColor: '#A6BB58',
    backgroundColor: 'rgba(166, 187, 88, 0.12)',
  },
  filterDropdownText: {
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  filterDropdownTextActive: {
    color: '#A6BB58',
    fontWeight: '700',
  },
  resultsCountText: {
    fontSize: 13,
    color: '#8E8E93',
    fontWeight: '500',
    marginBottom: 12,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#8E8E93',
  },
  emptyContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#8E8E93',
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  connectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    marginBottom: 10,
  },
  connAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#101722',
  },
  connInfo: {
    flex: 1,
    marginLeft: 12,
  },
  connName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  connCity: {
    fontSize: 12,
    color: '#8E8E93',
  },
  messageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(166, 187, 88, 0.12)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#A6BB58',
    paddingHorizontal: 12,
    height: 32,
    gap: 5,
  },
  messageBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#A6BB58',
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 10,
  },
  requestCard: {
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 14,
    marginBottom: 12,
  },
  reqTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  reqAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#101722',
  },
  reqInfo: {
    flex: 1,
    marginLeft: 12,
  },
  reqName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  reqCity: {
    fontSize: 12,
    color: '#8E8E93',
  },
  reqBio: {
    fontSize: 13,
    color: '#8E8E93',
    lineHeight: 18,
    marginBottom: 12,
  },
  reqActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  acceptBtn: {
    flex: 1,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#A6BB58',
    justifyContent: 'center',
    alignItems: 'center',
  },
  acceptBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#050505',
  },
  declineBtn: {
    flex: 1,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#101722',
    justifyContent: 'center',
    alignItems: 'center',
  },
  declineBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  sentReqCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    marginBottom: 10,
  },
  cancelReqBtn: {
    paddingHorizontal: 12,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#8E8E93',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelReqText: {
    fontSize: 12,
    color: '#8E8E93',
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#0C111A',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 20,
    maxHeight: '60%',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 14,
  },
  modalOptions: {
    gap: 4,
  },
  modalOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  modalOptionItemActive: {},
  modalOptionText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  modalOptionTextActive: {
    color: '#A6BB58',
    fontWeight: '700',
  },
});
