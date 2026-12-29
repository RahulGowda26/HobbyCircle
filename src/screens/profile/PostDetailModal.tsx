// PostDetailModal.tsx — Full Screen Post Details matching FORAY locked design (media_1793456634651_ea07b049.jpg Screen 3)
// Features:
// 1. Header: Back button (←), "Post", and ••• options menu
// 2. Author row: Avatar, Name, Subtitle (Community • Time), and "Follow" button (Interactive)
// 3. Multi-image carousel with "1/3" counter badge
// 4. Action bar: Like with real count, Comment with count, Share, Bookmark
// 5. Expandable caption with interactive @mentions and #hashtags
// 6. Likes summary line with mini avatars
// 7. Full comment list with 2-level threaded replies, expandable threads, like buttons, and clickable user profiles
// 8. Bottom comment/reply composer with user avatar, reply banner, and @mention autocomplete dropdown

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Image,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  Share,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { AppDialog } from '../../components/ui';
import { PostService, type PostItem, type PostCommentItem } from '../../services/post.service';
import { SavedService } from '../../services/saved.service';
import { SyncService } from '../../services/sync.service';
import { MentionService, type MentionUser, type MentionPayload } from '../../services/mention.service';
import { MentionText } from '../../components/social/MentionText';
import { MentionSuggestionDropdown } from '../../components/social/MentionSuggestionDropdown';
import { getAvatarImageUrl } from '../../constants/images';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CAROUSEL_HEIGHT = Math.min(Math.round(SCREEN_WIDTH * 1.05), 420);

export interface PostDetailModalProps {
  visible: boolean;
  post: PostItem | null;
  currentUserId: string;
  currentUserAvatar?: string | null;
  onClose: () => void;
  onPostDeleted?: () => void;
  onPressUser?: (userId: string) => void;
}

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

