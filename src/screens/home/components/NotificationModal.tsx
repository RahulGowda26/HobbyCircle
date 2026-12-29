// src/screens/home/components/NotificationModal.tsx
// FORAY — Central Notification Centre & Updates
// Monochromatic native design system, authoritative request management, and real-time updates.

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Image,
  Dimensions,
  Platform,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useAppTheme, FontFamily } from '../../../theme';
import { useGlassTokens, GlassSurface } from '../../../components/ui';
import {
  NotificationService,
  type EnrichedNotification,
  type NotificationCategory,
  type RequestActionStatus,
} from '../../../services/notification.service';
import { getAvatarImageUrl } from '../../../constants/images';
import { getCanonicalAvatarUrl } from '../../../utils/avatar';

export interface NotificationModalProps {
  visible: boolean;
  userId: string;
  onClose: () => void;
  onNotificationsUpdated?: () => void;
  onOpenProfile?: (userId: string) => void;
  onOpenActivity?: (activityId: string) => void;
  onOpenCommunity?: (communityId: string) => void;
  onOpenChat?: (actorId: string, actorName?: string) => void;
  onOpenPost?: (postId: string, commentId?: string) => void;
  onOpenTurfBooking?: (bookingId: string) => void;
  onOpenReputation?: () => void;
}

const FILTER_TABS: { id: NotificationCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'activities', label: 'Activities' },
  { id: 'communities', label: 'Communities' },
];

