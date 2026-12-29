// CommunityHomeTab — Redesigned Community Home Tab matching Screen 1 reference
// Features: About with metadata list, Next Activity card with poster, and bottom 4-column Stats Grid.

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing } from '../../../theme';
import type {
  CommunityWithDetails,
  CommunityPlaceWithVenue,
  CommunityMessageWithSender,
  CommunityDiscussionWithAuthor,
} from '../../../types/community';
import type { ActivityWithDetails } from '../../../types/database';
import { CommunityChatService } from '../../../services/community-chat.service';
import { CommunityDiscussionService } from '../../../services/community-discussion.service';
import { ActivityService } from '../../../services/activity.service';
import { getHobbyImageUrl } from '../../../constants/images';

interface CommunityHomeTabProps {
  community: CommunityWithDetails;
  currentUserId?: string;
  isLeader: boolean;
  canParticipate: boolean;
  preferredVenues: CommunityPlaceWithVenue[];
  onGoToChat: () => void;
  onGoToDiscussions: () => void;
  onGoToActivities: () => void;
  onGoToMembers: () => void;
  onSelectDiscussion: (discussion: CommunityDiscussionWithAuthor) => void;
  onSelectActivity?: (activity: ActivityWithDetails) => void;
  onHostActivity: () => void;
  onBookVenue?: (venueId: string) => void;
  mediaCount?: number;
}

