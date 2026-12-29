// CommunityActivitiesTab — Scheduled sessions scoped to this community
// Supports Upcoming, Past, and Admin Pending Approval queue with zero database changes

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import { AppDialog } from '../../../components/ui';
import type { CommunityWithDetails, CommunityPlaceWithVenue } from '../../../types/community';

import type { ActivityWithDetails } from '../../../types/database';
import { ActivityService } from '../../../services/activity.service';
import { CreateCommunityActivityModal } from './CreateCommunityActivityModal';

interface CommunityActivitiesTabProps {
  community: CommunityWithDetails;
  currentUserId?: string;
  isLeader: boolean;
  canParticipate: boolean;
  preferredVenues?: CommunityPlaceWithVenue[];
  onOpenActivity?: (activity: ActivityWithDetails) => void;
}

type ActivityFilterMode = 'upcoming' | 'past' | 'pending';

export const CommunityActivitiesTab = React.memo(function CommunityActivitiesTab({
  community,
  currentUserId,
  isLeader,
  canParticipate,
  preferredVenues = [],
  onOpenActivity,
}: CommunityActivitiesTabProps) {
  const [filterMode, setFilterMode] = useState<ActivityFilterMode>('upcoming');
  const [activities, setActivities] = useState<ActivityWithDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const isOwner = community.user_role === 'owner';
  const canCreate =
    canParticipate &&
    (isOwner ||
      (isLeader && community.activity_creation_permission !== 'owner_only') ||
      community.activity_creation_permission === 'all_members');

  const loadActivities = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      // If leader, include pending approval in query
      const list = await ActivityService.getCommunityActivities(
        community.id,
        currentUserId,
        isLeader
      );
      setActivities(list);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [community.id, currentUserId, isLeader]);

  useEffect(() => {
    loadActivities(false);
  }, [loadActivities]);

  const handleReview = async (activityId: string, action: 'published' | 'rejected') => {
    setReviewingId(activityId);
    try {
      const ok = await ActivityService.reviewCommunityActivity(activityId, action);
      if (ok) {
        await loadActivities(false);
        AppDialog.success(
          action === 'published' ? 'Activity Approved' : 'Activity Rejected',
          action === 'published' ? 'The activity is now visible to community members.' : 'The activity submission was rejected.'
        );
      } else {
        AppDialog.error('Error', 'Failed to update activity approval status.');
      }
    } finally {
      setReviewingId(null);
    }
  };

  const handleJoinActivity = async (activityId: string) => {
    if (!currentUserId) return;
    try {
      await ActivityService.joinActivity(activityId, currentUserId);
      await loadActivities(false);
      AppDialog.success('Joined!', 'You have joined this activity.');
    } catch (err: any) {
      AppDialog.error('Notice', err?.message || 'Could not join activity.');
    }
  };


  // Filter activities by selected tab mode
  const nowMs = Date.now();
  const filteredActivities = activities.filter((act) => {
    const isPending = act.approval_status === 'pending_approval';
    if (filterMode === 'pending') {
      return isPending;
    }
    if (isPending) return false; // Hide pending from upcoming & past

    const endMs = act.end_at
      ? new Date(act.end_at).getTime()
      : new Date(act.scheduled_at).getTime() + 2 * 60 * 60 * 1000;

    if (filterMode === 'upcoming') {
      return endMs >= nowMs;
    }
    // past
    return endMs < nowMs;
  });

  const pendingCount = activities.filter((a) => a.approval_status === 'pending_approval').length;

  return (
    <View style={styles.container}>
      {/* Sub-filter tabs */}
      <View style={styles.subFilterBar}>
        <View style={styles.pillsRow}>
          <TouchableOpacity
            style={[styles.pill, filterMode === 'upcoming' && styles.pillActive]}
            onPress={() => setFilterMode('upcoming')}
          >
            <Text style={[styles.pillText, filterMode === 'upcoming' && styles.pillTextActive]}>
              Upcoming
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.pill, filterMode === 'past' && styles.pillActive]}
            onPress={() => setFilterMode('past')}
          >
            <Text style={[styles.pillText, filterMode === 'past' && styles.pillTextActive]}>
              Past
            </Text>
          </TouchableOpacity>

          {isLeader && (
            <TouchableOpacity
              style={[styles.pill, filterMode === 'pending' && styles.pillActive]}
              onPress={() => setFilterMode('pending')}
            >
              <Text style={[styles.pillText, filterMode === 'pending' && styles.pillTextActive]}>
                Pending ({pendingCount})
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {canCreate && (
          <TouchableOpacity
            style={styles.hostBtn}
            onPress={() => setShowCreateModal(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={16} color="#FFFFFF" style={{ marginRight: 2 }} />
            <Text style={styles.hostBtnText}>Host</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Activities Feed */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#F5F7FA" />
        </View>
      ) : (
        <FlatList
          data={filteredActivities}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => loadActivities(true)}
              tintColor="#F5F7FA"
            />
          }
          renderItem={({ item }) => {
            const startDate = new Date(item.scheduled_at);
            const dateStr = startDate.toLocaleDateString(undefined, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            });
            const timeStr = startDate.toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });

            const acceptedCount = (item.accepted_participants || []).length;
            const isPendingApproval = item.approval_status === 'pending_approval';
            const isFull = item.max_participants !== null && acceptedCount >= item.max_participants;
            const isJoined = item.is_user_joined;

            return (
              <View style={[styles.activityCard, isPendingApproval && styles.activityCardPending]}>
                <View style={styles.cardHeader}>
                  <View style={styles.dateBadge}>
                    <Text style={styles.dateBadgeText}>{dateStr}</Text>
                    <Text style={styles.timeBadgeText}>{timeStr}</Text>
                  </View>

                  <View style={styles.cardHeaderMeta}>
                    <Text style={styles.activityTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <View style={styles.locationRow}>
                      <Ionicons name="location-outline" size={12} color="#64748B" style={{ marginRight: 3 }} />
                      <Text style={styles.locationText} numberOfLines={1}>
                        {item.location_name}
                      </Text>
                    </View>
                  </View>
                </View>

                {item.description ? (
                  <Text style={styles.activityDesc} numberOfLines={2}>
                    {item.description}
                  </Text>
                ) : null}

                {/* Footer Meta & Actions */}
                <View style={styles.cardFooter}>
                  <View style={styles.participantsMeta}>
                    <Ionicons name="people-outline" size={14} color="#64748B" style={{ marginRight: 4 }} />
                    <Text style={styles.participantsText}>
                      {acceptedCount} {acceptedCount === 1 ? 'attendee' : 'attendees'}
                      {item.max_participants ? ` · limit ${item.max_participants}` : ''}
                    </Text>
                  </View>

                  {/* Actions */}
                  {isPendingApproval && isLeader ? (
                    <View style={styles.reviewActionsRow}>
                      <TouchableOpacity
                        style={styles.rejectBtn}
                        onPress={() => handleReview(item.id, 'rejected')}
                        disabled={reviewingId === item.id}
                      >
                        <Text style={styles.rejectBtnText}>Reject</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.approveBtn}
                        onPress={() => handleReview(item.id, 'published')}
                        disabled={reviewingId === item.id}
                      >
                        <Text style={styles.approveBtnText}>Approve</Text>
                      </TouchableOpacity>
                    </View>
                  ) : filterMode === 'upcoming' ? (
                    <View style={styles.joinBtnContainer}>
                      {isJoined ? (
                        <View style={styles.joinedBadge}>
                          <Ionicons name="checkmark" size={13} color="#10B981" style={{ marginRight: 3 }} />
                          <Text style={styles.joinedBadgeText}>Joined</Text>
                        </View>
                      ) : isFull ? (
                        <View style={styles.fullBadge}>
                          <Text style={styles.fullBadgeText}>Full</Text>
                        </View>
                      ) : canParticipate ? (
                        <TouchableOpacity
                          style={styles.joinBtn}
                          onPress={() => handleJoinActivity(item.id)}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.joinBtnText}>Join</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="calendar-outline" size={36} color="#94A3B8" />
              <Text style={styles.emptyTitle}>
                {filterMode === 'upcoming'
                  ? 'No upcoming activities'
                  : filterMode === 'pending'
                  ? 'No pending activities to review'
                  : 'No past activities'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {filterMode === 'upcoming'
                  ? 'Be the first to schedule an activity session for the community.'
                  : filterMode === 'pending'
                  ? 'All submitted member activities have been reviewed.'
                  : 'Past completed sessions will appear here.'}
              </Text>
              {filterMode === 'upcoming' && canCreate && (
                <TouchableOpacity
                  style={styles.emptyHostBtn}
                  onPress={() => setShowCreateModal(true)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.emptyHostBtnText}>Schedule an Activity</Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      )}

      {/* Host Activity Modal */}
      {currentUserId && (
        <CreateCommunityActivityModal
          visible={showCreateModal}
          community={community}
          currentUserId={currentUserId}
          isLeader={isLeader}
          preferredVenues={preferredVenues}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => loadActivities(false)}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  subFilterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    backgroundColor: '#050505',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pill: {
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
  },
  pillActive: {
    backgroundColor: '#101722',
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  pillText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#A4AFBF',
  },
  pillTextActive: {
    fontFamily: FontFamily.semiBold,
    color: '#F5F7FA',
  },
  hostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#A6BB58',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
  },
  hostBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#050505',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  listContent: {
    padding: Spacing.md,
    paddingBottom: 40,
  },
  activityCard: {
    backgroundColor: '#0C111A',
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: Spacing.md,
    marginBottom: Spacing.sm + 4,
  },
  activityCardPending: {
    borderColor: 'rgba(245, 158, 11, 0.4)',
    backgroundColor: '#0C111A',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateBadge: {
    backgroundColor: '#050505',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 70,
  },
  dateBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#F5F7FA',
  },
  timeBadgeText: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#A4AFBF',
    marginTop: 2,
  },
  cardHeaderMeta: {
    marginLeft: 12,
    flex: 1,
  },
  activityTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: '#F5F7FA',
    marginBottom: 3,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#A4AFBF',
    flexShrink: 1,
  },
  activityDesc: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#A4AFBF',
    lineHeight: 19,
    marginTop: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1E2330',
  },
  participantsMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  participantsText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#A4AFBF',
  },
  joinBtnContainer: {},
  joinedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  joinedBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
    color: '#10B981',
  },
  fullBadge: {
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  fullBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#596273',
  },
  joinBtn: {
    backgroundColor: '#A6BB58',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radii.full,
  },
  joinBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#050505',
  },
  reviewActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rejectBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  rejectBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#EF4444',
  },
  approveBtn: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  approveBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#10B981',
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
    marginTop: 12,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#A4AFBF',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 19,
  },
  emptyHostBtn: {
    backgroundColor: '#A6BB58',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: Radii.full,
    marginTop: 16,
  },
  emptyHostBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#050505',
  },
});
