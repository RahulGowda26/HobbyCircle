import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GlassSurface, useGlassTokens } from '../../../components/ui';
import {
  FLOATING_TAB_BAR_HEIGHT,
  getTabBarBottomOffset,
} from '../../../components/navigation/GlassmorphicTabBar';
import { FontFamily, Spacing } from '../../../theme';

export type ChatFilterKey = 'all' | 'unread' | 'people' | 'groups' | 'activities';

export interface ConversationRowProps {
  title: string;
  preview: string;
  timestamp: string;
  avatarUrl?: string | null;
  fallbackIcon?: keyof typeof Ionicons.glyphMap;
  fallbackEmoji?: string | null;
  unreadCount?: number;
  isPinned?: boolean;
  isMuted?: boolean;
  badgeLabel?: string;
  onPress: () => void;
  onLongPress?: () => void;
  accessibilityLabel?: string;
}

export const ConversationRow = React.memo(function ConversationRow({
  title,
  preview,
  timestamp,
  avatarUrl,
  fallbackIcon = 'person',
  fallbackEmoji,
  unreadCount = 0,
  isPinned = false,
  isMuted = false,
  badgeLabel,
  onPress,
  onLongPress,
  accessibilityLabel,
}: ConversationRowProps) {
  const glass = useGlassTokens();
  const hasUnread = unreadCount > 0;

  return (
    <TouchableOpacity
      style={[
        styles.row,
        {
          borderBottomColor: glass.divider,
          backgroundColor: isPinned ? glass.surfaceBg.secondary : 'transparent',
        },
      ]}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={320}
      activeOpacity={0.72}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
    >
      {/* Avatar */}
      <View style={styles.avatarWrap}>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatar} resizeMethod="resize" />
        ) : (
          <View
            style={[
              styles.avatarFallback,
              {
                backgroundColor: glass.surfaceBg.control,
                borderColor: glass.borderColor.secondary,
              },
            ]}
          >
            {fallbackEmoji ? (
              <Text style={styles.avatarEmoji}>{fallbackEmoji}</Text>
            ) : (
              <Ionicons name={fallbackIcon} size={22} color={glass.textSecondary} />
            )}
          </View>
        )}
        {hasUnread && (
          <View
            style={[
              styles.avatarUnreadDot,
              {
                backgroundColor: '#E5C49A',
                borderColor: '#000000',
              },
            ]}
          />
        )}
      </View>

      {/* Body */}
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <View style={styles.titleCluster}>
            <Text
              style={[
                styles.rowTitle,
                { color: glass.textPrimary },
                hasUnread && styles.rowTitleUnread,
              ]}
              numberOfLines={1}
            >
              {title}
            </Text>
            {badgeLabel ? (
              <View
                style={[
                  styles.kindTag,
                  {
                    backgroundColor: glass.pillTint,
                    borderColor: glass.pillBorder,
                  },
                ]}
              >
                <Text style={[styles.kindTagText, { color: glass.textSecondary }]} numberOfLines={1}>
                  {badgeLabel}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.metaCluster}>
            {isPinned && (
              <Ionicons name="pin" size={12} color={glass.textMuted} style={styles.metaIcon} />
            )}
            {isMuted && (
              <Ionicons name="volume-mute" size={13} color={glass.textMuted} style={styles.metaIcon} />
            )}
            {timestamp ? (
              <Text
                style={[
                  styles.timestamp,
                  { color: hasUnread ? '#E5C49A' : glass.textMuted },
                  hasUnread && styles.timestampUnread,
                ]}
              >
                {timestamp}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.rowBottom}>
          <Text
            style={[
              styles.preview,
              { color: hasUnread ? glass.textPrimary : glass.textSecondary },
              hasUnread && styles.previewUnread,
            ]}
            numberOfLines={1}
          >
            {preview}
          </Text>

          {hasUnread && (
            <View style={[styles.unreadPill, { backgroundColor: glass.controlActiveBg }]}>
              <Text style={[styles.unreadPillText, { color: glass.controlActiveText }]}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
});

export function FloatingChatFab({
  insetsBottom,
  onPress,
}: {
  insetsBottom: number;
  onPress: () => void;
}) {
  const glass = useGlassTokens();
  const bottomOffset = FLOATING_TAB_BAR_HEIGHT + getTabBarBottomOffset(insetsBottom) + 16;

  return (
    <View style={[styles.fabWrapper, { bottom: bottomOffset }]} pointerEvents="box-none">
      <GlassSurface
        level="primary"
        borderRadius={28}
        onPress={onPress}
        activeOpacity={0.84}
        style={[
          styles.fabSurface,
          {
            borderColor: glass.borderColor.primary,
            shadowColor: glass.shadowColor,
          },
        ]}
        contentStyle={styles.fabContent}
        accessibilityRole="button"
        accessibilityLabel="New message or group"
      >
        <Ionicons name="add" size={26} color={glass.textPrimary} />
      </GlassSurface>
    </View>
  );
}

export function ChatActionSheetModal({
  visible,
  onClose,
  onNewMessage,
  onNewGroup,
  archivedCount = 0,
  showArchived = false,
  onToggleArchived,
}: {
  visible: boolean;
  onClose: () => void;
  onNewMessage: () => void;
  onNewGroup: () => void;
  archivedCount?: number;
  showArchived?: boolean;
  onToggleArchived?: () => void;
}) {
  const glass = useGlassTokens();
  const backdropColor = glass.isDark ? 'rgba(0, 0, 0, 0.72)' : 'rgba(15, 23, 42, 0.36)';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={[styles.sheetBackdrop, { backgroundColor: backdropColor }]} onPress={onClose}>
        <Pressable onPress={(e) => e.stopPropagation()} style={styles.sheetContainer}>
          <GlassSurface level="primary" borderRadius={26} contentStyle={styles.sheetCard}>
            <View style={[styles.sheetHandle, { backgroundColor: glass.borderColor.primary }]} />
            <Text style={[styles.sheetTitle, { color: glass.textPrimary }]}>Start a Conversation</Text>
            <Text style={[styles.sheetSubtitle, { color: glass.textSecondary }]}>
              Message a connection directly or spin up a group session
            </Text>

            <TouchableOpacity
              style={[
                styles.sheetOption,
                {
                  backgroundColor: glass.surfaceBg.secondary,
                  borderColor: glass.borderColor.secondary,
                },
              ]}
              onPress={() => {
                onClose();
                onNewMessage();
              }}
              activeOpacity={0.78}
              accessibilityRole="button"
              accessibilityLabel="New Message"
            >
              <View style={[styles.sheetOptionIcon, { backgroundColor: glass.pillTint, borderColor: glass.pillBorder }]}>
                <Ionicons name="chatbubble-outline" size={20} color={glass.textPrimary} />
              </View>
              <View style={styles.sheetOptionText}>
                <Text style={[styles.sheetOptionTitle, { color: glass.textPrimary }]}>New Message</Text>
                <Text style={[styles.sheetOptionDesc, { color: glass.textSecondary }]}>
                  Start a one-to-one conversation
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={glass.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.sheetOption,
                {
                  backgroundColor: glass.surfaceBg.secondary,
                  borderColor: glass.borderColor.secondary,
                },
              ]}
              onPress={() => {
                onClose();
                onNewGroup();
              }}
              activeOpacity={0.78}
              accessibilityRole="button"
              accessibilityLabel="New Group"
            >
              <View style={[styles.sheetOptionIcon, { backgroundColor: glass.pillTint, borderColor: glass.pillBorder }]}>
                <Ionicons name="people-outline" size={20} color={glass.textPrimary} />
              </View>
              <View style={styles.sheetOptionText}>
                <Text style={[styles.sheetOptionTitle, { color: glass.textPrimary }]}>New Group</Text>
                <Text style={[styles.sheetOptionDesc, { color: glass.textSecondary }]}>
                  Create a group chat with multiple members
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={glass.textMuted} />
            </TouchableOpacity>

            {archivedCount > 0 && onToggleArchived && (
              <TouchableOpacity
                style={[
                  styles.sheetOption,
                  {
                    backgroundColor: glass.surfaceBg.secondary,
                    borderColor: glass.borderColor.secondary,
                  },
                ]}
                onPress={() => {
                  onClose();
                  onToggleArchived();
                }}
                activeOpacity={0.78}
                accessibilityRole="button"
                accessibilityLabel={showArchived ? 'Show active conversations' : 'View archived conversations'}
              >
                <View style={[styles.sheetOptionIcon, { backgroundColor: glass.pillTint, borderColor: glass.pillBorder }]}>
                  <Ionicons name="archive-outline" size={20} color={glass.textPrimary} />
                </View>
                <View style={styles.sheetOptionText}>
                  <Text style={[styles.sheetOptionTitle, { color: glass.textPrimary }]}>
                    {showArchived ? 'Back to Active Inbox' : `Archived Conversations (${archivedCount})`}
                  </Text>
                  <Text style={[styles.sheetOptionDesc, { color: glass.textSecondary }]}>
                    {showArchived ? 'Return to your main conversations' : 'View locally archived threads'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={glass.textMuted} />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.sheetCancelBtn, { borderColor: glass.borderColor.secondary }]}
              onPress={onClose}
              activeOpacity={0.75}
            >
              <Text style={[styles.sheetCancelText, { color: glass.textSecondary }]}>Cancel</Text>
            </TouchableOpacity>
          </GlassSurface>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function ChatEmptyState({
  icon = 'chatbubble-ellipses-outline',
  title = 'No conversations yet',
  subtitle = 'Connect with people through activities and communities, and start a conversation.',
  actionLabel,
  onAction,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title?: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const glass = useGlassTokens();

  return (
    <View style={styles.emptyWrap}>
      <GlassSurface level="secondary" borderRadius={32} style={styles.emptyIconCircle} contentStyle={styles.emptyIconContent}>
        <Ionicons name={icon} size={28} color={glass.textSecondary} />
      </GlassSurface>
      <Text style={[styles.emptyTitle, { color: glass.textPrimary }]}>{title}</Text>
      <Text style={[styles.emptySubtitle, { color: glass.textSecondary }]}>{subtitle}</Text>
      {actionLabel && onAction && (
        <TouchableOpacity
          style={[
            styles.emptyActionBtn,
            {
              backgroundColor: glass.controlActiveBg,
            },
          ]}
          onPress={onAction}
          activeOpacity={0.82}
        >
          <Text style={[styles.emptyActionText, { color: glass.controlActiveText }]}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export function ChatSkeletonList() {
  const glass = useGlassTokens();
  const rows = [0, 1, 2, 3, 4, 5];

  return (
    <View style={styles.skeletonWrap}>
      {rows.map((idx) => (
        <View key={idx} style={[styles.skeletonRow, { borderBottomColor: glass.divider }]}>
          <View style={[styles.skeletonAvatar, { backgroundColor: glass.skeletonBone }]} />
          <View style={styles.skeletonBody}>
            <View style={[styles.skeletonLineWide, { backgroundColor: glass.skeletonBone }]} />
            <View style={[styles.skeletonLineNarrow, { backgroundColor: glass.skeletonBone }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing[5],
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatarWrap: {
    position: 'relative',
    marginRight: 14,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  avatarFallback: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmoji: {
    fontSize: 22,
  },
  avatarUnreadDot: {
    position: 'absolute',
    right: 0,
    top: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  rowBody: {
    flex: 1,
    gap: 5,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleCluster: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 16,
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  rowTitleUnread: {
    fontFamily: FontFamily.bold,
  },
  kindTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  kindTagText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    letterSpacing: 0.2,
  },
  metaCluster: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaIcon: {
    marginRight: 4,
  },
  timestamp: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  timestampUnread: {
    fontFamily: FontFamily.semiBold,
  },
  rowBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  preview: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 14,
  },
  previewUnread: {
    fontFamily: FontFamily.medium,
  },
  unreadPill: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  fabWrapper: {
    position: 'absolute',
    right: 20,
    zIndex: 50,
  },
  fabSurface: {
    width: 56,
    height: 56,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.32,
    shadowRadius: 18,
    elevation: 8,
  },
  fabContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 16,
    paddingBottom: 28,
  },
  sheetContainer: {
    width: '100%',
  },
  sheetCard: {
    padding: 20,
    gap: 12,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    marginBottom: 4,
  },
  sheetTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    letterSpacing: -0.3,
  },
  sheetSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 4,
  },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  sheetOptionIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOptionText: {
    flex: 1,
    gap: 2,
  },
  sheetOptionTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
  },
  sheetOptionDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
  },
  sheetCancelBtn: {
    marginTop: 4,
    paddingVertical: 13,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  sheetCancelText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    paddingBottom: 70,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    marginBottom: 16,
  },
  emptyIconContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 6,
    letterSpacing: -0.2,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  emptyActionBtn: {
    marginTop: 18,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
  },
  emptyActionText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
  skeletonWrap: {
    paddingTop: 4,
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing[5],
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  skeletonAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  skeletonBody: {
    flex: 1,
    gap: 8,
  },
  skeletonLineWide: {
    height: 14,
    width: '55%',
    borderRadius: 7,
  },
  skeletonLineNarrow: {
    height: 12,
    width: '80%',
    borderRadius: 6,
  },
});
