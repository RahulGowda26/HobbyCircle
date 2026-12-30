import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  TextInput,
  Platform,
  ScrollView,
  Alert,
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing } from '../../theme';
import { GlassSurface, useGlassTokens } from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import { ConnectionService } from '../../services/connection.service';
import { ChatService } from '../../services/chat.service';
import { ActivityService } from '../../services/activity.service';
import { CommunityService } from '../../services/community.service';
import { SyncService } from '../../services/sync.service';
import { AppCacheService } from '../../services/cache.service';
import { supabase } from '../../lib/supabase';
import { getAvatarImageUrl } from '../../constants/images';
import { getCanonicalAvatarUrl } from '../../utils/avatar';
import { getBottomScrollPadding } from '../../components/navigation/GlassmorphicTabBar';
import { NewChatModal } from './components/NewChatModal';
import { NewGroupModal } from './components/NewGroupModal';
import {
  ChatActionSheetModal,
  ChatEmptyState,
  ChatFilterKey,
  ChatSkeletonList,
  ConversationRow,
  FloatingChatFab,
} from './components/ChatSharedComponents';
import type { AppStackParamList } from '../../types/navigation';

export interface ChatPreview {
  connectionId: string;
  partnerId: string;
  partnerName: string;
  partnerAvatarUrl: string | null;
  sharedHobby: string;
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
}

export interface CommunityChatPreview {
  communityId: string;
  communityName: string;
  avatarUrl: string | null;
  hobbyName: string;
  hobbyIcon: string;
  memberCount: number;
  lastMessage: string | null;
  lastMessageAt: string | null;
}

export interface ActivityChatPreview {
  activityId: string;
  activityTitle: string;
  hobbyName: string;
  hobbyIcon: string;
  locationName: string;
  participantCount: number;
  scheduledAt: string;
  lastMessage: string | null;
  lastMessageAt: string | null;
}

export type UnifiedChatItem =
  | { type: 'direct'; id: string; data: ChatPreview; lastMessageAt: string | null }
  | { type: 'community'; id: string; data: CommunityChatPreview; lastMessageAt: string | null }
  | { type: 'activity'; id: string; data: ActivityChatPreview; lastMessageAt: string | null };

function resolvePersistedMessagePreview(msg: {
  content?: string | null;
  media_path?: string | null;
  media_paths?: unknown;
}): string | null {
  if (typeof msg.content === 'string' && msg.content.trim().length > 0) {
    return msg.content;
  }
  if (msg.media_path || (Array.isArray(msg.media_paths) && msg.media_paths.length > 0)) {
    return '📷 Media';
  }
  return null;
}

function hasStartedConversation(item: {
  lastMessage?: string | null;
  lastMessageAt?: string | null;
}): boolean {
  return Boolean(item.lastMessage && item.lastMessage.trim().length > 0 && item.lastMessageAt);
}

