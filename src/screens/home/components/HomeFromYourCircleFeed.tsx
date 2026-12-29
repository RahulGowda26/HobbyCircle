// src/screens/home/components/HomeFromYourCircleFeed.tsx
// Section 8: Around the Circle — Vertical Instagram-style social feed
// Features:
// A. Post Header: Avatar, Author Name, Time & Hobby context, Options menu
// B. Main Media: Large image occupying full width with rounded corners / clean framing
// C. Engagement Bar: Like, Comment, Share, Bookmark with live backend states
// D. Caption: Expandable caption with mentions and hashtags
// E. Likes Summary & Comments preview with detail navigation

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Share,
  ActivityIndicator,
  Dimensions,
  ScrollView,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PostService, type PostItem } from '../../../services/post.service';
import { SavedService } from '../../../services/saved.service';
import { TrackRouteMapView } from '../../../components/maps/TrackRouteMapView';
import { AdaptiveHobbyCard } from '../../../components/social/AdaptiveHobbyCard';
import { MentionText } from '../../../components/social/MentionText';
import { getAvatarImageUrl } from '../../../constants/images';
import { FontFamily, Spacing, useAppTheme } from '../../../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const POST_CARD_WIDTH = SCREEN_WIDTH - Spacing[4] * 2;
const CARD_MEDIA_HEIGHT = Math.round(POST_CARD_WIDTH * 0.65);

type FeedFilter = 'all' | 'connections' | 'communities';

interface HomeFromYourCircleFeedProps {
  userId: string;
  onPressPost?: (post: PostItem) => void;
  onPressUser?: (userId: string) => void;
  onPressTrackedActivity?: (activityId: string) => void;
  onPressFilterOptions?: () => void;
}

const FILTER_TABS: { key: FeedFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'connections', label: 'Connections' },
  { key: 'communities', label: 'Communities' },
];

