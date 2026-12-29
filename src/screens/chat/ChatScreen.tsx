// ChatScreen — Premium messaging screen for Direct and Activity Group chats
// Features: text/image messaging, share menu (8 options), rich cards (Activity, Venue, Poll, Location, Profile, Document),
// message actions (Reply, Copy, Forward, Pin, Edit, Delete for me, Unsend, Reactions),
// Activity group chat tabs (Chat, Members, Details), In-chat search, Wallpaper customization, and Chat Info.
// Neutral dark theme — strictly monochrome (no colorful UI accents; only user media/avatars).

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
  ImageBackground,
  Modal,
  ScrollView,
  Dimensions,
  Linking,
  AppState,
  Pressable,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { safeSetClipboardString } from '../../utils/safeClipboard';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../types/navigation';
import { Colors, FontFamily, FontSize, Spacing, Radii, useAppTheme } from '../../theme';
import { AppDialog, useGlassTokens } from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';

import { ChatService } from '../../services/chat.service';
import { ActivityService } from '../../services/activity.service';
import { ConnectionService } from '../../services/connection.service';
import { ChatMediaService } from '../../services/chat-media.service';
import type { MediaAttachment, PendingMediaAttachment } from '../../types/media';
import { getAvatarImageUrl } from '../../constants/images';
import { getCanonicalAvatarUrl } from '../../utils/avatar';
import { PlanSomethingModal } from '../../components/modals/PlanSomethingModal';
import { TurfDetailModal } from '../turfs/TurfDetailModal';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Location from 'expo-location';
import {
  useAudioRecorder,
  RecordingPresets,
  setAudioModeAsync,
  AudioModule,
} from 'expo-audio';

import {
  ActivityCardView,
  VenueCardView,
  ProfileCardView,
  PollCardView,
  LocationCardView,
  DocumentCardView,
  VoiceCardView,
  VideoCardView,
  ReplyQuoteView,
  ReactionsRowView,
  detectCardType,
  parseCardData,
  parseReply,
  type ActivityCardData,
  type VenueCardData,
  type ProfileCardData,
  type PollCardData,
  type LocationCardData,
  type DocumentCardData,
  type VoiceCardData,
  type VideoCardData,
} from './components/ChatCards';
import { MediaCollage } from './components/MediaCollage';

import {
  VenuePickerModal,
  ContactPickerModal,
  PollCreatorModal,
  DocumentPickerModal,
  ForwardMessageModal,
  WallpaperSelectorModal,
  ActivityShareModal,
  REAL_VENUES,
  REAL_DOCUMENTS,
} from './components/ChatModals';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface ChatMessageItem {
  id: string;
  sender_id: string;
  receiver_id?: string;
  content: string;
  created_at: string;
  delivered_at?: string | null;
  read_at?: string | null;
  sender_name?: string;
  sender_avatar?: string | null;
  message_type?: 'text' | 'image';
  media_path?: string | null;
  media_paths?: string[] | null;
  media_metadata?: MediaAttachment[] | null;
  client_message_id?: string | null;
}

const inferAttachmentKind = (path: string): MediaAttachment['kind'] => {
  const normalized = path.toLowerCase();
  if (/\.(mp4|mov|webm)$/.test(normalized)) return 'video';
  if (/\.(m4a|aac|mp3|wav|ogg|caf)$/.test(normalized)) return 'audio';
  return 'image';
};

const getMessageAttachments = (message: ChatMessageItem): MediaAttachment[] => {
  if (message.media_metadata?.length) return message.media_metadata;
  const paths = message.media_paths?.length
    ? message.media_paths
    : message.media_path
    ? [message.media_path]
    : [];
  return paths.map((path) => ({
    path,
    kind: inferAttachmentKind(path),
    mimeType: '',
  }));
};

async function deleteTemporaryRecording(uri?: string | null): Promise<void> {
  if (!uri) return;
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch (error) {
    console.warn('[ChatScreen] temporary recording cleanup warning:', error);
  }
}

function FullScreenMediaItem({
  attachment,
  onOpenVideo,
}: {
  attachment: MediaAttachment;
  onOpenVideo: (url: string) => void;
}) {
  const [signedUrl, setSignedUrl] = useState<string | null>(() =>
    ChatMediaService.getCachedSignedUrl(attachment.path)
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let mounted = true;
    const cached = ChatMediaService.getCachedSignedUrl(attachment.path);
    if (cached) {
      setSignedUrl(cached);
      return () => {
        mounted = false;
      };
    }
    setSignedUrl(null);
    setFailed(false);
    ChatMediaService.getSignedUrl(attachment.path)
      .then((url) => {
        if (mounted) setSignedUrl(url);
      })
      .catch(() => {
        if (mounted) setFailed(true);
      });
    return () => {
      mounted = false;
    };
  }, [attachment.path]);

  if (attachment.kind === 'video') {
    return (
      <TouchableOpacity
        style={styles.fullscreenMediaPage}
        activeOpacity={0.85}
        onPress={() => signedUrl && onOpenVideo(signedUrl)}
      >
        <View style={styles.fullscreenVideoPlaceholder}>
          {signedUrl ? (
            <Ionicons name="play" size={34} color="#E9E4DC" />
          ) : (
            <ActivityIndicator size="small" color="#E5C49A" />
          )}
          <Text style={styles.fullscreenVideoText}>
            {signedUrl ? 'Tap to play video' : 'Loading video...'}
          </Text>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.fullscreenMediaPage}>
      {signedUrl ? (
        <Image source={{ uri: signedUrl }} style={styles.viewerFullImage} resizeMode="contain" />
      ) : failed ? (
        <View style={styles.fullscreenMediaError}>
          <Ionicons name="alert-circle-outline" size={28} color="#A7A7A7" />
          <Text style={styles.fullscreenMediaErrorText}>This attachment is unavailable.</Text>
        </View>
      ) : (
        <ActivityIndicator size="small" color="#FFFFFF" />
      )}
    </View>
  );
}

// ── Share Menu Item ────────────────────────────────────────────────
interface ShareMenuItem {
  key: string;
  icon: string;
  label: string;
  onPress: () => void;
}

// ── Message Option ─────────────────────────────────────────────────
interface MessageOption {
  key: string;
  icon: string;
  label: string;
  color?: string;
  onPress: () => void;
}

type Props = NativeStackScreenProps<AppStackParamList, 'Chat'>;

