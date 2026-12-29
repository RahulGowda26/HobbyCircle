// DiscussionCard — Clean topic list card supporting all 5 discussion types
// Conforms to human-built design system: flat surface, clear typography, restrained tag styling

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import type { CommunityDiscussionWithAuthor, DiscussionType } from '../../../types/community';
import { PollVotingWidget } from './PollVotingWidget';

interface DiscussionCardProps {
  discussion: CommunityDiscussionWithAuthor;
  onPress: (discussion: CommunityDiscussionWithAuthor) => void;
  onVotePoll?: (discussionId: string, optionId: string) => Promise<boolean>;
  onShare?: (discussion: CommunityDiscussionWithAuthor) => void;
  onReport?: (discussion: CommunityDiscussionWithAuthor) => void;
  onTogglePin?: (discussion: CommunityDiscussionWithAuthor) => void;
  onDelete?: (discussion: CommunityDiscussionWithAuthor) => void;
  canVote?: boolean;
  canModerate?: boolean;
}

function formatTimeAgo(isoString: string): string {
  try {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHour < 24) return `${diffHour}h ago`;
    if (diffDay < 7) return `${diffDay}d ago`;
    return new Date(isoString).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

function getTypeBadgeStyle(type: DiscussionType): { label: string; bg: string; text: string } {
  switch (type) {
    case 'announcement':
      return { label: 'Announcement', bg: 'rgba(255, 255, 255, 0.12)', text: '#F9FAFB' };
    case 'question':
      return { label: 'Question', bg: 'rgba(255, 255, 255, 0.08)', text: '#E5E7EB' };
    case 'poll':
      return { label: 'Poll', bg: 'rgba(255, 255, 255, 0.08)', text: '#E5E7EB' };
    case 'recommendation':
      return { label: 'Recommendation', bg: 'rgba(255, 255, 255, 0.08)', text: '#D1D5DB' };
    case 'post':
    default:
      return { label: 'Post', bg: 'rgba(255, 255, 255, 0.06)', text: '#9CA3AF' };
  }
}

export const DiscussionCard = React.memo(function DiscussionCard({
  discussion,
  onPress,
  onVotePoll,
  onShare,
  onReport,
  onTogglePin,
  onDelete,
  canVote = true,
  canModerate = false,
}: DiscussionCardProps) {
  const {
    id,
    type,
    title,
    content,
    is_pinned,
    created_at,
    author,
    reply_count,
    poll_options,
    user_voted_option_id,
  } = discussion;

  const typeConfig = getTypeBadgeStyle(type);
  const authorName = author?.first_name || 'Member';
  const authorAvatar = author?.avatar_url;
  const timeDisplay = formatTimeAgo(created_at);

  return (
    <TouchableOpacity
      style={[styles.container, is_pinned && styles.pinnedContainer]}
      activeOpacity={0.88}
      onPress={() => onPress(discussion)}
    >
      {/* Header Row: Author + Time + Type Badge + Pin */}
      <View style={styles.headerRow}>
        <View style={styles.authorRow}>
          {authorAvatar ? (
            <Image source={{ uri: authorAvatar }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarFallbackText}>{authorName.charAt(0).toUpperCase()}</Text>
            </View>
          )}
          <View style={styles.authorMeta}>
            <Text style={styles.authorName} numberOfLines={1}>
              {authorName}
            </Text>
            <Text style={styles.timestamp}>{timeDisplay}</Text>
          </View>
        </View>

        <View style={styles.badgesRight}>
          {is_pinned && (
            <View style={styles.pinnedBadge}>
              <Ionicons name="pin" size={11} color="#FFFFFF" style={{ marginRight: 3 }} />
              <Text style={styles.pinnedBadgeText}>Pinned</Text>
            </View>
          )}

          <View style={[styles.typeBadge, { backgroundColor: typeConfig.bg }]}>
            <Text style={[styles.typeBadgeText, { color: typeConfig.text }]}>
              {typeConfig.label}
            </Text>
          </View>
        </View>
      </View>

      {/* Title */}
      <Text style={styles.titleText} numberOfLines={2}>
        {title}
      </Text>

      {/* Body Content */}
      {content ? (
        <Text style={styles.contentText} numberOfLines={3}>
          {content}
        </Text>
      ) : null}

      {/* Poll Voting Widget if discussion is poll */}
      {type === 'poll' && poll_options && poll_options.length > 0 && onVotePoll ? (
        <PollVotingWidget
          discussionId={id}
          options={poll_options}
          userVotedOptionId={user_voted_option_id}
          onVote={(optId) => onVotePoll(id, optId)}
          canVote={canVote}
        />
      ) : null}

      {/* Footer: Replies Count + Monochrome Actions */}
      <View style={styles.footerRow}>
        <View style={styles.replyCounter}>
          <Ionicons name="chatbubble-outline" size={14} color="#94A3B8" style={{ marginRight: 4 }} />
          <Text style={styles.replyCounterText}>
            {reply_count} {reply_count === 1 ? 'reply' : 'replies'}
          </Text>
        </View>

        <View style={styles.footerActions}>
          {onShare && (
            <TouchableOpacity
              onPress={() => onShare(discussion)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.footerActionBtn}
              accessibilityLabel="Share discussion"
            >
              <Ionicons name="share-outline" size={14} color="#9CA3AF" />
            </TouchableOpacity>
          )}
          {onReport && !canModerate && (
            <TouchableOpacity
              onPress={() => onReport(discussion)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.footerActionBtn}
              accessibilityLabel="Report discussion"
            >
              <Ionicons name="flag-outline" size={14} color="#9CA3AF" />
            </TouchableOpacity>
          )}
          {canModerate && onTogglePin && (
            <TouchableOpacity
              onPress={() => onTogglePin(discussion)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.footerActionBtn}
              accessibilityLabel={is_pinned ? 'Unpin discussion' : 'Pin discussion'}
            >
              <Ionicons name={is_pinned ? 'pin' : 'pin-outline'} size={14} color={is_pinned ? '#FFFFFF' : '#9CA3AF'} />
            </TouchableOpacity>
          )}
          {canModerate && onDelete && (
            <TouchableOpacity
              onPress={() => onDelete(discussion)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.footerActionBtn}
              accessibilityLabel="Delete discussion"
            >
              <Ionicons name="trash-outline" size={14} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0C111A',
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: Spacing.md,
    marginBottom: Spacing.sm + 4,
  },
  pinnedContainer: {
    borderColor: 'rgba(255, 255, 255, 0.24)',
    backgroundColor: '#0C111A',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#101722',
  },
  avatarFallback: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFallbackText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#F5F7FA',
  },
  authorMeta: {
    marginLeft: 8,
    flex: 1,
  },
  authorName: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#F5F7FA',
  },
  timestamp: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#A4AFBF',
  },
  badgesRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pinnedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radii.full,
  },
  pinnedBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: '#FFFFFF',
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: Radii.full,
  },
  typeBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  titleText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: '#F5F7FA',
    lineHeight: 21,
    marginBottom: 4,
  },
  contentText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#A4AFBF',
    lineHeight: 19,
    marginBottom: 6,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#1E2330',
  },
  replyCounter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  replyCounterText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#A4AFBF',
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  footerActionBtn: {
    padding: 2,
  },
});
