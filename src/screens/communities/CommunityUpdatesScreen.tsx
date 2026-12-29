// src/screens/communities/CommunityUpdatesScreen.tsx
// FORAY — Dedicated Community Updates Feed (Apple-Inspired Premium UI)
// Displays real-time updates (announcements, upcoming activities, discussions)
// exclusively from communities the authenticated user has joined.

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ScrollView,
  Image,
  RefreshControl,
  ActivityIndicator,
  Platform,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme, FontFamily } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import { supabase } from '../../lib/supabase';
import { CommunityService } from '../../services/community.service';
import { ProfileService } from '../../services/profile.service';
import type { CommunityWithDetails } from '../../types/community';
import type { ActivityWithDetails } from '../../types/database';
import { getHobbyImageUrl } from '../../constants/images';

type UpdateFilterTab = 'all' | 'announcements' | 'activities' | 'discussions';

interface BaseUpdateItem {
  id: string;
  type: 'announcement' | 'activity' | 'discussion';
  communityId: string;
  communityName: string;
  communityAvatar: string | null;
  communityHobbyName?: string;
  title: string;
  contentSnippet?: string;
  createdAt: string;
  isPinned?: boolean;
}

interface AnnouncementUpdateItem extends BaseUpdateItem {
  type: 'announcement';
  authorName: string;
  authorAvatar: string | null;
  replyCount: number;
}

interface ActivityUpdateItem extends BaseUpdateItem {
  type: 'activity';
  scheduledAt: string;
  venueName?: string;
  participantsCount: number;
  maxParticipants?: number;
  rawActivity: ActivityWithDetails;
}

interface DiscussionUpdateItem extends BaseUpdateItem {
  type: 'discussion';
  authorName: string;
  authorAvatar: string | null;
  replyCount: number;
}

type CommunityUpdateItem = AnnouncementUpdateItem | ActivityUpdateItem | DiscussionUpdateItem;

function formatRelativeTime(isoString: string): string {
  try {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(isoString).toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return 'Recently';
  }
}

function formatActivityDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    const dateStr = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
    return `${dateStr} · ${timeStr}`;
  } catch {
    return 'Upcoming';
  }
}