export function NotificationModal({
  visible,
  userId,
  onClose,
  onNotificationsUpdated,
  onOpenProfile,
  onOpenActivity,
  onOpenCommunity,
  onOpenChat,
  onOpenPost,
  onOpenTurfBooking,
  onOpenReputation,
}: NotificationModalProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const tokens = useGlassTokens();

  let navigation: any = null;
  try {
    navigation = useNavigation();
  } catch {
    // Navigation not in context
  }

  const [activeFilter, setActiveFilter] = useState<NotificationCategory>('all');
  const [notifications, setNotifications] = useState<EnrichedNotification[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Per-action processing tracker: { [notifId]: 'accept' | 'decline' }
  const [processingActions, setProcessingActions] = useState<Record<string, 'accept' | 'decline'>>({});
  // In-app alert banner
  const [bannerNotice, setBannerNotice] = useState<{ message: string; isError?: boolean } | null>(null);
  const bannerTimer = useRef<NodeJS.Timeout | null>(null);

  const showBanner = useCallback((message: string, isError = false) => {
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
    setBannerNotice({ message, isError });
    bannerTimer.current = setTimeout(() => {
      setBannerNotice(null);
    }, 3500);
  }, []);

  // 1. Load notifications from authoritative backend
  const loadNotifications = useCallback(
    async (isPullToRefresh = false) => {
      if (!userId) {
        setIsLoading(false);
        return;
      }

      if (isPullToRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMessage(null);

      try {
        const data = await NotificationService.getNotifications(userId);
        setNotifications(data);
      } catch (err: any) {
        console.warn('[NotificationModal] loadNotifications error:', err);
        setErrorMessage('Unable to load updates. Please check your connection.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [userId]
  );

  // Initial load when modal opens
  useEffect(() => {
    if (visible) {
      loadNotifications();
    }
  }, [visible, loadNotifications]);

  // 2. Real-time updates subscription
  useEffect(() => {
    if (!visible || !userId) return;

    const unsubscribe = NotificationService.subscribeToNotifications(userId, () => {
      // Reload on any database notification insert/update for current user
      loadNotifications(true);
      onNotificationsUpdated?.();
    });

    return () => {
      unsubscribe();
    };
  }, [visible, userId, loadNotifications, onNotificationsUpdated]);

  // 3. Mark all notifications as read
  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length;
  }, [notifications]);

  const handleMarkAllAsRead = async () => {
    if (!userId || unreadCount === 0) return;

    // Optimistic UI update
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    showBanner('All notifications marked as read.');

    try {
      await NotificationService.markAllAsRead(userId);
      onNotificationsUpdated?.();
    } catch (err) {
      console.warn('[NotificationModal] markAllAsRead error:', err);
    }
  };

  // 4. Action Handlers (Accept / Decline)
  const handleAction = async (item: EnrichedNotification, action: 'accept' | 'decline') => {
    if (!userId || processingActions[item.id]) return;

    // Set processing indicator
    setProcessingActions((prev) => ({ ...prev, [item.id]: action }));

    // Optimistic status update
    const previousState = { ...item };
    const targetStatus: RequestActionStatus = action === 'accept' ? 'accepted' : 'declined';

    setNotifications((prev) =>
      prev.map((n) => {
        if (n.id === item.id) {
          return {
            ...n,
            read: true,
            requestInfo: n.requestInfo
              ? { ...n.requestInfo, status: targetStatus, isAuthorized: false }
              : null,
          };
        }
        return n;
      })
    );

    try {
      let result;
      if (action === 'accept') {
        result = await NotificationService.acceptRequest(item, userId);
      } else {
        result = await NotificationService.declineRequest(item, userId);
      }

      if (!result.success) {
        // Revert optimistic update
        setNotifications((prev) => prev.map((n) => (n.id === item.id ? previousState : n)));
        showBanner(result.error || `Unable to ${action} request. Please try again.`, true);
      } else {
        const actionLabel =
          item.type === 'activity_join_requested'
            ? action === 'accept' ? 'Participant approved.' : 'Join request declined.'
            : item.type === 'community_join_requested'
            ? action === 'accept' ? 'Member approved.' : 'Join request declined.'
            : action === 'accept' ? 'Request accepted.' : 'Request declined.';

        showBanner(actionLabel);
        onNotificationsUpdated?.();
      }
    } catch (err: any) {
      // Revert optimistic update
      setNotifications((prev) => prev.map((n) => (n.id === item.id ? previousState : n)));
      showBanner(err?.message || `Failed to ${action} request.`, true);
    } finally {
      setProcessingActions((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  // 5. Navigate to full details on item press
  const handleItemPress = async (item: EnrichedNotification) => {
    // Mark as read immediately
    if (!item.read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
      );
      NotificationService.markAsRead(item.id);
      onNotificationsUpdated?.();
    }

    // A. Connection Request / Acceptance -> Requester Profile
    if (
      item.type === 'connection_requested' ||
      item.type === 'connection_accepted' ||
      (item.category === 'social' && item.actor_id)
    ) {
      if (item.actor_id) {
        onClose();
        if (onOpenProfile) {
          onOpenProfile(item.actor_id);
        } else if (navigation?.navigate) {
          navigation.navigate('PersonProfile', { userId: item.actor_id });
        }
        return;
      }
    }

    // B. Activity notifications -> Activity Detail View
    if (
      item.category === 'activity' ||
      item.type.startsWith('activity_') ||
      item.type.startsWith('task_') ||
      item.type.startsWith('booking_')
    ) {
      if (item.activity_id) {
        onClose();
        if (onOpenActivity) {
          onOpenActivity(item.activity_id);
        } else if (navigation?.navigate) {
          navigation.navigate('ActivityDetail', { activityId: item.activity_id });
        }
        return;
      }
    }

    // C. Community notifications -> Community Detail View
    if (
      item.category === 'community' ||
      item.type.startsWith('community_') ||
      item.type.startsWith('org_')
    ) {
      if (item.community_id) {
        onClose();
        if (onOpenCommunity) {
          onOpenCommunity(item.community_id);
        } else if (navigation?.navigate) {
          navigation.navigate('CommunityDetail', { communityId: item.community_id });
        }
        return;
      }
    }

    // D. Discussion / Post / Comment notifications
    if (item.post_id || item.type === 'community_discussion_reply') {
      const postId = item.post_id || (item.data && (item.data.post_id || item.data.discussion_id));
      if (postId) {
        onClose();
        if (onOpenPost) {
          onOpenPost(postId, item.comment_id || undefined);
        } else if (navigation?.navigate) {
          navigation.navigate('CommunityDiscussionDetail', {
            communityId: item.community_id,
            discussionId: postId,
          });
        }
        return;
      }
    }

    // E. Reputation / Dispute
    if (item.type.includes('reputation') || item.type.includes('dispute') || item.type.includes('absence')) {
      onClose();
      if (onOpenReputation) {
        onOpenReputation();
      } else if (navigation?.navigate) {
        navigation.navigate('ReputationDetail');
      }
      return;
    }

    // F. Fallback for generic or unavailable notifications
    showBanner('Details for this update are currently unavailable.');
  };

  // 6. Filtered notifications list
  const filteredList = useMemo(() => {
    if (activeFilter === 'all') return notifications;
    if (activeFilter === 'activities') {
      return notifications.filter((n) => n.category === 'activity');
    }
    if (activeFilter === 'communities') {
      return notifications.filter((n) => n.category === 'community');
    }
    return notifications;
  }, [notifications, activeFilter]);

  // 7. Get notification entity icon / avatar
  const renderItemMedia = (item: EnrichedNotification) => {
    // 1. Community logo
    if (item.community?.avatar_url) {
      return (
        <Image
          source={{ uri: item.community.avatar_url }}
          style={styles.communityAvatar}
          resizeMode="cover"
        />
      );
    }

    // 2. User profile photo (canonical)
    if (item.actor || item.actor_id) {
      const canonical = getCanonicalAvatarUrl(item.actor || item.actor_id);
      return (
        <Image
          source={{ uri: canonical }}
          style={styles.userAvatar}
          resizeMode="cover"
        />
      );
    }

    // 3. Activity photo
    if (item.activity?.photo_url) {
      return (
        <Image
          source={{ uri: item.activity.photo_url }}
          style={styles.activityAvatar}
          resizeMode="cover"
        />
      );
    }

    // 5. Monochromatic icon fallback
    const iconName = item.category === 'community'
      ? 'people-outline'
      : item.category === 'activity'
      ? 'calendar-outline'
      : 'notifications-outline';

    return (
      <View
        style={[
          styles.iconFallback,
          {
            backgroundColor: tokens.surfaceBg.control,
            borderColor: tokens.borderColor.control,
          },
        ]}
      >
        <Ionicons name={iconName} size={20} color={tokens.textPrimary} />
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: isDark ? '#000000' : '#F4F5F7' }]}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

        {/* 1. Header: Back Navigation (<), Title "Updates", Mark all as read */}
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              {
                backgroundColor: tokens.surfaceBg.control,
                borderColor: tokens.borderColor.control,
              },
            ]}
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.8}
            accessibilityLabel="Close Updates"
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={22} color={tokens.textPrimary} />
          </TouchableOpacity>

          <Text style={[styles.headerTitle, { color: tokens.textPrimary }]}>Updates</Text>

          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              {
                backgroundColor: tokens.surfaceBg.control,
                borderColor: tokens.borderColor.control,
                opacity: unreadCount > 0 ? 1 : 0.45,
              },
            ]}
            onPress={handleMarkAllAsRead}
            disabled={unreadCount === 0}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.8}
            accessibilityLabel="Mark all as read"
            accessibilityRole="button"
          >
            <Ionicons name="checkmark-done" size={20} color={tokens.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* Banner Alert Notification */}
        {bannerNotice && (
          <View
            style={[
              styles.banner,
              {
                backgroundColor: bannerNotice.isError
                  ? isDark ? '#1C1517' : '#FEE2E2'
                  : isDark ? '#181A20' : '#E5E7EB',
                borderColor: bannerNotice.isError
                  ? isDark ? '#4A1D24' : '#FCA5A5'
                  : isDark ? '#2E323D' : '#D1D5DB',
              },
            ]}
          >
            <Ionicons
              name={bannerNotice.isError ? 'alert-circle-outline' : 'checkmark-circle-outline'}
              size={16}
              color={bannerNotice.isError ? (isDark ? '#FF8585' : '#DC2626') : tokens.textPrimary}
              style={{ marginRight: 8 }}
            />
            <Text
              style={[
                styles.bannerText,
                {
                  color: bannerNotice.isError ? (isDark ? '#FFBDBD' : '#991B1B') : tokens.textPrimary,
                },
              ]}
              numberOfLines={2}
            >
              {bannerNotice.message}
            </Text>
          </View>
        )}

        {/* 2. Category Filters: [All] [Activities] [Communities] */}
        <View style={styles.filterBar}>
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[
                  styles.filterPill,
                  isActive
                    ? [
                        styles.activeFilterPill,
                        {
                          backgroundColor: tokens.controlActiveBg,
                          borderColor: tokens.controlActiveBg,
                        },
                      ]
                    : [
                        styles.inactiveFilterPill,
                        {
                          backgroundColor: tokens.surfaceBg.control,
                          borderColor: tokens.borderColor.control,
                        },
                      ],
                ]}
                onPress={() => setActiveFilter(tab.id)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    {
                      color: isActive ? tokens.controlActiveText : tokens.controlInactiveText,
                      fontFamily: isActive ? FontFamily.bold : FontFamily.medium,
                    },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 3. Main Content: Skeletons, Error, Empty, or List */}
        {isLoading ? (
          <View style={styles.scrollContent}>
            {[1, 2, 3, 4, 5].map((key) => (
              <View
                key={key}
                style={[
                  styles.skeletonCard,
                  {
                    backgroundColor: tokens.surfaceBg.primary,
                    borderColor: tokens.borderColor.secondary,
                  },
                ]}
              >
                <View
                  style={[
                    styles.skeletonAvatar,
                    { backgroundColor: tokens.skeletonBone },
                  ]}
                />
                <View style={styles.skeletonTextCol}>
                  <View
                    style={[
                      styles.skeletonLine,
                      { width: '45%', backgroundColor: tokens.skeletonBone },
                    ]}
                  />
                  <View
                    style={[
                      styles.skeletonLine,
                      { width: '85%', height: 12, marginTop: 8, backgroundColor: tokens.skeletonBone },
                    ]}
                  />
                  <View
                    style={[
                      styles.skeletonLine,
                      { width: '25%', height: 10, marginTop: 6, backgroundColor: tokens.skeletonBone },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : errorMessage ? (
          <View style={styles.centeredState}>
            <Ionicons name="alert-circle-outline" size={44} color={tokens.textMuted} />
            <Text style={[styles.stateTitle, { color: tokens.textPrimary }]}>Failed to load updates</Text>
            <Text style={[styles.stateSubtitle, { color: tokens.textSecondary }]}>{errorMessage}</Text>
            <TouchableOpacity
              style={[
                styles.retryBtn,
                {
                  backgroundColor: tokens.controlActiveBg,
                },
              ]}
              onPress={() => loadNotifications(false)}
              activeOpacity={0.8}
            >
              <Text style={[styles.retryBtnText, { color: tokens.controlActiveText }]}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : filteredList.length === 0 ? (
          <View style={styles.centeredState}>
            <Ionicons name="notifications-outline" size={48} color={tokens.textMuted} />
            <Text style={[styles.stateTitle, { color: tokens.textPrimary }]}>No updates yet</Text>
            <Text style={[styles.stateSubtitle, { color: tokens.textSecondary }]}>
              {activeFilter === 'activities'
                ? "You have no activity notifications right now."
                : activeFilter === 'communities'
                ? "You have no community updates right now."
                : "You're all caught up! New requests and notifications will appear here."}
            </Text>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={() => loadNotifications(true)}
                tintColor={tokens.textPrimary}
              />
            }
          >
            {filteredList.map((item) => {
              const isActionProcessing = !!processingActions[item.id];
              const requestInfo = item.requestInfo;
              const isPendingAction = requestInfo?.status === 'pending' && requestInfo?.isAuthorized;
              const isAccepted = requestInfo?.status === 'accepted';
              const isDeclined = requestInfo?.status === 'declined';
              const isUnavailable = requestInfo?.status === 'unavailable';

              // Determine button labels based on request type
              const acceptLabel =
                item.type === 'activity_join_requested'
                  ? 'Approve'
                  : item.type === 'community_join_requested'
                  ? 'Approve'
                  : 'Accept';

              const declineLabel = 'Decline';

              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.notifCard,
                    {
                      backgroundColor: tokens.surfaceBg.primary,
                      borderColor: item.read ? tokens.borderColor.secondary : tokens.borderColor.primary,
                    },
                  ]}
                  activeOpacity={0.82}
                  onPress={() => handleItemPress(item)}
                >
                  {/* Left: Avatar or Media Icon */}
                  <View style={styles.avatarWrap}>{renderItemMedia(item)}</View>

                  {/* Middle & Right: Details */}
                  <View style={styles.textCol}>
                    <View style={styles.titleRow}>
                      <Text
                        style={[
                          styles.notifTitle,
                          {
                            color: tokens.textPrimary,
                            fontFamily: item.read ? FontFamily.medium : FontFamily.bold,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>

                      {!item.read && (
                        <View
                          style={[
                            styles.unreadDot,
                            {
                              backgroundColor: tokens.textPrimary,
                            },
                          ]}
                        />
                      )}
                    </View>

                    <Text
                      style={[
                        styles.notifMessage,
                        {
                          color: tokens.textSecondary,
                        },
                      ]}
                      numberOfLines={2}
                    >
                      {item.body}
                    </Text>

                    <View style={styles.metaRow}>
                      <Text style={[styles.timeText, { color: tokens.textMuted }]}>
                        {item.timeAgo}
                      </Text>
                      {item.category && item.category !== 'social' && (
                        <Text style={[styles.categoryBadgeText, { color: tokens.textMuted }]}>
                          • {item.category === 'activity' ? 'Activity' : 'Community'}
                        </Text>
                      )}
                    </View>

                    {/* Actionable Request Section */}
                    {isPendingAction ? (
                      <View style={styles.actionBtnRow}>
                        {/* 1. Primary Action: Accept / Approve */}
                        <TouchableOpacity
                          style={[
                            styles.actionBtn,
                            styles.primaryActionBtn,
                            {
                              backgroundColor: tokens.controlActiveBg,
                              borderColor: tokens.controlActiveBg,
                            },
                          ]}
                          disabled={isActionProcessing}
                          onPress={() => handleAction(item, 'accept')}
                          activeOpacity={0.85}
                          accessibilityLabel={acceptLabel}
                          accessibilityRole="button"
                        >
                          {processingActions[item.id] === 'accept' ? (
                            <ActivityIndicator
                              size="small"
                              color={tokens.controlActiveText}
                              style={styles.btnSpinner}
                            />
                          ) : (
                            <Text
                              style={[
                                styles.primaryActionText,
                                {
                                  color: tokens.controlActiveText,
                                },
                              ]}
                            >
                              {acceptLabel}
                            </Text>
                          )}
                        </TouchableOpacity>

                        {/* 2. Secondary Action: Decline */}
                        <TouchableOpacity
                          style={[
                            styles.actionBtn,
                            styles.secondaryActionBtn,
                            {
                              backgroundColor: tokens.surfaceBg.control,
                              borderColor: tokens.borderColor.control,
                            },
                          ]}
                          disabled={isActionProcessing}
                          onPress={() => handleAction(item, 'decline')}
                          activeOpacity={0.85}
                          accessibilityLabel={declineLabel}
                          accessibilityRole="button"
                        >
                          {processingActions[item.id] === 'decline' ? (
                            <ActivityIndicator
                              size="small"
                              color={tokens.textPrimary}
                              style={styles.btnSpinner}
                            />
                          ) : (
                            <Text
                              style={[
                                styles.secondaryActionText,
                                {
                                  color: tokens.textPrimary,
                                },
                              ]}
                            >
                              {declineLabel}
                            </Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    ) : isAccepted ? (
                      <View style={styles.resolvedStatusRow}>
                        <View
                          style={[
                            styles.statusPill,
                            {
                              backgroundColor: tokens.surfaceBg.control,
                              borderColor: tokens.borderColor.control,
                            },
                          ]}
                        >
                          <Ionicons
                            name="checkmark-circle-outline"
                            size={13}
                            color={tokens.textSecondary}
                            style={{ marginRight: 4 }}
                          />
                          <Text style={[styles.statusPillText, { color: tokens.textSecondary }]}>
                            {item.type.includes('join') ? 'Approved' : 'Accepted'}
                          </Text>
                        </View>
                      </View>
                    ) : isDeclined ? (
                      <View style={styles.resolvedStatusRow}>
                        <View
                          style={[
                            styles.statusPill,
                            {
                              backgroundColor: tokens.surfaceBg.control,
                              borderColor: tokens.borderColor.control,
                            },
                          ]}
                        >
                          <Ionicons
                            name="close-circle-outline"
                            size={13}
                            color={tokens.textMuted}
                            style={{ marginRight: 4 }}
                          />
                          <Text style={[styles.statusPillText, { color: tokens.textMuted }]}>
                            Declined
                          </Text>
                        </View>
                      </View>
                    ) : isUnavailable ? (
                      <View style={styles.resolvedStatusRow}>
                        <View
                          style={[
                            styles.statusPill,
                            {
                              backgroundColor: tokens.surfaceBg.control,
                              borderColor: tokens.borderColor.control,
                            },
                          ]}
                        >
                          <Text style={[styles.statusPillText, { color: tokens.textMuted }]}>
                            Unavailable
                          </Text>
                        </View>
                      </View>
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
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
    paddingBottom: 14,
  },
  navCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: FontFamily.bold,
    letterSpacing: -0.3,
  },
  banner: {
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  bannerText: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
    flex: 1,
  },
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  activeFilterPill: {},
  inactiveFilterPill: {},
  filterPillText: {
    fontSize: 13,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 48,
    gap: 10,
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
  },
  avatarWrap: {
    marginRight: 12,
  },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  communityAvatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  activityAvatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  iconFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  notifTitle: {
    fontSize: 14,
    flex: 1,
    paddingRight: 8,
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  notifMessage: {
    fontSize: 13,
    fontFamily: FontFamily.regular,
    lineHeight: 18,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 4,
  },
  timeText: {
    fontSize: 11,
    fontFamily: FontFamily.medium,
  },
  categoryBadgeText: {
    fontSize: 11,
    fontFamily: FontFamily.medium,
  },
  actionBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 8,
  },
  actionBtn: {
    height: 33,
    paddingHorizontal: 16,
    borderRadius: 16.5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionBtn: {},
  secondaryActionBtn: {},
  primaryActionText: {
    fontSize: 12,
    fontFamily: FontFamily.bold,
  },
  secondaryActionText: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
  },
  btnSpinner: {
    paddingHorizontal: 8,
  },
  resolvedStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: 11,
    fontFamily: FontFamily.medium,
  },
  skeletonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
  },
  skeletonAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
  },
  skeletonTextCol: {
    flex: 1,
  },
  skeletonLine: {
    height: 14,
    borderRadius: 7,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    paddingBottom: 60,
  },
  stateTitle: {
    fontSize: 16,
    fontFamily: FontFamily.bold,
    marginTop: 16,
    textAlign: 'center',
  },
  stateSubtitle: {
    fontSize: 13,
    fontFamily: FontFamily.regular,
    lineHeight: 19,
    marginTop: 6,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 18,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 20,
  },
  retryBtnText: {
    fontSize: 13,
    fontFamily: FontFamily.bold,
  },
});