function formatChatTime(isoString: string | null): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) {
    return date.toLocaleDateString([], { weekday: 'short' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatMessagePreview(content: string | null): string {
  if (!content) return 'Say hello';
  if (content.startsWith('[MEDIA_COLLAGE]:')) {
    try {
      const data = JSON.parse(content.slice('[MEDIA_COLLAGE]:'.length));
      if (data?.attachments) {
        const count = data.attachments.length;
        const hasVideo = data.attachments.some((a: any) => a.type === 'video' || a.kind === 'video');
        return hasVideo ? `${count} media item${count > 1 ? 's' : ''}` : `${count} photo${count > 1 ? 's' : ''}`;
      }
    } catch {}
    return 'Photos';
  }
  if (content.startsWith('[VOICE_CARD]:') || content.includes('VOICE_CARD')) {
    try {
      const jsonMatch = content.match(/\{.*\}/);
      if (jsonMatch) {
        const data = JSON.parse(jsonMatch[0]);
        if (typeof data.duration === 'number' && data.duration > 0) {
          const mins = Math.floor(data.duration / 60);
          const secs = Math.floor(data.duration % 60);
          return `Voice message (${mins}:${secs < 10 ? '0' : ''}${secs})`;
        }
      }
    } catch {}
    return 'Voice message';
  }
  if (content.startsWith('[VIDEO_CARD]:') || content.includes('VIDEO_CARD')) return 'Video';
  if (content.startsWith('[IMAGE_CARD]:') || content.includes('IMAGE_CARD') || content.includes('MEDIA_COLLAGE')) return 'Photo';
  if (content.startsWith('[ACTIVITY_CARD]:')) return 'Shared an activity';
  if (content.startsWith('[VENUE_CARD]:')) return 'Shared a venue';
  if (content.startsWith('[COMMUNITY_CARD]:')) return 'Shared a community';
  if (content.startsWith('[PROFILE_CARD]:')) return 'Shared a contact';
  if (content.startsWith('[POLL_CARD]:')) return 'Shared a poll';
  if (content.startsWith('[LOCATION_CARD]:')) return 'Shared a location';
  if (content.startsWith('[DOCUMENT_CARD]:')) return 'Shared a document';
  if (content.startsWith('[REPLY:')) {
    const afterNewline = content.split('\n').slice(1).join(' ').trim();
    return afterNewline || 'Replied to a message';
  }
  return content;
}

const FILTER_TABS: { key: ChatFilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'people', label: 'People' },
  { key: 'groups', label: 'Groups' },
  { key: 'activities', label: 'Activities' },
];

export const ChatListScreen = React.memo(function ChatListScreen() {
  const glass = useGlassTokens();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const [chats, setChats] = useState<ChatPreview[]>([]);
  const [activityChats, setActivityChats] = useState<ActivityChatPreview[]>([]);
  const [communityChats, setCommunityChats] = useState<CommunityChatPreview[]>([]);
  const [activeFilter, setActiveFilter] = useState<ChatFilterKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [mutedIds, setMutedIds] = useState<string[]>([]);
  const [archivedIds, setArchivedIds] = useState<string[]>([]);
  const [showArchived, setShowArchived] = useState(false);

  const [isActionSheetVisible, setIsActionSheetVisible] = useState(false);
  const [isNewChatModalVisible, setIsNewChatModalVisible] = useState(false);
  const [isNewGroupModalVisible, setIsNewGroupModalVisible] = useState(false);

  // Load local pin/mute/archive preferences
  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    (async () => {
      try {
        const [rawPinned, rawMuted, rawArchived] = await Promise.all([
          AsyncStorage.getItem(`@foray:chat_pinned:${user.id}`),
          AsyncStorage.getItem(`@foray:chat_muted_map:${user.id}`),
          AsyncStorage.getItem(`@foray:chat_archived:${user.id}`),
        ]);
        if (!active) return;
        if (rawPinned) setPinnedIds(JSON.parse(rawPinned));
        if (rawMuted) setMutedIds(JSON.parse(rawMuted));
        if (rawArchived) setArchivedIds(JSON.parse(rawArchived));
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, [user?.id]);

  const togglePin = useCallback(
    async (threadId: string) => {
      if (!user?.id) return;
      setPinnedIds((prev) => {
        const next = prev.includes(threadId) ? prev.filter((id) => id !== threadId) : [threadId, ...prev];
        AsyncStorage.setItem(`@foray:chat_pinned:${user.id}`, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [user?.id]
  );

  const toggleMute = useCallback(
    async (threadId: string) => {
      if (!user?.id) return;
      setMutedIds((prev) => {
        const next = prev.includes(threadId) ? prev.filter((id) => id !== threadId) : [...prev, threadId];
        AsyncStorage.setItem(`@foray:chat_muted_map:${user.id}`, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [user?.id]
  );

  const toggleArchive = useCallback(
    async (threadId: string) => {
      if (!user?.id) return;
      setArchivedIds((prev) => {
        const next = prev.includes(threadId) ? prev.filter((id) => id !== threadId) : [...prev, threadId];
        AsyncStorage.setItem(`@foray:chat_archived:${user.id}`, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [user?.id]
  );

  const loadChats = useCallback(
    async (silent = false) => {
      if (!user?.id) return;
      if (!silent) {
        const cached = await AppCacheService.get<{
          chats: ChatPreview[];
          activityChats: ActivityChatPreview[];
          communityChats: CommunityChatPreview[];
        }>(`chats:${user.id}`);
        if (cached) {
          setChats((cached.chats || []).filter(hasStartedConversation));
          setActivityChats((cached.activityChats || []).filter(hasStartedConversation));
          setCommunityChats((cached.communityChats || []).filter(hasStartedConversation));
          setIsLoading(false);
        } else {
          setIsLoading(true);
        }
      }

      try {
        const [directPreviews, myActivities, myComms] = await Promise.all([
          // 1. Direct Messages
          (async (): Promise<ChatPreview[]> => {
            const [connections, blockedIds] = await Promise.all([
              ConnectionService.getAcceptedConnections(user.id),
              ConnectionService.getBlockedUserIds(user.id),
            ]);

            // ConnectionService.getAcceptedConnections returns flattened partner profiles with `connection_id` and partner `id`
            const normalizedConns = connections
              .map((c: any) => {
                const connectionId = c.connection_id || (c.partner_id ? c.id : null);
                const partnerId = c.partner_id || c.id;
                const partner = c.partner || c;
                return { connectionId, partnerId, partner };
              })
              .filter((c) => Boolean(c.connectionId && c.partnerId && !blockedIds.has(c.partnerId)));

            if (normalizedConns.length === 0) return [];

            const connIds = normalizedConns.map((c) => c.connectionId);
            const [lastMsgsResult, unreadResult] = await Promise.all([
              supabase
                .from('messages')
                .select('connection_id, content, created_at, media_path, media_paths')
                .in('connection_id', connIds)
                .order('created_at', { ascending: false })
                .limit(Math.max(connIds.length * 4, 120)),
              supabase
                .from('messages')
                .select('connection_id')
                .in('connection_id', connIds)
                .eq('receiver_id', user.id)
                .is('read_at', null)
                .limit(250),
            ]);

            const lastMsgMap: Record<string, { content: string; created_at: string }> = {};
            for (const msg of lastMsgsResult.data || []) {
              if (!lastMsgMap[msg.connection_id]) {
                const previewContent = resolvePersistedMessagePreview(msg);
                if (previewContent && msg.created_at) {
                  lastMsgMap[msg.connection_id] = { content: previewContent, created_at: msg.created_at };
                }
              }
            }

            const unreadMap: Record<string, number> = {};
            for (const u of unreadResult.data || []) {
              unreadMap[u.connection_id] = (unreadMap[u.connection_id] || 0) + 1;
            }

            // Only include 1:1 conversations that have at least one persisted message
            const previews: ChatPreview[] = normalizedConns
              .filter((conn) => Boolean(lastMsgMap[conn.connectionId]))
              .map((conn) => {
                const partner = conn.partner || {};
                const lastMsg = lastMsgMap[conn.connectionId];
                return {
                  connectionId: conn.connectionId,
                  partnerId: conn.partnerId,
                  partnerName: `${partner.first_name || 'User'} ${partner.last_name || ''}`.trim(),
                  partnerAvatarUrl: getCanonicalAvatarUrl(partner),
                  sharedHobby: 'Direct message',
                  lastMessage: lastMsg.content,
                  lastMessageAt: lastMsg.created_at,
                  unreadCount: unreadMap[conn.connectionId] || 0,
                };
              });

            previews.sort((a, b) => {
              const tA = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
              const tB = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
              return tB - tA;
            });

            return previews;
          })(),

          // 2. Activity Group Chats
          (async (): Promise<ActivityChatPreview[]> => {
            const activities = await ActivityService.getMyActivities(user.id);
            if (activities.length === 0) return [];

            const actIds = activities.map((a) => a.id);
            const [{ data: actMsgs }, { data: partRows }] = await Promise.all([
              supabase
                .from('activity_messages')
                .select('activity_id, content, created_at, media_path, media_paths')
                .in('activity_id', actIds)
                .order('created_at', { ascending: false }),
              supabase
                .from('activity_participants')
                .select('activity_id')
                .in('activity_id', actIds)
                .eq('status', 'joined'),
            ]);

            const lastMsgByAct: Record<string, { content: string; created_at: string }> = {};
            for (const m of actMsgs || []) {
              if (!lastMsgByAct[m.activity_id]) {
                const previewContent = resolvePersistedMessagePreview(m);
                if (previewContent && m.created_at) {
                  lastMsgByAct[m.activity_id] = { content: previewContent, created_at: m.created_at };
                }
              }
            }

            const countByAct: Record<string, number> = {};
            for (const p of partRows || []) {
              countByAct[p.activity_id] = (countByAct[p.activity_id] || 0) + 1;
            }

            // Only include activity group chats that have at least one persisted message
            return activities
              .filter((act) => Boolean(lastMsgByAct[act.id]))
              .map((act) => ({
                activityId: act.id,
                activityTitle: act.title,
                hobbyName: act.hobby?.name || 'Activity',
                hobbyIcon: (act.hobby as any)?.icon || '',
                locationName: act.location_name || 'Location',
                participantCount: countByAct[act.id] || 1,
                scheduledAt: act.scheduled_at,
                lastMessage: lastMsgByAct[act.id].content,
                lastMessageAt: lastMsgByAct[act.id].created_at,
              }));
          })(),

          // 3. Community Group Chats (fixed column: sender_id)
          (async (): Promise<CommunityChatPreview[]> => {
            try {
              const commData = await CommunityService.getMyCommunities(user.id);
              const commIds = commData.map((c) => c.id);
              if (commIds.length === 0) return [];

              const { data: userSentMsgs } = await supabase
                .from('community_messages')
                .select('community_id')
                .in('community_id', commIds)
                .eq('sender_id', user.id);

              const userTextedCommIds = new Set((userSentMsgs || []).map((m: any) => m.community_id));
              const activeComms = commData.filter((c) => userTextedCommIds.has(c.id));
              if (activeComms.length === 0) return [];

              const activeCommIds = activeComms.map((c) => c.id);
              const { data: commMsgs } = await supabase
                .from('community_messages')
                .select('community_id, content, created_at')
                .in('community_id', activeCommIds)
                .order('created_at', { ascending: false });

              const lastMsgByComm: Record<string, { content: string; created_at: string }> = {};
              for (const m of commMsgs || []) {
                if (!lastMsgByComm[m.community_id]) {
                  const previewContent = resolvePersistedMessagePreview(m);
                  if (previewContent && m.created_at) {
                    lastMsgByComm[m.community_id] = { content: previewContent, created_at: m.created_at };
                  }
                }
              }

              return activeComms
                .filter((c) => Boolean(lastMsgByComm[c.id]))
                .map((c) => ({
                  communityId: c.id,
                  communityName: c.name,
                  avatarUrl: c.avatar_url,
                  hobbyName: c.hobby?.name || 'Community',
                  hobbyIcon: '',
                  memberCount: c.member_count || 1,
                  lastMessage: lastMsgByComm[c.id].content,
                  lastMessageAt: lastMsgByComm[c.id].created_at,
                }));
            } catch (commErr) {
              console.warn('[ChatListScreen] getMyCommunities error:', commErr);
              return [];
            }
          })(),
        ]);

        setChats(directPreviews);
        setActivityChats(myActivities);
        setCommunityChats(myComms);

        AppCacheService.set(
          `chats:${user.id}`,
          {
            chats: directPreviews,
            activityChats: myActivities,
            communityChats: myComms,
          },
          AppCacheService.TTL.CHAT
        );
      } catch (err) {
        console.warn('[ChatListScreen] error:', err);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [user?.id]
  );

  useEffect(() => {
    loadChats();
  }, [loadChats]);

  useEffect(() => {
    if (!user?.id) return;

    const unsubNewMsg = ChatService.addNewMessageListener((newMsg) => {
      setChats((prevChats) => {
        const existingIdx = prevChats.findIndex((c) => c.connectionId === newMsg.connection_id);
        if (existingIdx >= 0) {
          const target = prevChats[existingIdx];
          const isIncoming = newMsg.receiver_id === user.id;
          const updatedChat: ChatPreview = {
            ...target,
            lastMessage: newMsg.content,
            lastMessageAt: newMsg.created_at,
            unreadCount: isIncoming ? target.unreadCount + 1 : target.unreadCount,
          };
          const next = [...prevChats];
          next.splice(existingIdx, 1);
          next.unshift(updatedChat);
          return next;
        }
        loadChats(true);
        return prevChats;
      });
    });

    const unsubRead = ChatService.addMessageReadListener((connId) => {
      setChats((prevChats) =>
        prevChats.map((c) => (c.connectionId === connId ? { ...c, unreadCount: 0 } : c))
      );
    });

    const unsubFocus = navigation.addListener('focus', () => {
      loadChats(true);
    });

    const unsubConnections = SyncService.subscribe('connections_changed', () => loadChats(true));
    const unsubNotifications = SyncService.subscribe('notifications_changed', () => loadChats(true));
    const unsubCommunities = SyncService.subscribe('communities_changed', () => loadChats(true));
    const unsubActivities = SyncService.subscribe('activities_changed', () => loadChats(true));

    return () => {
      unsubNewMsg();
      unsubRead();
      unsubFocus();
      unsubConnections();
      unsubNotifications();
      unsubCommunities();
      unsubActivities();
    };
  }, [user?.id, loadChats, navigation]);

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadChats(false);
  }, [loadChats]);

  const handleChatPress = useCallback(
    (chat: ChatPreview) => {
      navigation.navigate('Chat', {
        connectionId: chat.connectionId,
        partnerId: chat.partnerId,
        partnerName: chat.partnerName,
        partnerAvatarUrl: chat.partnerAvatarUrl,
      });
    },
    [navigation]
  );

  const handleCommunityChatPress = useCallback(
    (comm: CommunityChatPreview) => {
      navigation.navigate('CommunityChat', {
        communityId: comm.communityId,
        communityName: comm.communityName,
        communityAvatarUrl: comm.avatarUrl || undefined,
      });
    },
    [navigation]
  );

  const handleActivityChatPress = useCallback(
    (act: ActivityChatPreview) => {
      navigation.navigate('Chat', {
        isActivityChat: true,
        activityId: act.activityId,
        activityTitle: act.activityTitle,
        partnerName: act.activityTitle,
        sharedHobby: act.hobbyName,
        participantCount: act.participantCount,
      });
    },
    [navigation]
  );

  const handleLongPressThread = useCallback(
    (threadId: string, label: string) => {
      const isPinned = pinnedIds.includes(threadId);
      const isMuted = mutedIds.includes(threadId);
      const isArchived = archivedIds.includes(threadId);

      Alert.alert(label, 'Manage conversation', [
        { text: isPinned ? 'Unpin' : 'Pin to Top', onPress: () => togglePin(threadId) },
        { text: isMuted ? 'Unmute' : 'Mute Notifications', onPress: () => toggleMute(threadId) },
        { text: isArchived ? 'Unarchive' : 'Archive', onPress: () => toggleArchive(threadId) },
        { text: 'Cancel', style: 'cancel' },
      ]);
    },
    [archivedIds, mutedIds, pinnedIds, toggleArchive, toggleMute, togglePin]
  );

  const allUnifiedItems = useMemo<UnifiedChatItem[]>(() => {
    const items: UnifiedChatItem[] = [
      ...chats.filter(hasStartedConversation).map((c) => ({
        type: 'direct' as const,
        id: `dm:${c.connectionId}`,
        data: c,
        lastMessageAt: c.lastMessageAt,
      })),
      ...communityChats.filter(hasStartedConversation).map((c) => ({
        type: 'community' as const,
        id: `comm:${c.communityId}`,
        data: c,
        lastMessageAt: c.lastMessageAt,
      })),
      ...activityChats.filter(hasStartedConversation).map((a) => ({
        type: 'activity' as const,
        id: `act:${a.activityId}`,
        data: a,
        lastMessageAt: a.lastMessageAt,
      })),
    ];

    // Pinned first, then most recently active
    items.sort((a, b) => {
      const aPinned = pinnedIds.includes(a.id);
      const bPinned = pinnedIds.includes(b.id);
      if (aPinned && !bPinned) return -1;
      if (!aPinned && bPinned) return 1;
      const tA = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
      const tB = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
      return tB - tA;
    });

    return items;
  }, [activityChats, chats, communityChats, pinnedIds]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return allUnifiedItems.filter((item) => {
      const isArchived = archivedIds.includes(item.id);
      if (showArchived !== isArchived) return false;

      if (activeFilter === 'unread') {
        if (item.type !== 'direct' || item.data.unreadCount <= 0) return false;
      } else if (activeFilter === 'people') {
        if (item.type !== 'direct') return false;
      } else if (activeFilter === 'groups') {
        if (item.type !== 'community') return false;
      } else if (activeFilter === 'activities') {
        if (item.type !== 'activity') return false;
      }

      if (!q) return true;

      if (item.type === 'direct') {
        return (
          item.data.partnerName.toLowerCase().includes(q) ||
          (item.data.lastMessage || '').toLowerCase().includes(q)
        );
      }
      if (item.type === 'community') {
        return (
          item.data.communityName.toLowerCase().includes(q) ||
          item.data.hobbyName.toLowerCase().includes(q) ||
          (item.data.lastMessage || '').toLowerCase().includes(q)
        );
      }
      return (
        item.data.activityTitle.toLowerCase().includes(q) ||
        item.data.hobbyName.toLowerCase().includes(q) ||
        item.data.locationName.toLowerCase().includes(q) ||
        (item.data.lastMessage || '').toLowerCase().includes(q)
      );
    });
  }, [activeFilter, allUnifiedItems, archivedIds, searchQuery, showArchived]);

  const unreadCountTotal = useMemo(
    () => chats.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
    [chats]
  );

  const renderItem = useCallback(
    ({ item }: { item: UnifiedChatItem }) => {
      const isPinned = pinnedIds.includes(item.id);
      const isMuted = mutedIds.includes(item.id);

      if (item.type === 'direct') {
        const chat = item.data;
        return (
          <ConversationRow
            title={chat.partnerName}
            preview={formatMessagePreview(chat.lastMessage)}
            timestamp={formatChatTime(chat.lastMessageAt)}
            avatarUrl={getCanonicalAvatarUrl({
              avatar_url: chat.partnerAvatarUrl,
              first_name: chat.partnerName,
              id: chat.partnerId,
            })}
            unreadCount={chat.unreadCount}
            isPinned={isPinned}
            isMuted={isMuted}
            onPress={() => handleChatPress(chat)}
            onLongPress={() => handleLongPressThread(item.id, chat.partnerName)}
            accessibilityLabel={`Conversation with ${chat.partnerName}`}
          />
        );
      }

      if (item.type === 'community') {
        const comm = item.data;
        const previewText = comm.lastMessage
          ? formatMessagePreview(comm.lastMessage)
          : `${comm.memberCount} members · ${comm.hobbyName}`;
        return (
          <ConversationRow
            title={comm.communityName}
            preview={previewText}
            timestamp={formatChatTime(comm.lastMessageAt)}
            avatarUrl={comm.avatarUrl}
            fallbackIcon="people"
            badgeLabel="Group"
            isPinned={isPinned}
            isMuted={isMuted}
            onPress={() => handleCommunityChatPress(comm)}
            onLongPress={() => handleLongPressThread(item.id, comm.communityName)}
            accessibilityLabel={`Group chat ${comm.communityName}`}
          />
        );
      }

      const act = item.data;
      const previewText = act.lastMessage
        ? formatMessagePreview(act.lastMessage)
        : `${act.participantCount} going · ${act.locationName}`;
      return (
        <ConversationRow
          title={act.activityTitle}
          preview={previewText}
          timestamp={formatChatTime(act.lastMessageAt)}
          fallbackIcon="calendar-outline"
          fallbackEmoji={act.hobbyIcon || null}
          badgeLabel="Activity"
          isPinned={isPinned}
          isMuted={isMuted}
          onPress={() => handleActivityChatPress(act)}
          onLongPress={() => handleLongPressThread(item.id, act.activityTitle)}
          accessibilityLabel={`Activity chat ${act.activityTitle}`}
        />
      );
    },
    [
      handleActivityChatPress,
      handleChatPress,
      handleCommunityChatPress,
      handleLongPressThread,
      mutedIds,
      pinnedIds,
    ]
  );

  const emptyStateProps = useMemo(() => {
    if (searchQuery.trim()) {
      return {
        icon: 'search-outline' as const,
        title: 'No matching conversations',
        subtitle: `No conversations or messages matched "${searchQuery.trim()}".`,
      };
    }
    if (showArchived) {
      return {
        icon: 'archive-outline' as const,
        title: 'No archived conversations',
        subtitle: 'Long-press any conversation to archive it cleanly out of your inbox.',
        actionLabel: 'Back to Inbox',
        onAction: () => setShowArchived(false),
      };
    }
    if (activeFilter === 'unread') {
      return {
        icon: 'checkmark-done-outline' as const,
        title: 'All caught up',
        subtitle: 'You have no unread messages right now.',
      };
    }
    if (activeFilter === 'people') {
      return {
        icon: 'person-outline' as const,
        title: 'No direct conversations yet',
        subtitle: 'Start a one-to-one conversation with someone you connected with.',
        actionLabel: 'New Message',
        onAction: () => setIsNewChatModalVisible(true),
      };
    }
    if (activeFilter === 'groups') {
      return {
        icon: 'people-outline' as const,
        title: 'No group chats yet',
        subtitle: 'Join a community or create a group session to chat together.',
        actionLabel: 'New Group',
        onAction: () => setIsNewGroupModalVisible(true),
      };
    }
    if (activeFilter === 'activities') {
      return {
        icon: 'calendar-outline' as const,
        title: 'No activity chats yet',
        subtitle: 'Join or host an activity to coordinate plans with participants.',
        actionLabel: 'New Group',
        onAction: () => setIsNewGroupModalVisible(true),
      };
    }
    return {
      icon: 'chatbubble-ellipses-outline' as const,
      title: 'No conversations yet',
      subtitle: 'Connect with people through activities and communities, and start a conversation.',
      actionLabel: 'Start a Conversation',
      onAction: () => setIsActionSheetVisible(true),
    };
  }, [activeFilter, searchQuery, showArchived]);

  const { width: viewportWidth } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && viewportWidth >= 960;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: glass.canvasBg }]} edges={['top']}>
      <View style={[styles.innerWrap, isDesktopWeb && styles.desktopInnerWrap]}>
      {/* Minimal Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.headerEyebrow, { color: glass.textMuted }]}>FORAY</Text>
          <Text style={[styles.headerTitle, { color: glass.textPrimary }]}>
            {showArchived ? 'Archived' : 'Messages'}
          </Text>
        </View>

        {showArchived ? (
          <TouchableOpacity
            style={[styles.headerChip, { backgroundColor: glass.pillTint, borderColor: glass.pillBorder }]}
            onPress={() => setShowArchived(false)}
            activeOpacity={0.78}
          >
            <Text style={[styles.headerChipText, { color: glass.textPrimary }]}>Done</Text>
          </TouchableOpacity>
        ) : unreadCountTotal > 0 ? (
          <GlassSurface level="secondary" borderRadius={999} contentStyle={styles.unreadSummaryPill}>
            <Text style={[styles.unreadSummaryText, { color: glass.textSecondary }]}>
              {unreadCountTotal} unread
            </Text>
          </GlassSurface>
        ) : null}
      </View>

      {/* Prominent Search Field */}
      <View style={styles.searchWrap}>
        <GlassSurface level="secondary" borderRadius={22} contentStyle={styles.searchSurface}>
          <Ionicons name="search" size={17} color={glass.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: glass.textPrimary }]}
            placeholder="Search conversations or messages"
            placeholderTextColor={glass.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close-circle" size={17} color={glass.textMuted} />
            </TouchableOpacity>
          )}
        </GlassSurface>
      </View>

      {/* Horizontally Scrollable Filter Row */}
      <View style={styles.filterBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterBarContent}
        >
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab.key;
            const showUnreadBadge = tab.key === 'unread' && unreadCountTotal > 0;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: isActive ? glass.controlActiveBg : glass.pillTint,
                    borderColor: isActive ? glass.controlActiveBg : glass.pillBorder,
                  },
                ]}
                onPress={() => setActiveFilter(tab.key)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    { color: isActive ? glass.controlActiveText : glass.textSecondary },
                  ]}
                >
                  {showUnreadBadge ? `${tab.label} (${unreadCountTotal})` : tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Conversation Timeline */}
      {isLoading ? (
        <ChatSkeletonList />
      ) : filteredItems.length === 0 ? (
        <ChatEmptyState {...emptyStateProps} />
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          initialNumToRender={14}
          maxToRenderPerBatch={12}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={glass.textPrimary}
              colors={[glass.textPrimary]}
            />
          }
          contentContainerStyle={{
            paddingBottom: isDesktopWeb ? 48 : getBottomScrollPadding(insets.bottom) + 64,
          }}
          showsVerticalScrollIndicator={false}
        />
      )}
      </View>

      {/* Mandatory Floating + Button (bottom-right above bottom tab bar) */}
      <FloatingChatFab
        insetsBottom={insets.bottom}
        onPress={() => setIsActionSheetVisible(true)}
      />

      {/* Action Sheet: New Message / New Group */}
      <ChatActionSheetModal
        visible={isActionSheetVisible}
        onClose={() => setIsActionSheetVisible(false)}
        onNewMessage={() => setIsNewChatModalVisible(true)}
        onNewGroup={() => setIsNewGroupModalVisible(true)}
        archivedCount={archivedIds.length}
        showArchived={showArchived}
        onToggleArchived={() => setShowArchived((prev) => !prev)}
      />

      {/* New Message Flow */}
      <NewChatModal
        visible={isNewChatModalVisible}
        currentUserId={user?.id || ''}
        onClose={() => setIsNewChatModalVisible(false)}
        onSelectPerson={(person) => {
          setIsNewChatModalVisible(false);
          navigation.navigate('Chat', {
            connectionId: person.connectionId,
            partnerId: person.partnerId,
            partnerName: person.partnerName,
            partnerAvatarUrl: person.partnerAvatarUrl,
          });
        }}
      />

      {/* New Group Flow */}
      <NewGroupModal
        visible={isNewGroupModalVisible}
        currentUserId={user?.id || ''}
        onClose={() => setIsNewGroupModalVisible(false)}
        onGroupCreated={(group) => {
          setIsNewGroupModalVisible(false);
          navigation.navigate('Chat', {
            isActivityChat: true,
            activityId: group.activityId,
            activityTitle: group.activityTitle,
            partnerName: group.activityTitle,
            sharedHobby: group.hobbyName,
            participantCount: group.participantCount,
          });
        }}
      />
    </SafeAreaView>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  innerWrap: {
    flex: 1,
    width: '100%',
  },
  desktopInnerWrap: {
    maxWidth: 900,
    alignSelf: 'center',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(245, 240, 232, 0.06)',
    paddingTop: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[2],
    paddingBottom: Spacing[3],
  },
  headerEyebrow: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    letterSpacing: 1.4,
    marginBottom: 2,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 28,
    letterSpacing: -0.6,
  },
  headerChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  headerChipText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
  unreadSummaryPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  unreadSummaryText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  searchWrap: {
    paddingHorizontal: Spacing[5],
    marginBottom: 12,
  },
  searchSurface: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 46,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 15,
  },
  filterBarWrap: {
    marginBottom: 6,
  },
  filterBarContent: {
    paddingHorizontal: Spacing[5],
    paddingVertical: 4,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  filterPillText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
});