export function CommunityUpdatesScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { colors, isDark } = useAppTheme();
  const { user } = useAuth();
  const userId = user?.id;

  // Orchid / Magenta feature identity matching Quick Access specification (#E67EF6 / #C026D3)
  const orchidPrimary = isDark ? '#D8AD63' : '#D8AD63';
  const tabScrollRef = React.useRef<ScrollView>(null);

  const [activeTab, setActiveTab] = useState<UpdateFilterTab>('all');
  const [joinedCommunities, setJoinedCommunities] = useState<CommunityWithDetails[]>([]);
  const [updates, setUpdates] = useState<CommunityUpdateItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Load real updates from user's joined communities
  const loadCommunityUpdates = useCallback(async () => {
    if (!userId) {
      setJoinedCommunities([]);
      setUpdates([]);
      setIsLoading(false);
      return;
    }

    try {
      setErrorMessage(null);

      // 1. Fetch communities user has actually joined
      const myComms = await CommunityService.getMyCommunities(userId);
      setJoinedCommunities(myComms || []);

      if (!myComms || myComms.length === 0) {
        setUpdates([]);
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      const communityIds = myComms.map((c) => c.id);
      const communityMap = new Map<string, CommunityWithDetails>(myComms.map((c) => [c.id, c]));

      // 2. Concurrently fetch real discussions, activities and reply counts
      const nowIso = new Date().toISOString();

      const [discussionsRes, activitiesRes] = await Promise.all([
        supabase
          .from('community_discussions')
          .select('id, community_id, author_id, type, title, content, is_pinned, created_at, updated_at')
          .in('community_id', communityIds)
          .order('created_at', { ascending: false })
          .limit(40),
        supabase
          .from('activities')
          .select(`
            *,
            hobby:hobbies(*),
            participants:activity_participants(*)
          `)
          .in('community_id', communityIds)
          .in('status', ['open', 'full'])
          .gt('end_at', nowIso)
          .order('scheduled_at', { ascending: true })
          .limit(30),
      ]);

      const rawDiscussions = discussionsRes.data || [];
      const rawActivities = activitiesRes.data || [];

      const profileMap = await ProfileService.getPublicProfilesMap([
        ...rawDiscussions.map((d: any) => d.author_id),
        ...rawActivities.map((a: any) => a.creator_id),
        ...rawActivities.flatMap((a: any) => (a.participants || []).map((p: any) => p.user_id)),
      ]);
      for (const act of rawActivities as any[]) {
        act.creator = profileMap[act.creator_id] || null;
        act.participants = (act.participants || []).map((p: any) => ({
          ...p,
          profile: profileMap[p.user_id] || null,
        }));
      }

      // 3. Count replies for discussions
      const discIds = rawDiscussions.map((d: any) => d.id);
      const replyCountsMap: Record<string, number> = {};
      if (discIds.length > 0) {
        const { data: replyRows } = await supabase
          .from('community_discussion_replies')
          .select('discussion_id')
          .in('discussion_id', discIds);
        for (const r of replyRows || []) {
          replyCountsMap[r.discussion_id] = (replyCountsMap[r.discussion_id] || 0) + 1;
        }
      }

      // 4. Map Discussions / Announcements to UpdateItems
      const discussionItems: CommunityUpdateItem[] = rawDiscussions.map((d: any) => {
        const comm = communityMap.get(d.community_id);
        const isAnnouncement = d.is_pinned || d.type === 'announcement';
        const authorProfile = profileMap[d.author_id] || null;
        const authorName = authorProfile?.first_name || authorProfile?.username || 'Community Member';
        const authorAvatar = authorProfile?.avatar_url || null;

        if (isAnnouncement) {
          return {
            id: `ann_${d.id}`,
            type: 'announcement',
            communityId: d.community_id,
            communityName: comm?.name || 'Community',
            communityAvatar: comm?.avatar_url || comm?.cover_url || null,
            communityHobbyName: comm?.hobby?.name,
            title: d.title,
            contentSnippet: d.content,
            createdAt: d.created_at,
            isPinned: Boolean(d.is_pinned),
            authorName,
            authorAvatar,
            replyCount: replyCountsMap[d.id] || 0,
          } as AnnouncementUpdateItem;
        }

        return {
          id: `disc_${d.id}`,
          type: 'discussion',
          communityId: d.community_id,
          communityName: comm?.name || 'Community',
          communityAvatar: comm?.avatar_url || comm?.cover_url || null,
          communityHobbyName: comm?.hobby?.name,
          title: d.title,
          contentSnippet: d.content,
          createdAt: d.created_at,
          isPinned: Boolean(d.is_pinned),
          authorName,
          authorAvatar,
          replyCount: replyCountsMap[d.id] || 0,
        } as DiscussionUpdateItem;
      });

      // 5. Map Activities to UpdateItems
      const activityItems: ActivityUpdateItem[] = rawActivities.map((act: any) => {
        const comm = communityMap.get(act.community_id);
        const acceptedCount = (act.participants || []).filter(
          (p: any) => p.status === 'accepted' || p.status === 'joined'
        ).length;

        return {
          id: `act_${act.id}`,
          type: 'activity',
          communityId: act.community_id,
          communityName: comm?.name || 'Community Activity',
          communityAvatar: comm?.avatar_url || comm?.cover_url || null,
          communityHobbyName: act.hobby?.name || comm?.hobby?.name,
          title: act.title,
          contentSnippet: act.description || undefined,
          createdAt: act.created_at || act.scheduled_at,
          scheduledAt: act.scheduled_at,
          venueName: act.venue_name || act.location_name || act.address || undefined,
          participantsCount: acceptedCount,
          maxParticipants: act.max_participants || undefined,
          rawActivity: act as ActivityWithDetails,
        };
      });

      // 6. Merge and sort updates:
      // Pinned items first, then descending by date
      const merged: CommunityUpdateItem[] = [...discussionItems, ...activityItems].sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        const timeA = new Date(a.createdAt).getTime();
        const timeB = new Date(b.createdAt).getTime();
        return timeB - timeA;
      });

      setUpdates(merged);
    } catch (err: any) {
      console.warn('[CommunityUpdatesScreen] Load error:', err?.message || err);
      setErrorMessage('Could not load updates from your communities. Please check your network and retry.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [userId]);

  useEffect(() => {
    loadCommunityUpdates();
  }, [loadCommunityUpdates]);

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadCommunityUpdates();
  }, [loadCommunityUpdates]);

  // Filter updates based on activeTab
  const filteredUpdates = useMemo(() => {
    if (activeTab === 'all') return updates;
    if (activeTab === 'announcements') return updates.filter((u) => u.type === 'announcement');
    if (activeTab === 'activities') return updates.filter((u) => u.type === 'activity');
    if (activeTab === 'discussions') return updates.filter((u) => u.type === 'discussion');
    return updates;
  }, [updates, activeTab]);

  // Tab counts
  const tabCounts = useMemo(() => {
    const annCount = updates.filter((u) => u.type === 'announcement').length;
    const actCount = updates.filter((u) => u.type === 'activity').length;
    const discCount = updates.filter((u) => u.type === 'discussion').length;
    return {
      all: updates.length,
      announcements: annCount,
      activities: actCount,
      discussions: discCount,
    };
  }, [updates]);

  // Navigation handlers
  const handleOpenCommunity = (communityId: string) => {
    navigation.navigate('CommunityDetail', { communityId });
  };

  const handleOpenItem = (item: CommunityUpdateItem) => {
    if (item.type === 'activity') {
      navigation.navigate('ActivityDetail', {
        activityId: item.rawActivity.id,
        activity: item.rawActivity,
      });
    } else {
      const discId = item.id.replace(/^(ann_|disc_)/, '');
      navigation.navigate('CommunityDiscussionDetail', {
        communityId: item.communityId,
        discussionId: discId,
      });
    }
  };

  // Rendering individual update card with Apple-inspired visual accents
  const renderUpdateCard = ({ item }: { item: CommunityUpdateItem }) => {
    const defaultCommunityImage = getHobbyImageUrl(item.communityHobbyName || 'community');
    const avatarUri = item.communityAvatar || defaultCommunityImage;

    // Unified Orchid / Magenta visual identity matching Quick Access specification (#E67EF6 / #C026D3)
    let accentColor = orchidPrimary;
    let badgeBg = isDark ? 'rgba(230, 126, 246, 0.16)' : '#FDF4FF';
    let badgeTextColor = orchidPrimary;
    let badgeIcon: keyof typeof Ionicons.glyphMap = 'megaphone-outline';
    let badgeText = 'Update';

    if (item.type === 'announcement') {
      badgeIcon = item.isPinned ? 'pin' : 'megaphone';
      badgeText = item.isPinned ? 'Pinned Announcement' : 'Announcement';
    } else if (item.type === 'activity') {
      badgeIcon = 'calendar';
      badgeText = 'Activity';
    } else if (item.type === 'discussion') {
      badgeIcon = 'chatbubbles';
      badgeText = 'Discussion';
    }

    return (
      <TouchableOpacity
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
        activeOpacity={0.78}
        onPress={() => handleOpenItem(item)}
      >
        {/* Subtle left category identity bar */}
        <View style={[styles.cardAccentBar, { backgroundColor: accentColor }]} />

        {/* Card Header: Originating Community */}
        <View style={styles.cardHeader}>
          <TouchableOpacity
            style={styles.communityChip}
            activeOpacity={0.7}
            onPress={() => handleOpenCommunity(item.communityId)}
          >
            <Image source={{ uri: avatarUri }} style={styles.communityAvatar} />
            <Text
              style={[styles.communityName, { color: isDark ? '#FFFFFF' : '#111827' }]}
              numberOfLines={1}
            >
              {item.communityName}
            </Text>
            <Ionicons
              name="chevron-forward"
              size={13}
              color={isDark ? '#6B7280' : '#9CA3AF'}
              style={{ marginLeft: 3 }}
            />
          </TouchableOpacity>

          {/* Category Badge */}
          <View style={[styles.typeBadge, { backgroundColor: badgeBg }]}>
            <Ionicons name={badgeIcon} size={11} color={badgeTextColor} style={{ marginRight: 4 }} />
            <Text style={[styles.typeBadgeText, { color: badgeTextColor }]}>{badgeText}</Text>
          </View>
        </View>

        {/* Content Body */}
        <View style={styles.cardBody}>
          <Text
            style={[styles.itemTitle, { color: isDark ? '#F9FAFB' : '#111827' }]}
            numberOfLines={2}
          >
            {item.title}
          </Text>

          {item.contentSnippet ? (
            <Text
              style={[styles.itemSnippet, { color: isDark ? '#9CA3AF' : '#4B5563' }]}
              numberOfLines={3}
            >
              {item.contentSnippet}
            </Text>
          ) : null}
        </View>

        {/* Card Meta Footer */}
        {item.type === 'activity' ? (
          <View
            style={[
              styles.activityMetaBox,
              {
                backgroundColor: isDark ? '#161B26' : '#F8FAFC',
                borderColor: isDark ? 'rgba(56, 189, 248, 0.15)' : '#E2E8F0',
              },
            ]}
          >
            <View style={styles.metaRow}>
              <Ionicons name="time" size={13} color="#38BDF8" style={{ marginRight: 6 }} />
              <Text style={[styles.metaText, { color: isDark ? '#E5E7EB' : '#1E293B' }]}>
                {formatActivityDate(item.scheduledAt)}
              </Text>
            </View>

            {item.venueName ? (
              <View style={[styles.metaRow, { marginTop: 4 }]}>
                <Ionicons
                  name="location-sharp"
                  size={13}
                  color={isDark ? '#9CA3AF' : '#64748B'}
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={[styles.metaText, { color: isDark ? '#9CA3AF' : '#64748B', flex: 1 }]}
                  numberOfLines={1}
                >
                  {item.venueName}
                </Text>
              </View>
            ) : null}

            <View style={[styles.metaRow, { marginTop: 6, justifyContent: 'space-between' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons
                  name="people"
                  size={13}
                  color={isDark ? '#9CA3AF' : '#64748B'}
                  style={{ marginRight: 6 }}
                />
                <Text style={[styles.metaText, { color: isDark ? '#9CA3AF' : '#64748B' }]}>
                  {item.participantsCount}
                  {item.maxParticipants ? ` / ${item.maxParticipants}` : ''} attending
                </Text>
              </View>

              <Text style={styles.viewDetailLink}>View Details →</Text>
            </View>
          </View>
        ) : (
          <View
            style={[
              styles.authorFooter,
              { borderTopColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.05)' },
            ]}
          >
            <View style={styles.authorRow}>
              {item.authorAvatar ? (
                <Image source={{ uri: item.authorAvatar }} style={styles.authorAvatar} />
              ) : (
                <View
                  style={[
                    styles.authorAvatarPlaceholder,
                    { backgroundColor: isDark ? '#262D3D' : '#E2E8F0' },
                  ]}
                >
                  <Text style={[styles.authorInitial, { color: isDark ? '#FFFFFF' : '#334155' }]}>
                    {item.authorName.charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}
              <Text
                style={[styles.authorName, { color: isDark ? '#9CA3AF' : '#64748B' }]}
                numberOfLines={1}
              >
                {item.authorName} · {formatRelativeTime(item.createdAt)}
              </Text>
            </View>

            {item.replyCount > 0 ? (
              <View
                style={[
                  styles.replyChip,
                  { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#F1F5F9' },
                ]}
              >
                <Ionicons
                  name="chatbubbles"
                  size={12}
                  color={isDark ? '#9CA3AF' : '#64748B'}
                  style={{ marginRight: 4 }}
                />
                <Text style={[styles.replyCountText, { color: isDark ? '#9CA3AF' : '#475569' }]}>
                  {item.replyCount} {item.replyCount === 1 ? 'reply' : 'replies'}
                </Text>
              </View>
            ) : null}
          </View>
        )}
      </TouchableOpacity>
    );
  };

  // Render Genuine Empty State
  const renderEmptyState = () => {
    if (isLoading) return null;

    if (joinedCommunities.length === 0) {
      return (
        <View style={styles.emptyContainer}>
          <View
            style={[
              styles.emptyIconCircle,
              { backgroundColor: isDark ? 'rgba(230, 126, 246, 0.15)' : '#FDF4FF' },
            ]}
          >
            <Ionicons name="people" size={38} color={orchidPrimary} />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
            No Joined Communities Yet
          </Text>
          <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
            Join clubs and communities around your campus or hobbies to see announcements, upcoming
            activities, and discussions right here.
          </Text>
          <TouchableOpacity
            style={[styles.emptyCtaButton, { backgroundColor: orchidPrimary }]}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('AllCommunities', { type: 'all' })}
          >
            <Ionicons name="compass" size={17} color="#FFFFFF" style={{ marginRight: 8 }} />
            <Text style={[styles.emptyCtaText, { color: '#FFFFFF' }]}>Explore Communities</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.emptyContainer}>
        <View
          style={[
            styles.emptyIconCircle,
            { backgroundColor: isDark ? 'rgba(230, 126, 246, 0.15)' : '#FDF4FF' },
          ]}
        >
          <Ionicons name="notifications-off-outline" size={38} color={orchidPrimary} />
        </View>
        <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
          No Updates Found
        </Text>
        <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
          {activeTab === 'all'
            ? 'None of your joined communities have posted recent updates yet. Check back soon!'
            : `No updates in "${activeTab}". Switch tabs to see other community activity.`}
        </Text>
        {activeTab !== 'all' ? (
          <TouchableOpacity
            style={[styles.emptySecondaryButton, { borderColor: isDark ? '#374151' : '#CBD5E1' }]}
            activeOpacity={0.8}
            onPress={() => setActiveTab('all')}
          >
            <Text style={[styles.emptySecondaryText, { color: isDark ? '#FFFFFF' : '#111827' }]}>
              Show All Updates
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.emptyCtaButton, { backgroundColor: orchidPrimary }]}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('AllCommunities', { type: 'all' })}
          >
            <Text style={styles.emptyCtaText}>Discover More Communities</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#050505' : '#FAF9F6' }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Premium Apple-Style Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + (Platform.OS === 'android' ? 8 : 4),
            borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
            backgroundColor: isDark ? '#050505' : '#FAF9F6',
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.backButton,
            { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)' },
          ]}
          activeOpacity={0.7}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="arrow-back" size={20} color={isDark ? '#FFFFFF' : '#111827'} />
        </TouchableOpacity>

        <View style={styles.headerTitleCol}>
          <Text style={[styles.headerTitle, { color: isDark ? '#FFFFFF' : '#111827' }]}>
            Community Updates
          </Text>
          <View
            style={[
              styles.joinedPillRow,
              {
                backgroundColor: isDark ? 'rgba(230, 126, 246, 0.14)' : '#FDF4FF',
                paddingHorizontal: 8,
                paddingVertical: 2,
                borderRadius: 10,
                alignSelf: 'flex-start',
                marginTop: 2,
              },
            ]}
          >
            <View style={[styles.pulseDot, { backgroundColor: orchidPrimary }]} />
            <Text
              style={[
                styles.headerSubtitle,
                { color: orchidPrimary, fontFamily: FontFamily.semiBold },
              ]}
            >
              {joinedCommunities.length === 1
                ? '1 joined community'
                : `${joinedCommunities.length} joined communities`}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[
            styles.refreshHeaderBtn,
            { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)' },
          ]}
          activeOpacity={0.7}
          onPress={onRefresh}
          disabled={isLoading || isRefreshing}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          {isRefreshing ? (
            <ActivityIndicator size="small" color={isDark ? '#FFFFFF' : '#111827'} />
          ) : (
            <Ionicons name="refresh" size={18} color={isDark ? '#9CA3AF' : '#475569'} />
          )}
        </TouchableOpacity>
      </View>

      {/* Refined Horizontally Scrollable Filter Chips Bar */}
      <View
        style={[
          styles.tabBarWrapper,
          { borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.05)' },
        ]}
      >
        <ScrollView
          ref={tabScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBarScroll}
          keyboardShouldPersistTaps="handled"
          bounces={true}
          alwaysBounceHorizontal={true}
          overScrollMode="always"
          decelerationRate="normal"
          scrollEventThrottle={16}
        >
          {(
            [
              { key: 'all', label: 'All', count: tabCounts.all },
              { key: 'announcements', label: 'Announcements', count: tabCounts.announcements },
              { key: 'activities', label: 'Activities', count: tabCounts.activities },
              { key: 'discussions', label: 'Discussions', count: tabCounts.discussions },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[
                  styles.tabItem,
                  isActive
                    ? [
                        styles.tabItemActive,
                        {
                          backgroundColor: orchidPrimary,
                          borderColor: 'transparent',
                        },
                      ]
                    : [
                        styles.tabItemInactive,
                        {
                          backgroundColor: isDark ? colors.elevated : '#F1F5F9',
                        },
                      ],
                ]}
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.tabLabel,
                    {
                      color: isActive
                        ? '#FFFFFF'
                        : isDark
                        ? '#A1A1AA'
                        : '#64748B',
                      fontFamily: isActive ? FontFamily.bold : FontFamily.medium,
                    },
                  ]}
                >
                  {tab.label}
                </Text>
                {tab.count > 0 ? (
                  <View
                    style={[
                      styles.tabCountBadge,
                      {
                        backgroundColor: isActive
                          ? isDark
                            ? 'rgba(255, 255, 255, 0.25)'
                            : 'rgba(255, 255, 255, 0.28)'
                          : isDark
                          ? 'rgba(255, 255, 255, 0.08)'
                          : 'rgba(0, 0, 0, 0.08)',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabCountText,
                        {
                          color: isActive
                            ? '#FFFFFF'
                            : isDark
                            ? '#A1A1AA'
                            : '#64748B',
                        },
                      ]}
                    >
                      {tab.count}
                    </Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Content Feed */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={orchidPrimary} />
          <Text style={[styles.loadingText, { color: isDark ? '#A1A1AA' : '#73737A' }]}>
            Loading updates from your communities…
          </Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={44} color="#EF4444" />
          <Text style={[styles.errorTitle, { color: isDark ? '#FFFFFF' : '#111827' }]}>
            Unable to Load Updates
          </Text>
          <Text style={[styles.errorSubtitle, { color: isDark ? '#9CA3AF' : '#64748B' }]}>
            {errorMessage}
          </Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadCommunityUpdates} activeOpacity={0.8}>
            <Ionicons name="refresh" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filteredUpdates}
          keyExtractor={(item) => item.id}
          renderItem={renderUpdateCard}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + 48 },
            filteredUpdates.length === 0 && { flex: 1 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={onRefresh}
              tintColor={isDark ? '#FFFFFF' : '#111827'}
              colors={['#A855F7']}
            />
          }
          ListEmptyComponent={renderEmptyState}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  headerTitleCol: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 21,
    fontFamily: FontFamily.bold,
    letterSpacing: -0.4,
  },
  joinedPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: 6,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981', // Mint indicator
  },
  headerSubtitle: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
  },
  refreshHeaderBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBarWrapper: {
    borderBottomWidth: 1,
  },
  tabBarScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 24,
    paddingVertical: 10,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    flexShrink: 0,
    marginRight: 8,
  },
  tabItemInactive: {
    borderWidth: 0,
  },
  tabItemActive: {
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 2,
  },
  tabLabel: {
    fontSize: 12.5,
  },
  tabCountBadge: {
    marginLeft: 6,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 10,
  },
  tabCountText: {
    fontSize: 10.5,
    fontFamily: FontFamily.bold,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 13,
  },
  card: {
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardAccentBar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 3.5,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  communityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '65%',
  },
  communityAvatar: {
    width: 24,
    height: 24,
    borderRadius: 7,
    marginRight: 8,
    backgroundColor: 'rgba(128, 128, 128, 0.2)',
  },
  communityName: {
    fontSize: 13.5,
    fontFamily: FontFamily.bold,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8.5,
    paddingVertical: 3.5,
    borderRadius: 12,
  },
  typeBadgeText: {
    fontSize: 11,
    fontFamily: FontFamily.bold,
    letterSpacing: 0.2,
  },
  cardBody: {
    marginBottom: 10,
  },
  itemTitle: {
    fontSize: 16.5,
    fontFamily: FontFamily.bold,
    lineHeight: 22,
    marginBottom: 5,
  },
  itemSnippet: {
    fontSize: 13.5,
    fontFamily: FontFamily.regular,
    lineHeight: 19.5,
  },
  activityMetaBox: {
    borderRadius: 14,
    padding: 12,
    marginTop: 4,
    borderWidth: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    fontSize: 12.5,
    fontFamily: FontFamily.medium,
  },
  viewDetailLink: {
    fontSize: 12.5,
    fontFamily: FontFamily.bold,
    color: '#38BDF8',
  },
  authorFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  authorAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    marginRight: 8,
    backgroundColor: 'rgba(128, 128, 128, 0.2)',
  },
  authorAvatarPlaceholder: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  authorInitial: {
    fontSize: 11,
    fontFamily: FontFamily.bold,
  },
  authorName: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
  },
  replyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginLeft: 10,
  },
  replyCountText: {
    fontSize: 11.5,
    fontFamily: FontFamily.bold,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: FontFamily.medium,
    marginTop: 12,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  errorTitle: {
    fontSize: 18,
    fontFamily: FontFamily.bold,
    marginTop: 12,
    marginBottom: 6,
  },
  errorSubtitle: {
    fontSize: 13,
    fontFamily: FontFamily.regular,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#A855F7',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 22,
  },
  retryButtonText: {
    fontSize: 14,
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingVertical: 60,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: FontFamily.bold,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptyDesc: {
    fontSize: 13.5,
    fontFamily: FontFamily.regular,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  emptyCtaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D4F63D', // Apple Lime
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  emptyCtaText: {
    fontSize: 14.5,
    fontFamily: FontFamily.bold,
    color: '#0B0E14',
  },
  emptySecondaryButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  emptySecondaryText: {
    fontSize: 13.5,
    fontFamily: FontFamily.semiBold,
  },
});
