// HomeFromYourCommunitiesSection — Dynamic "From Your Communities" Section
// Conforms to strict 3-tier priority logic:
// Priority 1: Genuinely upcoming community activities in joined communities.
// Priority 2: Meaningful community updates (discussions with replies, or recent chat messages).
// Priority 3: Quiet community fallback ("Nothing planned yet. Want to change that?").
// Priority 0: Discovery empty state when user has not joined any communities ("Find your people").

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, Spacing, Radii } from '../../../theme';
import { SectionHeader } from '../../../components/ui';
import type { CommunityFeedData, CommunityWithDetails } from '../../../types/community';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

interface HomeFromYourCommunitiesSectionProps {
  feedData: CommunityFeedData;
  isLoading?: boolean;
  onPressActivity: (activity: ActivityWithDetails) => void;
  onPressDiscussion?: (communityId: string, discussionId: string) => void;
  onPressMessage?: (community: CommunityWithDetails) => void;
  onPressCommunity: (communityId: string) => void;
  onPressSuggestActivity: (community?: CommunityWithDetails) => void;
  onPressDiscoverCommunities: () => void;
  onPressSeeAll: () => void;
}

function formatContextualTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    const now = new Date();
    const isSameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();

    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const isTomorrow =
      d.getFullYear() === tomorrow.getFullYear() &&
      d.getMonth() === tomorrow.getMonth() &&
      d.getDate() === tomorrow.getDate();

    const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

    if (isSameDay) return `Today · ${timeStr}`;
    if (isTomorrow) return `Tomorrow · ${timeStr}`;

    const dayName = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    return `${dayName} · ${timeStr}`;
  } catch {
    return 'Upcoming';
  }
}

function formatRelativeTime(isoString: string): string {
  try {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(isoString).toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return 'Recently';
  }
}