export function PostDetailModal({
  visible,
  post,
  currentUserId,
  currentUserAvatar,
  onClose,
  onPostDeleted,
  onPressUser,
}: PostDetailModalProps) {
  const navigation = useNavigation<any>();
  const [comments, setComments] = useState<PostCommentItem[]>([]);
  const [commentText, setCommentText] = useState('');
  const [likesCount, setLikesCount] = useState(0);
  const [hasLiked, setHasLiked] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Threaded reply state
  const [replyingTo, setReplyingTo] = useState<{
    commentId: string;
    authorName: string;
    authorUserId: string;
  } | null>(null);
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({});

  // Mention dropdown state
  const [commentMentions, setCommentMentions] = useState<MentionPayload[]>([]);
  const [mentionSuggestions, setMentionSuggestions] = useState<MentionUser[]>([]);
  const [isMentionDropdownVisible, setIsMentionDropdownVisible] = useState(false);

  const commentInputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible && post) {
      setLikesCount(post.likes_count || 0);
      setHasLiked(Boolean(post.is_liked || post.has_liked));
      setIsSaved(Boolean(post.is_saved));
      setActiveMediaIndex(0);
      setReplyingTo(null);
      setCommentText('');
      setCommentMentions([]);
      setIsMentionDropdownVisible(false);
      loadComments(post.id);
    }
  }, [visible, post]);

  const loadComments = async (postId: string) => {
    try {
      setIsLoadingComments(true);
      const data = await PostService.getPostComments(postId);
      if (data && data.length > 0) {
        setComments(data);
      } else if (post?.preview_comments && post.preview_comments.length > 0) {
        setComments(
          post.preview_comments.map((pc) => ({
            id: pc.id,
            post_id: postId,
            user_id: pc.id,
            text: pc.text,
            comment: pc.text,
            created_at: new Date().toISOString(),
            likes_count: 0,
            has_liked: false,
            replies: [],
            replies_count: 0,
            author: {
              id: pc.id,
              first_name: pc.userName,
              username: pc.userName,
              avatar_url: pc.userAvatarUrl || null,
            },
            user: {
              id: pc.id,
              first_name: pc.userName,
              username: pc.userName,
              avatar_url: pc.userAvatarUrl || null,
            },
          }))
        );
      } else {
        setComments([]);
      }
    } catch (err) {
      console.warn('[PostDetailModal] loadComments error:', err);
    } finally {
      setIsLoadingComments(false);
    }
  };

  /**
   * Universal navigation to a user's full-screen public profile
   */
  const handleOpenProfile = (targetUserId?: string | null) => {
    if (!targetUserId) return;
    onClose();
    setTimeout(() => {
      if (onPressUser) {
        onPressUser(targetUserId);
      } else {
        navigation.navigate('PersonProfile', { userId: targetUserId });
      }
    }, 120);
  };

  const handleToggleLike = async () => {
    if (!post) return;
    const nextState = !hasLiked;
    setHasLiked(nextState);
    setLikesCount((prev) => (nextState ? prev + 1 : Math.max(0, prev - 1)));

    try {
      await PostService.toggleLike(post.id, currentUserId);
    } catch {
      setHasLiked(!nextState);
      setLikesCount((prev) => (!nextState ? prev + 1 : Math.max(0, prev - 1)));
    }
  };

  const handleToggleSave = async () => {
    if (!post) return;
    const nextSaved = !isSaved;
    setIsSaved(nextSaved);

    try {
      await PostService.toggleSave(post.id, currentUserId);
      if (nextSaved) {
        await SavedService.saveItem(currentUserId, {
          id: `post-${post.id}`,
          targetId: post.id,
          type: 'post',
          title: post.author?.first_name || 'Post',
          subtitle: post.caption || '',
          imageUrl: post.media_url || null,
        });
      } else {
        await SavedService.unsaveItem(currentUserId, post.id);
      }
    } catch {
      setIsSaved(!nextSaved);
    }
  };

  const handleShare = async () => {
    if (!post) return;
    try {
      await Share.share({
        message: post.caption || 'Check out this post on FORAY!',
        url: post.media_url || undefined,
      });
    } catch {
      // User cancelled
    }
  };

  // Mention autocomplete in comments
  const handleCommentTextChange = async (text: string) => {
    setCommentText(text);
    const match = text.match(/@([a-zA-Z0-9_.]*)$/);
    if (match) {
      const q = match[1];
      const found = await MentionService.searchUsersForMention(q, currentUserId);
      setMentionSuggestions(found);
      setIsMentionDropdownVisible(true);
    } else {
      setIsMentionDropdownVisible(false);
    }
  };

  const handleSelectMention = (user: MentionUser) => {
    const handle = user.username || user.first_name.toLowerCase().replace(/\s+/g, '_');
    const updated = commentText.replace(/@([a-zA-Z0-9_.]*)$/, `@${handle} `);
    setCommentText(updated);
    setCommentMentions((prev) => {
      const exists = prev.some((m) => m.userId === user.id);
      if (exists) return prev;
      return [...prev, { userId: user.id, username: handle, displayName: user.first_name }];
    });
    setIsMentionDropdownVisible(false);
  };

  // Start reply mode
  const handleStartReply = (c: PostCommentItem) => {
    const authorName = c.author?.first_name || c.user?.first_name || 'Member';
    const authorHandle = c.author?.username || authorName.toLowerCase().replace(/\s+/g, '_');
    setReplyingTo({
      commentId: c.id,
      authorName,
      authorUserId: c.user_id,
    });
    setCommentText(`@${authorHandle} `);
    setExpandedReplies((prev) => ({ ...prev, [c.id]: true }));
    setTimeout(() => {
      commentInputRef.current?.focus();
    }, 100);
  };

  const handleCancelReply = () => {
    setReplyingTo(null);
    setCommentText('');
    setIsMentionDropdownVisible(false);
  };

  // Add Comment or Reply
  const handleAddComment = async () => {
    if (!post || !commentText.trim() || isSubmittingComment) return;
    const textToSend = commentText.trim();
    const parentId = replyingTo?.commentId || null;
    const isReply = Boolean(parentId);

    try {
      setIsSubmittingComment(true);

      const handles = MentionService.extractHandlesFromText(textToSend);
      const resolved = await MentionService.resolveUsersByHandles(handles);
      const allMentions = [...commentMentions, ...resolved];

      const newComment = await PostService.addComment(
        post.id,
        currentUserId,
        textToSend,
        parentId,
        allMentions
      );

      const createdItem: PostCommentItem = newComment || {
        id: `temp_${Date.now()}`,
        post_id: post.id,
        user_id: currentUserId,
        parent_comment_id: parentId,
        text: textToSend,
        comment: textToSend,
        created_at: new Date().toISOString(),
        likes_count: 0,
        has_liked: false,
        replies: [],
        replies_count: 0,
        mentions: allMentions,
        author: {
          id: currentUserId,
          first_name: 'You',
          avatar_url: currentUserAvatar || null,
        },
      };

      if (parentId) {
        setComments((prev) =>
          prev.map((c) => {
            if (c.id === parentId) {
              const curReplies = c.replies || [];
              return {
                ...c,
                replies: [...curReplies, createdItem],
                replies_count: (c.replies_count || 0) + 1,
              };
            }
            return c;
          })
        );
        setExpandedReplies((prev) => ({ ...prev, [parentId]: true }));
      } else {
        setComments((prev) => [...prev, createdItem]);
      }

      // Dispatch mention notifications
      if (allMentions.length > 0) {
        await MentionService.sendMentionNotifications({
          actorId: currentUserId,
          postId: post.id,
          commentId: createdItem.id,
          contentType: isReply ? 'reply' : 'comment',
          snippet: textToSend,
          mentions: allMentions,
        });
      }

      setCommentText('');
      setReplyingTo(null);
      setCommentMentions([]);
      setIsMentionDropdownVisible(false);
    } catch (err: any) {
      AppDialog.error('Comment Failed', err?.message || 'Could not post comment.');
    } finally {
      setIsSubmittingComment(false);
    }
  };

  // Toggle Comment Like
  const handleToggleCommentLike = async (commentId: string, parentCommentId?: string | null) => {
    setComments((prev) =>
      prev.map((c) => {
        if (!parentCommentId && c.id === commentId) {
          const next = !c.has_liked;
          return {
            ...c,
            has_liked: next,
            likes_count: Math.max(0, (c.likes_count || 0) + (next ? 1 : -1)),
          };
        }
        if (parentCommentId && c.id === parentCommentId && c.replies) {
          return {
            ...c,
            replies: c.replies.map((r) => {
              if (r.id === commentId) {
                const next = !r.has_liked;
                return {
                  ...r,
                  has_liked: next,
                  likes_count: Math.max(0, (r.likes_count || 0) + (next ? 1 : -1)),
                };
              }
              return r;
            }),
          };
        }
        return c;
      })
    );

    await PostService.toggleCommentLike(commentId, currentUserId);
  };

  const handleDelete = async () => {
    if (!post) return;
    AppDialog.confirm({
      title: 'Delete Post',
      message: 'Are you sure you want to permanently delete this post?',
      confirmText: 'Delete',
      isDestructive: true,
      onConfirm: async () => {
        try {
          setIsDeleting(true);
          await PostService.deletePost(post.id, currentUserId);
          SyncService.emit('posts_changed');
          AppDialog.success('Deleted', 'Post has been removed.');
          onPostDeleted?.();
          onClose();
        } catch (err: any) {
          AppDialog.error('Delete Failed', err?.message || 'Could not delete post.');
        } finally {
          setIsDeleting(false);
        }
      },
    });
  };

  if (!post) return null;

  const isOwner = post.user_id === currentUserId;
  const authorName = post.author?.first_name || post.user?.first_name || 'Member';
  const authorAvatar =
    post.author?.avatar_url || post.user?.avatar_url || getAvatarImageUrl(authorName);
  const timeAgo = getTimeAgo(post.created_at);

  const mediaList = (
    post.media_urls && post.media_urls.length > 0
      ? post.media_urls
      : post.media_url
      ? [post.media_url]
      : []
  ).filter((u) => typeof u === 'string' && !u.startsWith('activity://'));

  const subtitleText = post.community_name
    ? `${post.community_name} • ${timeAgo}`
    : post.location_name
    ? `${post.location_name} • ${timeAgo}`
    : timeAgo;

  const handleMediaScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / SCREEN_WIDTH);
    if (idx !== activeMediaIndex && idx >= 0 && idx < mediaList.length) {
      setActiveMediaIndex(idx);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {/* 1. Header Bar: ← Back, Title "Post", ••• menu */}
        <View style={styles.headerBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Post</Text>
          <TouchableOpacity
            style={styles.moreHeaderBtn}
            onPress={isOwner ? handleDelete : undefined}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            {isDeleting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="ellipsis-horizontal" size={20} color="#FFFFFF" />
            )}
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 44 : 0}
        >
          <ScrollView
            style={styles.scrollArea}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* 2. Author Row: Avatar, Name, Subtitle, Follow Button */}
            <View style={styles.authorRow}>
              <TouchableOpacity
                style={styles.authorLeft}
                activeOpacity={0.8}
                onPress={() => handleOpenProfile(post.user_id)}
                accessibilityLabel={`View ${authorName}'s profile`}
              >
                <Image source={{ uri: authorAvatar }} style={styles.authorAvatar} />
                <View style={styles.authorMeta}>
                  <Text style={styles.authorName}>{authorName}</Text>
                  <Text style={styles.authorSubtitle}>{subtitleText}</Text>
                </View>
              </TouchableOpacity>

              {!isOwner && (
                <TouchableOpacity
                  style={[styles.followButton, isFollowing && styles.followingButton]}
                  onPress={() => setIsFollowing(!isFollowing)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.followText, isFollowing && styles.followingText]}>
                    {isFollowing ? 'Following' : 'Follow'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* 3. Media Carousel with 1/3 Badge */}
            {mediaList.length > 0 && (
              <View style={styles.carouselContainer}>
                <ScrollView
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  onMomentumScrollEnd={handleMediaScroll}
                  scrollEventThrottle={16}
                >
                  {mediaList.map((uri, idx) => (
                    <View key={`pm_${idx}`} style={styles.mediaSlide}>
                      <Image source={{ uri }} style={styles.mediaImage} resizeMode="cover" />
                    </View>
                  ))}
                </ScrollView>

                {mediaList.length > 1 && (
                  <View style={styles.mediaBadge}>
                    <Text style={styles.mediaBadgeText}>
                      {activeMediaIndex + 1}/{mediaList.length}
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* 4. Action Row: Like, Comment, Share, Bookmark */}
            <View style={styles.actionRow}>
              <View style={styles.leftActions}>
                <TouchableOpacity style={styles.actionBtn} onPress={handleToggleLike}>
                  <Ionicons
                    name={hasLiked ? 'heart' : 'heart-outline'}
                    size={26}
                    color={hasLiked ? '#FF3B30' : '#FFFFFF'}
                  />
                  {likesCount > 0 && <Text style={styles.actionText}>{likesCount}</Text>}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => commentInputRef.current?.focus()}
                >
                  <Ionicons name="chatbubble-outline" size={24} color="#FFFFFF" />
                  {comments.length > 0 && <Text style={styles.actionText}>{comments.length}</Text>}
                </TouchableOpacity>

                <TouchableOpacity style={styles.actionBtn} onPress={handleShare}>
                  <Ionicons name="paper-plane-outline" size={24} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.actionBtn} onPress={handleToggleSave}>
                <Ionicons
                  name={isSaved ? 'bookmark' : 'bookmark-outline'}
                  size={24}
                  color={isSaved ? '#D4F933' : '#FFFFFF'}
                />
              </TouchableOpacity>
            </View>

            {/* 5. Caption with Interactive Mentions */}
            {post.caption ? (
              <View style={styles.captionContainer}>
                <Text style={styles.captionText}>
                  <Text
                    style={styles.captionAuthor}
                    onPress={() => handleOpenProfile(post.user_id)}
                  >
                    {authorName}{' '}
                  </Text>
                  <MentionText
                    text={post.caption}
                    mentions={post.mentions}
                    onPressUser={handleOpenProfile}
                  />
                </Text>
              </View>
            ) : null}

            {/* 6. Likes Summary Line */}
            <View style={styles.likesSummaryRow}>
              <View style={styles.miniAvatars}>
                <Image
                  source={{ uri: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80' }}
                  style={[styles.miniAvatar, { zIndex: 3 }]}
                />
                <Image
                  source={{ uri: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80' }}
                  style={[styles.miniAvatar, { marginLeft: -6, zIndex: 2 }]}
                />
                <Image
                  source={{ uri: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=100&q=80' }}
                  style={[styles.miniAvatar, { marginLeft: -6, zIndex: 1 }]}
                />
              </View>
              <Text style={styles.likesSummaryText}>
                {post.liked_by_text || `Liked by ${likesCount} people`}
              </Text>
            </View>

            {/* Divider */}
            <View style={styles.divider} />

            {/* 7. Comments & Threaded Replies List */}
            <View style={styles.commentsList}>
              {isLoadingComments ? (
                <View style={styles.commentsLoading}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                </View>
              ) : comments.length === 0 ? (
                <View style={styles.emptyComments}>
                  <Text style={styles.emptyCommentsText}>No comments yet. Be the first to reply!</Text>
                </View>
              ) : (
                comments.map((c) => {
                  const cAuthor = c.author?.first_name || c.user?.first_name || 'Member';
                  const cAvatar =
                    c.author?.avatar_url || c.user?.avatar_url || getAvatarImageUrl(cAuthor);
                  const isExpanded = Boolean(expandedReplies[c.id]);
                  const replies = c.replies || [];

                  return (
                    <View key={c.id} style={styles.commentThreadWrapper}>
                      {/* Top-Level Comment */}
                      <View style={styles.commentItem}>
                        <TouchableOpacity
                          onPress={() => handleOpenProfile(c.user_id)}
                          activeOpacity={0.8}
                          accessibilityLabel={`View ${cAuthor}'s profile`}
                        >
                          <Image source={{ uri: cAvatar }} style={styles.commentAvatar} />
                        </TouchableOpacity>

                        <View style={styles.commentBody}>
                          <Text style={styles.commentText}>
                            <Text
                              style={styles.commentAuthor}
                              onPress={() => handleOpenProfile(c.user_id)}
                            >
                              {cAuthor}{' '}
                            </Text>
                            <MentionText
                              text={c.text || c.comment || ''}
                              mentions={c.mentions}
                              onPressUser={handleOpenProfile}
                            />
                          </Text>

                          <View style={styles.commentMetaRow}>
                            <Text style={styles.commentTime}>{getTimeAgo(c.created_at)}</Text>
                            <TouchableOpacity
                              onPress={() => handleStartReply(c)}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                              <Text style={styles.replyButtonText}>Reply</Text>
                            </TouchableOpacity>
                          </View>
                        </View>

                        {/* Like Comment Heart */}
                        <TouchableOpacity
                          style={styles.commentLikeBtn}
                          onPress={() => handleToggleCommentLike(c.id)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons
                            name={c.has_liked ? 'heart' : 'heart-outline'}
                            size={15}
                            color={c.has_liked ? '#FF3B30' : '#64748B'}
                          />
                          {(c.likes_count || 0) > 0 && (
                            <Text style={styles.commentLikeCount}>{c.likes_count}</Text>
                          )}
                        </TouchableOpacity>
                      </View>

                      {/* Expand / Collapse Replies Button */}
                      {replies.length > 0 && (
                        <TouchableOpacity
                          style={styles.repliesToggleBtn}
                          onPress={() =>
                            setExpandedReplies((prev) => ({ ...prev, [c.id]: !prev[c.id] }))
                          }
                          activeOpacity={0.7}
                        >
                          <View style={styles.replyConnectorLine} />
                          <Text style={styles.repliesToggleText}>
                            {isExpanded
                              ? 'Hide replies'
                              : `View ${replies.length} ${replies.length === 1 ? 'reply' : 'replies'}`}
                          </Text>
                        </TouchableOpacity>
                      )}

                      {/* Indented Threaded Replies */}
                      {isExpanded &&
                        replies.map((r) => {
                          const rAuthor = r.author?.first_name || r.user?.first_name || 'Member';
                          const rAvatar =
                            r.author?.avatar_url || r.user?.avatar_url || getAvatarImageUrl(rAuthor);
                          return (
                            <View key={r.id} style={styles.replyItem}>
                              <TouchableOpacity
                                onPress={() => handleOpenProfile(r.user_id)}
                                activeOpacity={0.8}
                                accessibilityLabel={`View ${rAuthor}'s profile`}
                              >
                                <Image source={{ uri: rAvatar }} style={styles.replyAvatar} />
                              </TouchableOpacity>

                              <View style={styles.replyBody}>
                                <Text style={styles.commentText}>
                                  <Text
                                    style={styles.commentAuthor}
                                    onPress={() => handleOpenProfile(r.user_id)}
                                  >
                                    {rAuthor}{' '}
                                  </Text>
                                  <MentionText
                                    text={r.text || r.comment || ''}
                                    mentions={r.mentions}
                                    onPressUser={handleOpenProfile}
                                  />
                                </Text>

                                <View style={styles.commentMetaRow}>
                                  <Text style={styles.commentTime}>{getTimeAgo(r.created_at)}</Text>
                                  <TouchableOpacity
                                    onPress={() => handleStartReply(c)}
                                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                  >
                                    <Text style={styles.replyButtonText}>Reply</Text>
                                  </TouchableOpacity>
                                </View>
                              </View>

                              <TouchableOpacity
                                style={styles.commentLikeBtn}
                                onPress={() => handleToggleCommentLike(r.id, c.id)}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              >
                                <Ionicons
                                  name={r.has_liked ? 'heart' : 'heart-outline'}
                                  size={14}
                                  color={r.has_liked ? '#FF3B30' : '#64748B'}
                                />
                                {(r.likes_count || 0) > 0 && (
                                  <Text style={styles.commentLikeCount}>{r.likes_count}</Text>
                                )}
                              </TouchableOpacity>
                            </View>
                          );
                        })}
                    </View>
                  );
                })
              )}
            </View>
          </ScrollView>

          {/* 8. Bottom Sticky Composer: Replying banner + Mention Autocomplete + Input */}
          <View style={styles.bottomBarContainer}>
            {/* Replying To Banner */}
            {replyingTo && (
              <View style={styles.replyingToBanner}>
                <Text style={styles.replyingToText}>
                  Replying to <Text style={styles.replyingToName}>@{replyingTo.authorName}</Text>
                </Text>
                <TouchableOpacity
                  onPress={handleCancelReply}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close" size={16} color="#94A3B8" />
                </TouchableOpacity>
              </View>
            )}

            {/* Mention Suggestion Dropdown */}
            <MentionSuggestionDropdown
              visible={isMentionDropdownVisible}
              suggestions={mentionSuggestions}
              onSelectUser={handleSelectMention}
            />

            <View style={styles.bottomBar}>
              <Image
                source={{ uri: currentUserAvatar || getAvatarImageUrl('Me') }}
                style={styles.inputAvatar}
              />
              <TextInput
                ref={commentInputRef}
                style={styles.commentInput}
                placeholder={replyingTo ? `Reply to @${replyingTo.authorName}...` : 'Add a comment (type @ to mention)...'}
                placeholderTextColor="#9BA1A6"
                value={commentText}
                onChangeText={handleCommentTextChange}
                multiline
                maxLength={400}
              />
              {commentText.trim().length > 0 && (
                <TouchableOpacity
                  style={styles.sendButton}
                  onPress={handleAddComment}
                  disabled={isSubmittingComment}
                >
                  {isSubmittingComment ? (
                    <ActivityIndicator size="small" color="#A6BB58" />
                  ) : (
                    <Text style={styles.sendButtonText}>Post</Text>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  moreHeaderBtn: {
    padding: 4,
  },
  scrollArea: {
    flex: 1,
  },

  // Author Row
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  authorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  authorAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#1E2430',
  },
  authorMeta: {
    marginLeft: 12,
    flex: 1,
  },
  authorName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  authorSubtitle: {
    fontSize: 12.5,
    color: '#9BA1A6',
    marginTop: 2,
  },
  followButton: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  followingButton: {
    backgroundColor: 'transparent',
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  followText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  followingText: {
    color: '#9BA1A6',
  },

  // Carousel
  carouselContainer: {
    width: SCREEN_WIDTH,
    height: CAROUSEL_HEIGHT,
    position: 'relative',
    backgroundColor: '#12141A',
  },
  mediaSlide: {
    width: SCREEN_WIDTH,
    height: CAROUSEL_HEIGHT,
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  mediaBadge: {
    position: 'absolute',
    top: 14,
    right: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  mediaBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Action Row
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
  },
  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // Caption
  captionContainer: {
    paddingHorizontal: 16,
    marginTop: 4,
  },
  captionText: {
    fontSize: 14,
    color: '#E2E8F0',
    lineHeight: 20,
  },
  captionAuthor: {
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Likes Summary
  likesSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 10,
  },
  miniAvatars: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  miniAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#08090C',
    backgroundColor: '#1E2430',
  },
  likesSummaryText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#9BA1A6',
  },

  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginHorizontal: 16,
    marginVertical: 14,
  },

  // Comments List
  commentsList: {
    paddingHorizontal: 16,
    paddingBottom: 30,
    gap: 18,
  },
  commentsLoading: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyComments: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  emptyCommentsText: {
    fontSize: 13.5,
    color: '#9BA1A6',
  },
  commentThreadWrapper: {
    gap: 8,
  },
  commentItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  commentAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#1E2430',
  },
  commentBody: {
    marginLeft: 12,
    flex: 1,
    paddingRight: 6,
  },
  commentText: {
    fontSize: 13.5,
    color: '#E2E8F0',
    lineHeight: 18,
  },
  commentAuthor: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  commentMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 4,
  },
  commentTime: {
    fontSize: 11.5,
    color: '#9BA1A6',
  },
  replyButtonText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#9BA1A6',
  },
  commentLikeBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 4,
    paddingTop: 2,
  },
  commentLikeCount: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '600',
  },

  // Replies
  repliesToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 46,
    paddingVertical: 4,
  },
  replyConnectorLine: {
    width: 24,
    height: 1,
    backgroundColor: '#334155',
    marginRight: 8,
  },
  repliesToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  replyItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginLeft: 46,
    marginTop: 4,
  },
  replyAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#1E2430',
  },
  replyBody: {
    marginLeft: 10,
    flex: 1,
    paddingRight: 6,
  },

  // Bottom Composer Container
  bottomBarContainer: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: '#08090C',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
  },
  replyingToBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(204, 255, 0, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(204, 255, 0, 0.25)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 8,
  },
  replyingToText: {
    fontSize: 12,
    color: '#94A3B8',
  },
  replyingToName: {
    color: '#A6BB58',
    fontWeight: '700',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1E2430',
  },
  commentInput: {
    flex: 1,
    marginHorizontal: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#161922',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    color: '#FFFFFF',
    fontSize: 13.5,
    maxHeight: 80,
  },
  sendButton: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  sendButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#A6BB58',
  },
});