export const CommunityHomeTab = React.memo(function CommunityHomeTab({
  community,
  currentUserId,
  isLeader,
  canParticipate,
  preferredVenues,
  onGoToChat,
  onGoToDiscussions,
  onGoToActivities,
  onGoToMembers,
  onSelectDiscussion,
  onSelectActivity,
  onHostActivity,
  onBookVenue,
  mediaCount = 8,
}: CommunityHomeTabProps) {
  const [nextActivity, setNextActivity] = useState<ActivityWithDetails | null>(null);
  const [totalActivitiesCount, setTotalActivitiesCount] = useState(0);
  const [totalDiscussionsCount, setTotalDiscussionsCount] = useState(0);
  const [recentMessages, setRecentMessages] = useState<CommunityMessageWithSender[]>([]);
  const [recentDiscussions, setRecentDiscussions] = useState<CommunityDiscussionWithAuthor[]>([]);
  const [isLoadingHomeData, setIsLoadingHomeData] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadPreviews() {
      setIsLoadingHomeData(true);
      try {
        const [msgs, discs, acts] = await Promise.all([
          canParticipate
            ? CommunityChatService.getRecentMessagesPreview(community.id, 2)
            : Promise.resolve([]),
          CommunityDiscussionService.getDiscussions(community.id, 'all', currentUserId),
          ActivityService.getCommunityActivities(community.id, currentUserId, false),
        ]);

        if (isMounted) {
          setRecentMessages(msgs);
          setRecentDiscussions(discs.slice(0, 2));
          setTotalDiscussionsCount(discs.length);
          setTotalActivitiesCount(acts.length);

          const nowMs = Date.now();
          const upcoming = acts.find((a) => {
            const endMs = a.end_at
              ? new Date(a.end_at).getTime()
              : new Date(a.scheduled_at).getTime() + 2 * 60 * 60 * 1000;
            return endMs >= nowMs;
          });
          setNextActivity(upcoming || acts[0] || null);
        }
      } finally {
        if (isMounted) setIsLoadingHomeData(false);
      }
    }

    loadPreviews();
    return () => {
      isMounted = false;
    };
  }, [community.id, currentUserId, canParticipate]);

  const ownerName = community.owner?.first_name || 'Community Leader';

  const formatCreatedDate = (dateStr?: string) => {
    if (!dateStr) return 'Created in 2024';
    try {
      const d = new Date(dateStr);
      return `Created on ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    } catch {
      return 'Created recently';
    }
  };

  const formatActivitySchedule = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      const now = new Date();
      const isToday = d.toDateString() === now.toDateString();
      const tomorrow = new Date(now);
      tomorrow.setDate(now.getDate() + 1);
      const isTomorrow = d.toDateString() === tomorrow.toDateString();

      const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });

      if (isToday) return `Today, ${timeStr}`;
      if (isTomorrow) return `Tomorrow, ${timeStr}`;
      return `${d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}, ${timeStr}`;
    } catch {
      return dateStr;
    }
  };

  const activityPosterUri =
    nextActivity?.photo_url ||
    getHobbyImageUrl(nextActivity?.hobby?.name || community.hobby?.name || 'General');

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
      {/* 1. ABOUT SECTION */}
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>About</Text>
        <Text style={styles.descriptionText}>
          {community.description || 'Welcome to our community! Join us to connect, share experiences, and participate in regular hobby sessions.'}
        </Text>

        <View style={styles.metaList}>
          {/* Organized by */}
          <View style={styles.metaItem}>
            <Ionicons name="person-outline" size={15} color="#8E8E93" style={styles.metaIcon} />
            <Text style={styles.metaItemText}>
              Organized by <Text style={styles.metaItemHighlight}>{ownerName}</Text>
            </Text>
          </View>

          {/* Created date */}
          <View style={styles.metaItem}>
            <Ionicons name="calendar-outline" size={15} color="#8E8E93" style={styles.metaIcon} />
            <Text style={styles.metaItemText}>{formatCreatedDate(community.created_at)}</Text>
          </View>

          {/* Membership access */}
          <View style={styles.metaItem}>
            <Ionicons name="shield-outline" size={15} color="#8E8E93" style={styles.metaIcon} />
            <Text style={styles.metaItemText}>
              {community.visibility === 'public'
                ? 'Open to all members'
                : community.visibility === 'invite_only'
                ? 'Invite-only community'
                : 'Private community'}
            </Text>
          </View>

          {/* Activity Policy */}
          <View style={styles.metaItem}>
            <Ionicons name="information-circle-outline" size={15} color="#8E8E93" style={styles.metaIcon} />
            <Text style={styles.metaItemText}>
              Activity Policy ·{' '}
              {community.activity_creation_permission === 'owner_only'
                ? 'Host by owner only'
                : community.activity_creation_permission === 'owner_and_admins'
                ? 'Leadership hosted only'
                : 'Be respectful, no spam'}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.sectionDivider} />

      {/* 2. NEXT ACTIVITY SECTION */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionHeading}>Next Activity</Text>
          <TouchableOpacity onPress={onGoToActivities} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={styles.viewAllText}>View all →</Text>
          </TouchableOpacity>
        </View>

        {nextActivity ? (
          <TouchableOpacity
            style={styles.activityCard}
            onPress={() => onSelectActivity ? onSelectActivity(nextActivity) : onGoToActivities()}
            activeOpacity={0.8}
          >
            {/* Poster Thumbnail */}
            <Image source={{ uri: activityPosterUri }} style={styles.activityPoster} resizeMode="cover" />

            {/* Activity Info */}
            <View style={styles.activityDetails}>
              <Text style={styles.activityTitle} numberOfLines={1}>
                {nextActivity.title}
              </Text>

              <View style={styles.activityScheduleRow}>
                <Ionicons name="calendar-outline" size={13} color="#8E8E93" style={styles.actMetaIcon} />
                <Text style={styles.activityScheduleText} numberOfLines={1}>
                  {formatActivitySchedule(nextActivity.scheduled_at)}
                </Text>
              </View>

              <View style={styles.activityLocationRow}>
                <Ionicons name="location-outline" size={13} color="#8E8E93" style={styles.actMetaIcon} />
                <Text style={styles.activityLocationText} numberOfLines={1}>
                  {nextActivity.location_name || 'Local Venue'}
                </Text>
              </View>

              {/* Category Pill */}
              <View style={styles.activityCategoryChip}>
                <Text style={styles.activityCategoryText}>
                  {nextActivity.hobby?.name || community.hobby?.name || 'Session'}
                </Text>
              </View>
            </View>

            {/* Chevron */}
            <Ionicons name="chevron-forward" size={18} color="#8E8E93" />
          </TouchableOpacity>
        ) : (
          <View style={styles.emptyActivityCard}>
            <Text style={styles.emptyActivityText}>No upcoming activities scheduled.</Text>
            {canParticipate && (
              <TouchableOpacity onPress={onHostActivity} style={styles.hostActivityBtn} activeOpacity={0.8}>
                <Text style={styles.hostActivityBtnText}>+ Host an activity</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      <View style={styles.sectionDivider} />

      {/* 3. BOTTOM STATS GRID (4 Cards: Members, Activities, Discussions, Media) */}
      <View style={styles.statsGridRow}>
        {/* Members */}
        <TouchableOpacity style={styles.statCard} onPress={onGoToMembers} activeOpacity={0.7}>
          <Ionicons name="people-outline" size={20} color="#FFFFFF" style={styles.statIcon} />
          <Text style={styles.statNumber}>{community.member_count}</Text>
          <Text style={styles.statLabel}>Members</Text>
        </TouchableOpacity>

        {/* Activities */}
        <TouchableOpacity style={styles.statCard} onPress={onGoToActivities} activeOpacity={0.7}>
          <Ionicons name="calendar-outline" size={20} color="#FFFFFF" style={styles.statIcon} />
          <Text style={styles.statNumber}>{totalActivitiesCount}</Text>
          <Text style={styles.statLabel}>Activities</Text>
        </TouchableOpacity>

        {/* Discussions */}
        <TouchableOpacity style={styles.statCard} onPress={onGoToDiscussions} activeOpacity={0.7}>
          <Ionicons name="chatbubbles-outline" size={20} color="#FFFFFF" style={styles.statIcon} />
          <Text style={styles.statNumber}>{totalDiscussionsCount}</Text>
          <Text style={styles.statLabel}>Discussions</Text>
        </TouchableOpacity>

        {/* Media */}
        <View style={styles.statCard}>
          <Ionicons name="images-outline" size={20} color="#FFFFFF" style={styles.statIcon} />
          <Text style={styles.statNumber}>{mediaCount}</Text>
          <Text style={styles.statLabel}>Media</Text>
        </View>
      </View>
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 4,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    marginBottom: 8,
  },
  viewAllText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#8E8E93',
  },
  descriptionText: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#CBD5E1',
    lineHeight: 21,
    marginBottom: 14,
  },
  metaList: {
    gap: 10,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaIcon: {
    marginRight: 8,
    width: 18,
  },
  metaItemText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8E8E93',
  },
  metaItemHighlight: {
    fontFamily: FontFamily.medium,
    color: '#E2E8F0',
  },
  sectionDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginVertical: 18,
  },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    padding: 12,
  },
  activityPoster: {
    width: 74,
    height: 74,
    borderRadius: 10,
    backgroundColor: '#12141C',
  },
  activityDetails: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  activityTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  activityScheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  actMetaIcon: {
    marginRight: 4,
  },
  activityScheduleText: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#8E8E93',
  },
  activityLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  activityLocationText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E8E93',
  },
  activityCategoryChip: {
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  activityCategoryText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#CBD5E1',
  },
  emptyActivityCard: {
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyActivityText: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    color: '#8E8E93',
    marginBottom: 10,
  },
  hostActivityBtn: {
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
  },
  hostActivityBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  statsGridRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statIcon: {
    marginBottom: 6,
  },
  statNumber: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  statLabel: {
    fontFamily: FontFamily.regular,
    fontSize: 10.5,
    color: '#8E8E93',
  },
});
