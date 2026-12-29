// CommunityChatScreen — Realtime permanent group chat for community members
// Backed strictly by public.community_messages via CommunityChatService

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Image,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, FontFamily, FontSize, Radii, Spacing, useAppTheme } from '../../theme';
import { useGlassTokens } from '../../components/ui';
import type { AppStackParamList } from '../../types/navigation';
import type { CommunityMessageWithSender } from '../../types/community';
import { CommunityChatService } from '../../services/community-chat.service';
import { useAuth } from '../../hooks/useAuth';

type CommunityChatRouteProp = RouteProp<AppStackParamList, 'CommunityChat'>;
type CommunityChatNavProp = NativeStackNavigationProp<AppStackParamList>;

export function CommunityChatScreen() {
  const { colors } = useAppTheme();
  const glass = useGlassTokens();
  const route = useRoute<CommunityChatRouteProp>();
  const navigation = useNavigation<CommunityChatNavProp>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { communityId, communityName, communityAvatarUrl } = route.params;

  const [messages, setMessages] = useState<CommunityMessageWithSender[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  // Load message history
  useEffect(() => {
    let isMounted = true;
    async function fetchInitialMessages() {
      setIsLoading(true);
      try {
        const msgs = await CommunityChatService.getMessages(communityId, 50);
        if (isMounted) {
          setMessages(msgs);
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    fetchInitialMessages();

    // Subscribe to realtime messages
    const unsubscribe = CommunityChatService.subscribeToCommunityMessages(
      communityId,
      (newMsg) => {
        if (!isMounted) return;
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          return [...prev, newMsg];
        });
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [communityId]);

  const handleSend = async () => {
    const clean = inputText.trim();
    if (!clean || !user?.id || isSending) return;

    setInputText('');
    setIsSending(true);

    try {
      const sentMsg = await CommunityChatService.sendMessage(
        communityId,
        user.id,
        clean,
        undefined,
        'text'
      );
      setMessages((prev) => {
        if (prev.some((m) => m.id === sentMsg.id)) return prev;
        return [...prev, sentMsg];
      });
    } catch (err: any) {
      console.warn('[CommunityChatScreen] Send error:', err?.message);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: glass.canvasBg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      {/* Top Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12), backgroundColor: glass.surfaceBg.primary, borderBottomColor: glass.divider }]}>
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: glass.surfaceBg.control, borderColor: glass.borderColor.control }]}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <Ionicons name="chevron-back" size={24} color={glass.textPrimary} />
        </TouchableOpacity>

        {communityAvatarUrl ? (
          <Image source={{ uri: communityAvatarUrl }} style={styles.headerAvatar} />
        ) : (
          <View style={[styles.headerAvatarFallback, { backgroundColor: glass.surfaceBg.control }]}>
            <Text style={[styles.headerAvatarText, { color: glass.textPrimary }]}>
              {communityName.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}

        <View style={styles.headerTitleContainer}>
          <Text style={[styles.headerTitle, { color: glass.textPrimary }]} numberOfLines={1}>
            {communityName}
          </Text>
          <Text style={[styles.headerSubtitle, { color: glass.textMuted }]}>Community Group Chat</Text>
        </View>
      </View>

      {/* Messages Feed */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={glass.textPrimary} />
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messagesList}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item, index }) => {
            const isMe = user?.id === item.sender_id;
            const prevMsg = index > 0 ? messages[index - 1] : null;
            const isSameSenderAsPrev = !!prevMsg && prevMsg.sender_id === item.sender_id;
            const senderName = item.sender?.first_name || 'Member';
            const senderAvatar = item.sender?.avatar_url;
            const timeStr = new Date(item.created_at).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <View style={[styles.messageRow, isMe ? styles.messageRowMe : styles.messageRowOther]}>
                {!isMe && (
                  isSameSenderAsPrev ? (
                    <View style={styles.senderAvatarSpacer} />
                  ) : senderAvatar ? (
                    <Image source={{ uri: senderAvatar }} style={styles.senderAvatar} />
                  ) : (
                    <View style={[styles.senderAvatarFallback, { backgroundColor: glass.surfaceBg.control }]}>
                      <Text style={[styles.senderAvatarFallbackText, { color: glass.textPrimary }]}>
                        {senderName.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )
                )}

                <View
                  style={[
                    styles.bubble,
                    isMe
                      ? [styles.bubbleMe, { backgroundColor: glass.controlActiveBg, borderColor: glass.borderColor.primary }]
                      : [styles.bubbleOther, { backgroundColor: glass.surfaceBg.primary, borderColor: glass.borderColor.secondary }],
                  ]}
                >
                  {!isMe && !isSameSenderAsPrev && (
                    <Text style={[styles.senderNameText, { color: glass.textSecondary }]}>{senderName}</Text>
                  )}
                  <Text style={[styles.bubbleText, isMe ? [styles.bubbleTextMe, { color: glass.controlActiveText }] : [styles.bubbleTextOther, { color: glass.textPrimary }]]}>
                    {item.content}
                  </Text>
                  <Text style={[styles.timestampText, isMe ? [styles.timestampTextMe, { color: glass.controlActiveText, opacity: 0.72 }] : [styles.timestampTextOther, { color: glass.textMuted }]]}>
                    {timeStr}
                  </Text>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="chatbubble-ellipses-outline" size={36} color={glass.textMuted} />
              <Text style={[styles.emptyTitle, { color: glass.textPrimary }]}>Welcome to Community Chat</Text>
              <Text style={[styles.emptySubtitle, { color: glass.textSecondary }]}>
                Say hello and coordinate sessions with your fellow members!
              </Text>
            </View>
          }
        />
      )}

      {/* Message Input Bar */}
      <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 12), backgroundColor: glass.surfaceBg.primary, borderTopColor: glass.divider }]}>
        <TextInput
          style={[styles.textInput, { backgroundColor: glass.surfaceBg.secondary, borderColor: glass.borderColor.secondary, color: glass.textPrimary }]}
          placeholder="Message community..."
          placeholderTextColor={glass.textMuted}
          value={inputText}
          onChangeText={setInputText}
          multiline
          maxLength={1000}
        />
        <TouchableOpacity
          style={[styles.sendBtn, { backgroundColor: glass.controlActiveBg }, (!inputText.trim() || isSending) && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={!inputText.trim() || isSending}
          activeOpacity={0.8}
        >
          {isSending ? (
            <ActivityIndicator size="small" color={glass.controlActiveText} />
          ) : (
            <Ionicons name="send" size={16} color={glass.controlActiveText} />
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#050505',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingBottom: 10,
    backgroundColor: '#0C111A',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  backBtn: {
    padding: 4,
    marginRight: 8,
  },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: Radii.md,
    backgroundColor: '#050505',
  },
  headerAvatarFallback: {
    width: 36,
    height: 36,
    borderRadius: Radii.md,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#F5F7FA',
  },
  headerTitleContainer: {
    marginLeft: 10,
    flex: 1,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: '#F5F7FA',
  },
  headerSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#A4AFBF',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messagesList: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    flexGrow: 1,
  },
  messageRow: {
    flexDirection: 'row',
    marginBottom: 10,
    alignItems: 'flex-end',
  },
  messageRowMe: {
    justifyContent: 'flex-end',
  },
  messageRowOther: {
    justifyContent: 'flex-start',
  },
  senderAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#050505',
    marginRight: 6,
    marginBottom: 2,
  },
  senderAvatarSpacer: {
    width: 28,
    marginRight: 6,
  },
  senderAvatarFallback: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
    marginBottom: 2,
  },
  senderAvatarFallbackText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#F5F7FA',
  },
  bubble: {
    maxWidth: '78%',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 6,
  },
  bubbleMe: {
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderBottomRightRadius: 3,
  },
  bubbleOther: {
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderBottomLeftRadius: 3,
  },
  senderNameText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#A4AFBF',
    marginBottom: 2,
  },
  bubbleText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  bubbleTextMe: {
    color: '#F5F7FA',
  },
  bubbleTextOther: {
    color: '#F5F7FA',
  },
  timestampText: {
    fontFamily: FontFamily.regular,
    fontSize: 9.5,
    marginTop: 3,
    alignSelf: 'flex-end',
  },
  timestampTextMe: {
    color: 'rgba(245, 247, 250, 0.6)',
  },
  timestampTextOther: {
    color: '#A4AFBF',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: Spacing.xl,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: '#F5F7FA',
    marginTop: 10,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#A4AFBF',
    textAlign: 'center',
    marginTop: 4,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#0C111A',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: Spacing.md,
    paddingTop: 8,
    gap: 8,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#050505',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 8,
    maxHeight: 100,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: '#F5F7FA',
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  sendBtnDisabled: {
    backgroundColor: '#0C111A',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
});