export function ChatScreen({ route, navigation }: Props) {
  const {
    connectionId,
    partnerId,
    partnerName,
    partnerAvatarUrl,
    sharedHobby,
    isActivityChat,
    activityId,
    activityTitle,
    participantCount,
  } = route.params;

  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const glass = useGlassTokens();

  const chatId = isActivityChat ? `activity_${activityId}` : (connectionId || `partner_${partnerId}`);

  // Messages & Input State
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);

  // Active Connection ID (supports resolution if only partnerId is provided)
  const [activeConnectionId, setActiveConnectionId] = useState<string | undefined>(connectionId);

  // Activity Group Chat 3-Tab State
  const [activeGroupTab, setActiveGroupTab] = useState<'chat' | 'members' | 'details'>('chat');
  const [activityDetails, setActivityDetails] = useState<any | null>(null);
  const [isLoadingActivityDetails, setIsLoadingActivityDetails] = useState(false);

  // In-Chat Search State
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState<'all' | 'media' | 'links' | 'activities'>('all');

  // Pinned Message & Deleted Messages State (AsyncStorage)
  const [pinnedMessageId, setPinnedMessageId] = useState<string | null>(null);
  const [deletedForMeIds, setDeletedForMeIds] = useState<string[]>([]);
  const [chatWallpaper, setChatWallpaper] = useState<string>('default');
  const [isMuted, setIsMuted] = useState(false);

  // Emoji Reactions State (messageId -> { [emoji: string]: userId[] })
  const [reactionsMap, setReactionsMap] = useState<{ [msgId: string]: { [emoji: string]: string[] } }>({});

  // Message Actions State
  const [replyingTo, setReplyingTo] = useState<ChatMessageItem | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessageItem | null>(null);
  const [selectedMessage, setSelectedMessage] = useState<ChatMessageItem | null>(null);
  const [isMessageOptionsVisible, setIsMessageOptionsVisible] = useState(false);

  // Share & Supporting Modals
  const [isShareMenuVisible, setIsShareMenuVisible] = useState(false);
  const [isPlanModalVisible, setIsPlanModalVisible] = useState(false);
  const [isVenuePickerVisible, setIsVenuePickerVisible] = useState(false);
  const [isContactPickerVisible, setIsContactPickerVisible] = useState(false);
  const [isPollCreatorVisible, setIsPollCreatorVisible] = useState(false);
  const [isDocumentPickerVisible, setIsDocumentPickerVisible] = useState(false);
  const [isForwardModalVisible, setIsForwardModalVisible] = useState(false);
  const [isWallpaperModalVisible, setIsWallpaperModalVisible] = useState(false);
  const [isActivityShareModalVisible, setIsActivityShareModalVisible] = useState(false);
  const [isMediaViewerModalVisible, setIsMediaViewerModalVisible] = useState(false);

  // Venue booking modal
  const [selectedVenueId, setSelectedVenueId] = useState<string | null>(null);

  // Pending attachments are deliberately local until the user presses Send.
  const [pendingMedia, setPendingMedia] = useState<PendingMediaAttachment[]>([]);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [composerFeedback, setComposerFeedback] = useState<string | null>(null);
  const [viewerAttachments, setViewerAttachments] = useState<MediaAttachment[]>([]);
  const [viewerInitialIndex, setViewerInitialIndex] = useState(0);
  const [isViewerModalVisible, setIsViewerModalVisible] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);

  // Voice recording states
  const [isRecording, setIsRecording] = useState(false);
  const [isRecordingCancelled, setIsRecordingCancelled] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [voiceRetry, setVoiceRetry] = useState<{ uri: string; duration: number } | null>(null);
  const recordingTimerRef = useRef<any>(null);
  const micPressedRef = useRef(false);
  const isRecordingRef = useRef(false);
  const recordingCancelledRef = useRef(false);
  const isFinishingRecordingRef = useRef(false);
  const recordingStartXRef = useRef(0);
  const recordingDurationRef = useRef(0);
  const sendInFlightRef = useRef(false);
  const mediaMessageIdRef = useRef<string | null>(null);
  const voiceMessageIdRef = useRef<string | null>(null);

  // Audio Recorder Hook
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  // Safety & Info menu states
  const [isOptionsMenuVisible, setIsOptionsMenuVisible] = useState(false);
  const [isChatInfoVisible, setIsChatInfoVisible] = useState(false);
  const [isReportModalVisible, setIsReportModalVisible] = useState(false);
  const [reportReason, setReportReason] = useState('Spam or unwanted advertising');
  const [reportDetails, setReportDetails] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const flatListRef = useRef<FlatList>(null);
  const hasInitialScrolledRef = useRef(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => {
      setIsKeyboardVisible(true);
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setIsKeyboardVisible(false);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // ── 1. Load Local Preferences (Wallpaper, Pin, Mute, Reactions, Deletions) ──
  useEffect(() => {
    if (!chatId) return;

    AsyncStorage.getItem(`@chat_pinned_${chatId}`).then((val) => {
      if (val) setPinnedMessageId(val);
    });

    AsyncStorage.getItem(`@chat_deleted_${chatId}`).then((val) => {
      if (val) {
        try {
          setDeletedForMeIds(JSON.parse(val));
        } catch {}
      }
    });

    AsyncStorage.getItem(`@chat_wallpaper_${chatId}`).then((val) => {
      if (val) setChatWallpaper(val);
    });

    AsyncStorage.getItem(`@chat_muted_${chatId}`).then((val) => {
      if (val) setIsMuted(val === 'true');
    });

    AsyncStorage.getItem(`@chat_reactions_${chatId}`).then((val) => {
      if (val) {
        try {
          setReactionsMap(JSON.parse(val));
        } catch {}
      }
    });
  }, [chatId]);

  // Resolve direct connection if needed
  useEffect(() => {
    if (connectionId && connectionId !== activeConnectionId) {
      setActiveConnectionId(connectionId);
    }
  }, [connectionId]);

  useEffect(() => {
    if (!activeConnectionId && !isActivityChat && user?.id && partnerId) {
      ConnectionService.getConnectionBetween(user.id, partnerId)
        .then((conn) => {
          if (conn?.id) {
            setActiveConnectionId(conn.id);
          }
        })
        .catch((err) => {
          console.warn('[ChatScreen] Error resolving connectionId:', err);
        });
    }
  }, [activeConnectionId, isActivityChat, user?.id, partnerId]);

  // Load Activity Details if in an Activity group chat
  const loadActivityDetails = useCallback(async () => {
    if (!isActivityChat || !activityId) return;
    try {
      setIsLoadingActivityDetails(true);
      const act = await ActivityService.getActivityById(activityId, user?.id);
      if (act) {
        setActivityDetails(act);
      }
    } catch (err) {
      console.warn('[ChatScreen] loadActivityDetails error:', err);
    } finally {
      setIsLoadingActivityDetails(false);
    }
  }, [isActivityChat, activityId, user?.id]);

  useEffect(() => {
    if (isActivityChat && activityId) {
      loadActivityDetails();
    }
  }, [isActivityChat, activityId, loadActivityDetails]);

  // ── 2. Load Messages ──────────────────────────────────────────────
  const loadMessages = useCallback(async () => {
    try {
      setIsLoading(true);
      if (isActivityChat && activityId) {
        const data = await ActivityService.getActivityMessages(activityId);
        setMessages(
          data.map((m: any) => ({
            id: m.id,
            sender_id: m.sender_id,
            content: m.content,
            message_type: m.message_type,
            media_path: m.media_path,
            media_paths: m.media_paths,
            media_metadata: m.media_metadata,
            client_message_id: m.client_message_id,
            created_at: m.created_at,
            sender_name: m.sender_id === user?.id ? 'You' : (m.sender?.first_name || 'Member'),
            sender_avatar: m.sender?.avatar_url || null,
          }))
        );
      } else {
        let connId = activeConnectionId;
        if (!connId && user?.id && partnerId) {
          const conn = await ConnectionService.getConnectionBetween(user.id, partnerId);
          if (conn?.id) {
            connId = conn.id;
            setActiveConnectionId(conn.id);
          }
        }

        if (connId) {
          const data = await ChatService.getMessages(connId);
          setMessages(data);

          if (user?.id) {
            ChatService.markMessagesAsRead(connId, user.id);
          }
        }
      }
    } catch (err) {
      console.warn('[ChatScreen] loadMessages error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isActivityChat, activityId, activeConnectionId, user?.id, partnerId]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  // ── 3. Realtime WebSocket Subscription ────────────────────────────
  useEffect(() => {
    if (isActivityChat && activityId) {
      const unsubscribe = ActivityService.subscribeToActivityMessages(activityId, (newMsg: any) => {
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id || (m.client_message_id && newMsg.client_message_id && m.client_message_id === newMsg.client_message_id))) return prev;
          return [
            ...prev,
            {
              id: newMsg.id,
              sender_id: newMsg.sender_id,
              content: newMsg.content,
              message_type: newMsg.message_type,
              media_path: newMsg.media_path,
              media_paths: newMsg.media_paths,
              media_metadata: newMsg.media_metadata,
              client_message_id: newMsg.client_message_id,
              created_at: newMsg.created_at,
              sender_name: newMsg.sender_id === user?.id ? 'You' : (newMsg.sender?.first_name || 'Member'),
              sender_avatar: newMsg.sender?.avatar_url || null,
            },
          ];
        });
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      });

      return () => {
        unsubscribe();
      };
    }

    if (!activeConnectionId) return;

    ChatService.setActiveChatConnection(activeConnectionId);

    const unsubscribe = ChatService.subscribeToMessages(activeConnectionId, (msg, eventType) => {
      setMessages((prev) => {
        if (eventType === 'UPDATE') {
          return prev.map((m) => (m.id === msg.id ? { ...m, ...msg } : m));
        }
        if (prev.some((m) => m.id === msg.id || (m.client_message_id && msg.client_message_id && m.client_message_id === msg.client_message_id))) {
          return prev;
        }
        return [...prev, msg];
      });

      if (eventType === 'INSERT' && user?.id && msg.receiver_id === user.id) {
        ChatService.markMessagesAsRead(activeConnectionId, user.id);
      }

      if (eventType === 'INSERT') {
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      }
    });

    return () => {
      ChatService.setActiveChatConnection(null);
      unsubscribe();
    };
  }, [isActivityChat, activityId, activeConnectionId, user?.id]);

  // ── 4. Send Message Handler ───────────────────────────────────────
  const handleSend = async () => {
    const rawText = inputText.trim();
    const attachmentsToSend = [...pendingMedia];
    if ((!rawText && attachmentsToSend.length === 0) || !user?.id || isSending || sendInFlightRef.current) return;

    sendInFlightRef.current = true;
    try {
      setIsSending(true);
      setComposerFeedback(null);

      // 4a. Handle message editing
      if (editingMessage) {
        if (!rawText) return;
        if (!isActivityChat && activeConnectionId) {
          await ChatService.updateMessage(editingMessage.id, rawText);
        }
        setMessages((prev) =>
          prev.map((m) => (m.id === editingMessage.id ? { ...m, content: rawText } : m))
        );
        setEditingMessage(null);
        setInputText('');
        return;
      }

      // 4b. Prepend quoted reply if active. The text becomes the media caption when
      // attachments are also present, so one row represents the complete message.
      let textToSend = rawText;
      if (replyingTo) {
        const replySnippet = replyingTo.content.replace(/\[.*?\]:?\{.*?\}/g, 'Card').slice(0, 60);
        const replyAuthor = replyingTo.sender_name || (replyingTo.sender_id === user.id ? 'You' : partnerName);
        const replyPrefix = `[REPLY:{"id":"${replyingTo.id}","author":"${replyAuthor}","text":"${replySnippet.replace(/"/g, "'")}"}]\n`;
        textToSend = `${replyPrefix}${rawText}`;
      }

      let realMsg: any;
      if (isActivityChat && activityId) {
        if (attachmentsToSend.length > 0) {
          const clientMessageId = mediaMessageIdRef.current || `media_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
          mediaMessageIdRef.current = clientMessageId;
          setIsUploadingMedia(true);
          realMsg = await ActivityService.sendActivityMediaMessageBatch(
            activityId,
            user.id,
            attachmentsToSend.map((attachment) => ({
              uri: attachment.uri,
              kind: attachment.kind,
              duration: attachment.duration,
              width: attachment.width,
              height: attachment.height,
            })),
            textToSend || undefined,
            clientMessageId
          );
        } else {
          realMsg = await ActivityService.sendActivityMessage(activityId, user.id, textToSend);
        }
        setInputText('');
        setReplyingTo(null);
        if (attachmentsToSend.length > 0) {
          setPendingMedia([]);
          mediaMessageIdRef.current = null;
        }
        setMessages((prev) => {
          if (prev.some((m) => m.id === realMsg.id)) return prev;
          return [
            ...prev,
            {
              id: realMsg.id,
              sender_id: realMsg.sender_id,
              content: realMsg.content,
              message_type: realMsg.message_type,
              media_path: realMsg.media_path,
              media_paths: realMsg.media_paths,
              media_metadata: realMsg.media_metadata,
              client_message_id: realMsg.client_message_id,
              created_at: realMsg.created_at,
              sender_name: realMsg.sender?.first_name || 'You',
              sender_avatar: realMsg.sender?.avatar_url || null,
            },
          ];
        });
      } else if (partnerId) {
        let connId = activeConnectionId;
        if (!connId && user?.id) {
          const conn = await ConnectionService.getConnectionBetween(user.id, partnerId);
          if (conn?.id) {
            connId = conn.id;
            setActiveConnectionId(conn.id);
          }
        }

        if (!connId) throw new Error('This conversation is not available yet. Please try again.');

        if (attachmentsToSend.length > 0) {
          const clientMessageId = mediaMessageIdRef.current || `media_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
          mediaMessageIdRef.current = clientMessageId;
          setIsUploadingMedia(true);
          realMsg = await ChatService.sendMediaMessageBatch(
            connId,
            user.id,
            partnerId,
            attachmentsToSend.map((attachment) => ({
              uri: attachment.uri,
              kind: attachment.kind,
              duration: attachment.duration,
              width: attachment.width,
              height: attachment.height,
            })),
            textToSend || undefined,
            clientMessageId
          );
        } else {
          realMsg = await ChatService.sendMessage(connId, user.id, partnerId, textToSend);
        }
        setInputText('');
        setReplyingTo(null);
        if (attachmentsToSend.length > 0) {
          setPendingMedia([]);
          mediaMessageIdRef.current = null;
        }
        setMessages((prev) => (prev.some((m) => m.id === realMsg.id) ? prev : [...prev, realMsg]));
      }

      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 50);
    } catch (err: any) {
      console.warn('[ChatScreen] handleSend error:', err);
      setComposerFeedback(err?.message || 'Could not send. Your attachments are still ready to retry.');
    } finally {
      setIsSending(false);
      setIsUploadingMedia(false);
      sendInFlightRef.current = false;
    }
  };

  // Helper to send structured cards
  const sendStructuredCard = async (prefix: string, data: any) => {
    if (!user?.id) return;
    const content = `${prefix}${JSON.stringify(data)}`;

    try {
      if (isActivityChat && activityId) {
        const realMsg = await ActivityService.sendActivityMessage(activityId, user.id, content);
        setMessages((prev) => [
          ...prev,
          {
            id: realMsg.id,
            sender_id: realMsg.sender_id,
            content: realMsg.content,
            created_at: realMsg.created_at,
            sender_name: 'You',
            sender_avatar: null,
          },
        ]);
      } else if (partnerId && activeConnectionId) {
        const realMsg = await ChatService.sendMessage(activeConnectionId, user.id, partnerId, content);
        setMessages((prev) => [...prev, realMsg]);
      }
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 50);
    } catch (err: any) {
      console.warn('[ChatScreen] sendStructuredCard error:', err);
      AppDialog.error('Error', 'Unable to share. Please try again.');
    }
  };

  // ── 5. Media Pickers (Photos & Videos) & Voice Recording ──────────
  const queuePendingMedia = (assets: ImagePicker.ImagePickerAsset[]) => {
    const valid = assets
      .filter((asset) => Boolean(asset.uri))
      .map((asset) => ({
        uri: asset.uri,
        kind: asset.type === 'video' ? 'video' : 'image',
        mimeType: asset.mimeType || undefined,
        fileSize: asset.fileSize || undefined,
        duration: asset.duration ? Math.round(asset.duration / 1000) : undefined,
        width: asset.width,
        height: asset.height,
      })) as PendingMediaAttachment[];

    const rejected = valid.filter((asset) =>
      asset.fileSize && asset.fileSize > (asset.kind === 'video' ? 60 : 15) * 1024 * 1024
    );
    const accepted = valid.filter((asset) => !rejected.includes(asset));
    if (accepted.length === 0) {
      setComposerFeedback(rejected.length ? 'The selected file exceeds the chat size limit.' : 'No supported media was selected.');
      return;
    }

    setPendingMedia((current) => {
      const next = [...current, ...accepted.filter((asset) => !current.some((item) => item.uri === asset.uri))].slice(0, 10);
      if (next.length < current.length + accepted.length) setComposerFeedback('You can send up to 10 attachments at once.');
      return next;
    });
    mediaMessageIdRef.current = null;
    if (rejected.length) setComposerFeedback(`${rejected.length} oversized attachment${rejected.length > 1 ? 's were' : ' was'} not added.`);
    else setComposerFeedback(null);
  };

  const removePendingMedia = (uri: string) => {
    setPendingMedia((current) => {
      const next = current.filter((item) => item.uri !== uri);
      if (next.length === 0) mediaMessageIdRef.current = null;
      return next;
    });
    setComposerFeedback(null);
  };

  const handlePickMedia = async () => {
    setIsShareMenuVisible(false);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setComposerFeedback('Photo access is off. Enable it in Settings to attach media.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsEditing: false,
        allowsMultipleSelection: true,
        selectionLimit: 10,
        orderedSelection: true,
        quality: 0.8,
      });
      if (!result.canceled && result.assets?.length) queuePendingMedia(result.assets);
    } catch (err) {
      console.warn('[ChatScreen] handlePickMedia error:', err);
      setComposerFeedback('Could not open the photo library. Please try again.');
    }
  };

  const handlePickImage = handlePickMedia;

  const handleTakePhoto = async () => {
    setIsShareMenuVisible(false);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setComposerFeedback('Camera access is off. Enable it in Settings to capture media.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images', 'videos'],
        allowsEditing: false,
        quality: 0.8,
      });
      if (!result.canceled && result.assets?.length) queuePendingMedia(result.assets);
    } catch (err) {
      console.warn('[ChatScreen] handleTakePhoto error:', err);
      setComposerFeedback('Could not open the camera. Please try again.');
    }
  };

  const sendVoiceRecording = useCallback(async (uri: string, duration: number) => {
    if (!user?.id || sendInFlightRef.current) return;
    sendInFlightRef.current = true;
    setIsUploadingAudio(true);
    setComposerFeedback(null);
    try {
      const clientMessageId = voiceMessageIdRef.current || `voice_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      voiceMessageIdRef.current = clientMessageId;
      let realMsg: any;
      if (isActivityChat && activityId) {
        realMsg = await ActivityService.sendActivityMediaMessageBatch(
          activityId,
          user.id,
          [{ uri, kind: 'audio', duration }],
          undefined,
          clientMessageId
        );
        setMessages((current) => current.some((message) => message.id === realMsg.id) ? current : [
          ...current,
          {
            id: realMsg.id,
            sender_id: realMsg.sender_id,
            content: realMsg.content,
            message_type: realMsg.message_type,
            media_path: realMsg.media_path,
            media_paths: realMsg.media_paths,
            media_metadata: realMsg.media_metadata,
            created_at: realMsg.created_at,
            sender_name: realMsg.sender?.first_name || 'You',
            sender_avatar: realMsg.sender?.avatar_url || null,
          },
        ]);
      } else if (partnerId) {
        let connId = activeConnectionId;
        if (!connId) {
          const connection = await ConnectionService.getConnectionBetween(user.id, partnerId);
          connId = connection?.id;
          if (connId) setActiveConnectionId(connId);
        }
        if (!connId) throw new Error('This conversation is not available yet.');
        realMsg = await ChatService.sendMediaMessageBatch(
          connId,
          user.id,
          partnerId,
          [{ uri, kind: 'audio', duration }],
          undefined,
          clientMessageId
        );
        setMessages((current) => current.some((message) => message.id === realMsg.id) ? current : [...current, realMsg]);
      }
      setVoiceRetry(null);
      voiceMessageIdRef.current = null;
      await deleteTemporaryRecording(uri);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 50);
    } catch (err: any) {
      console.warn('[ChatScreen] sendVoiceRecording error:', err);
      setVoiceRetry({ uri, duration });
      setComposerFeedback(err?.message || 'Voice message failed to send. Hold to record again.');
    } finally {
      setIsUploadingAudio(false);
      sendInFlightRef.current = false;
    }
  }, [activeConnectionId, activityId, isActivityChat, partnerId, user?.id]);

  const finishVoiceRecording = useCallback(async (cancelled = recordingCancelledRef.current) => {
    micPressedRef.current = false;
    if (!isRecordingRef.current || isFinishingRecordingRef.current) return;
    isFinishingRecordingRef.current = true;
    isRecordingRef.current = false;
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    recordingTimerRef.current = null;

    let uri: string | null = null;
    let duration = recordingDurationRef.current;
    try {
      const status = audioRecorder.getStatus();
      duration = Math.max(duration, Math.round((status.durationMillis || 0) / 1000));
      await audioRecorder.stop();
      uri = audioRecorder.uri;
    } catch (err) {
      console.warn('[ChatScreen] finishVoiceRecording error:', err);
      uri = audioRecorder.uri;
      if (!cancelled) setComposerFeedback('Recording was interrupted. Please hold to try again.');
    } finally {
      setIsRecording(false);
      setIsRecordingCancelled(false);
      recordingDurationRef.current = 0;
      setRecordingDuration(0);
      try {
        await setAudioModeAsync({ allowsRecording: false });
      } catch {
        // The operating system owns the interrupted audio session.
      }
      isFinishingRecordingRef.current = false;
    }

    if (cancelled || recordingCancelledRef.current) {
      await deleteTemporaryRecording(uri);
      return;
    }
    if (!uri || duration < 1) {
      await deleteTemporaryRecording(uri);
      setComposerFeedback('Hold a little longer to send a voice message.');
      return;
    }
    await sendVoiceRecording(uri, duration);
  }, [audioRecorder, sendVoiceRecording]);

  const handleStartRecording = async (event: any) => {
    if (isUploadingAudio || isSending || isRecordingRef.current) return;
    setVoiceRetry(null);
    voiceMessageIdRef.current = null;
    micPressedRef.current = true;
    recordingCancelledRef.current = false;
    recordingStartXRef.current = event?.nativeEvent?.pageX || 0;
    setIsRecordingCancelled(false);
    setComposerFeedback(null);
    try {
      const currentPermission = await AudioModule.getRecordingPermissionsAsync();
      const permission = currentPermission.granted
        ? currentPermission
        : await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        micPressedRef.current = false;
        setComposerFeedback('Microphone access is off. Enable it in Settings to send voice messages.');
        return;
      }
      if (!micPressedRef.current) return;
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await audioRecorder.prepareToRecordAsync({ ...RecordingPresets.HIGH_QUALITY, directory: 'cache' });
      if (!micPressedRef.current || recordingCancelledRef.current) return;
      audioRecorder.record();
      isRecordingRef.current = true;
      recordingDurationRef.current = 0;
      setRecordingDuration(0);
      setIsRecording(true);
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = setInterval(() => {
        recordingDurationRef.current += 1;
        setRecordingDuration(recordingDurationRef.current);
      }, 1000);
    } catch (err) {
      console.warn('[ChatScreen] handleStartRecording error:', err);
      micPressedRef.current = false;
      isRecordingRef.current = false;
      setIsRecording(false);
      setComposerFeedback('Could not start recording. Please try again.');
    }
  };

  const handleRecordingMove = (event: any) => {
    if (!isRecordingRef.current) return;
    const delta = (event?.nativeEvent?.pageX || recordingStartXRef.current) - recordingStartXRef.current;
    const cancelling = delta < -72;
    if (cancelling !== recordingCancelledRef.current) {
      recordingCancelledRef.current = cancelling;
      setIsRecordingCancelled(cancelling);
    }
  };

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active' && isRecordingRef.current) {
        recordingCancelledRef.current = true;
        finishVoiceRecording(true);
      }
    });
    return () => {
      subscription.remove();
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      if (isRecordingRef.current) {
        recordingCancelledRef.current = true;
        finishVoiceRecording(true);
      }
    };
  }, [finishVoiceRecording]);

  const handleOpenVideo = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        AppDialog.info('Video Player', 'Unable to play video on this device.');
      }
    } catch (err: any) {
      AppDialog.error('Playback Error', err?.message || 'Could not play video.');
    }
  };

  const handleShareLocation = async () => {
    setIsShareMenuVisible(false);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        AppDialog.warning(
          'Location Access',
          'Please allow location access in your settings to share your location.'
        );
        return;
      }

      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = loc.coords;

      const locationData: LocationCardData = {
        latitude,
        longitude,
        name: isActivityChat ? 'Activity Meeting Point' : 'My Current Location',
        city: 'Bengaluru',
      };

      await sendStructuredCard('[LOCATION_CARD]:', locationData);
    } catch (err: any) {
      console.warn('[ChatScreen] handleShareLocation error:', err);
      AppDialog.error('Error', 'Could not get your location. Please try again.');
    }
  };

  // ── 6. Message Actions (Copy, Forward, Pin, Edit, Delete, Unsend, Reactions) ──
  const handleCopyMessage = () => {
    if (selectedMessage) {
      const cardType = detectCardType(selectedMessage.content);
      let textToCopy = selectedMessage.content;
      if (cardType === 'reply') {
        textToCopy = parseReply(selectedMessage.content).text;
      } else if (cardType !== 'text') {
        textToCopy = `[Shared ${cardType.toUpperCase()}]`;
      }
      safeSetClipboardString(textToCopy);
      setIsMessageOptionsVisible(false);
      setSelectedMessage(null);
      AppDialog.info('Copied', 'Message copied to clipboard.');
    }
  };

  const handleTogglePinMessage = async () => {
    if (!selectedMessage) return;
    const newPinned = pinnedMessageId === selectedMessage.id ? null : selectedMessage.id;
    setPinnedMessageId(newPinned);
    if (newPinned) {
      await AsyncStorage.setItem(`@chat_pinned_${chatId}`, newPinned);
      AppDialog.info('Pinned', 'Message pinned to top of chat.');
    } else {
      await AsyncStorage.removeItem(`@chat_pinned_${chatId}`);
      AppDialog.info('Unpinned', 'Message unpinned.');
    }
    setIsMessageOptionsVisible(false);
    setSelectedMessage(null);
  };

  const handleToggleReaction = async (emoji: string) => {
    if (!selectedMessage || !user?.id) return;
    const msgId = selectedMessage.id;

    setReactionsMap((prev) => {
      const msgReactions = { ...(prev[msgId] || {}) };
      const currentVoters = [...(msgReactions[emoji] || [])];
      const hasVoted = currentVoters.includes(user.id);

      if (hasVoted) {
        msgReactions[emoji] = currentVoters.filter((id) => id !== user.id);
      } else {
        msgReactions[emoji] = [...currentVoters, user.id];
      }

      const updated = { ...prev, [msgId]: msgReactions };
      AsyncStorage.setItem(`@chat_reactions_${chatId}`, JSON.stringify(updated)).catch(() => {});
      return updated;
    });

    setIsMessageOptionsVisible(false);
    setSelectedMessage(null);
  };

  const handleDeleteForMe = async () => {
    if (!selectedMessage) return;
    const confirmed = await AppDialog.confirm({
      title: 'Delete Message',
      message: 'This message will be deleted for you only.',
      confirmText: 'Delete for Me',
      cancelText: 'Cancel',
      isDestructive: true,
    });
    if (confirmed) {
      const updated = [...deletedForMeIds, selectedMessage.id];
      setDeletedForMeIds(updated);
      await AsyncStorage.setItem(`@chat_deleted_${chatId}`, JSON.stringify(updated));
      setMessages((prev) => prev.filter((m) => m.id !== selectedMessage.id));
    }
    setIsMessageOptionsVisible(false);
    setSelectedMessage(null);
  };

  const handleUnsendForEveryone = async () => {
    if (!selectedMessage) return;
    const confirmed = await AppDialog.confirm({
      title: 'Unsend Message',
      message: 'This message will be removed for everyone in this conversation.',
      confirmText: 'Unsend',
      cancelText: 'Cancel',
      isDestructive: true,
    });
    if (confirmed) {
      try {
        if (!isActivityChat) {
          await ChatService.deleteMessage(selectedMessage.id);
        }
        setMessages((prev) => prev.filter((m) => m.id !== selectedMessage.id));
        AppDialog.info('Message Deleted', 'The message has been removed.');
      } catch (err: any) {
        AppDialog.error('Error', err?.message || 'Could not unsend message.');
      }
    }
    setIsMessageOptionsVisible(false);
    setSelectedMessage(null);
  };

  // Poll Vote Handler
  const handleVotePoll = (msgId: string, pollData: PollCardData, optionId: string) => {
    if (!user?.id) return;

    const updatedOptions = pollData.options.map((opt) => {
      const votes = opt.votes || [];
      const hasVoted = votes.includes(user.id);
      if (opt.id === optionId) {
        return {
          ...opt,
          votes: hasVoted ? votes.filter((id) => id !== user.id) : [...votes, user.id],
        };
      }
      return opt;
    });

    const updatedPollData: PollCardData = {
      ...pollData,
      options: updatedOptions,
    };

    const newContent = `[POLL_CARD]:${JSON.stringify(updatedPollData)}`;

    // Update message state locally
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, content: newContent } : m))
    );

    // Save to backend if direct chat via dedicated poll RPC (or sender-only update fallback)
    if (!isActivityChat && activeConnectionId) {
      ChatService.votePoll(msgId, optionId, newContent).catch(() => {});
    }
  };

  // Block User Handler
  const handleBlockUser = async () => {
    setIsOptionsMenuVisible(false);
    if (!user?.id || !partnerId) return;

    const confirmed = await AppDialog.confirm({
      title: `Block ${partnerName}?`,
      message: `They won't be able to message you, see your online status or view your profile.`,
      confirmText: 'Block',
      cancelText: 'Cancel',
      isDestructive: true,
    });

    if (confirmed) {
      try {
        const success = await ConnectionService.blockUser(user.id, partnerId);
        if (success) {
          AppDialog.info('User Blocked', `${partnerName} has been blocked.`);
          navigation.goBack();
        } else {
          AppDialog.error('Error', 'Unable to block user at this time.');
        }
      } catch {
        AppDialog.error('Error', 'An unexpected error occurred.');
      }
    }
  };

  // Report User Submission
  const handleSubmitReport = async () => {
    if (!user?.id || !partnerId) return;
    try {
      setIsSubmittingReport(true);
      const success = await ConnectionService.reportUser(user.id, partnerId, reportReason, reportDetails);
      setIsReportModalVisible(false);
      setReportDetails('');
      if (success) {
        AppDialog.success(
          'Report Submitted',
          'Thank you for reporting. Our moderation team will review this profile promptly.'
        );
      } else {
        AppDialog.error('Error', 'Could not submit report. Please try again.');
      }
    } catch {
      AppDialog.error('Error', 'Could not submit report.');
    } finally {
      setIsSubmittingReport(false);
    }
  };

  // ── 7. Filtering Messages for In-Chat Search ───────────────────────
  const visibleMessages = useMemo(() => {
    let list = messages.filter((m) => !deletedForMeIds.includes(m.id));

    if (!isSearchActive || !searchQuery.trim()) {
      return list;
    }

    const query = searchQuery.toLowerCase().trim();
    return list.filter((m) => {
      // Type filter
      if (searchFilter === 'media' && m.message_type !== 'image') return false;
      if (searchFilter === 'links' && !m.content.includes('http')) return false;
      if (searchFilter === 'activities' && !m.content.startsWith('[ACTIVITY_CARD]:')) return false;

      // Text match
      if (m.content.toLowerCase().includes(query)) return true;
      if (m.sender_name && m.sender_name.toLowerCase().includes(query)) return true;
      return false;
    });
  }, [messages, deletedForMeIds, isSearchActive, searchQuery, searchFilter]);

  // Pinned message object
  const pinnedMessage = useMemo(() => {
    if (!pinnedMessageId) return null;
    return messages.find((m) => m.id === pinnedMessageId) || null;
  }, [messages, pinnedMessageId]);

  // Format message time
  const formatTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const avatarUrl = getCanonicalAvatarUrl({
    avatar_url: partnerAvatarUrl,
    first_name: partnerName,
    id: partnerId,
  });
  const sharedMediaAttachments = useMemo(
    () => messages.flatMap((message) => getMessageAttachments(message)),
    [messages]
  );
  const sharedGalleryAttachments = useMemo(
    () => sharedMediaAttachments.filter((attachment) => attachment.kind !== 'audio'),
    [sharedMediaAttachments]
  );

  // ── 8. Share Menu Definition (8 Options) ───────────────────────────
  const shareMenuItems: ShareMenuItem[] = useMemo(() => {
    return [
      {
        key: 'photos',
        icon: 'images-outline',
        label: 'Photos & Videos',
        onPress: handlePickImage,
      },
      {
        key: 'camera',
        icon: 'camera-outline',
        label: 'Camera',
        onPress: handleTakePhoto,
      },
      {
        key: 'location',
        icon: 'location-outline',
        label: 'Location',
        onPress: handleShareLocation,
      },
      {
        key: 'activity',
        icon: 'calendar-outline',
        label: 'Activity',
        onPress: () => {
          setIsShareMenuVisible(false);
          setIsActivityShareModalVisible(true);
        },
      },
      {
        key: 'venue',
        icon: 'business-outline',
        label: 'Venue / Turf',
        onPress: () => {
          setIsShareMenuVisible(false);
          setIsVenuePickerVisible(true);
        },
      },
      {
        key: 'contact',
        icon: 'person-outline',
        label: 'Contact',
        onPress: () => {
          setIsShareMenuVisible(false);
          setIsContactPickerVisible(true);
        },
      },
      {
        key: 'poll',
        icon: 'bar-chart-outline',
        label: 'Poll',
        onPress: () => {
          setIsShareMenuVisible(false);
          setIsPollCreatorVisible(true);
        },
      },
      {
        key: 'document',
        icon: 'document-outline',
        label: 'Document',
        onPress: () => {
          setIsShareMenuVisible(false);
          setIsDocumentPickerVisible(true);
        },
      },
    ];
  }, []);

  // ── 9. Message Options for Long-Press ─────────────────────────────
  const getMessageOptions = (msg: ChatMessageItem): MessageOption[] => {
    const isMe = msg.sender_id === user?.id;
    const isPinned = pinnedMessageId === msg.id;
    const options: MessageOption[] = [];

    options.push({
      key: 'reply',
      icon: 'arrow-undo-outline',
      label: 'Reply',
      onPress: () => {
        setIsMessageOptionsVisible(false);
        setReplyingTo(msg);
      },
    });

    if (msg.message_type !== 'image') {
      options.push({
        key: 'copy',
        icon: 'copy-outline',
        label: 'Copy',
        onPress: handleCopyMessage,
      });
    }

    options.push({
      key: 'forward',
      icon: 'arrow-redo-outline',
      label: 'Forward',
      onPress: () => {
        setIsMessageOptionsVisible(false);
        setIsForwardModalVisible(true);
      },
    });

    options.push({
      key: 'pin',
      icon: isPinned ? 'pin' : 'pin-outline',
      label: isPinned ? 'Unpin message' : 'Pin message',
      onPress: handleTogglePinMessage,
    });

    if (isMe && msg.message_type !== 'image' && !msg.content.startsWith('[')) {
      options.push({
        key: 'edit',
        icon: 'create-outline',
        label: 'Edit',
        onPress: () => {
          setIsMessageOptionsVisible(false);
          setEditingMessage(msg);
          setInputText(msg.content);
        },
      });
    }

    options.push({
      key: 'delete_me',
      icon: 'trash-outline',
      label: 'Delete for me',
      color: '#888E9B',
      onPress: handleDeleteForMe,
    });

    if (isMe) {
      options.push({
        key: 'unsend',
        icon: 'close-circle-outline',
        label: 'Unsend for everyone',
        color: '#E05555',
        onPress: handleUnsendForEveryone,
      });
    }

    if (!isMe) {
      options.push({
        key: 'report',
        icon: 'flag-outline',
        label: 'Report',
        color: '#888E9B',
        onPress: () => {
          setIsMessageOptionsVisible(false);
          setIsReportModalVisible(true);
        },
      });
    }

    return options;
  };

  // ── Render Wallpaper Background ───────────────────────────────────
  const renderWallpaperContent = (children: React.ReactNode) => {
    if (chatWallpaper.startsWith('custom:')) {
      const uri = chatWallpaper.replace('custom:', '');
      return (
        <ImageBackground source={{ uri }} style={styles.wallpaperBg} resizeMode="cover">
          <View style={styles.wallpaperDarkOverlay}>{children}</View>
        </ImageBackground>
      );
    }

    const bgColor =
      chatWallpaper === 'pitch'
        ? (isDark ? '#050608' : '#F1F3F7')
        : chatWallpaper === 'grid'
        ? (isDark ? '#101216' : '#E7EAF0')
        : glass.canvasBg;

    return <View style={[styles.wallpaperBg, { backgroundColor: bgColor }]}>{children}</View>;
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: glass.canvasBg }]} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        <View style={styles.contentContainer}>
          {/* ── 1. Top Navigation Header ─────────────────────────────── */}
          <View style={[styles.header, { backgroundColor: glass.surfaceBg.primary, borderBottomColor: glass.divider }]}>
            <TouchableOpacity
              style={[styles.backButton, { backgroundColor: glass.surfaceBg.control, borderColor: glass.borderColor.control }]}
              onPress={() => navigation.goBack()}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <Ionicons name="chevron-back" size={24} color={glass.textPrimary} />
            </TouchableOpacity>

            {/* Header info — tappable to open Chat Info */}
            <TouchableOpacity
              style={styles.headerPartner}
              onPress={() => setIsChatInfoVisible(true)}
              activeOpacity={0.7}
            >
              {isActivityChat ? (
                <View style={[styles.groupAvatar, { backgroundColor: glass.surfaceBg.control, borderColor: glass.borderColor.control }]}>
                  <Ionicons name="people" size={18} color={glass.textPrimary} />
                </View>
              ) : (
                <View style={styles.avatarContainer}>
                  <Image source={{ uri: avatarUrl }} style={styles.partnerAvatar} />
                </View>
              )}

              <View style={styles.headerTextGroup}>
                <Text style={[styles.partnerName, { color: glass.textPrimary }]} numberOfLines={1}>
                  {isActivityChat ? (activityTitle || partnerName) : partnerName}
                </Text>
                {isActivityChat ? (
                  <Text style={[styles.partnerSubtitle, { color: glass.textMuted }]} numberOfLines={1}>
                    {`${participantCount || 1} members`}
                  </Text>
                ) : isMuted ? (
                  <Text style={[styles.partnerSubtitle, { color: glass.textMuted }]} numberOfLines={1}>
                    Muted
                  </Text>
                ) : sharedHobby ? (
                  <Text style={[styles.partnerSubtitle, { color: glass.textMuted }]} numberOfLines={1}>
                    {sharedHobby}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>

            {/* Header Right Actions */}
            <View style={styles.headerRightActions}>
              <TouchableOpacity
                style={[styles.headerActionBtn, { backgroundColor: glass.surfaceBg.control, borderColor: glass.borderColor.control }]}
                onPress={() => setIsSearchActive(!isSearchActive)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Search chat"
              >
                <Ionicons
                  name={isSearchActive ? 'close' : 'search'}
                  size={20}
                  color={isSearchActive ? glass.textPrimary : glass.textMuted}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.headerActionBtn, { backgroundColor: glass.surfaceBg.control, borderColor: glass.borderColor.control }]}
                onPress={() => setIsOptionsMenuVisible(true)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Chat options"
              >
                <Ionicons name="ellipsis-vertical" size={18} color={glass.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          {/* ── 2. Pinned Message Banner ─────────────────────────────── */}
          {pinnedMessage && (
            <TouchableOpacity
              style={styles.pinnedBanner}
              onPress={() => {
                const idx = visibleMessages.findIndex((m) => m.id === pinnedMessage.id);
                if (idx !== -1) {
                  flatListRef.current?.scrollToIndex({ index: idx, animated: true });
                }
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="pin" size={14} color="#FFFFFF" style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.pinnedTitle}>Pinned Message</Text>
                <Text style={styles.pinnedSnippet} numberOfLines={1}>
                  {pinnedMessage.content.replace(/\[.*?\]:?\{.*?\}/g, 'Card')}
                </Text>
              </View>
              <TouchableOpacity
                onPress={async () => {
                  setPinnedMessageId(null);
                  await AsyncStorage.removeItem(`@chat_pinned_${chatId}`);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={16} color="#888E9B" />
              </TouchableOpacity>
            </TouchableOpacity>
          )}

          {/* ── 3. In-Chat Search Bar & Filter Chips ─────────────────── */}
          {isSearchActive && (
            <View style={styles.searchBarContainer}>
              <View style={styles.searchInputRow}>
                <Ionicons name="search" size={16} color="#888E9B" />
                <TextInput
                  style={styles.searchInputField}
                  placeholder="Search in conversation..."
                  placeholderTextColor="#666"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  autoFocus
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <Ionicons name="close-circle" size={16} color="#888E9B" />
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.searchFiltersRow}>
                {(['all', 'media', 'links', 'activities'] as const).map((filter) => {
                  const isActive = searchFilter === filter;
                  return (
                    <TouchableOpacity
                      key={filter}
                      style={[styles.searchFilterChip, isActive && styles.searchFilterChipActive]}
                      onPress={() => setSearchFilter(filter)}
                    >
                      <Text
                        style={[
                          styles.searchFilterText,
                          isActive && styles.searchFilterTextActive,
                        ]}
                      >
                        {filter.charAt(0).toUpperCase() + filter.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* ── 4. Activity Group 3-Tab Bar (Chat | Members | Details) ── */}
          {isActivityChat && (
            <View style={styles.activityTabBar}>
              <TouchableOpacity
                style={[styles.activityTabItem, activeGroupTab === 'chat' && styles.activityTabItemActive]}
                onPress={() => setActiveGroupTab('chat')}
              >
                <Text
                  style={[
                    styles.activityTabText,
                    activeGroupTab === 'chat' && styles.activityTabTextActive,
                  ]}
                >
                  Chat
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.activityTabItem,
                  activeGroupTab === 'members' && styles.activityTabItemActive,
                ]}
                onPress={() => setActiveGroupTab('members')}
              >
                <Text
                  style={[
                    styles.activityTabText,
                    activeGroupTab === 'members' && styles.activityTabTextActive,
                  ]}
                >
                  Members ({participantCount || 1})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.activityTabItem,
                  activeGroupTab === 'details' && styles.activityTabItemActive,
                ]}
                onPress={() => setActiveGroupTab('details')}
              >
                <Text
                  style={[
                    styles.activityTabText,
                    activeGroupTab === 'details' && styles.activityTabTextActive,
                  ]}
                >
                  Details
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ── 5. Main Content Area ─────────────────────────────────── */}
          {isActivityChat && activeGroupTab === 'members' ? (
            /* Members Tab View */
            <ScrollView style={styles.membersScrollView} showsVerticalScrollIndicator={false}>
              <View style={styles.membersSectionHeader}>
                <Text style={styles.membersSectionTitle}>PARTICIPANTS ({participantCount || 1})</Text>
              </View>

              {isLoadingActivityDetails ? (
                <ActivityIndicator size="small" color="#FFFFFF" style={{ marginTop: 20 }} />
              ) : activityDetails?.participants && activityDetails.participants.length > 0 ? (
                activityDetails.participants.map((p: any) => {
                  const isHost = p.user_id === activityDetails.creator_id;
                  const profile = p.profile;
                  const name = profile?.first_name ? `${profile.first_name} ${profile.last_name || ''}`.trim() : 'Member';
                  const avatar = getCanonicalAvatarUrl(profile || { first_name: name });

                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={styles.memberRow}
                      onPress={() => navigation.navigate('PersonProfile', { userId: p.user_id })}
                      activeOpacity={0.7}
                    >
                      <Image source={{ uri: avatar }} style={styles.memberAvatar} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.memberName}>{name}</Text>
                        <Text style={styles.memberSubtitle}>
                          {isHost ? 'Host & Organizer' : 'Participant'}
                        </Text>
                      </View>
                      {isHost ? (
                        <View style={styles.hostBadge}>
                          <Ionicons name="shield-checkmark" size={12} color="#050505" />
                          <Text style={styles.hostBadgeText}>Host</Text>
                        </View>
                      ) : null}
                    </TouchableOpacity>
                  );
                })
              ) : (
                <View style={styles.emptyMembersBox}>
                  <Ionicons name="people-outline" size={32} color="#888E9B" />
                  <Text style={styles.emptyMembersText}>Loading members...</Text>
                </View>
              )}
            </ScrollView>
          ) : isActivityChat && activeGroupTab === 'details' ? (
            /* Details Tab View */
            <ScrollView style={styles.detailsScrollView} showsVerticalScrollIndicator={false}>
              <View style={styles.detailsCard}>
                <View style={styles.detailsHeaderRow}>
                  <View style={styles.detailsCategoryTag}>
                    <Text style={styles.detailsCategoryText}>
                      {activityDetails?.hobby?.name || 'Activity'}
                    </Text>
                  </View>
                  <Text style={styles.detailsSpotsBadge}>
                    {activityDetails?.max_participants || 10} Max Spots
                  </Text>
                </View>

                <Text style={styles.detailsTitle}>{activityTitle || activityDetails?.title}</Text>

                {activityDetails?.scheduled_at ? (
                  <View style={styles.detailsMetaRow}>
                    <Ionicons name="calendar-outline" size={16} color="#888E9B" />
                    <Text style={styles.detailsMetaText}>
                      {new Date(activityDetails.scheduled_at).toLocaleDateString([], {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                ) : null}

                {activityDetails?.location_name ? (
                  <View style={styles.detailsMetaRow}>
                    <Ionicons name="location-outline" size={16} color="#888E9B" />
                    <Text style={styles.detailsMetaText}>{activityDetails.location_name}</Text>
                  </View>
                ) : null}

                {activityDetails?.price_per_spot ? (
                  <View style={styles.detailsMetaRow}>
                    <Ionicons name="cash-outline" size={16} color="#888E9B" />
                    <Text style={styles.detailsMetaText}>
                      ₹{activityDetails.price_per_spot} per spot
                    </Text>
                  </View>
                ) : null}

                {activityDetails?.description ? (
                  <View style={styles.detailsDescBox}>
                    <Text style={styles.detailsDescText}>{activityDetails.description}</Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  style={styles.viewFullActivityBtn}
                  onPress={() => {
                    if (activityId) {
                      navigation.navigate('ActivityDetail', { activityId });
                    }
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.viewFullActivityBtnText}>View Full Activity Details</Text>
                  <Ionicons name="arrow-forward" size={16} color="#050505" />
                </TouchableOpacity>
              </View>
            </ScrollView>
          ) : (
            /* Chat Tab View */
            <View style={styles.messagesContainer}>
              {renderWallpaperContent(
                isLoading ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color="#CCC" />
                  </View>
                ) : (
                  <FlatList
                    ref={flatListRef}
                    style={styles.messageList}
                    data={visibleMessages}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.messageListContent}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    initialNumToRender={20}
                    maxToRenderPerBatch={10}
                    windowSize={9}
                    removeClippedSubviews={Platform.OS === 'android'}
                    onScrollToIndexFailed={({ index }) => {
                      setTimeout(() => {
                        flatListRef.current?.scrollToIndex({
                          index,
                          animated: true,
                          viewPosition: 0.5,
                        });
                      }, 180);
                    }}
                    onContentSizeChange={() => {
                      if (!hasInitialScrolledRef.current && visibleMessages.length > 0) {
                        hasInitialScrolledRef.current = true;
                        flatListRef.current?.scrollToEnd({ animated: false });
                      }
                    }}
                    ListHeaderComponent={
                      <View style={styles.dateHeader}>
                        <View style={styles.dateBadge}>
                          <Text style={styles.dateBadgeText}>
                            {isActivityChat ? 'Group Coordination' : 'Direct Conversation'}
                          </Text>
                        </View>
                      </View>
                    }
                    renderItem={({ item, index }) => {
                      const isMe = item.sender_id === user?.id;
                      const prevMessage = index > 0 ? visibleMessages[index - 1] : null;
                      const isSameSenderAsPrev = !!prevMessage && prevMessage.sender_id === item.sender_id;
                      const messageAttachments = getMessageAttachments(item);
                      const isImage = messageAttachments.length > 0;
                      const cardType = detectCardType(item.content);
                      const reactions = reactionsMap[item.id] || {};

                      // Extract reply quote if exists
                      let replyAuthor = '';
                      let replySnippet = '';
                      let bubbleContent = item.content;

                      if (cardType === 'reply') {
                        const parsed = parseReply(item.content);
                        if (parsed.reply) {
                          replyAuthor = parsed.reply.author;
                          replySnippet = parsed.reply.text;
                        }
                        bubbleContent = parsed.text;
                      }

                      const singleAttachment = messageAttachments.length === 1 ? messageAttachments[0] : null;
                      const isStandaloneAttachmentMedia =
                        singleAttachment?.kind === 'video' || singleAttachment?.kind === 'audio';
                      const captionText =
                        bubbleContent && bubbleContent !== '🎥 Video' && !bubbleContent.startsWith('📷')
                          ? bubbleContent
                          : undefined;

                      const renderExternalFooter = () => (
                        <View style={[styles.standaloneMediaFooter, !isMe && { justifyContent: 'flex-start' }]}>
                          <Text style={[styles.timestamp, { color: glass.textMuted }]}>
                            {formatTime(item.created_at)}
                          </Text>
                          {isMe && !isActivityChat && (
                            <View style={styles.tickContainer}>
                              {item.read_at ? (
                                <Ionicons name="checkmark-done" size={14} color="#E5C49A" />
                              ) : item.delivered_at ? (
                                <Ionicons name="checkmark-done" size={14} color={glass.textMuted} style={{ opacity: 0.75 }} />
                              ) : (
                                <Ionicons name="checkmark" size={14} color={glass.textMuted} style={{ opacity: 0.6 }} />
                              )}
                            </View>
                          )}
                        </View>
                      );

                      return (
                        <TouchableOpacity
                          activeOpacity={0.92}
                          onLongPress={() => {
                            setSelectedMessage(item);
                            setIsMessageOptionsVisible(true);
                          }}
                          delayLongPress={350}
                        >
                          <View
                            style={[
                              styles.bubbleWrapper,
                              isMe ? styles.bubbleWrapperMe : styles.bubbleWrapperPartner,
                            ]}
                          >
                            {/* Sender label in group chats (omitted for consecutive messages from same sender) */}
                            {isActivityChat && !isMe && !isSameSenderAsPrev && item.sender_name && (
                              <Text style={[styles.groupSenderLabel, { color: glass.textSecondary }]}>{item.sender_name}</Text>
                            )}

                            {/* Quoted reply banner if present */}
                            {replyAuthor ? (
                              <ReplyQuoteView author={replyAuthor} snippet={replySnippet} />
                            ) : null}

                            {/* Bubble Content: Check for structured cards, standalone video/voice, or text/collage bubble */}
                            {cardType === 'activity' ? (
                              (() => {
                                const data = parseCardData<ActivityCardData>(item.content, '[ACTIVITY_CARD]:');
                                return data ? (
                                  <ActivityCardView
                                    data={data}
                                    onPress={(actId) => navigation.navigate('ActivityDetail', { activityId: actId })}
                                  />
                                ) : null;
                              })()
                            ) : cardType === 'venue' ? (
                              (() => {
                                const data = parseCardData<VenueCardData>(item.content, '[VENUE_CARD]:');
                                return data ? (
                                  <VenueCardView
                                    data={data}
                                    onPress={(venueId) => setSelectedVenueId(venueId)}
                                  />
                                ) : null;
                              })()
                            ) : cardType === 'profile' ? (
                              (() => {
                                const data = parseCardData<ProfileCardData>(item.content, '[PROFILE_CARD]:');
                                return data ? (
                                  <ProfileCardView
                                    data={data}
                                    onPress={(targetUserId) => navigation.navigate('PersonProfile', { userId: targetUserId })}
                                  />
                                ) : null;
                              })()
                            ) : cardType === 'poll' ? (
                              (() => {
                                const data = parseCardData<PollCardData>(item.content, '[POLL_CARD]:');
                                return data ? (
                                  <PollCardView
                                    data={data}
                                    currentUserId={user?.id || ''}
                                    onVote={(pollId, optionId) => handleVotePoll(item.id, data, optionId)}
                                  />
                                ) : null;
                              })()
                            ) : cardType === 'location' ? (
                              (() => {
                                const data = parseCardData<LocationCardData>(item.content, '[LOCATION_CARD]:');
                                return data ? <LocationCardView data={data} /> : null;
                              })()
                            ) : cardType === 'document' ? (
                              (() => {
                                const data = parseCardData<DocumentCardData>(item.content, '[DOCUMENT_CARD]:');
                                return data ? (
                                  <DocumentCardView
                                    data={data}
                                    onPress={() => AppDialog.info(data.title, 'Document ready to view/download.')}
                                  />
                                ) : null;
                              })()
                            ) : cardType === 'voice' ? (
                              (() => {
                                const data = parseCardData<VoiceCardData>(item.content, '[VOICE_CARD]:');
                                return data ? (
                                  <View>
                                    <VoiceCardView data={data} isMine={isMe} />
                                    {renderExternalFooter()}
                                  </View>
                                ) : null;
                              })()
                            ) : cardType === 'video' ? (
                              (() => {
                                const data = parseCardData<VideoCardData>(item.content, '[VIDEO_CARD]:');
                                return data ? (
                                  <View>
                                    <VideoCardView data={data} onPress={(url) => handleOpenVideo(url)} />
                                    {renderExternalFooter()}
                                  </View>
                                ) : null;
                              })()
                            ) : isStandaloneAttachmentMedia && singleAttachment ? (
                              /* Single Video or Audio attachment rendered standalone without double bubble frame */
                              <View>
                                {singleAttachment.kind === 'video' ? (
                                  <VideoCardView
                                    data={{
                                      mediaPath: singleAttachment.path,
                                      duration: singleAttachment.duration,
                                      caption: captionText,
                                    }}
                                    onPress={(url) => handleOpenVideo(url)}
                                  />
                                ) : (
                                  <VoiceCardView
                                    data={{
                                      mediaPath: singleAttachment.path,
                                      duration: singleAttachment.duration,
                                    }}
                                    isMine={isMe}
                                  />
                                )}
                                {renderExternalFooter()}
                              </View>
                            ) : (
                              /* Standard Text or Image/Collage Bubble */
                              <View
                                style={[
                                  styles.bubble,
                                  isMe
                                    ? [styles.bubbleMe, { backgroundColor: glass.controlActiveBg, borderColor: glass.borderColor.primary }]
                                    : [styles.bubblePartner, { backgroundColor: glass.surfaceBg.primary, borderColor: glass.borderColor.secondary }],
                                  isImage && styles.bubbleImage,
                                ]}
                              >
                                {isImage ? (
                                  <View>
                                    <MediaCollage
                                      attachments={messageAttachments}
                                      onPress={(startIndex) => {
                                        setViewerAttachments(messageAttachments);
                                        setViewerInitialIndex(startIndex);
                                        setViewerIndex(startIndex);
                                        setIsViewerModalVisible(true);
                                      }}
                                    />
                                    {captionText ? (
                                      <Text
                                        style={[
                                          styles.bubbleText,
                                          isMe
                                            ? [styles.bubbleTextMe, { color: glass.controlActiveText }]
                                            : [styles.bubbleTextPartner, { color: glass.textPrimary }],
                                          styles.mediaCaption,
                                        ]}
                                      >
                                        {captionText}
                                      </Text>
                                    ) : null}
                                  </View>
                                ) : (
                                  <Text
                                    style={[
                                      styles.bubbleText,
                                      isMe ? [styles.bubbleTextMe, { color: glass.controlActiveText }] : [styles.bubbleTextPartner, { color: glass.textPrimary }],
                                    ]}
                                  >
                                    {bubbleContent}
                                  </Text>
                                )}

                                <View style={[styles.bubbleFooter, isImage && styles.bubbleFooterImage]}>
                                  <Text
                                    style={[
                                      styles.timestamp,
                                      isMe ? [styles.timestampMe, { color: glass.controlActiveText, opacity: 0.65 }] : [styles.timestampPartner, { color: glass.textMuted }],
                                    ]}
                                  >
                                    {formatTime(item.created_at)}
                                  </Text>
                                  {isMe && !isActivityChat && (
                                    <View style={styles.tickContainer}>
                                      {item.read_at ? (
                                        <Ionicons name="checkmark-done" size={14} color={glass.controlActiveText} />
                                      ) : item.delivered_at ? (
                                        <Ionicons name="checkmark-done" size={14} color={glass.controlActiveText} style={{ opacity: 0.55 }} />
                                      ) : (
                                        <Ionicons name="checkmark" size={14} color={glass.controlActiveText} style={{ opacity: 0.45 }} />
                                      )}
                                    </View>
                                  )}
                                </View>
                              </View>
                            )}

                            {/* Reactions Row */}
                            <ReactionsRowView
                              reactions={reactions}
                              currentUserId={user?.id || ''}
                              onToggleReaction={(emoji) => {
                                setSelectedMessage(item);
                                handleToggleReaction(emoji);
                              }}
                            />
                          </View>
                        </TouchableOpacity>
                      );
                    }}
                    ListEmptyComponent={
                      <View style={styles.emptyContainer}>
                        <View style={styles.emptyIconCircle}>
                          <Ionicons
                            name={isActivityChat ? 'people-outline' : 'chatbubble-ellipses-outline'}
                            size={28}
                            color={glass.textMuted}
                          />
                        </View>
                        <Text style={[styles.emptyTitle, { color: glass.textPrimary }]}>
                          {isActivityChat ? 'Welcome to the Group!' : `Say hi to ${partnerName}!`}
                        </Text>
                        <Text style={[styles.emptySubtitle, { color: glass.textMuted }]}>
                          {isActivityChat
                            ? 'Coordinate details, meeting points and match gear with participants.'
                            : "You're connected! Suggest a time to enjoy your hobby together."}
                        </Text>
                      </View>
                    }
                  />
                )
              )}
            </View>
          )}

          {/* ── 6. Message Input Bar & Active Action Banners ─────────── */}
          {(activeGroupTab === 'chat' || !isActivityChat) && (
            <View
              style={[
                styles.bottomInputWrapper,
                {
                  backgroundColor: glass.canvasBg,
                  borderTopColor: glass.divider,
                  paddingBottom: isKeyboardVisible ? Spacing[2] : Math.max(Spacing[2.5], insets.bottom),
                },
              ]}
            >
              {/* Replying Banner */}
              {replyingTo && (
                <View style={styles.activeActionBanner}>
                  <Ionicons name="arrow-undo" size={14} color={glass.textPrimary} />
                  <View style={{ flex: 1, marginHorizontal: 8 }}>
                    <Text style={styles.actionBannerTitle}>
                      Replying to {replyingTo.sender_name || (replyingTo.sender_id === user?.id ? 'You' : partnerName)}
                    </Text>
                    <Text style={styles.actionBannerSnippet} numberOfLines={1}>
                      {replyingTo.content.replace(/\[.*?\]:?\{.*?\}/g, 'Card')}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setReplyingTo(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Ionicons name="close" size={18} color={glass.textMuted} />
                  </TouchableOpacity>
                </View>
              )}

              {/* Editing Banner */}
              {editingMessage && (
                <View style={styles.activeActionBanner}>
                  <Ionicons name="create" size={14} color={glass.textPrimary} />
                  <View style={{ flex: 1, marginHorizontal: 8 }}>
                    <Text style={styles.actionBannerTitle}>Editing Message</Text>
                    <Text style={styles.actionBannerSnippet} numberOfLines={1}>
                      {editingMessage.content}
                    </Text>
                  </View>
                  <TouchableOpacity
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    onPress={() => {
                      setEditingMessage(null);
                      setInputText('');
                    }}
                  >
                    <Ionicons name="close" size={18} color={glass.textMuted} />
                  </TouchableOpacity>
                </View>
              )}

              {/* Selected files remain local and removable until Send succeeds. */}
              {pendingMedia.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pendingMediaRow} keyboardShouldPersistTaps="handled">
                  {pendingMedia.map((attachment, index) => (
                    <View key={`${attachment.uri}_${index}`} style={styles.pendingMediaTile}>
                      {attachment.kind === 'image' ? (
                        <Image source={{ uri: attachment.uri }} style={styles.pendingMediaImage} resizeMode="cover" />
                      ) : (
                        <View style={styles.pendingVideoTile}><Ionicons name="videocam" size={20} color="#E9E4DC" /></View>
                      )}
                      <TouchableOpacity style={styles.pendingRemoveButton} onPress={() => removePendingMedia(attachment.uri)} disabled={isSending} accessibilityLabel="Remove attachment">
                        <Ionicons name="close" size={13} color="#050505" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              )}

              {composerFeedback && (
                <View style={styles.composerFeedbackRow}>
                  <Text style={styles.composerFeedbackText}>{composerFeedback}</Text>
                  {pendingMedia.length > 0 && !isSending && (
                    <TouchableOpacity onPress={handleSend} style={styles.composerRetryButton}><Text style={styles.composerRetryText}>Retry</Text></TouchableOpacity>
                  )}
                  {voiceRetry && !isUploadingAudio && (
                    <>
                      <TouchableOpacity onPress={() => sendVoiceRecording(voiceRetry.uri, voiceRetry.duration)} style={styles.composerRetryButton}><Text style={styles.composerRetryText}>Retry voice</Text></TouchableOpacity>
                      <TouchableOpacity onPress={() => { deleteTemporaryRecording(voiceRetry.uri); setVoiceRetry(null); voiceMessageIdRef.current = null; setComposerFeedback(null); }} style={styles.composerDiscardButton}><Text style={styles.composerDiscardText}>Discard</Text></TouchableOpacity>
                    </>
                  )}
                </View>
              )}

              <View style={[styles.inputContainer, isRecording && styles.inputContainerRecording]}>
                {isRecording ? (
                  <View style={styles.recordingInlineStatus} pointerEvents="none">
                    <View style={[styles.recordingDot, isRecordingCancelled && styles.recordingDotCancelled]} />
                    <Text style={[styles.recordingLabel, { color: glass.textPrimary }]}>{isRecordingCancelled ? 'Release to cancel' : 'Recording'}</Text>
                    <Text style={[styles.recordingTimer, { color: glass.textPrimary }]}>{`${String(Math.floor(recordingDuration / 60)).padStart(2, '0')}:${String(recordingDuration % 60).padStart(2, '0')}`}</Text>
                    {!isRecordingCancelled && <Text style={[styles.recordingHint, { color: glass.textMuted }]}>Slide left to cancel</Text>}
                  </View>
                ) : (
                  <>
                    <TouchableOpacity
                      style={styles.attachButton}
                      onPress={() => setIsShareMenuVisible(true)}
                      disabled={isSending || isUploadingMedia}
                      hitSlop={{ top: 8, bottom: 8, left: 6, right: 4 }}
                      accessibilityLabel="Share options"
                    >
                      <Ionicons name="add" size={24} color={glass.textMuted} />
                    </TouchableOpacity>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.control,
                          color: glass.textPrimary,
                        },
                      ]}
                      placeholder="Message..."
                      placeholderTextColor={glass.textMuted}
                      value={inputText}
                      onChangeText={setInputText}
                      maxLength={1000}
                      autoCapitalize="sentences"
                      autoCorrect
                      multiline
                    />
                    <TouchableOpacity
                      style={styles.inputIconBtn}
                      onPress={handlePickMedia}
                      disabled={isSending || isUploadingMedia}
                      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                      accessibilityLabel="Select photo or video"
                    >
                      <Ionicons name="image-outline" size={22} color={glass.textMuted} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.inputIconBtn}
                      onPress={handleTakePhoto}
                      disabled={isSending || isUploadingMedia}
                      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                      accessibilityLabel="Camera"
                    >
                      <Ionicons name="camera-outline" size={22} color={glass.textMuted} />
                    </TouchableOpacity>
                  </>
                )}

                {isRecording ? (
                  <Pressable key="voice-control" style={[styles.micButton, styles.micButtonRecording, isRecordingCancelled && styles.micButtonCancelling]} onTouchMove={handleRecordingMove} onPressOut={() => finishVoiceRecording()} accessibilityLabel="Release to send voice message">
                    <Ionicons name={isRecordingCancelled ? 'close' : 'mic'} size={20} color="#050505" />
                  </Pressable>
                ) : inputText.trim().length > 0 || pendingMedia.length > 0 ? (
                  <TouchableOpacity
                    style={[styles.sendButton, { backgroundColor: glass.controlActiveBg }, isSending && styles.sendButtonDisabled]}
                    onPress={handleSend}
                    disabled={isSending || isUploadingMedia}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    accessibilityLabel="Send message and attachments"
                  >
                    {isSending ? <ActivityIndicator size="small" color={glass.controlActiveText} /> : <Ionicons name="send" size={16} color={glass.controlActiveText} style={styles.sendIcon} />}
                  </TouchableOpacity>
                ) : (
                  <Pressable
                    key="voice-control"
                    style={[styles.micButton, { backgroundColor: glass.surfaceBg.control, borderColor: glass.borderColor.control }]}
                    onPressIn={handleStartRecording}
                    onTouchMove={handleRecordingMove}
                    onPressOut={() => { micPressedRef.current = false; finishVoiceRecording(); }}
                    disabled={isSending || isUploadingMedia || isUploadingAudio || !!voiceRetry}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    accessibilityLabel="Press and hold to record a voice message"
                  >
                    <Ionicons name="mic-outline" size={20} color={glass.textMuted} />
                  </Pressable>
                )}
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>

      {/* ── 7. Share Menu Modal (8 Options) ───────────────────────── */}
      <Modal
        visible={isShareMenuVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsShareMenuVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setIsShareMenuVisible(false)}
        >
          <View style={styles.shareSheet} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHandle} />
            <View style={styles.shareSheetHeader}>
              <Text style={styles.shareSheetTitle}>Share</Text>
              <TouchableOpacity
                onPress={() => setIsShareMenuVisible(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {shareMenuItems.map((item) => (
              <TouchableOpacity
                key={item.key}
                style={styles.shareMenuItem}
                onPress={item.onPress}
                activeOpacity={0.7}
              >
                <View style={styles.shareMenuIconBox}>
                  <Ionicons name={item.icon as any} size={20} color="#FFFFFF" />
                </View>
                <Text style={styles.shareMenuLabel}>{item.label}</Text>
                <Ionicons name="chevron-forward" size={16} color="#555" />
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ── 8. Message Options Modal (Reactions + Actions) ─────────── */}
      <Modal
        visible={isMessageOptionsVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsMessageOptionsVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setIsMessageOptionsVisible(false)}
        >
          <View style={styles.messageOptionsSheet} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHandle} />

            {/* Reaction row */}
            <View style={styles.reactionRow}>
              {['❤️', '👍', '😂', '😮', '😢', '🔥'].map((emoji) => (
                <TouchableOpacity
                  key={emoji}
                  style={styles.reactionBtn}
                  onPress={() => handleToggleReaction(emoji)}
                >
                  <Text style={styles.reactionEmoji}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {selectedMessage && (
              <View style={styles.messagePreviewBox}>
                <Text style={styles.messagePreviewText} numberOfLines={2}>
                  {selectedMessage.content.replace(/\[.*?\]:?\{.*?\}/g, 'Card')}
                </Text>
                <Text style={styles.messagePreviewTime}>
                  {formatTime(selectedMessage.created_at)}
                </Text>
              </View>
            )}

            {selectedMessage &&
              getMessageOptions(selectedMessage).map((opt) => (
                <TouchableOpacity
                  key={opt.key}
                  style={styles.messageOptionRow}
                  onPress={opt.onPress}
                  activeOpacity={0.7}
                >
                  <Ionicons name={opt.icon as any} size={18} color={opt.color || '#CCCCCC'} />
                  <Text
                    style={[styles.messageOptionLabel, opt.color ? { color: opt.color } : null]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ── 9. Supporting Picker Modals ────────────────────────────── */}
      {/* Venue Picker */}
      <VenuePickerModal
        visible={isVenuePickerVisible}
        onClose={() => setIsVenuePickerVisible(false)}
        onSelectVenue={(v) => {
          sendStructuredCard('[VENUE_CARD]:', {
            id: v.id,
            name: v.name,
            address: v.address,
            distance: v.distance,
            rating: v.rating,
            sports: v.sports,
            image: v.image,
          });
        }}
      />

      {/* Contact Picker */}
      <ContactPickerModal
        visible={isContactPickerVisible}
        currentUserId={user?.id || ''}
        onClose={() => setIsContactPickerVisible(false)}
        onSelectContact={(c) => {
          sendStructuredCard('[PROFILE_CARD]:', c);
        }}
      />

      {/* Poll Creator */}
      <PollCreatorModal
        visible={isPollCreatorVisible}
        onClose={() => setIsPollCreatorVisible(false)}
        onCreatePoll={(question, options) => {
          const pollData: PollCardData = {
            id: `poll_${Date.now()}`,
            question,
            creatorId: user?.id,
            options: options.map((opt, i) => ({
              id: `opt_${i + 1}`,
              text: opt,
              votes: [],
            })),
          };
          sendStructuredCard('[POLL_CARD]:', pollData);
        }}
      />

      {/* Document Picker */}
      <DocumentPickerModal
        visible={isDocumentPickerVisible}
        onClose={() => setIsDocumentPickerVisible(false)}
        onSelectDocument={(doc) => {
          sendStructuredCard('[DOCUMENT_CARD]:', {
            title: doc.title,
            format: doc.format,
            size: doc.size,
          });
        }}
      />

      {/* Forward Message Modal */}
      <ForwardMessageModal
        visible={isForwardModalVisible}
        currentUserId={user?.id || ''}
        onClose={() => setIsForwardModalVisible(false)}
        onForwardTo={async (target) => {
          if (!selectedMessage || !user?.id) return;
          try {
            await ChatService.sendMessage(
              target.connectionId,
              user.id,
              target.receiverId,
              selectedMessage.content
            );
            AppDialog.info('Forwarded', `Message forwarded to ${target.name}.`);
          } catch {
            AppDialog.error('Error', 'Could not forward message.');
          }
        }}
      />

      {/* Wallpaper Selector */}
      <WallpaperSelectorModal
        visible={isWallpaperModalVisible}
        currentWallpaper={chatWallpaper}
        onClose={() => setIsWallpaperModalVisible(false)}
        onSelectWallpaper={async (key) => {
          setChatWallpaper(key);
          await AsyncStorage.setItem(`@chat_wallpaper_${chatId}`, key);
        }}
      />

      {/* Activity Share Modal */}
      <ActivityShareModal
        visible={isActivityShareModalVisible}
        currentUserId={user?.id || ''}
        onClose={() => setIsActivityShareModalVisible(false)}
        onCreateNew={() => setIsPlanModalVisible(true)}
        onSelectExisting={(act) => {
          sendStructuredCard('[ACTIVITY_CARD]:', {
            id: act.id,
            title: act.title,
            category: act.hobby?.name || 'Activity',
            scheduled_at: act.scheduled_at,
            location_name: act.location_name,
            participant_count: act.participant_count || 1,
            max_participants: act.max_participants || 10,
          });
        }}
      />

      {/* ── 10. Chat Info Modal ────────────────────────────────────── */}
      <Modal
        visible={isChatInfoVisible}
        transparent={false}
        animationType="slide"
        onRequestClose={() => setIsChatInfoVisible(false)}
      >
        <SafeAreaView style={styles.chatInfoContainer} edges={['top']}>
          <View style={styles.chatInfoHeader}>
            <TouchableOpacity
              onPress={() => setIsChatInfoVisible(false)}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.chatInfoHeaderTitle}>
              {isActivityChat ? activityTitle : partnerName}
            </Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView style={styles.chatInfoContent} showsVerticalScrollIndicator={false}>
            {/* Profile section */}
            <View style={styles.chatInfoProfileSection}>
              {isActivityChat ? (
                <View style={styles.chatInfoGroupAvatar}>
                  <Ionicons name="people" size={32} color="#FFFFFF" />
                </View>
              ) : (
                <Image source={{ uri: avatarUrl }} style={styles.chatInfoAvatar} />
              )}
              <Text style={styles.chatInfoName}>
                {isActivityChat ? activityTitle : partnerName}
              </Text>
              <Text style={styles.chatInfoSubtitle}>
                {isActivityChat
                  ? `${participantCount || 1} members`
                  : sharedHobby || 'Direct Connection'}
              </Text>
            </View>

            {/* Quick action buttons */}
            <View style={styles.chatInfoQuickActions}>
              <TouchableOpacity
                style={styles.chatInfoQuickBtn}
                onPress={() => {
                  setIsChatInfoVisible(false);
                  setIsSearchActive(true);
                }}
              >
                <View style={styles.chatInfoQuickIcon}>
                  <Ionicons name="search-outline" size={20} color="#FFFFFF" />
                </View>
                <Text style={styles.chatInfoQuickLabel}>Search</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.chatInfoQuickBtn}
                onPress={async () => {
                  const newMute = !isMuted;
                  setIsMuted(newMute);
                  await AsyncStorage.setItem(`@chat_muted_${chatId}`, String(newMute));
                  AppDialog.info(
                    newMute ? 'Chat Muted' : 'Chat Unmuted',
                    newMute ? 'Notifications are disabled.' : 'Notifications are enabled.'
                  );
                }}
              >
                <View style={styles.chatInfoQuickIcon}>
                  <Ionicons
                    name={isMuted ? 'notifications-outline' : 'notifications-off-outline'}
                    size={20}
                    color="#FFFFFF"
                  />
                </View>
                <Text style={styles.chatInfoQuickLabel}>{isMuted ? 'Unmute' : 'Mute'}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.chatInfoQuickBtn}
                onPress={() => {
                  setIsChatInfoVisible(false);
                  setIsWallpaperModalVisible(true);
                }}
              >
                <View style={styles.chatInfoQuickIcon}>
                  <Ionicons name="color-palette-outline" size={20} color="#FFFFFF" />
                </View>
                <Text style={styles.chatInfoQuickLabel}>Wallpaper</Text>
              </TouchableOpacity>
            </View>

            {/* Info options */}
            <View style={styles.chatInfoSection}>
              <TouchableOpacity
                style={styles.chatInfoRow}
                onPress={() => setIsMediaViewerModalVisible(true)}
              >
                <Ionicons name="images-outline" size={18} color="#FFFFFF" />
                <Text style={styles.chatInfoRowText}>Media, Links and Files</Text>
                <Text style={styles.chatInfoRowCount}>
                  {sharedMediaAttachments.length + messages.filter((m) => m.content.startsWith('[') && !m.media_path).length}
                </Text>
                <Ionicons name="chevron-forward" size={16} color="#555" />
              </TouchableOpacity>

              {isActivityChat && (
                <TouchableOpacity
                  style={styles.chatInfoRow}
                  onPress={() => {
                    setIsChatInfoVisible(false);
                    setActiveGroupTab('members');
                  }}
                >
                  <Ionicons name="people-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.chatInfoRowText}>Members</Text>
                  <Text style={styles.chatInfoRowCount}>{participantCount || 1}</Text>
                  <Ionicons name="chevron-forward" size={16} color="#555" />
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.chatInfoRow}
                onPress={() => {
                  setIsChatInfoVisible(false);
                  setIsPlanModalVisible(true);
                }}
              >
                <Ionicons name="calendar-outline" size={18} color="#FFFFFF" />
                <Text style={styles.chatInfoRowText}>Schedule New Activity</Text>
                <Ionicons name="chevron-forward" size={16} color="#555" />
              </TouchableOpacity>
            </View>

            {/* Safety section */}
            {!isActivityChat && partnerId && (
              <View style={styles.chatInfoSection}>
                <TouchableOpacity
                  style={styles.chatInfoRow}
                  onPress={() => {
                    setIsChatInfoVisible(false);
                    setIsReportModalVisible(true);
                  }}
                >
                  <Ionicons name="flag-outline" size={18} color="#CCCCCC" />
                  <Text style={styles.chatInfoRowText}>Report {partnerName}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.chatInfoRow}
                  onPress={() => {
                    setIsChatInfoVisible(false);
                    handleBlockUser();
                  }}
                >
                  <Ionicons name="ban-outline" size={18} color="#CCCCCC" />
                  <Text style={styles.chatInfoRowText}>Block {partnerName}</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* ── 11. Media, Links and Files Viewer Modal ───────────────── */}
      <Modal
        visible={isMediaViewerModalVisible}
        transparent={false}
        animationType="slide"
        onRequestClose={() => setIsMediaViewerModalVisible(false)}
      >
        <SafeAreaView style={styles.chatInfoContainer} edges={['top']}>
          <View style={styles.chatInfoHeader}>
            <TouchableOpacity onPress={() => setIsMediaViewerModalVisible(false)}>
              <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.chatInfoHeaderTitle}>Media, Links and Files</Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView style={{ flex: 1, padding: Spacing[4] }} showsVerticalScrollIndicator={false}>
            <Text style={[styles.fieldLabel, { marginBottom: Spacing[3] }]}>SHARED PHOTOS</Text>
            <View style={styles.mediaGrid}>
              {sharedGalleryAttachments.length === 0 ? (
                <Text style={styles.emptyGalleryText}>No photos shared yet in this chat.</Text>
              ) : (
                sharedGalleryAttachments.map((attachment, index) => (
                  <View key={attachment.path} style={styles.mediaGridItem}>
                    <MediaCollage
                      attachments={[attachment]}
                      compact
                      onPress={() => {
                        setViewerAttachments(sharedGalleryAttachments);
                        setViewerInitialIndex(index);
                        setViewerIndex(index);
                        setIsViewerModalVisible(true);
                      }}
                    />
                  </View>
                ))
              )}
            </View>

            <Text style={[styles.fieldLabel, { marginTop: Spacing[6], marginBottom: Spacing[3] }]}>
              DOCUMENTS & CARDS
            </Text>
            {messages.filter((m) => m.content.startsWith('[')).length === 0 ? (
              <Text style={styles.emptyGalleryText}>No shared cards or documents.</Text>
            ) : (
              messages
                .filter((m) => m.content.startsWith('['))
                .map((m) => (
                  <View key={m.id} style={{ marginBottom: Spacing[3] }}>
                    {detectCardType(m.content) === 'activity' ? (
                      (() => {
                        const data = parseCardData<ActivityCardData>(m.content, '[ACTIVITY_CARD]:');
                        return data ? (
                          <ActivityCardView
                            data={data}
                            onPress={(actId) => navigation.navigate('ActivityDetail', { activityId: actId })}
                          />
                        ) : null;
                      })()
                    ) : detectCardType(m.content) === 'venue' ? (
                      (() => {
                        const data = parseCardData<VenueCardData>(m.content, '[VENUE_CARD]:');
                        return data ? (
                          <VenueCardView
                            data={data}
                            onPress={(vId) => setSelectedVenueId(vId)}
                          />
                        ) : null;
                      })()
                    ) : detectCardType(m.content) === 'document' ? (
                      (() => {
                        const data = parseCardData<DocumentCardData>(m.content, '[DOCUMENT_CARD]:');
                        return data ? (
                          <DocumentCardView
                            data={data}
                            onPress={() => AppDialog.info(data.title, 'Document ready.')}
                          />
                        ) : null;
                      })()
                    ) : null}
                  </View>
                ))
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* ── 12. Chat Options Menu ─────────────────────────────────── */}
      <Modal
        visible={isOptionsMenuVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsOptionsMenuVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setIsOptionsMenuVisible(false)}
        >
          <View style={styles.optionsSheet} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Chat Options</Text>

            <TouchableOpacity
              style={styles.sheetOption}
              onPress={() => {
                setIsOptionsMenuVisible(false);
                setIsChatInfoVisible(true);
              }}
            >
              <Ionicons name="information-circle-outline" size={18} color="#FFFFFF" style={styles.optionIcon} />
              <Text style={styles.optionText}>Chat Info</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sheetOption}
              onPress={() => {
                setIsOptionsMenuVisible(false);
                setIsWallpaperModalVisible(true);
              }}
            >
              <Ionicons name="color-palette-outline" size={18} color="#FFFFFF" style={styles.optionIcon} />
              <Text style={styles.optionText}>Change Wallpaper</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sheetOption}
              onPress={() => {
                setIsOptionsMenuVisible(false);
                setIsPlanModalVisible(true);
              }}
            >
              <Ionicons name="calendar-outline" size={18} color="#FFFFFF" style={styles.optionIcon} />
              <Text style={styles.optionText}>Plan Activity</Text>
            </TouchableOpacity>

            {!isActivityChat && partnerId && (
              <>
                <TouchableOpacity
                  style={styles.sheetOption}
                  onPress={() => {
                    setIsOptionsMenuVisible(false);
                    setIsReportModalVisible(true);
                  }}
                >
                  <Ionicons name="flag-outline" size={18} color="#CCCCCC" style={styles.optionIcon} />
                  <Text style={styles.optionText}>Report {partnerName}</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.sheetOption} onPress={handleBlockUser}>
                  <Ionicons name="ban-outline" size={18} color="#CCCCCC" style={styles.optionIcon} />
                  <Text style={styles.optionText}>Block {partnerName}</Text>
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity
              style={[styles.sheetOption, styles.cancelOption]}
              onPress={() => setIsOptionsMenuVisible(false)}
            >
              <Text style={styles.cancelOptionText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ── 13. Report Modal ──────────────────────────────────────── */}
      <Modal
        visible={isReportModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsReportModalVisible(false)}
      >
        <View style={styles.reportModalContainer}>
          <View style={styles.reportModalCard}>
            <View style={styles.reportHeader}>
              <Text style={styles.reportTitle}>Report {partnerName}</Text>
              <TouchableOpacity onPress={() => setIsReportModalVisible(false)}>
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <Text style={styles.reportSubtitle}>
              Report inappropriate behaviour, spam or unsafe content.
            </Text>

            {[
              'Spam or unwanted advertising',
              'Harassment or hate speech',
              'Inappropriate or offensive content',
              'Fake account or impersonation',
              'Other',
            ].map((reason) => (
              <TouchableOpacity
                key={reason}
                style={[
                  styles.reasonButton,
                  reportReason === reason && styles.reasonButtonActive,
                ]}
                onPress={() => setReportReason(reason)}
              >
                <View
                  style={[styles.radioCircle, reportReason === reason && styles.radioCircleActive]}
                />
                <Text style={styles.reasonText}>{reason}</Text>
              </TouchableOpacity>
            ))}

            <TextInput
              style={styles.reportDetailsInput}
              placeholder="Additional details (optional)..."
              placeholderTextColor="#666"
              value={reportDetails}
              onChangeText={setReportDetails}
              multiline
              maxLength={300}
            />

            <View style={styles.reportActionRow}>
              <TouchableOpacity
                style={styles.reportCancelBtn}
                onPress={() => setIsReportModalVisible(false)}
              >
                <Text style={styles.reportCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.reportSubmitBtn}
                onPress={handleSubmitReport}
                disabled={isSubmittingReport}
              >
                {isSubmittingReport ? (
                  <ActivityIndicator size="small" color="#050505" />
                ) : (
                  <Text style={styles.reportSubmitBtnText}>Submit Report</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── 15. Full-Screen Attachment Viewer ─────────────────────── */}
      <Modal
        visible={isViewerModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsViewerModalVisible(false)}
      >
        <View style={styles.viewerModalContainer}>
          <SafeAreaView style={styles.viewerSafeArea} edges={['top']}>
            <TouchableOpacity
              style={styles.viewerCloseBtn}
              onPress={() => setIsViewerModalVisible(false)}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Ionicons name="close" size={24} color="#050505" />
            </TouchableOpacity>
          </SafeAreaView>

          {viewerAttachments.length > 0 && (
            <FlatList
              key={`media-viewer-${viewerAttachments[0]?.path}-${viewerInitialIndex}`}
              horizontal
              pagingEnabled
              data={viewerAttachments}
              initialScrollIndex={Math.min(viewerInitialIndex, viewerAttachments.length - 1)}
              getItemLayout={(_, index) => ({ length: SCREEN_WIDTH, offset: SCREEN_WIDTH * index, index })}
              onMomentumScrollEnd={(event) => setViewerIndex(Math.round(event.nativeEvent.contentOffset.x / SCREEN_WIDTH))}
              showsHorizontalScrollIndicator={false}
              keyExtractor={(attachment) => attachment.path}
              renderItem={({ item }) => <FullScreenMediaItem attachment={item} onOpenVideo={handleOpenVideo} />}
            />
          )}
          {viewerAttachments.length > 1 && (
            <View style={styles.viewerCounter}>
              <Text style={styles.viewerCounterText}>{viewerIndex + 1} / {viewerAttachments.length}</Text>
            </View>
          )}
        </View>
      </Modal>

      {/* ── 16. Turf / Venue Detail & Booking Modal ─────────────────── */}
      <TurfDetailModal
        visible={!!selectedVenueId}
        venueId={selectedVenueId}
        onClose={() => setSelectedVenueId(null)}
      />

      {/* ── 17. Plan Something Modal ───────────────────────────────── */}
      <PlanSomethingModal
        visible={isPlanModalVisible}
        targetUser={
          partnerId ? { id: partnerId, first_name: partnerName, avatar_url: partnerAvatarUrl } : null
        }
        connectionId={activeConnectionId || connectionId}
        currentUserId={user?.id || ''}
        onClose={() => setIsPlanModalVisible(false)}
      />
    </SafeAreaView>
  );
}

// ── Styles (Strict Monochrome Dark Aesthetic) ──────────────────────
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#050505',
  },
  keyboardContainer: {
    flex: 1,
  },
  contentContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[2.5],
    backgroundColor: '#000000',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(233, 228, 220, 0.09)',
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#191B20',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing[2],
  },
  headerPartner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
  },
  partnerAvatar: {
    width: 38,
    height: 38,
    borderRadius: Radii.avatar,
    marginRight: Spacing[2.5],
    backgroundColor: '#111216',
  },
  groupAvatar: {
    width: 38,
    height: 38,
    borderRadius: Radii.avatar,
    marginRight: Spacing[2.5],
    backgroundColor: '#191B20',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextGroup: {
    flex: 1,
  },
  partnerName: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.card,
    color: '#E9E4DC',
  },
  partnerSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.metadata,
    color: '#9E9A93',
    marginTop: 1,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Pinned Banner
  pinnedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16181D',
    paddingHorizontal: Spacing[4],
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#23262F',
  },
  pinnedTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  pinnedSnippet: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#888E9B',
    marginTop: 1,
  },
  // In-Chat Search
  searchBarContainer: {
    backgroundColor: '#111317',
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: '#23262F',
    gap: 8,
  },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E2026',
    borderRadius: Radii.chip,
    paddingHorizontal: 10,
    height: 36,
    gap: 8,
  },
  searchInputField: {
    flex: 1,
    color: '#FFFFFF',
    fontFamily: FontFamily.regular,
    fontSize: 13,
  },
  searchFiltersRow: {
    flexDirection: 'row',
    gap: 6,
  },
  searchFilterChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.chip,
    backgroundColor: '#1A1D24',
    borderWidth: 1,
    borderColor: '#262933',
  },
  searchFilterChipActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  searchFilterText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#888E9B',
  },
  searchFilterTextActive: {
    color: '#050505',
    fontFamily: FontFamily.semiBold,
  },
  // Activity 3-Tab Bar
  activityTabBar: {
    flexDirection: 'row',
    backgroundColor: '#050505',
    borderBottomWidth: 1,
    borderBottomColor: '#23262F',
  },
  activityTabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activityTabItemActive: {
    borderBottomColor: '#FFFFFF',
  },
  activityTabText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#888E9B',
  },
  activityTabTextActive: {
    color: '#FFFFFF',
    fontFamily: FontFamily.semiBold,
  },
  // Members tab
  membersScrollView: {
    flex: 1,
    backgroundColor: '#0B0C0E',
    padding: Spacing[4],
  },
  membersSectionHeader: {
    marginBottom: Spacing[3],
  },
  membersSectionTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#888E9B',
    letterSpacing: 0.5,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1D24',
    gap: 12,
  },
  memberAvatar: {
    width: 40,
    height: 40,
    borderRadius: Radii.avatar,
    backgroundColor: '#1E2026',
  },
  memberName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  memberSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#888E9B',
    marginTop: 1,
  },
  hostBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.chip,
    gap: 4,
  },
  hostBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#050505',
  },
  emptyMembersBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyMembersText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#888E9B',
  },
  // Details tab
  detailsScrollView: {
    flex: 1,
    backgroundColor: '#0B0C0E',
    padding: Spacing[4],
  },
  detailsCard: {
    backgroundColor: '#16181D',
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: '#23262F',
    padding: Spacing[4],
  },
  detailsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[3],
  },
  detailsCategoryTag: {
    backgroundColor: '#23262F',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.chip,
  },
  detailsCategoryText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  detailsSpotsBadge: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#888E9B',
  },
  detailsTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.card,
    color: '#FFFFFF',
    marginBottom: Spacing[3],
  },
  detailsMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  detailsMetaText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#CCCCCC',
  },
  detailsDescBox: {
    marginTop: Spacing[3],
    paddingTop: Spacing[3],
    borderTopWidth: 1,
    borderTopColor: '#23262F',
  },
  detailsDescText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 20,
    color: '#CCCCCC',
  },
  viewFullActivityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: Radii.button,
    height: 42,
    gap: 8,
    marginTop: Spacing[5],
  },
  viewFullActivityBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#050505',
  },
  // Wallpaper background wrapper
  wallpaperBg: {
    flex: 1,
  },
  wallpaperDarkOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  messagesContainer: {
    flex: 1,
  },
  messageList: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageListContent: {
    paddingHorizontal: Spacing[3.5],
    paddingVertical: Spacing[3],
    flexGrow: 1,
  },
  dateHeader: {
    alignItems: 'center',
    marginBottom: Spacing[3],
  },
  dateBadge: {
    backgroundColor: '#16181D',
    paddingHorizontal: Spacing[3],
    paddingVertical: 3,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: '#23262F',
  },
  dateBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#888E9B',
  },
  bubbleWrapper: {
    flexDirection: 'column',
    marginBottom: Spacing[2],
  },
  bubbleWrapperMe: {
    alignItems: 'flex-end',
  },
  bubbleWrapperPartner: {
    alignItems: 'flex-start',
  },
  groupSenderLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#CCCCCC',
    marginBottom: 2,
    marginLeft: Spacing[2],
  },
  bubble: {
    maxWidth: '82%',
    paddingHorizontal: Spacing[3.5],
    paddingVertical: Spacing[2.5],
    borderRadius: 16,
  },
  bubbleMe: {
    backgroundColor: '#E9E4DC',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.25)',
    borderBottomRightRadius: 4,
  },
  bubblePartner: {
    backgroundColor: '#111216',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.10)',
    borderBottomLeftRadius: 4,
  },
  bubbleImage: {
    paddingHorizontal: Spacing[1.5],
    paddingTop: Spacing[1.5],
    paddingBottom: Spacing[1.5],
  },
  bubbleText: {
    fontFamily: FontFamily.regular,
    fontSize: 15,
    lineHeight: 21,
  },
  bubbleTextMe: {
    color: '#000000',
    fontFamily: FontFamily.medium,
  },
  bubbleTextPartner: {
    color: '#FFFFFF',
  },
  bubbleFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 3,
    gap: 4,
  },
  bubbleFooterImage: {
    marginTop: 4,
    paddingHorizontal: 4,
  },
  standaloneMediaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
    paddingHorizontal: 2,
    gap: 4,
  },
  mediaCaption: { marginTop: 7 },
  timestamp: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
  },
  timestampMe: {
    color: 'rgba(0, 0, 0, 0.56)',
  },
  timestampPartner: {
    color: '#9E9A93',
  },
  tickContainer: {
    marginLeft: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing[10],
    paddingHorizontal: Spacing[6],
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: 'rgba(233, 228, 220, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing[3],
  },
  emptyTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.card,
    color: '#E9E4DC',
    marginBottom: Spacing[1.5],
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.body,
    color: '#9E9A93',
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  // Bottom Input & Active Banners
  bottomInputWrapper: {
    backgroundColor: '#000000',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(233, 228, 220, 0.10)',
  },
  activeActionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111216',
    paddingHorizontal: Spacing[4],
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(233, 228, 220, 0.10)',
  },
  actionBannerTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#E9E4DC',
  },
  actionBannerSnippet: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#9E9A93',
    marginTop: 1,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing[2.5],
    paddingVertical: Spacing[2],
    borderTopWidth: 0,
    gap: 6,
  },
  inputContainerRecording: {
    backgroundColor: '#111216',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(233, 228, 220, 0.12)',
  },
  attachButton: {
    width: 34,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    flex: 1,
    minHeight: 38,
    maxHeight: 100,
    backgroundColor: '#191B20',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.14)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: '#E9E4DC',
  },
  inputIconBtn: {
    width: 32,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#191B20',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micButtonRecording: { backgroundColor: '#E5C49A', borderColor: '#E5C49A' },
  micButtonCancelling: { backgroundColor: '#873F37', borderColor: '#873F37' },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E5C49A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },
  sendIcon: {
    marginLeft: 2,
  },
  // Compact recording state within the composer.
  recordingInlineStatus: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minWidth: 0,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  recordingDotCancelled: { backgroundColor: '#777777' },
  recordingLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#FFFFFF',
  },
  recordingTimer: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#CCCCCC',
  },
  recordingHint: { flex: 1, textAlign: 'right', fontFamily: FontFamily.regular, fontSize: 10, color: '#888E9B' },
  pendingMediaRow: { paddingHorizontal: Spacing[3], paddingTop: Spacing[2], paddingBottom: Spacing[1], gap: 8 },
  pendingMediaTile: { width: 62, height: 62, borderRadius: 10, overflow: 'visible', backgroundColor: '#1E2026' },
  pendingMediaImage: { width: 62, height: 62, borderRadius: 10 },
  pendingVideoTile: { width: 62, height: 62, borderRadius: 10, backgroundColor: '#2A2D32', alignItems: 'center', justifyContent: 'center' },
  pendingRemoveButton: { position: 'absolute', top: -6, right: -6, width: 21, height: 21, borderRadius: 11, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#050505' },
  composerFeedbackRow: { minHeight: 30, paddingHorizontal: Spacing[3], paddingTop: Spacing[1], flexDirection: 'row', alignItems: 'center', gap: 10 },
  composerFeedbackText: { flex: 1, color: '#B7B7B7', fontFamily: FontFamily.regular, fontSize: 11 },
  composerRetryButton: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, borderWidth: 1, borderColor: '#64748B' },
  composerRetryText: { color: '#FFFFFF', fontFamily: FontFamily.semiBold, fontSize: 11 },
  composerDiscardButton: { paddingHorizontal: 6, paddingVertical: 5 },
  composerDiscardText: { color: '#888E9B', fontFamily: FontFamily.medium, fontSize: 11 },
  // Modals common
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#3A3F47',
    alignSelf: 'center',
    marginBottom: Spacing[3],
  },
  sheetTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.card,
    color: '#FFFFFF',
    marginBottom: Spacing[2],
    textAlign: 'center',
  },
  // Share sheet
  shareSheet: {
    backgroundColor: '#14161B',
    borderTopLeftRadius: Radii.sheet,
    borderTopRightRadius: Radii.sheet,
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[3],
    paddingBottom: Spacing[8],
    borderWidth: 1,
    borderColor: '#23262F',
  },
  shareSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[3],
  },
  shareSheetTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.section,
    color: '#FFFFFF',
  },
  shareMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: '#23262F',
  },
  shareMenuIconBox: {
    width: 36,
    height: 36,
    borderRadius: Radii.avatar,
    backgroundColor: '#1E2026',
    borderWidth: 1,
    borderColor: '#2D3238',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing[3],
  },
  shareMenuLabel: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: FontSize.body,
    color: '#FFFFFF',
  },
  // Message Options Sheet
  messageOptionsSheet: {
    backgroundColor: '#14161B',
    borderTopLeftRadius: Radii.sheet,
    borderTopRightRadius: Radii.sheet,
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[3],
    paddingBottom: Spacing[8],
    borderWidth: 1,
    borderColor: '#23262F',
  },
  reactionRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing[3],
    paddingVertical: Spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: '#23262F',
  },
  reactionBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#1E2026',
    borderWidth: 1,
    borderColor: '#2D3238',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reactionEmoji: {
    fontSize: 20,
  },
  messagePreviewBox: {
    backgroundColor: '#0B0C0E',
    borderRadius: Radii.card,
    padding: Spacing[3],
    marginBottom: Spacing[3],
    borderWidth: 1,
    borderColor: '#23262F',
  },
  messagePreviewText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.body,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  messagePreviewTime: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.metadata,
    color: '#888E9B',
  },
  messageOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[2.5],
    gap: Spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: '#23262F',
  },
  messageOptionLabel: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.body,
    color: '#FFFFFF',
    flex: 1,
  },
  // Chat Info
  chatInfoContainer: {
    flex: 1,
    backgroundColor: '#050505',
  },
  chatInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: '#1E2026',
  },
  chatInfoHeaderTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.card,
    color: '#FFFFFF',
  },
  chatInfoContent: {
    flex: 1,
  },
  chatInfoProfileSection: {
    alignItems: 'center',
    paddingVertical: Spacing[6],
  },
  chatInfoAvatar: {
    width: 80,
    height: 80,
    borderRadius: Radii.avatar,
    backgroundColor: '#16181D',
    marginBottom: Spacing[3],
  },
  chatInfoGroupAvatar: {
    width: 80,
    height: 80,
    borderRadius: Radii.avatar,
    backgroundColor: '#16181D',
    borderWidth: 1,
    borderColor: '#23262F',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing[3],
  },
  chatInfoName: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.section,
    color: '#FFFFFF',
    marginBottom: Spacing[1],
  },
  chatInfoSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.body,
    color: '#888E9B',
  },
  chatInfoQuickActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing[6],
    paddingBottom: Spacing[5],
    borderBottomWidth: 1,
    borderBottomColor: '#1E2026',
  },
  chatInfoQuickBtn: {
    alignItems: 'center',
    gap: Spacing[1.5],
  },
  chatInfoQuickIcon: {
    width: 44,
    height: 44,
    borderRadius: Radii.avatar,
    backgroundColor: '#16181D',
    borderWidth: 1,
    borderColor: '#23262F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatInfoQuickLabel: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.metadata,
    color: '#888E9B',
  },
  chatInfoSection: {
    paddingHorizontal: Spacing[5],
    paddingVertical: Spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: '#1E2026',
  },
  chatInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[3],
    gap: Spacing[3],
  },
  chatInfoRowText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: FontSize.body,
    color: '#FFFFFF',
  },
  chatInfoRowCount: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.metadata,
    color: '#888E9B',
    marginRight: Spacing[1],
  },
  fieldLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#888E9B',
    letterSpacing: 0.5,
  },
  mediaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  mediaGridItem: {
    width: (SCREEN_WIDTH - 48) / 3,
    height: (SCREEN_WIDTH - 48) / 3,
    borderRadius: Radii.card,
    overflow: 'hidden',
  },
  emptyGalleryText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#888E9B',
    marginTop: 4,
  },
  // Options Sheet
  optionsSheet: {
    backgroundColor: '#14161B',
    borderTopLeftRadius: Radii.sheet,
    borderTopRightRadius: Radii.sheet,
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[3],
    paddingBottom: Spacing[8],
    borderWidth: 1,
    borderColor: '#23262F',
  },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: '#23262F',
  },
  optionIcon: {
    marginRight: Spacing[3],
  },
  optionText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.body,
    color: '#FFFFFF',
  },
  cancelOption: {
    borderBottomWidth: 0,
    justifyContent: 'center',
    marginTop: Spacing[2],
  },
  cancelOptionText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.body,
    color: '#888E9B',
    textAlign: 'center',
  },
  // Report Modal
  reportModalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    paddingHorizontal: Spacing[5],
  },
  reportModalCard: {
    backgroundColor: '#14161B',
    borderRadius: Radii.card,
    padding: Spacing[5],
    borderWidth: 1,
    borderColor: '#23262F',
  },
  reportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[2],
  },
  reportTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.card,
    color: '#FFFFFF',
  },
  reportSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.body,
    color: '#888E9B',
    marginBottom: Spacing[3],
  },
  reasonButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[2],
    paddingHorizontal: Spacing[3],
    borderRadius: Radii.chip,
    borderWidth: 1,
    borderColor: '#23262F',
    backgroundColor: '#0B0C0E',
    marginBottom: Spacing[2],
  },
  reasonButtonActive: {
    borderColor: '#FFFFFF',
    backgroundColor: '#1E2026',
  },
  radioCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#555',
    marginRight: Spacing[2.5],
  },
  radioCircleActive: {
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
  },
  reasonText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.body,
    color: '#FFFFFF',
    flex: 1,
  },
  reportDetailsInput: {
    borderWidth: 1,
    borderColor: '#23262F',
    borderRadius: Radii.chip,
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[2],
    fontFamily: FontFamily.regular,
    fontSize: FontSize.body,
    color: '#FFFFFF',
    backgroundColor: '#0B0C0E',
    minHeight: 60,
    textAlignVertical: 'top',
    marginTop: Spacing[2],
    marginBottom: Spacing[4],
  },
  reportActionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing[3],
  },
  reportCancelBtn: {
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[2],
    borderRadius: Radii.button,
    borderWidth: 1,
    borderColor: '#23262F',
    backgroundColor: '#0B0C0E',
  },
  reportCancelBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.body,
    color: '#888E9B',
  },
  reportSubmitBtn: {
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[2],
    borderRadius: Radii.button,
    backgroundColor: '#FFFFFF',
  },
  reportSubmitBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.body,
    color: '#050505',
  },
  // Viewer Modal
  viewerModalContainer: {
    flex: 1,
    backgroundColor: '#050505',
  },
  viewerSafeArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: Spacing[4],
    paddingTop: Spacing[2],
  },
  viewerCloseBtn: {
    alignSelf: 'flex-end',
    width: 40,
    height: 40,
    borderRadius: Radii.avatar,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerImageWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewerFullImage: {
    width: '100%',
    height: '100%',
  },
  viewerCounter: {
    position: 'absolute',
    bottom: 34,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(24,24,24,0.88)',
  },
  viewerCounterText: { fontFamily: FontFamily.medium, fontSize: 12, color: '#FFFFFF' },
  fullscreenMediaPage: { width: SCREEN_WIDTH, flex: 1, alignItems: 'center', justifyContent: 'center' },
  fullscreenVideoPlaceholder: {
    width: '86%', height: '48%', borderRadius: Radii.card, backgroundColor: '#2A2D32',
    alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  fullscreenVideoText: { color: '#FFFFFF', fontFamily: FontFamily.medium, fontSize: 14 },
  fullscreenMediaError: { alignItems: 'center', gap: 8 },
  fullscreenMediaErrorText: { color: '#A7A7A7', fontFamily: FontFamily.regular, fontSize: 13 },
});
