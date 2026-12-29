// src/screens/home/components/HomeCommunityHighlightsSection.tsx
// FORAY — Community Updates: Editorial Lifestyle Vertical Feed
// Clean vertical feed separated by subtle hairlines (no bulky boxes around every item),
// natural-colour photography, warm ivory (#F5F0E8), champagne gold (#C9A96E), muted grey (#8E8A84).

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import { useGlassTokens } from '../../../components/ui';

export type HighlightType =
  | 'post'
  | 'question'
  | 'poll'
  | 'recommendation'
  | 'announcement'
  | 'event'
  | 'club';

export interface CommunityHighlightItem {
  id: string;
  type?: HighlightType;
  discussionId?: string;
  title: string;
  description?: string;
  content?: string;
  scheduledAt?: string;
  locationName?: string;
  communityId: string;
  communityName: string;
  communityImageUrl?: string;
  badgeLabel?: string;
  statusBadge?: string;
  spotsLeft?: number;
  attendeesCount?: number;
  attendeeAvatars?: string[];
  pollOptions?: { id: string; option_text: string; vote_count: number; percentage: number }[];
  userVotedOptionId?: string | null;
  totalVotes?: number;
  isBookmarked?: boolean;
  isRegistered?: boolean;
  isFull?: boolean;
  authorId?: string;
  authorName?: string;
  authorAvatarUrl?: string;
  createdAt?: string;
  replyCount?: number;
  isPinned?: boolean;
  isAuthor?: boolean;
}

export interface HomeCommunityHighlightsSectionProps {
  title?: string;
  highlights?: CommunityHighlightItem[];
  onPressHighlight: (highlight: CommunityHighlightItem) => void;
  onPressBookmark?: (highlight: CommunityHighlightItem) => void;
  onVotePoll?: (discussionId: string, optionId: string) => Promise<boolean>;
  onPressSeeAll?: () => void;
  onExploreCommunities?: () => void;
}

type FilterType = 'all' | 'post' | 'question' | 'poll' | 'recommendation' | 'announcement';