export const HomeFromYourCommunitiesSection = React.memo(
  function HomeFromYourCommunitiesSection({
    feedData,
    isLoading = false,
    onPressActivity,
    onPressDiscussion,
    onPressMessage,
    onPressCommunity,
    onPressSuggestActivity,
    onPressDiscoverCommunities,
    onPressSeeAll,
  }: HomeFromYourCommunitiesSectionProps) {
    const { joinedCommunities = [], priority = 0, items = [] } = feedData || {};

    // ─────────────────────────────────────────────────────────────────────────
    // Loading State
    // ─────────────────────────────────────────────────────────────────────────
    if (isLoading) {
      return (
        <View style={styles.container}>
          <View style={styles.headerContainer}>
            <SectionHeader
              title="From Your Communities"
              subtitle="Your communities, your next activity."
              actionText="See all →"
              onAction={onPressSeeAll}
            />
          </View>
          <View style={styles.cardsList}>
            <View style={[styles.card, styles.skeletonCard]}>
              <View style={styles.skeletonHeader} />
              <View style={styles.skeletonImage} />
              <View style={styles.skeletonTitle} />
            </View>
          </View>
        </View>
      );
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Priority 0: User has not joined any communities
    // ─────────────────────────────────────────────────────────────────────────
    if (priority === 0 || joinedCommunities.length === 0) {
      return (
        <View style={styles.container}>
          <View style={styles.headerContainer}>
            <SectionHeader
              title="From Your Communities"
              subtitle="Your communities, your next activity."
              actionText="Explore →"
              onAction={onPressDiscoverCommunities}
            />
          </View>

          <View style={styles.cardsList}>
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconBadge}>
                <Ionicons name="people-outline" size={24} color={Colors.brand.primary} />
              </View>
              <Text style={styles.emptyTitle}>Find your people</Text>
              <Text style={styles.emptySubtitle}>
                Join a community around an activity you enjoy.
              </Text>

              <TouchableOpacity
                style={styles.primaryActionButton}
                activeOpacity={0.85}
                onPress={onPressDiscoverCommunities}
              >
                <Ionicons name="compass-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.primaryActionText}>Discover Communities</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      );
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Priority 3: Quiet community fallback (Has joined communities, but quiet)
    // ─────────────────────────────────────────────────────────────────────────
    if (priority === 3 || items.length === 0) {
      const primaryCommunity = joinedCommunities[0];

      return (
        <View style={styles.container}>
          <View style={styles.headerContainer}>
            <SectionHeader
              title="From Your Communities"
              subtitle="Your communities, your next activity."
              actionText="See all →"
              onAction={onPressSeeAll}
            />
          </View>

          <View style={styles.cardsList}>
            <View style={styles.quietCard}>
              <View style={styles.quietTopRow}>
                <View style={styles.quietIconBadge}>
                  <Ionicons name="sparkles" size={20} color="#087BFF" />
                </View>
                <View style={styles.quietTextColumn}>
                  <Text style={styles.quietTitle}>Nothing planned yet. Want to change that?</Text>
                  <Text style={styles.quietSubtitle}>Suggest something fun for your community.</Text>
                </View>
              </View>

              {/* Joined Communities Chips */}
              <View style={styles.communityChipsRow}>
                {joinedCommunities.slice(0, 3).map((comm) => (
                  <TouchableOpacity
                    key={comm.id}
                    style={styles.communityChip}
                    activeOpacity={0.7}
                    onPress={() => onPressCommunity(comm.id)}
                  >
                    <Ionicons name="people-circle" size={14} color={Colors.brand.primary} />
                    <Text style={styles.communityChipText} numberOfLines={1}>
                      {comm.name}
                    </Text>
                    <Ionicons name="chevron-forward" size={12} color={Colors.neutral.gray400} />
                  </TouchableOpacity>
                ))}
              </View>

              {/* Action Buttons Row */}
              <View style={styles.quietActionsRow}>
                <TouchableOpacity
                  style={styles.suggestButton}
                  activeOpacity={0.85}
                  onPress={() => onPressSuggestActivity(primaryCommunity)}
                >
                  <Ionicons name="add-circle" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.suggestButtonText}>Suggest an Activity</Text>
                </TouchableOpacity>

                {primaryCommunity && (
                  <TouchableOpacity
                    style={styles.viewCommunityLink}
                    activeOpacity={0.7}
                    onPress={() => onPressCommunity(primaryCommunity.id)}
                  >
                    <Text style={styles.viewCommunityLinkText}>View Community →</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </View>
      );
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Priority 1 or 2: Active items (Activities or Discussions/Messages)
    // ─────────────────────────────────────────────────────────────────────────
    return (
      <View style={styles.container}>
        <View style={styles.headerContainer}>
          <SectionHeader
            title="From Your Communities"
            subtitle="Your communities, your next activity."
            actionText="See all →"
            onAction={onPressSeeAll}
          />
        </View>

        <View style={styles.cardsList}>
          {items.map((item) => {
            // Priority 1: Activity Item
            if (item.type === 'activity') {
              const { activity, community } = item;
              const timeText = formatContextualTime(activity.scheduled_at);
              const joinedCount = (activity.participants ?? []).filter(
                (p) => p.status === 'accepted' || p.status === 'joined'
              ).length;
              const maxPart = activity.max_participants;
              const spotsLeft = maxPart ? Math.max(0, maxPart - joinedCount) : null;
              const capacityText = spotsLeft !== null
                ? `${spotsLeft} spots left`
                : `${joinedCount || 1} going`;
              const photoUrl = getHobbyImageUrl(activity.hobby?.name, activity.title);

              return (
                <TouchableOpacity
                  key={item.id}
                  style={styles.card}
                  activeOpacity={0.88}
                  onPress={() => onPressActivity(activity)}
                >
                  {/* Community Header */}
                  <TouchableOpacity
                    style={styles.commHeader}
                    activeOpacity={0.7}
                    onPress={() => onPressCommunity(community.id)}
                  >
                    <View style={styles.commProfileRow}>
                      {community.avatar_url ? (
                        <Image source={{ uri: community.avatar_url }} style={styles.commAvatar} />
                      ) : (
                        <Ionicons name="people-circle" size={24} color={Colors.brand.primary} />
                      )}
                      <Text style={styles.commName} numberOfLines={1}>
                        {community.name}
                      </Text>
                    </View>
                    <View style={styles.sportBadge}>
                      <Text style={styles.sportBadgeText} numberOfLines={1}>
                        {activity.hobby?.name || 'Community'}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {/* Wide Activity Photo */}
                  <Image source={{ uri: photoUrl }} style={styles.activityImage} />

                  {/* Event Details */}
                  <Text style={styles.eventTitle} numberOfLines={1}>
                    {activity.title}
                  </Text>

                  <Text style={styles.timeText} numberOfLines={1}>
                    📅 {timeText}
                  </Text>

                  <Text style={styles.locationText} numberOfLines={1}>
                    📍 {activity.location_name || 'Nearby Venue'}
                  </Text>

                  {/* Footer with attendees and action button */}
                  <View style={styles.cardFooter}>
                    <View style={styles.attendeesRow}>
                      <View style={styles.avatarStack}>
                        {Array.from({ length: Math.min(3, Math.max(1, joinedCount)) }).map((_, idx) => (
                          <View
                            key={idx}
                            style={[
                              styles.avatarCircle,
                              idx > 0 && { marginLeft: -6 },
                              { zIndex: 3 - idx },
                            ]}
                          >
                            <Ionicons name="person" size={10} color={Colors.neutral.gray500} />
                          </View>
                        ))}
                      </View>
                      <Text style={styles.attendeesText}>{capacityText}</Text>
                    </View>

                    <TouchableOpacity
                      style={styles.viewBtn}
                      activeOpacity={0.8}
                      onPress={() => onPressActivity(activity)}
                    >
                      <Text style={styles.viewBtnText}>View Activity →</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            }

            // Priority 2: Discussion Item
            if (item.type === 'discussion') {
              const { discussion, community, replyCount = 0 } = item;
              const relativeTime = formatRelativeTime(discussion.created_at);
              const authorName = discussion.author?.first_name || 'Member';

              return (
                <TouchableOpacity
                  key={item.id}
                  style={styles.card}
                  activeOpacity={0.88}
                  onPress={() => onPressDiscussion?.(community.id, discussion.id)}
                >
                  <View style={styles.commHeader}>
                    <TouchableOpacity
                      style={styles.commProfileRow}
                      activeOpacity={0.7}
                      onPress={() => onPressCommunity(community.id)}
                    >
                      {community.avatar_url ? (
                        <Image source={{ uri: community.avatar_url }} style={styles.commAvatar} />
                      ) : (
                        <Ionicons name="chatbubbles" size={20} color={Colors.brand.primary} />
                      )}
                      <Text style={styles.commName} numberOfLines={1}>
                        {community.name}
                      </Text>
                    </TouchableOpacity>
                    <View style={styles.updateBadge}>
                      <Text style={styles.updateBadgeText}>Discussion</Text>
                    </View>
                  </View>

                  <View style={styles.authorRow}>
                    <Text style={styles.authorSnippet}>
                      Started by <Text style={{ fontFamily: FontFamily.bold }}>{authorName}</Text> · {relativeTime}
                    </Text>
                  </View>

                  <Text style={styles.discussionTitle} numberOfLines={2}>
                    {discussion.title}
                  </Text>

                  {discussion.content ? (
                    <Text style={styles.discussionContent} numberOfLines={2}>
                      {discussion.content}
                    </Text>
                  ) : null}

                  <View style={styles.cardFooter}>
                    <View style={styles.repliesCountRow}>
                      <Ionicons name="chatbubble-ellipses-outline" size={15} color={Colors.neutral.gray500} />
                      <Text style={styles.repliesText}>
                        {replyCount > 0 ? `${replyCount} ${replyCount === 1 ? 'reply' : 'replies'}` : 'Join discussion'}
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.viewBtn}
                      activeOpacity={0.8}
                      onPress={() => onPressDiscussion?.(community.id, discussion.id)}
                    >
                      <Text style={styles.viewBtnText}>Open Discussion →</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            }

            // Priority 2: Message Item
            if (item.type === 'message') {
              const { message, community } = item;
              const relativeTime = formatRelativeTime(message.created_at);
              const senderName = message.sender?.first_name || 'Member';

              return (
                <TouchableOpacity
                  key={item.id}
                  style={styles.card}
                  activeOpacity={0.88}
                  onPress={() => onPressMessage?.(community)}
                >
                  <View style={styles.commHeader}>
                    <TouchableOpacity
                      style={styles.commProfileRow}
                      activeOpacity={0.7}
                      onPress={() => onPressCommunity(community.id)}
                    >
                      {community.avatar_url ? (
                        <Image source={{ uri: community.avatar_url }} style={styles.commAvatar} />
                      ) : (
                        <Ionicons name="chatbubbles" size={20} color={Colors.brand.primary} />
                      )}
                      <Text style={styles.commName} numberOfLines={1}>
                        {community.name}
                      </Text>
                    </TouchableOpacity>
                    <View style={styles.updateBadge}>
                      <Text style={styles.updateBadgeText}>Recent Chat</Text>
                    </View>
                  </View>

                  <View style={styles.messageBox}>
                    <Text style={styles.messageSender}>{senderName}</Text>
                    <Text style={styles.messageContent} numberOfLines={2}>
                      {message.content}
                    </Text>
                    <Text style={styles.messageTime}>{relativeTime}</Text>
                  </View>

                  <View style={styles.cardFooter}>
                    <Text style={styles.attendeesText}>Community Chat</Text>
                    <TouchableOpacity
                      style={styles.viewBtn}
                      activeOpacity={0.8}
                      onPress={() => onPressMessage?.(community)}
                    >
                      <Text style={styles.viewBtnText}>Open Chat →</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            }

            return null;
          })}

          {/* Quick Suggest an Activity secondary action footer when activities exist */}
          <TouchableOpacity
            style={styles.inlineSuggestRow}
            activeOpacity={0.8}
            onPress={() => onPressSuggestActivity()}
          >
            <Ionicons name="add-circle-outline" size={18} color={Colors.brand.primary} />
            <Text style={styles.inlineSuggestText}>Suggest another activity for your communities</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    marginTop: Spacing[2],
    marginBottom: Spacing[5],
  },
  headerContainer: {
    paddingHorizontal: Spacing[5],
  },
  cardsList: {
    paddingHorizontal: Spacing[5],
    gap: 14,
  },
  card: {
    backgroundColor: '#12141C',
    borderRadius: Radii.card, // 14px
    borderWidth: 1,
    borderColor: '#1E2330',
    padding: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  commHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  commProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  commAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#1E2330',
  },
  commName: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
    flex: 1,
  },
  sportBadge: {
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  sportBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#94A3B8',
    textTransform: 'uppercase',
  },
  updateBadge: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  updateBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#F5F7FA',
  },
  activityImage: {
    width: '100%',
    height: 128,
    borderRadius: 10,
    backgroundColor: '#1E2330',
    marginBottom: 10,
    resizeMode: 'cover',
  },
  eventTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    lineHeight: 20,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  timeText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    lineHeight: 17,
    color: '#94A3B8',
    marginBottom: 2,
  },
  locationText: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    lineHeight: 16,
    color: '#64748B',
    marginBottom: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#1E2330',
  },
  attendeesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#1E2330',
    borderWidth: 1.5,
    borderColor: '#12141C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attendeesText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
  },
  viewBtn: {
    backgroundColor: Colors.brand.primary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  viewBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  authorRow: {
    marginBottom: 4,
  },
  authorSnippet: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: Colors.neutral.gray500,
  },
  discussionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    lineHeight: 20,
    color: Colors.neutral.charcoal,
    marginBottom: 4,
  },
  discussionContent: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.neutral.gray600,
    marginBottom: 8,
  },
  repliesCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  repliesText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Colors.neutral.gray600,
  },
  messageBox: {
    backgroundColor: '#18191B',
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  messageSender: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  messageContent: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#CBD5E1',
    lineHeight: 17,
  },
  messageTime: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#64748B',
    marginTop: 4,
    textAlign: 'right',
  },
  // Quiet Community Fallback (Priority 3)
  quietCard: {
    backgroundColor: '#12141C',
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: '#1E2330',
    padding: 16,
  },
  quietTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  quietIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quietTextColumn: {
    flex: 1,
  },
  quietTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    lineHeight: 20,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  quietSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 17,
    color: '#94A3B8',
  },
  communityChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  communityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#18191B',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  communityChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#E2E8F0',
    maxWidth: 160,
  },
  quietActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1E2330',
  },
  suggestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  suggestButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#F5F7FA',
  },
  viewCommunityLink: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  viewCommunityLinkText: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
    color: Colors.brand.primary,
  },
  // Priority 0: Not joined any communities
  emptyCard: {
    backgroundColor: '#12141C',
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: '#1E2330',
    padding: 18,
    alignItems: 'center',
    textAlign: 'center',
  },
  emptyIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 3,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: 14,
  },
  primaryActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  primaryActionText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#F5F7FA',
  },
  inlineSuggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    backgroundColor: '#12141C',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  inlineSuggestText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#F5F7FA',
  },
  // Skeleton
  skeletonCard: {
    height: 200,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  skeletonHeader: {
    height: 20,
    width: '40%',
    backgroundColor: '#1E2330',
    borderRadius: 4,
    marginBottom: 10,
  },
  skeletonImage: {
    height: 100,
    backgroundColor: '#1E2330',
    borderRadius: 8,
    marginBottom: 10,
  },
  skeletonTitle: {
    height: 16,
    width: '70%',
    backgroundColor: '#1E2330',
    borderRadius: 4,
  },
});