function getTimeAgo(dateString: string): string {
  try {
    const diffMs = Date.now() - new Date(dateString).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(dateString).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

interface PostCardProps {
  post: PostItem;
  userId: string;
  onPressPost?: (post: PostItem) => void;
  onPressUser?: (userId: string) => void;
  onPressTrackedActivity?: (activityId: string) => void;
  onToggleLike: (post: PostItem) => void;
  onToggleSave: (post: PostItem) => void;
  onShare: (post: PostItem) => void;
}

const PostCard = React.memo(function PostCard({
  post,
  userId,
  onPressPost,
  onPressUser,
  onPressTrackedActivity,
  onToggleLike,
  onToggleSave,
  onShare,
}: PostCardProps) {
  const { colors, isDark } = useAppTheme();
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [isCaptionExpanded, setIsCaptionExpanded] = useState(false);

  const authorName = post.author?.first_name || post.user?.first_name || 'Member';
  const authorAvatar =
    post.author?.avatar_url || post.user?.avatar_url || getAvatarImageUrl(authorName);
  const timeAgo = getTimeAgo(post.created_at);

  // Filter out dummy/internal non-HTTP schema URLs (e.g. "activity://general")
  const validMediaList = (
    post.media_urls && post.media_urls.length > 0
      ? post.media_urls
      : post.media_url
      ? [post.media_url]
      : []
  ).filter((url) => typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('file://')));

  const isTrackedActivity =
    post.media_type === 'tracked_activity' || Boolean(post.tracked_activity);
  const tracked = post.tracked_activity;
  const hasMedia = isTrackedActivity || validMediaList.length > 0;

  const handleMediaScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / POST_CARD_WIDTH);
    setActiveMediaIndex(index);
  };

  return (
    <View style={styles.postCard}>
      {/* 1. Post Header */}
      <View style={styles.cardHeader}>
        <TouchableOpacity
          style={styles.authorRow}
          onPress={() => onPressUser?.(post.user_id)}
          activeOpacity={0.8}
        >
          <Image source={{ uri: authorAvatar }} style={styles.avatar} />
          <View style={styles.authorMeta}>
            <Text style={[styles.authorName, { color: colors.textPrimary }]}>{authorName}</Text>
            <Text style={[styles.subtitleText, { color: colors.textMuted }]}>
              {post.community_name || post.location_name || 'Hobbyist'}
              {timeAgo ? ` • ${timeAgo}` : ''}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.moreButton}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="ellipsis-horizontal" size={17} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      {/* 2. Main Media (Only when valid media exists) */}
      {isTrackedActivity && tracked ? (
        <View style={styles.activityEmbedWrapper}>
          <AdaptiveHobbyCard
            session={{
              id: tracked.id,
              title: tracked.title,
              hobby_name: tracked.hobby_name,
              tracking_mode: (tracked.tracking_mode as any) || (tracked.activity_type as any) || 'general',
              duration_seconds: tracked.duration_seconds,
              distance_meters: tracked.distance_meters,
              calories: tracked.calories,
              route_summary: tracked.route_summary,
            }}
            onPress={() => onPressTrackedActivity?.(tracked.id)}
          />
        </View>
      ) : validMediaList.length > 1 ? (
        <View style={styles.carouselWrapper}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handleMediaScroll}
          >
            {validMediaList.map((uri, idx) => (
              <View key={`img_${idx}`} style={styles.carouselSlide}>
                <Image source={{ uri }} style={styles.postPhoto} resizeMode="cover" />
              </View>
            ))}
          </ScrollView>
          <View style={styles.mediaIndexBadge}>
            <Text style={styles.mediaIndexText}>
              {activeMediaIndex + 1}/{validMediaList.length}
            </Text>
          </View>
        </View>
      ) : validMediaList.length === 1 ? (
        <View style={styles.photoContainer}>
          <Image source={{ uri: validMediaList[0] }} style={styles.postPhoto} resizeMode="cover" />
        </View>
      ) : null}

      {/* 3. Text-First Caption if NO Media */}
      {!hasMedia && post.caption ? (
        <View style={styles.textOnlyCaptionBlock}>
          <Text style={styles.textOnlyCaptionText}>
            <MentionText
              text={post.caption}
              mentions={post.mentions}
              onPressUser={onPressUser}
            />
          </Text>
        </View>
      ) : null}

      {/* 4. Actions Bar - Compact & Aligned */}
      <View style={styles.actionsBar}>
        <View style={styles.leftActions}>
          <TouchableOpacity
            style={styles.actionBtn}
            activeOpacity={0.7}
            onPress={() => onToggleLike(post)}
          >
            <Ionicons
              name={post.is_liked ? 'heart' : 'heart-outline'}
              size={20}
              color={post.is_liked ? colors.coral : colors.textPrimary}
            />
            {post.likes_count > 0 && (
              <Text style={[styles.actionCount, { color: colors.textSecondary }]}>{post.likes_count}</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            activeOpacity={0.7}
            onPress={() => onPressPost?.(post)}
          >
            <Ionicons name="chatbubble-outline" size={18} color={colors.textPrimary} />
            {post.comments_count > 0 && (
              <Text style={[styles.actionCount, { color: colors.textSecondary }]}>{post.comments_count}</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            activeOpacity={0.7}
            onPress={() => onShare(post)}
          >
            <Ionicons name="paper-plane-outline" size={18} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.saveBtn}
          activeOpacity={0.7}
          onPress={() => onToggleSave(post)}
        >
          <Ionicons
            name={post.is_saved ? 'bookmark' : 'bookmark-outline'}
            size={19}
            color={post.is_saved ? colors.coral : colors.textPrimary}
          />
        </TouchableOpacity>
      </View>

      {/* 5. Caption with Media */}
      {hasMedia && post.caption ? (
        <View style={styles.captionBlock}>
          <Text style={[styles.captionText, { color: colors.textPrimary }]} numberOfLines={isCaptionExpanded ? undefined : 2}>
            <Text style={[styles.captionAuthor, { color: colors.textPrimary }]} onPress={() => onPressUser?.(post.user_id)}>
              {authorName}{' '}
            </Text>
            <MentionText
              text={post.caption}
              mentions={post.mentions}
              onPressUser={onPressUser}
            />
          </Text>
          {post.caption.length > 80 && !isCaptionExpanded && (
            <TouchableOpacity onPress={() => setIsCaptionExpanded(true)}>
              <Text style={[styles.moreCaptionText, { color: colors.textMuted }]}>... more</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : null}

      {/* 5. Likes Summary */}
      {post.likes_count > 0 && (
        <View style={styles.likesSummaryRow}>
          <Text style={[styles.likesSummaryText, { color: colors.textSecondary }]}>
            {post.liked_by_text || `Liked by ${post.likes_count} ${post.likes_count === 1 ? 'person' : 'people'}`}
          </Text>
        </View>
      )}

      {/* 6. Comments Preview */}
      {post.preview_comments && post.preview_comments.length > 0 && (
        <View style={styles.previewCommentsContainer}>
          {post.preview_comments.slice(0, 2).map((pc) => (
            <Text key={pc.id} style={[styles.previewCommentText, { color: colors.textSecondary }]} numberOfLines={1}>
              <Text style={[styles.previewCommentAuthor, { color: colors.textPrimary }]} onPress={() => onPressUser?.(pc.id)}>
                {pc.userName}{' '}
              </Text>
              <MentionText text={pc.text} onPressUser={onPressUser} />
            </Text>
          ))}
        </View>
      )}

      {/* 7. View All Comments Link */}
      {post.comments_count > 0 && (
        <TouchableOpacity
          style={styles.commentsLink}
          activeOpacity={0.7}
          onPress={() => onPressPost?.(post)}
        >
          <Text style={[styles.commentsLinkText, { color: colors.textMuted }]}>
            View all {post.comments_count} comments
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
});

export const HomeFromYourCircleFeed = React.memo(function HomeFromYourCircleFeed({
  userId,
  onPressPost,
  onPressUser,
  onPressTrackedActivity,
  onPressFilterOptions,
}: HomeFromYourCircleFeedProps) {
  const { colors, isDark } = useAppTheme();
  const [activeFilter, setActiveFilter] = useState<FeedFilter>('all');
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadFeed = useCallback(
    async (filter: FeedFilter) => {
      if (!userId) return;
      try {
        setIsLoading(true);
        const data = await PostService.getCircleFeed({
          userId,
          filter,
          limit: 15,
        });
        setPosts(data);
      } catch (err) {
        console.warn('[HomeFromYourCircleFeed] load error:', err);
      } finally {
        setIsLoading(false);
      }
    },
    [userId]
  );

  useEffect(() => {
    loadFeed(activeFilter);
  }, [activeFilter, loadFeed]);

  const handleToggleLike = useCallback(
    async (post: PostItem) => {
      const nextLiked = !post.is_liked;
      const nextCount = nextLiked ? post.likes_count + 1 : Math.max(0, post.likes_count - 1);

      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? { ...p, is_liked: nextLiked, has_liked: nextLiked, likes_count: nextCount }
            : p
        )
      );

      try {
        await PostService.toggleLike(post.id, userId);
      } catch {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === post.id
              ? { ...p, is_liked: post.is_liked, has_liked: post.is_liked, likes_count: post.likes_count }
              : p
          )
        );
      }
    },
    [userId]
  );

  const handleToggleSave = useCallback(
    async (post: PostItem) => {
      const nextSaved = !post.is_saved;
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, is_saved: nextSaved } : p))
      );

      try {
        await PostService.toggleSave(post.id, userId);
        if (nextSaved) {
          await SavedService.saveItem(userId, {
            id: `post-${post.id}`,
            targetId: post.id,
            type: 'post',
            title: post.author?.first_name || 'Post',
            subtitle: post.caption || '',
            imageUrl: post.media_url || null,
          });
        } else {
          await SavedService.unsaveItem(userId, post.id);
        }
      } catch {
        setPosts((prev) =>
          prev.map((p) => (p.id === post.id ? { ...p, is_saved: post.is_saved } : p))
        );
      }
    },
    [userId]
  );

  const handleShare = useCallback(async (post: PostItem) => {
    try {
      const shareText = post.caption
        ? `${post.caption}\n\nShared via FORAY`
        : 'Check out this moment on FORAY!';
      await Share.share({
        message: shareText,
        url: post.media_url || undefined,
      });
    } catch {
      // User cancelled share
    }
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: 'transparent' }]}>
      {/* Header: Title + Filter Tabs */}
      <View style={styles.headerBlock}>
        <View style={styles.titleRow}>
          <Ionicons name="chatbubbles" size={18} color={colors.coral} />
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Around FORAY</Text>
        </View>

        <View style={styles.filterRow}>
          <View style={styles.pillsContainer}>
            {FILTER_TABS.map((tab) => {
              const isActive = activeFilter === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: isActive
                        ? (isDark ? 'rgba(251, 113, 133, 0.22)' : 'rgba(251, 113, 133, 0.15)')
                        : (isDark ? '#1C1F21' : '#E5E7EB'),
                      borderColor: isActive ? colors.coral : 'transparent',
                    },
                  ]}
                  onPress={() => setActiveFilter(tab.key)}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.filterText,
                      {
                        color: isActive ? colors.coral : colors.textSecondary,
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

          {onPressFilterOptions && (
            <TouchableOpacity
              style={styles.filterIconBtn}
              activeOpacity={0.7}
              onPress={onPressFilterOptions}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="options-outline" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Feed Content */}
      {isLoading && posts.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#FB7185" />
        </View>
      ) : posts.length === 0 ? (
        <View style={styles.emptyFeedContainer}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="camera-outline" size={24} color="#FB7185" />
          </View>
          <Text style={styles.emptyFeedTitle}>No moments shared yet</Text>
          <Text style={styles.emptyFeedSubtitle}>
            When friends and communities in your circle post activities and updates, they'll appear here.
          </Text>
        </View>
      ) : (
        <View style={styles.feedList}>
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              userId={userId}
              onPressPost={onPressPost}
              onPressUser={onPressUser}
              onPressTrackedActivity={onPressTrackedActivity}
              onToggleLike={handleToggleLike}
              onToggleSave={handleToggleSave}
              onShare={handleShare}
            />
          ))}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#050505',
    marginVertical: Spacing[4],
  },
  headerBlock: {
    paddingHorizontal: Spacing[4],
    marginBottom: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: -0.4,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pillsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#191919',
    borderWidth: 1,
    borderColor: '#222222',
  },
  filterPillActive: {
    backgroundColor: 'rgba(251, 113, 133, 0.15)',
    borderColor: 'rgba(251, 113, 133, 0.40)',
  },
  filterText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#999999',
  },
  filterTextActive: {
    color: '#FB7185',
    fontFamily: FontFamily.semiBold,
  },
  filterIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#191919',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#222222',
  },
  loadingContainer: {
    height: 180,
    justifyContent: 'center',
    alignItems: 'center',
  },
  feedList: {
    gap: 14,
  },
  postCard: {
    backgroundColor: 'transparent',
    borderRadius: 0,
    borderWidth: 0,
    overflow: 'visible',
    marginHorizontal: Spacing[4],
    marginBottom: 18,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingVertical: 10,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#141414',
  },
  authorMeta: {
    marginLeft: 10,
    flex: 1,
  },
  authorName: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  subtitleText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 1,
  },
  moreButton: {
    padding: 4,
  },
  carouselWrapper: {
    width: POST_CARD_WIDTH,
    height: CARD_MEDIA_HEIGHT,
    position: 'relative',
    backgroundColor: '#14171A',
    borderRadius: 14,
    overflow: 'hidden',
  },
  carouselSlide: {
    width: POST_CARD_WIDTH,
    height: CARD_MEDIA_HEIGHT,
  },
  photoContainer: {
    width: POST_CARD_WIDTH,
    height: CARD_MEDIA_HEIGHT,
    backgroundColor: '#14171A',
    borderRadius: 14,
    overflow: 'hidden',
  },
  postPhoto: {
    width: '100%',
    height: '100%',
    borderRadius: 14,
  },
  mediaIndexBadge: {
    position: 'absolute',
    top: 10,
    right: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 10,
  },
  mediaIndexText: {
    fontFamily: FontFamily.bold,
    fontSize: 10.5,
    color: '#FFFFFF',
  },
  activityEmbedWrapper: {
    width: POST_CARD_WIDTH,
  },
  textOnlyCaptionBlock: {
    paddingHorizontal: 14,
    paddingTop: 2,
    paddingBottom: 8,
  },
  textOnlyCaptionText: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    color: '#E2E8F0',
    lineHeight: 19,
  },
  actionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 8,
  },
  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  actionCount: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  saveBtn: {
    padding: 2,
  },
  captionBlock: {
    paddingHorizontal: 14,
    marginTop: 2,
    paddingBottom: 6,
  },
  captionText: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#E2E8F0',
    lineHeight: 17,
  },
  captionAuthor: {
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  moreCaptionText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
  },
  likesSummaryRow: {
    paddingHorizontal: 14,
    marginTop: 4,
  },
  likesSummaryText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#9CA3AF',
  },
  previewCommentsContainer: {
    paddingHorizontal: 14,
    marginTop: 4,
    gap: 2,
  },
  previewCommentText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#CBD5E1',
    lineHeight: 16,
  },
  previewCommentAuthor: {
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  commentsLink: {
    paddingHorizontal: 14,
    marginTop: 4,
    paddingBottom: 10,
  },
  commentsLinkText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#9CA3AF',
  },
  emptyFeedContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    paddingHorizontal: 20,
    marginHorizontal: Spacing[4],
    borderRadius: 18,
    backgroundColor: '#1C1F21',
    borderWidth: 1,
    borderColor: '#292D32',
  },
  emptyIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(251, 113, 133, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(251, 113, 133, 0.25)',
  },
  emptyFeedTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
    marginBottom: 4,
    textAlign: 'center',
  },
  emptyFeedSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 16,
    maxWidth: 260,
  },
});