interface FilterTabConfig {
  key: FilterType;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const FILTER_TABS: FilterTabConfig[] = [
  { key: 'all', label: 'All', icon: 'layers-outline' },
  { key: 'post', label: 'Posts', icon: 'chatbubble-ellipses-outline' },
  { key: 'question', label: 'Questions', icon: 'help-circle-outline' },
  { key: 'poll', label: 'Polls', icon: 'bar-chart-outline' },
  { key: 'recommendation', label: 'Recs', icon: 'star-outline' },
  { key: 'announcement', label: 'Updates', icon: 'megaphone-outline' },
];

const TYPE_BADGE_LABELS: Record<string, string> = {
  post: 'POST',
  question: 'QUESTION',
  poll: 'POLL',
  recommendation: 'RECOMMENDATION',
  announcement: 'ANNOUNCEMENT',
  event: 'EVENT',
  club: 'COMMUNITY',
};

const IVORY = '#F5F0E8';
const CHAMPAGNE = '#C9A96E';
const MUTED = '#8E8A84';
const BODY_STONE = '#C8C3BA';
const CHARCOAL = '#111214';
const HAIRLINE = 'rgba(245, 240, 232, 0.09)';

function formatRelativeTime(isoDate?: string): string {
  if (!isoDate) return '';
  try {
    const diffMs = Date.now() - new Date(isoDate).getTime();
    if (Number.isNaN(diffMs) || diffMs < 0) return '';
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d`;
    return new Date(isoDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

function formatEventSchedule(isoDate?: string): string {
  if (!isoDate) return 'Upcoming';
  try {
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return 'Upcoming';
    const dateStr = d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    const timeStr = d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return `${dateStr} · ${timeStr}`;
  } catch {
    return 'Upcoming';
  }
}

export const HomeCommunityHighlightsSection = React.memo(
  function HomeCommunityHighlightsSection({
    title = 'Community Updates',
    highlights = [],
    onPressHighlight,
    onPressBookmark,
    onVotePoll,
    onPressSeeAll,
    onExploreCommunities,
  }: HomeCommunityHighlightsSectionProps) {
    const glass = useGlassTokens();
    const [selectedFilter, setSelectedFilter] = useState<FilterType>('all');
    const [votingOptionId, setVotingOptionId] = useState<string | null>(null);

    const titleColor = glass.isDark ? IVORY : glass.textPrimary;
    const bodyColor = glass.isDark ? BODY_STONE : glass.textSecondary;
    const mutedColor = glass.isDark ? MUTED : glass.textMuted;
    const accentColor = glass.isDark ? CHAMPAGNE : glass.textPrimary;
    const surfaceBg = glass.isDark ? CHARCOAL : glass.surfaceBg.primary;
    const dividerColor = glass.isDark ? HAIRLINE : glass.divider;

    const validHighlights = useMemo(
      () => highlights.filter((h) => h && h.title && h.title.trim().length > 0),
      [highlights]
    );

    const typeCounts = useMemo(() => {
      const counts: Record<FilterType, number> = {
        all: validHighlights.length,
        post: 0,
        question: 0,
        poll: 0,
        recommendation: 0,
        announcement: 0,
      };
      for (const item of validHighlights) {
        if (item.type && item.type in counts) {
          counts[item.type as FilterType] += 1;
        }
      }
      return counts;
    }, [validHighlights]);

    const filteredHighlights = useMemo(() => {
      const list =
        selectedFilter === 'all'
          ? validHighlights
          : validHighlights.filter((h) => h.type === selectedFilter);
      return list.slice(0, 4);
    }, [validHighlights, selectedFilter]);

    const renderAuthorRow = (item: CommunityHighlightItem) => {
      const timeAgo = formatRelativeTime(item.createdAt);
      const authorLabel =
        item.authorName || (item.type === 'announcement' ? 'Community Admin' : 'Member');
      const avatarUri = item.authorAvatarUrl || item.communityImageUrl;

      return (
        <View style={styles.metaTopRow}>
          <View style={styles.authorLeft}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={[styles.authorAvatar, { borderColor: dividerColor }]} />
            ) : (
              <View style={[styles.authorAvatarFallback, { backgroundColor: surfaceBg, borderColor: dividerColor }]}>
                <Text style={[styles.authorAvatarInitial, { color: titleColor }]}>
                  {(item.communityName || authorLabel).charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={styles.authorTextGroup}>
              <Text style={[styles.communityNameText, { color: titleColor }]} numberOfLines={1}>
                {item.communityName}
              </Text>
              <Text style={[styles.authorSubText, { color: mutedColor }]} numberOfLines={1}>
                {authorLabel}
                {timeAgo ? ` · ${timeAgo}` : ''}
              </Text>
            </View>
          </View>

          <View style={styles.topRightActions}>
            <Text style={[styles.typeKicker, { color: accentColor }]}>
              {TYPE_BADGE_LABELS[item.type || 'post'] || 'UPDATE'}
            </Text>
            {item.type === 'event' && onPressBookmark && (
              <TouchableOpacity
                style={styles.bookmarkBtn}
                onPress={() => onPressBookmark(item)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.75}
              >
                <Ionicons
                  name={item.isBookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={15}
                  color={item.isBookmarked ? accentColor : mutedColor}
                />
              </TouchableOpacity>
            )}
          </View>
        </View>
      );
    };

    const renderPollBlock = (item: CommunityHighlightItem) => {
      const hasVoted = Boolean(item.userVotedOptionId);
      const totalVotes = item.totalVotes ?? 0;
      const displayOptions = (item.pollOptions || []).slice(0, 4);

      return (
        <View style={styles.pollContainer}>
          {displayOptions.length > 0 ? (
            displayOptions.map((opt, idx) => {
              const isMyVote = opt.id === item.userVotedOptionId;
              const pct = opt.percentage ?? 0;
              const isVotingThis = votingOptionId === opt.id;

              if (hasVoted) {
                return (
                  <TouchableOpacity
                    key={opt.id || idx}
                    style={[
                      styles.pollResultRow,
                      { borderColor: isMyVote ? accentColor : dividerColor, backgroundColor: surfaceBg },
                    ]}
                    onPress={() => onPressHighlight(item)}
                    activeOpacity={0.85}
                  >
                    <View
                      style={[
                        styles.pollResultFill,
                        {
                          width: `${Math.max(4, pct)}%` as any,
                          backgroundColor: isMyVote
                            ? 'rgba(201, 169, 110, 0.20)'
                            : 'rgba(245, 240, 232, 0.06)',
                        },
                      ]}
                    />
                    <View style={styles.pollResultContent}>
                      <View style={styles.pollResultLeft}>
                        {isMyVote && (
                          <Ionicons
                            name="checkmark-circle"
                            size={14}
                            color={accentColor}
                            style={{ marginRight: 6 }}
                          />
                        )}
                        <Text
                          style={[
                            styles.pollOptionLabel,
                            { color: isMyVote ? titleColor : bodyColor },
                            isMyVote && styles.pollOptionLabelSelected,
                          ]}
                          numberOfLines={1}
                        >
                          {opt.option_text}
                        </Text>
                      </View>
                      <Text style={[styles.pollPctText, { color: titleColor }]}>{pct}%</Text>
                    </View>
                  </TouchableOpacity>
                );
              }

              return (
                <TouchableOpacity
                  key={opt.id || idx}
                  style={[
                    styles.pollVoteBtn,
                    { borderColor: dividerColor, backgroundColor: surfaceBg },
                    isVotingThis && { borderColor: accentColor },
                  ]}
                  onPress={async () => {
                    if (votingOptionId || !onVotePoll) return;
                    const discussionId =
                      item.discussionId || item.id.replace(/^(poll|disc)_/, '');
                    setVotingOptionId(opt.id);
                    try {
                      await onVotePoll(discussionId, opt.id);
                    } finally {
                      setVotingOptionId(null);
                    }
                  }}
                  activeOpacity={0.75}
                  disabled={Boolean(votingOptionId)}
                >
                  <View style={[styles.pollRadio, { borderColor: mutedColor }]}>
                    {isVotingThis && <ActivityIndicator size="small" color={accentColor} />}
                  </View>
                  <Text style={[styles.pollVoteText, { color: titleColor }]} numberOfLines={1}>
                    {opt.option_text}
                  </Text>
                </TouchableOpacity>
              );
            })
          ) : (
            <TouchableOpacity
              style={styles.pollEmptyBtn}
              onPress={() => onPressHighlight(item)}
              activeOpacity={0.8}
            >
              <Text style={[styles.pollEmptyText, { color: accentColor }]}>
                {item.isAuthor ? 'Add options to start voting →' : 'View poll discussion →'}
              </Text>
            </TouchableOpacity>
          )}

          <View style={styles.itemFooter}>
            <Text style={[styles.footerMetaText, { color: mutedColor }]}>
              {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
              {hasVoted ? ' · You voted' : ''}
            </Text>
            <TouchableOpacity onPress={() => onPressHighlight(item)} activeOpacity={0.8}>
              <Text style={[styles.footerLinkText, { color: accentColor }]}>
                {hasVoted ? 'Discussion →' : 'Open Poll →'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    };

    const renderEditorialItem = (item: CommunityHighlightItem, index: number, total: number) => {
      const hasImage = Boolean(item.communityImageUrl && item.communityImageUrl.trim().length > 0);
      const snippet = item.description || item.content || '';
      const replyCount = item.replyCount || 0;
      const showBottomRule = index < total - 1;

      if (item.type === 'poll') {
        return (
          <View
            key={item.id}
            style={[
              styles.feedItem,
              showBottomRule && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: dividerColor },
            ]}
          >
            <TouchableOpacity onPress={() => onPressHighlight(item)} activeOpacity={0.85}>
              {renderAuthorRow(item)}
              <Text style={[styles.editorialTitle, { color: titleColor }]}>{item.title}</Text>
            </TouchableOpacity>
            {renderPollBlock(item)}
          </View>
        );
      }

      if (item.type === 'event') {
        const scheduleText = formatEventSchedule(item.scheduledAt);
        const venueText = item.locationName || 'Community Venue';
        const spotsText =
          item.spotsLeft && item.spotsLeft > 0 ? `${item.spotsLeft} spots left` : 'Open RSVP';

        return (
          <TouchableOpacity
            key={item.id}
            style={[
              styles.feedItem,
              showBottomRule && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: dividerColor },
            ]}
            onPress={() => onPressHighlight(item)}
            activeOpacity={0.86}
          >
            {renderAuthorRow(item)}

            {hasImage && (
              <Image
                source={{ uri: item.communityImageUrl }}
                style={[styles.editorialImage, { backgroundColor: surfaceBg }]}
                resizeMode="cover"
              />
            )}

            <Text style={[styles.editorialTitle, { color: titleColor }]} numberOfLines={2}>
              {item.title}
            </Text>

            <Text style={[styles.editorialMetaLine, { color: accentColor }]} numberOfLines={1}>
              {scheduleText} · {venueText}
            </Text>

            <View style={styles.itemFooter}>
              <Text style={[styles.footerMetaText, { color: mutedColor }]}>{spotsText}</Text>
              <Text style={[styles.footerLinkText, { color: accentColor }]}>View Event →</Text>
            </View>
          </TouchableOpacity>
        );
      }

      const ctaLabel =
        item.type === 'question'
          ? 'Answer'
          : item.type === 'recommendation'
            ? 'Explore'
            : item.type === 'announcement'
              ? 'Read'
              : 'Join Thread';

      return (
        <TouchableOpacity
          key={item.id}
          style={[
            styles.feedItem,
            showBottomRule && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: dividerColor },
          ]}
          onPress={() => onPressHighlight(item)}
          activeOpacity={0.86}
        >
          {renderAuthorRow(item)}

          {hasImage && (
            <Image
              source={{ uri: item.communityImageUrl }}
              style={[styles.editorialImage, { backgroundColor: surfaceBg }]}
              resizeMode="cover"
            />
          )}

          <Text style={[styles.editorialTitle, { color: titleColor }]}>{item.title}</Text>

          {snippet ? (
            <Text
              style={[styles.editorialBody, { color: bodyColor }]}
              numberOfLines={hasImage ? 2 : 3}
            >
              {snippet}
            </Text>
          ) : null}

          <View style={styles.itemFooter}>
            <Text style={[styles.footerMetaText, { color: mutedColor }]}>
              {replyCount}{' '}
              {item.type === 'question'
                ? replyCount === 1
                  ? 'answer'
                  : 'answers'
                : replyCount === 1
                  ? 'reply'
                  : 'replies'}
            </Text>
            <Text style={[styles.footerLinkText, { color: accentColor }]}>{ctaLabel} →</Text>
          </View>
        </TouchableOpacity>
      );
    };

    if (validHighlights.length === 0) {
      return (
        <View style={styles.container}>
          <View style={styles.headerRow}>
            <Text style={[styles.sectionTitle, { color: titleColor }]}>{title}</Text>
          </View>
          <View style={styles.spaciousEmptyWrap}>
            <View style={styles.spaciousIconBadge}>
              <Ionicons name="chatbubbles-outline" size={28} color="#E5E7EB" />
            </View>
            <Text style={[styles.spaciousEmptyTitle, { color: titleColor }]}>
              There's more happening out there.
            </Text>
            <Text style={[styles.spaciousEmptySubtitle, { color: mutedColor }]}>
              Find communities that share your interests and discover conversations, plans and updates.
            </Text>
            {onExploreCommunities && (
              <TouchableOpacity
                style={styles.spaciousOutlineBtn}
                onPress={onExploreCommunities}
                activeOpacity={0.8}
              >
                <Text style={styles.spaciousOutlineBtnText}>
                  Discover Communities →
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      );
    }

    return (
      <View style={styles.container}>
        {/* Section Header */}
        <View style={styles.headerRow}>
          <Text style={[styles.sectionTitle, { color: titleColor }]} numberOfLines={1}>
            {title}
          </Text>
          {onPressSeeAll && (
            <TouchableOpacity
              onPress={onPressSeeAll}
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={[styles.seeAllText, { color: accentColor }]}>See all →</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Minimal Editorial Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterBar}
        >
          {FILTER_TABS.map((tab) => {
            const count = typeCounts[tab.key] || 0;
            if (tab.key !== 'all' && count === 0) return null;
            const isSelected = selectedFilter === tab.key;

            return (
              <TouchableOpacity
                key={tab.key}
                style={[
                  styles.filterPill,
                  isSelected
                    ? { backgroundColor: IVORY, borderColor: IVORY }
                    : { backgroundColor: surfaceBg, borderColor: dividerColor },
                ]}
                onPress={() => setSelectedFilter(tab.key)}
                activeOpacity={0.82}
              >
                <Ionicons
                  name={tab.icon}
                  size={12}
                  color={isSelected ? '#000000' : mutedColor}
                />
                <Text
                  style={[
                    styles.filterLabel,
                    { color: isSelected ? '#000000' : mutedColor },
                    isSelected && styles.filterLabelActive,
                  ]}
                >
                  {tab.label}
                </Text>
                {count > 0 && (
                  <Text
                    style={[
                      styles.filterCount,
                      { color: isSelected ? '#26231E' : mutedColor },
                    ]}
                  >
                    {count}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Clean Vertical Feed with Hairline Separators */}
        {filteredHighlights.length > 0 ? (
          <View style={styles.feedStack}>
            {filteredHighlights.map((item, idx) =>
              renderEditorialItem(item, idx, filteredHighlights.length)
            )}
          </View>
        ) : (
          <View style={[styles.emptyInlineWrap, { borderColor: dividerColor }]}>
            <Text style={[styles.emptyTitle, { color: titleColor }]}>
              No {selectedFilter} updates
            </Text>
            <TouchableOpacity
              onPress={() => setSelectedFilter('all')}
              activeOpacity={0.8}
            >
              <Text style={[styles.emptyActionText, { color: accentColor }]}>
                Show all updates →
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    paddingTop: 18,
  },
  spaciousEmptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
    gap: 12,
  },
  spaciousIconBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#14161A',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  spaciousEmptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  spaciousEmptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 310,
  },
  spaciousOutlineBtn: {
    marginTop: 6,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: '#121418',
  },
  spaciousOutlineBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#F3F4F6',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 19,
    letterSpacing: -0.3,
    flex: 1,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
  filterBar: {
    paddingHorizontal: 20,
    gap: 8,
    paddingBottom: 10,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    gap: 5,
  },
  filterLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  filterLabelActive: {
    fontFamily: FontFamily.semiBold,
  },
  filterCount: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  feedStack: {
    paddingHorizontal: 20,
  },
  feedItem: {
    paddingVertical: 14,
    gap: 9,
  },
  metaTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  authorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  authorAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
  },
  authorAvatarFallback: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorAvatarInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  authorTextGroup: {
    flex: 1,
  },
  communityNameText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
  },
  authorSubText: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    marginTop: 1,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typeKicker: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  bookmarkBtn: {
    padding: 2,
  },
  editorialImage: {
    width: '100%',
    height: 180,
    borderRadius: 10,
    marginTop: 2,
  },
  editorialTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    lineHeight: 21,
    letterSpacing: -0.2,
  },
  editorialBody: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    lineHeight: 19,
  },
  editorialMetaLine: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
  },
  itemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  footerMetaText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  footerLinkText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
  },
  pollContainer: {
    gap: 8,
    marginTop: 2,
  },
  pollResultRow: {
    borderRadius: 9,
    borderWidth: 1,
    height: 38,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  pollResultFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  pollResultContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
  },
  pollResultLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 8,
  },
  pollOptionLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  pollOptionLabelSelected: {
    fontFamily: FontFamily.semiBold,
  },
  pollPctText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  pollVoteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 38,
    gap: 10,
  },
  pollRadio: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pollVoteText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    flex: 1,
  },
  pollEmptyBtn: {
    paddingVertical: 6,
  },
  pollEmptyText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },

  // Compact Editorial Empty State (No giant box)
  emptyInlineWrap: {
    marginHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  emptyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emptyIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCopy: {
    flex: 1,
    gap: 2,
  },
  emptyTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    lineHeight: 17,
  },
  emptyActionLink: {
    alignSelf: 'flex-start',
    paddingLeft: 50,
    paddingVertical: 2,
  },
  emptyActionText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
});
