// src/screens/home/components/HomeCommunityUpdatesSection.tsx
// Section 04 of FORAY Home Screen redesign — COMMUNITY UPDATES
// Editorial conversation layout: each discussion type gets a visually distinct card.

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Image,
} from 'react-native';
import { FontFamily, useAppTheme } from '../../../theme';
import type { CommunityHighlightItem } from './HomeCommunityHighlightsSection';

// ─── Props ────────────────────────────────────────────────────────────────────

export interface HomeCommunityUpdatesSectionProps {
  highlights: CommunityHighlightItem[];
  isLoading?: boolean;
  onPressHighlight: (item: CommunityHighlightItem) => void;
  onVotePoll?: (discussionId: string, optionId: string) => Promise<boolean>;
  onPressSeeAll: () => void;
  onExploreCommunities: () => void;
}

// ─── Accent colours per type ─────────────────────────────────────────────────

const TYPE_ACCENT: Record<string, string> = {
  poll: '#D4A843',         // warm amber / ochre
  announcement: '#E8826A', // coral / warm red
  question: '#7BA8C4',     // muted sky blue
  recommendation: '#D4927A', // dusty pink
  post: '#9299A3',         // neutral
  event: '#849B42',        // olive
  club: '#A78BFA',         // lavender
};

function accentFor(type?: string): string {
  return TYPE_ACCENT[type ?? 'post'] ?? TYPE_ACCENT['post'];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatRelativeTime(isoDate?: string): string {
  if (!isoDate) return '';
  try {
    const diffMs = Date.now() - new Date(isoDate).getTime();
    const diffM = Math.floor(diffMs / 60_000);
    if (diffM < 1) return 'just now';
    if (diffM < 60) return `${diffM}m ago`;
    const diffH = Math.floor(diffM / 60);
    if (diffH < 24) return `${diffH}h ago`;
    const diffD = Math.floor(diffH / 24);
    if (diffD < 7) return `${diffD}d ago`;
    return new Date(isoDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

function formatEventDate(isoDate?: string): { day: string; month: string; time: string } {
  if (!isoDate) return { day: '—', month: '—', time: '' };
  try {
    const d = new Date(isoDate);
    return {
      day: d.getDate().toString(),
      month: d.toLocaleString(undefined, { month: 'short' }).toUpperCase(),
      time: d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
    };
  } catch {
    return { day: '—', month: '—', time: '' };
  }
}

// ─── Author row (shared) ──────────────────────────────────────────────────────

interface AuthorRowProps {
  item: CommunityHighlightItem;
  accentColor: string;
  textSecondary: string;
  textMuted: string;
  border: string;
}

const AuthorRow = React.memo<AuthorRowProps>(function AuthorRow({
  item,
  accentColor,
  textSecondary,
  textMuted,
  border,
}) {
  return (
    <View style={styles.authorRow}>
      {/* Community avatar */}
      {item.communityImageUrl ? (
        <Image
          source={{ uri: item.communityImageUrl }}
          style={[styles.communityAvatar, { borderColor: border }]}
        />
      ) : (
        <View
          style={[
            styles.communityAvatar,
            styles.communityAvatarPlaceholder,
            { backgroundColor: accentColor + '33', borderColor: border },
          ]}
        >
          <Text style={[styles.communityAvatarInitial, { color: accentColor }]}>
            {(item.communityName ?? '?')[0].toUpperCase()}
          </Text>
        </View>
      )}
      <Text
        style={[styles.communityName, { color: textSecondary }]}
        numberOfLines={1}
      >
        {item.communityName}
      </Text>
      {item.authorName ? (
        <Text style={[styles.authorDot, { color: textMuted }]}>·</Text>
      ) : null}
      {item.authorName ? (
        <Text style={[styles.authorName, { color: textMuted }]} numberOfLines={1}>
          {item.authorName}
        </Text>
      ) : null}
      <View style={styles.authorRowSpacer} />
      {item.createdAt ? (
        <Text style={[styles.timestamp, { color: textMuted }]}>
          {formatRelativeTime(item.createdAt)}
        </Text>
      ) : null}
    </View>
  );
});

// ─── POLL card ────────────────────────────────────────────────────────────────

interface PollCardProps {
  item: CommunityHighlightItem;
  onVotePoll?: (discussionId: string, optionId: string) => Promise<boolean>;
  colors: ReturnType<typeof useAppTheme>['colors'];
}

const PollCard = React.memo<PollCardProps>(function PollCard({ item, onVotePoll, colors }) {
  const accent = accentFor('poll');
  const hasVoted = !!item.userVotedOptionId;
  const [voting, setVoting] = useState<string | null>(null);

  const handleVote = useCallback(
    async (optionId: string) => {
      if (!item.discussionId || hasVoted || voting || !onVotePoll) return;
      setVoting(optionId);
      try {
        await onVotePoll(item.discussionId, optionId);
      } finally {
        setVoting(null);
      }
    },
    [item.discussionId, hasVoted, voting, onVotePoll],
  );

  return (
    <View
      style={[
        styles.card,
        styles.pollCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {/* Left accent bar */}
      <View style={[styles.accentBar, { backgroundColor: accent }]} />

      <View style={styles.pollInner}>
        <AuthorRow
          item={item}
          accentColor={accent}
          textSecondary={colors.textSecondary}
          textMuted={colors.textMuted}
          border={colors.border}
        />

        {/* Poll label + question */}
        <View style={styles.pollHeader}>
          <View style={[styles.typeBadge, { backgroundColor: accent + '25' }]}>
            <Text style={[styles.typeBadgeText, { color: accent }]}>POLL</Text>
          </View>
        </View>
        <Text style={[styles.pollQuestion, { color: colors.textPrimary }]}>{item.title}</Text>

        {/* Options */}
        {(item.pollOptions ?? []).map((opt) => {
          const isVoted = item.userVotedOptionId === opt.id;
          const pct = Math.min(100, Math.max(0, opt.percentage ?? 0));
          return (
            <TouchableOpacity
              key={opt.id}
              onPress={() => handleVote(opt.id)}
              disabled={hasVoted || !!voting}
              activeOpacity={0.7}
              style={[
                styles.pollOption,
                {
                  borderColor: isVoted ? accent : colors.border,
                  backgroundColor: isVoted ? accent + '18' : colors.elevated,
                },
              ]}
            >
              {/* Progress bar */}
              {hasVoted && (
                <View
                  style={[
                    styles.pollProgressBar,
                    {
                      width: `${pct}%` as any,
                      backgroundColor: isVoted ? accent + '40' : colors.borderSubtle,
                    },
                  ]}
                />
              )}
              <View style={styles.pollOptionContent}>
                <Text
                  style={[
                    styles.pollOptionText,
                    { color: isVoted ? accent : colors.textPrimary },
                  ]}
                  numberOfLines={2}
                >
                  {opt.option_text}
                </Text>
                {hasVoted && (
                  <Text style={[styles.pollPct, { color: accent }]}>{pct}%</Text>
                )}
                {voting === opt.id && (
                  <ActivityIndicator size="small" color={accent} style={styles.pollSpinner} />
                )}
              </View>
            </TouchableOpacity>
          );
        })}

        {item.totalVotes != null && (
          <Text style={[styles.pollVoteCount, { color: colors.textMuted }]}>
            {item.totalVotes} vote{item.totalVotes !== 1 ? 's' : ''}
          </Text>
        )}
      </View>
    </View>
  );
});

// ─── ANNOUNCEMENT card ────────────────────────────────────────────────────────

interface AnnouncementCardProps {
  item: CommunityHighlightItem;
  onPress: () => void;
  colors: ReturnType<typeof useAppTheme>['colors'];
}

const AnnouncementCard = React.memo<AnnouncementCardProps>(function AnnouncementCard({
  item,
  onPress,
  colors,
}) {
  const accent = accentFor('announcement');
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={[styles.accentBar, { backgroundColor: accent }]} />
      <View style={styles.cardInner}>
        <AuthorRow
          item={item}
          accentColor={accent}
          textSecondary={colors.textSecondary}
          textMuted={colors.textMuted}
          border={colors.border}
        />
        <View style={[styles.typeBadge, { backgroundColor: accent + '20', marginBottom: 6 }]}>
          <Text style={[styles.typeBadgeText, { color: accent }]}>ANNOUNCEMENT</Text>
        </View>
        <Text style={[styles.announcementTitle, { color: colors.textPrimary }]} numberOfLines={2}>
          {item.title}
        </Text>
        {item.content ? (
          <Text style={[styles.cardBody, { color: colors.textSecondary }]} numberOfLines={2}>
            {item.content}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
});

// ─── QUESTION card ────────────────────────────────────────────────────────────

interface QuestionCardProps {
  item: CommunityHighlightItem;
  onPress: () => void;
  colors: ReturnType<typeof useAppTheme>['colors'];
}

const QuestionCard = React.memo<QuestionCardProps>(function QuestionCard({
  item,
  onPress,
  colors,
}) {
  const accent = accentFor('question');
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={[
        styles.card,
        styles.questionCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={[styles.accentBar, { backgroundColor: accent }]} />
      <View style={styles.questionInner}>
        <AuthorRow
          item={item}
          accentColor={accent}
          textSecondary={colors.textSecondary}
          textMuted={colors.textMuted}
          border={colors.border}
        />
        <View style={styles.questionBody}>
          {/* Large "?" circle */}
          <View style={[styles.questionCircle, { borderColor: accent, backgroundColor: accent + '15' }]}>
            <Text style={[styles.questionMark, { color: accent }]}>?</Text>
          </View>
          <View style={styles.questionTextBlock}>
            <Text style={[styles.questionTitle, { color: colors.textPrimary }]} numberOfLines={3}>
              {item.title}
            </Text>
            {item.replyCount != null && (
              <Text style={[styles.replyCount, { color: accent }]}>
                {item.replyCount} {item.replyCount === 1 ? 'reply' : 'replies'}
              </Text>
            )}
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
});

// ─── RECOMMENDATION card ──────────────────────────────────────────────────────

interface RecommendationCardProps {
  item: CommunityHighlightItem;
  onPress: () => void;
  colors: ReturnType<typeof useAppTheme>['colors'];
}

const RecommendationCard = React.memo<RecommendationCardProps>(function RecommendationCard({
  item,
  onPress,
  colors,
}) {
  const accent = accentFor('recommendation');
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={[styles.accentBar, { backgroundColor: accent }]} />
      <View style={styles.cardInner}>
        <AuthorRow
          item={item}
          accentColor={accent}
          textSecondary={colors.textSecondary}
          textMuted={colors.textMuted}
          border={colors.border}
        />
        <View style={styles.recRow}>
          {/* Star icon made from view */}
          <View style={[styles.recStarContainer, { backgroundColor: accent + '20' }]}>
            <Text style={[styles.recStar, { color: accent }]}>★</Text>
          </View>
          <View style={styles.recTextBlock}>
            <Text style={[styles.recTitle, { color: colors.textPrimary }]} numberOfLines={2}>
              {item.title}
            </Text>
            {item.authorName ? (
              <Text style={[styles.recAuthor, { color: accent }]}>
                by {item.authorName}
              </Text>
            ) : null}
          </View>
        </View>
        {item.content ? (
          <Text style={[styles.cardBody, { color: colors.textSecondary }]} numberOfLines={2}>
            {item.content}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
});

// ─── POST card ────────────────────────────────────────────────────────────────

interface PostCardProps {
  item: CommunityHighlightItem;
  onPress: () => void;
  colors: ReturnType<typeof useAppTheme>['colors'];
}

const PostCard = React.memo<PostCardProps>(function PostCard({ item, onPress, colors }) {
  const accent = accentFor('post');
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={[styles.accentBar, { backgroundColor: accent }]} />
      <View style={styles.cardInner}>
        <AuthorRow
          item={item}
          accentColor={accent}
          textSecondary={colors.textSecondary}
          textMuted={colors.textMuted}
          border={colors.border}
        />
        <Text style={[styles.postTitle, { color: colors.textPrimary }]} numberOfLines={2}>
          {item.title}
        </Text>
        {item.content ? (
          <Text style={[styles.cardBody, { color: colors.textSecondary }]} numberOfLines={3}>
            {item.content}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
});

// ─── EVENT card ───────────────────────────────────────────────────────────────

interface EventCardProps {
  item: CommunityHighlightItem;
  onPress: () => void;
  colors: ReturnType<typeof useAppTheme>['colors'];
  isDark: boolean;
}

const EventCard = React.memo<EventCardProps>(function EventCard({ item, onPress, colors, isDark }) {
  const accent = accentFor('event');
  const { day, month, time } = formatEventDate(item.scheduledAt);
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={[
        styles.card,
        styles.eventCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {/* Date block */}
      <View style={[styles.eventDateBlock, { backgroundColor: accent + '20' }]}>
        <Text style={[styles.eventDay, { color: accent }]}>{day}</Text>
        <Text style={[styles.eventMonth, { color: accent }]}>{month}</Text>
        {time ? <Text style={[styles.eventTime, { color: colors.textMuted }]}>{time}</Text> : null}
      </View>

      {/* Content */}
      <View style={styles.eventContent}>
        <AuthorRow
          item={item}
          accentColor={accent}
          textSecondary={colors.textSecondary}
          textMuted={colors.textMuted}
          border={colors.border}
        />
        <Text style={[styles.eventTitle, { color: colors.textPrimary }]} numberOfLines={2}>
          {item.title}
        </Text>
        {item.locationName ? (
          <Text style={[styles.eventLocation, { color: colors.textMuted }]} numberOfLines={1}>
            📍 {item.locationName}
          </Text>
        ) : null}
        <View style={styles.eventCTARow}>
          <View style={[styles.eventCTA, { backgroundColor: accent }]}>
            <Text style={styles.eventCTAText}>Register →</Text>
          </View>
          {item.spotsLeft != null && item.spotsLeft > 0 && (
            <Text style={[styles.eventSpots, { color: colors.textMuted }]}>
              {item.spotsLeft} spots left
            </Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
});

// ─── Dispatcher ───────────────────────────────────────────────────────────────

interface UpdateCardProps {
  item: CommunityHighlightItem;
  onPress: () => void;
  onVotePoll?: (discussionId: string, optionId: string) => Promise<boolean>;
  colors: ReturnType<typeof useAppTheme>['colors'];
  isDark: boolean;
}

const UpdateCard = React.memo<UpdateCardProps>(function UpdateCard({
  item,
  onPress,
  onVotePoll,
  colors,
  isDark,
}) {
  switch (item.type) {
    case 'poll':
      return <PollCard item={item} onVotePoll={onVotePoll} colors={colors} />;
    case 'announcement':
      return <AnnouncementCard item={item} onPress={onPress} colors={colors} />;
    case 'question':
      return <QuestionCard item={item} onPress={onPress} colors={colors} />;
    case 'recommendation':
      return <RecommendationCard item={item} onPress={onPress} colors={colors} />;
    case 'event':
      return <EventCard item={item} onPress={onPress} colors={colors} isDark={isDark} />;
    default:
      return <PostCard item={item} onPress={onPress} colors={colors} />;
  }
});

// ─── Loading skeleton ─────────────────────────────────────────────────────────

function LoadingSkeleton({ colors }: { colors: ReturnType<typeof useAppTheme>['colors'] }) {
  return (
    <View style={styles.skeletonContainer}>
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={[styles.skeletonCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <View style={[styles.skeletonLine, { width: '40%', backgroundColor: colors.elevated }]} />
          <View style={[styles.skeletonLine, { width: '90%', backgroundColor: colors.elevated, height: 18, marginTop: 10 }]} />
          <View style={[styles.skeletonLine, { width: '70%', backgroundColor: colors.elevated }]} />
        </View>
      ))}
    </View>
  );
}

// ─── Main section ─────────────────────────────────────────────────────────────

export const HomeCommunityUpdatesSection = React.memo(function HomeCommunityUpdatesSection({
  highlights,
  isLoading,
  onPressHighlight,
  onVotePoll,
  onPressSeeAll,
  onExploreCommunities,
}: HomeCommunityUpdatesSectionProps) {
  const { colors, isDark } = useAppTheme();

  const visible = highlights.slice(0, 6);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* ─ Section header ─ */}
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.sectionNumber, { color: colors.textMuted }]}>04 / COMMUNITY</Text>
          <Text style={[styles.sectionSubtitle, { color: colors.textPrimary }]}>
            Updates from your communities
          </Text>
        </View>
        <TouchableOpacity onPress={onPressSeeAll} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={[styles.seeAll, { color: colors.accent }]}>See all →</Text>
        </TouchableOpacity>
      </View>

      {/* ─ Thin rule ─ */}
      <View style={[styles.headerRule, { backgroundColor: colors.border }]} />

      {/* ─ Content ─ */}
      {isLoading ? (
        <LoadingSkeleton colors={colors} />
      ) : visible.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={[styles.emptyHeading, { color: colors.textSecondary }]}>
            No community updates yet.
          </Text>
          <Text style={[styles.emptyBody, { color: colors.textMuted }]}>
            Join communities to see what's happening.
          </Text>
          <TouchableOpacity
            onPress={onExploreCommunities}
            style={[styles.exploreBtn, { borderColor: colors.accent }]}
          >
            <Text style={[styles.exploreBtnText, { color: colors.accent }]}>
              Explore Communities →
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.cardList}>
          {visible.map((item) => (
            <UpdateCard
              key={item.id}
              item={item}
              onPress={() => onPressHighlight(item)}
              onVotePoll={onVotePoll}
              colors={colors}
              isDark={isDark}
            />
          ))}
        </View>
      )}
    </View>
  );
});

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // Container
  container: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 8,
  },

  // Header
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionNumber: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    letterSpacing: -0.4,
  },
  seeAll: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    letterSpacing: 0.2,
  },
  headerRule: {
    height: 1,
    marginBottom: 16,
  },

  // Cards list
  cardList: {
    gap: 12,
  },

  // Generic card shell
  card: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },

  // Left accent bar
  accentBar: {
    width: 4,
    minHeight: '100%',
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
  },

  // Generic inner content (most cards)
  cardInner: {
    flex: 1,
    padding: 12,
  },

  // Author row
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 4,
  },
  communityAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
  },
  communityAvatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  communityAvatarInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
  },
  communityName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    letterSpacing: 0.1,
    flexShrink: 1,
    maxWidth: 120,
  },
  authorDot: {
    fontSize: 11,
  },
  authorName: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    flexShrink: 1,
    maxWidth: 100,
  },
  authorRowSpacer: {
    flex: 1,
  },
  timestamp: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    letterSpacing: 0.1,
  },

  // Generic body text
  cardBody: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },

  // Type badge pill
  typeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 4,
  },
  typeBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 9,
    letterSpacing: 1.2,
  },

  // ── POLL ──
  pollCard: {},
  pollInner: {
    flex: 1,
    padding: 12,
  },
  pollHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  pollQuestion: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 10,
    letterSpacing: -0.2,
  },
  pollOption: {
    borderRadius: 7,
    borderWidth: 1,
    marginBottom: 7,
    overflow: 'hidden',
    minHeight: 36,
    justifyContent: 'center',
  },
  pollProgressBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    borderRadius: 7,
  },
  pollOptionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 6,
  },
  pollOptionText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    flex: 1,
  },
  pollPct: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    letterSpacing: -0.2,
  },
  pollSpinner: {
    marginLeft: 4,
  },
  pollVoteCount: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    marginTop: 2,
  },

  // ── ANNOUNCEMENT ──
  announcementTitle: {
    fontFamily: FontFamily.extraBold,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: -0.3,
    marginBottom: 4,
  },

  // ── QUESTION ──
  questionCard: {},
  questionInner: {
    flex: 1,
    padding: 12,
  },
  questionBody: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  questionCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  questionMark: {
    fontFamily: FontFamily.extraBold,
    fontSize: 22,
    lineHeight: 28,
  },
  questionTextBlock: {
    flex: 1,
  },
  questionTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: -0.1,
    marginBottom: 4,
  },
  replyCount: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },

  // ── RECOMMENDATION ──
  recRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 4,
  },
  recStarContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  recStar: {
    fontSize: 18,
    lineHeight: 22,
  },
  recTextBlock: {
    flex: 1,
  },
  recTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 2,
  },
  recAuthor: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    letterSpacing: 0.1,
  },

  // ── POST ──
  postTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 4,
  },

  // ── EVENT ──
  eventCard: {
    alignItems: 'stretch',
  },
  eventDateBlock: {
    width: 60,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 4,
  },
  eventDay: {
    fontFamily: FontFamily.extraBold,
    fontSize: 24,
    lineHeight: 26,
    letterSpacing: -1,
  },
  eventMonth: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 1,
  },
  eventTime: {
    fontFamily: FontFamily.regular,
    fontSize: 9,
    marginTop: 2,
    letterSpacing: 0.2,
  },
  eventContent: {
    flex: 1,
    padding: 12,
  },
  eventTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    lineHeight: 19,
    letterSpacing: -0.2,
    marginBottom: 3,
  },
  eventLocation: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    marginBottom: 8,
  },
  eventCTARow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  eventCTA: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  eventCTAText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#FFFFFF',
    letterSpacing: 0.1,
  },
  eventSpots: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
  },

  // Loading skeleton
  skeletonContainer: {
    gap: 12,
  },
  skeletonCard: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  skeletonLine: {
    height: 12,
    borderRadius: 6,
  },

  // Empty state
  emptyState: {
    paddingVertical: 32,
    alignItems: 'flex-start',
  },
  emptyHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  emptyBody: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 18,
  },
  exploreBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  exploreBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    letterSpacing: 0.1,
  },
});
