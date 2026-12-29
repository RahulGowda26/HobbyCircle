// src/screens/communities/components/ModeratorWorkspaceModal.tsx
// FORAY — Dedicated Moderator Workspace (Role-Based Tool for Circle Moderators)
// Gated strictly by custom moderator permissions configured by Community Owner.

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Radii, Spacing, useAppTheme } from '../../../theme';
import type {
  CommunityWithDetails,
  CommunityMemberWithProfile,
  CommunityJoinRequestWithProfile,
  CommunityDiscussionWithAuthor,
} from '../../../types/community';
import { CommunityService } from '../../../services/community.service';
import { ActivityService } from '../../../services/activity.service';
import { CommunityDiscussionService } from '../../../services/community-discussion.service';
import { AppDialog } from '../../../components/ui';
import { getAvatarImageUrl } from '../../../constants/images';

export type ModWorkspaceTab = 'reports' | 'content' | 'requests' | 'activities';

interface ModeratorWorkspaceModalProps {
  visible: boolean;
  community: CommunityWithDetails;
  currentUserId: string;
  initialTab?: ModWorkspaceTab;
  onClose: () => void;
  onRefreshCommunity: () => void;
  onOpenCreateActivity?: () => void;
  onOpenCreateDiscussion?: () => void;
}

export function ModeratorWorkspaceModal({
  visible,
  community,
  currentUserId,
  initialTab,
  onClose,
  onRefreshCommunity,
  onOpenCreateActivity,
  onOpenCreateDiscussion,
}: ModeratorWorkspaceModalProps) {
  const { colors, isDark } = useAppTheme();

  // Custom permissions check
  const canViewReports = useMemo(
    () => CommunityService.checkModeratorPermission(community, community.user_role, 'view_reports'),
    [community]
  );
  const canModerateContent = useMemo(
    () => CommunityService.checkModeratorPermission(community, community.user_role, 'moderate_content'),
    [community]
  );
  const canReviewApplications = useMemo(
    () => CommunityService.checkModeratorPermission(community, community.user_role, 'review_applications'),
    [community]
  );
  const canOrganizeActivities = useMemo(
    () => CommunityService.checkModeratorPermission(community, community.user_role, 'organize_activities'),
    [community]
  );

  // Initial active tab based on actual assigned permissions
  const firstPermittedTab = useMemo<ModWorkspaceTab>(() => {
    if (canViewReports) return 'reports';
    if (canModerateContent) return 'content';
    if (canReviewApplications) return 'requests';
    if (canOrganizeActivities) return 'activities';
    return 'reports';
  }, [canViewReports, canModerateContent, canReviewApplications, canOrganizeActivities]);

  const [activeTab, setActiveTab] = useState<ModWorkspaceTab>(initialTab || firstPermittedTab);

  useEffect(() => {
    if (visible && initialTab) {
      const allowed =
        (initialTab === 'reports' && canViewReports) ||
        (initialTab === 'content' && canModerateContent) ||
        (initialTab === 'requests' && canReviewApplications) ||
        (initialTab === 'activities' && canOrganizeActivities);
      setActiveTab(allowed ? initialTab : firstPermittedTab);
    } else if (!visible) {
      setActiveTab(firstPermittedTab);
    }
  }, [visible, initialTab, firstPermittedTab, canViewReports, canModerateContent, canReviewApplications, canOrganizeActivities]);

  // Data States
  const [reports, setReports] = useState<any[]>([]);
  const [discussions, setDiscussions] = useState<CommunityDiscussionWithAuthor[]>([]);
  const [requests, setRequests] = useState<CommunityJoinRequestWithProfile[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [actioningId, setActioningId] = useState<string | null>(null);

  const loadModData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [reportsData, discussionsData, requestsData, activitiesData] = await Promise.all([
        canViewReports ? CommunityService.getCommunityReports(community.id) : Promise.resolve([]),
        canModerateContent ? CommunityDiscussionService.getDiscussions(community.id, 'all', currentUserId) : Promise.resolve([]),
        canReviewApplications ? CommunityService.getPendingJoinRequests(community.id) : Promise.resolve([]),
        canOrganizeActivities ? ActivityService.getCommunityActivities(community.id, currentUserId, true) : Promise.resolve([]),
      ]);

      setReports(reportsData || []);
      setDiscussions(discussionsData || []);
      setRequests(requestsData || []);
      setActivities(activitiesData || []);
    } catch {
      // non-fatal
    } finally {
      setIsLoading(false);
    }
  }, [community.id, currentUserId, canViewReports, canModerateContent, canReviewApplications, canOrganizeActivities]);

  useEffect(() => {
    if (visible) {
      loadModData();
    }
  }, [visible, loadModData]);

  // Report Action
  const handleUpdateReport = async (reportId: string, status: 'actioned' | 'dismissed') => {
    setActioningId(reportId);
    try {
      const res = await CommunityService.updateReportStatus(reportId, status);
      if (res.success) {
        setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status } : r)));
        AppDialog.success('Report Updated', `Report marked as ${status}.`);
      } else {
        AppDialog.error('Error', res.error || 'Failed to update report');
      }
    } finally {
      setActioningId(null);
    }
  };

  // Delete / Moderate Discussion
  const handleDeleteDiscussion = (discussionId: string, title: string) => {
    Alert.alert(
      'Remove Discussion?',
      `Are you sure you want to remove "${title}" from the community feed?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            setActioningId(discussionId);
            try {
              const success = await CommunityDiscussionService.deleteDiscussion(discussionId);
              if (success) {
                setDiscussions((prev) => prev.filter((d) => d.id !== discussionId));
                AppDialog.info('Discussion Removed', 'The discussion post has been deleted.');
                onRefreshCommunity();
              } else {
                AppDialog.error('Error', 'Failed to delete discussion');
              }
            } finally {
              setActioningId(null);
            }
          },
        },
      ]
    );
  };

  // Toggle Pin Discussion
  const handleTogglePin = async (discussionId: string, currentPinned: boolean) => {
    setActioningId(discussionId);
    try {
      const success = await CommunityDiscussionService.togglePinDiscussion(discussionId, !currentPinned);
      if (success) {
        setDiscussions((prev) =>
          prev.map((d) => (d.id === discussionId ? { ...d, is_pinned: !currentPinned } : d))
        );
        AppDialog.success(
          currentPinned ? 'Unpinned' : 'Pinned',
          currentPinned ? 'Post unpinned from top.' : 'Post pinned to top of discussion feed.'
        );
      } else {
        AppDialog.error('Error', 'Failed to pin discussion');
      }
    } finally {
      setActioningId(null);
    }
  };

  // Review Join Request
  const handleReviewRequest = async (requestId: string, action: 'accept' | 'reject') => {
    setActioningId(requestId);
    try {
      const res = await CommunityService.reviewJoinRequest(requestId, action);
      if (res.success) {
        setRequests((prev) => prev.filter((r) => r.id !== requestId));
        AppDialog.success(
          action === 'accept' ? 'Member Approved' : 'Request Declined',
          action === 'accept' ? 'New member added to circle.' : 'Applicant request declined.'
        );
        onRefreshCommunity();
      } else {
        AppDialog.error('Error', res.error || 'Failed to process request');
      }
    } finally {
      setActioningId(null);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safeArea, { backgroundColor: '#050505' }]} edges={['top', 'bottom']}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.08)' : colors.border }]}>
          <TouchableOpacity onPress={onClose} style={styles.headerBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </TouchableOpacity>

          <View style={styles.headerTitleCol}>
            <View style={styles.badgeRow}>
              <Ionicons name="shield-checkmark" size={13} color="#FFFFFF" />
              <Text style={styles.headerSub}>MODERATION WORKSPACE</Text>
            </View>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {community.name}
            </Text>
          </View>

          <View style={[styles.roleBadge, { backgroundColor: 'rgba(255, 255, 255, 0.08)' }]}>
            <Text style={[styles.roleBadgeText, { color: '#FFFFFF' }]}>Moderator</Text>
          </View>
        </View>

        {/* Tab Navigation Strip */}
        <View style={[styles.tabBar, { borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.08)' : colors.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabBarContent}>
            {[
              {
                id: 'reports' as ModWorkspaceTab,
                label: `Reports (${reports.filter((r) => r.status === 'pending').length})`,
                icon: 'flag-outline',
                visible: canViewReports,
              },
              {
                id: 'content' as ModWorkspaceTab,
                label: `Discussions (${discussions.length})`,
                icon: 'chatbubble-ellipses-outline',
                visible: canModerateContent,
              },
              {
                id: 'requests' as ModWorkspaceTab,
                label: `Join Requests (${requests.length})`,
                icon: 'person-add-outline',
                visible: canReviewApplications,
              },
              {
                id: 'activities' as ModWorkspaceTab,
                label: `Activities (${activities.length})`,
                icon: 'calendar-outline',
                visible: canOrganizeActivities,
              },
            ]
              .filter((t) => t.visible)
              .map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    style={[styles.tabItem, isActive && [styles.tabItemActive, { borderBottomColor: '#FFFFFF' }]]}
                    onPress={() => setActiveTab(tab.id)}
                  >
                    <Ionicons
                      name={tab.icon as any}
                      size={15}
                      color={isActive ? '#FFFFFF' : colors.textSecondary}
                      style={{ marginRight: 6 }}
                    />
                    <Text
                      style={[
                        styles.tabLabel,
                        {
                          color: isActive ? colors.textPrimary : colors.textSecondary,
                          fontFamily: isActive ? FontFamily.bold : FontFamily.medium,
                        },
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
          </ScrollView>
        </View>

        {/* Tab Body */}
        {isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={[styles.centerSub, { color: colors.textSecondary }]}>Loading workspace...</Text>
          </View>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.contentContainer}>
            {/* ── REPORTS TAB ── */}
            {activeTab === 'reports' && (
              <View>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
                    Safety & Content Reports Queue
                  </Text>
                  <Text style={[styles.sectionCounter, { color: colors.textSecondary }]}>
                    {reports.length} total
                  </Text>
                </View>

                {reports.length === 0 ? (
                  <View style={[styles.emptyCard, { backgroundColor: isDark ? '#131823' : '#F9FAFB' }]}>
                    <Ionicons name="checkmark-circle-outline" size={38} color="#E5E7EB" />
                    <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No Pending Reports</Text>
                    <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                      The circle community queue is clean and healthy.
                    </Text>
                  </View>
                ) : (
                  reports.map((report) => {
                    const isPending = report.status === 'pending';
                    const isProcessing = actioningId === report.id;

                    return (
                      <View
                        key={report.id}
                        style={[
                          styles.card,
                          {
                            backgroundColor: isDark ? '#131823' : '#FFFFFF',
                            borderColor: isPending
                              ? 'rgba(239, 68, 68, 0.35)'
                              : isDark
                                ? 'rgba(255, 255, 255, 0.08)'
                                : colors.border,
                          },
                        ]}
                      >
                        <View style={styles.cardHeader}>
                          <View style={styles.reportTypeBadge}>
                            <Ionicons name="warning-outline" size={12} color="#EF4444" />
                            <Text style={styles.reportTypeBadgeText}>
                              {report.target_type.toUpperCase()}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.statusPill,
                              {
                                backgroundColor:
                                  report.status === 'pending'
                                    ? 'rgba(239, 68, 68, 0.15)'
                                    : report.status === 'actioned'
                                      ? 'rgba(99, 185, 154, 0.15)'
                                      : 'rgba(148, 163, 184, 0.15)',
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusPillText,
                                {
                                  color:
                                    report.status === 'pending'
                                      ? '#EF4444'
                                      : report.status === 'actioned'
                                        ? '#E5E7EB'
                                        : '#94A3B8',
                                },
                              ]}
                            >
                              {report.status.toUpperCase()}
                            </Text>
                          </View>
                        </View>

                        <Text style={[styles.reportReason, { color: colors.textPrimary }]}>
                          Reason: {report.reason}
                        </Text>
                        {report.details ? (
                          <Text style={[styles.reportDetails, { color: colors.textSecondary }]}>
                            "{report.details}"
                          </Text>
                        ) : null}

                        <View style={styles.reporterRow}>
                          <Text style={[styles.reporterText, { color: colors.textSecondary }]}>
                            Reported by @{report.reporter?.username || 'member'} •{' '}
                            {new Date(report.created_at).toLocaleDateString([], {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </Text>
                        </View>

                        {isPending && (
                          <View style={styles.reportActionRow}>
                            <TouchableOpacity
                              style={[styles.actionBtn, { backgroundColor: 'rgba(255, 255, 255, 0.08)', borderColor: 'rgba(255, 255, 255, 0.28)' }]}
                              onPress={() => handleUpdateReport(report.id, 'actioned')}
                              disabled={isProcessing}
                            >
                              {isProcessing ? (
                                <ActivityIndicator size="small" color="#E5E7EB" />
                              ) : (
                                <Text style={[styles.actionBtnText, { color: '#E5E7EB' }]}>Mark Actioned</Text>
                              )}
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={[styles.actionBtn, { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#F1F5F9' }]}
                              onPress={() => handleUpdateReport(report.id, 'dismissed')}
                              disabled={isProcessing}
                            >
                              <Text style={[styles.actionBtnText, { color: colors.textSecondary }]}>Dismiss</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    );
                  })
                )}
              </View>
            )}

            {/* ── CONTENT MODERATION TAB ── */}
            {activeTab === 'content' && (
              <View>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
                    Discussions & Topics
                  </Text>
                  {onOpenCreateDiscussion && (
                    <TouchableOpacity
                      style={[styles.smallPillBtn, { backgroundColor: '#FFFFFF' }]}
                      onPress={() => {
                        onClose();
                        onOpenCreateDiscussion();
                      }}
                    >
                      <Ionicons name="add" size={14} color="#0D1117" />
                      <Text style={[styles.smallPillBtnText, { color: '#050505' }]}>+ Post</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {discussions.length === 0 ? (
                  <View style={[styles.emptyCard, { backgroundColor: isDark ? '#131823' : '#F9FAFB' }]}>
                    <Ionicons name="chatbubbles-outline" size={38} color="#94A3B8" />
                    <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No Discussions Yet</Text>
                  </View>
                ) : (
                  discussions.map((d) => (
                    <View
                      key={d.id}
                      style={[
                        styles.card,
                        {
                          backgroundColor: isDark ? '#131823' : '#FFFFFF',
                          borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : colors.border,
                        },
                      ]}
                    >
                      <View style={styles.cardHeader}>
                        <View style={styles.badgeRow}>
                          <View style={[styles.typeBadge, { backgroundColor: 'rgba(255, 255, 255, 0.08)' }]}>
                            <Text style={[styles.typeBadgeText, { color: '#FFFFFF' }]}>{d.type.toUpperCase()}</Text>
                          </View>
                          {d.is_pinned && (
                            <View style={[styles.pinnedBadge, { backgroundColor: 'rgba(251, 191, 36, 0.15)' }]}>
                              <Ionicons name="pin" size={10} color="#FBBF24" />
                              <Text style={styles.pinnedBadgeText}>PINNED</Text>
                            </View>
                          )}
                        </View>
                        <Text style={[styles.cardDate, { color: colors.textSecondary }]}>
                          {new Date(d.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                        </Text>
                      </View>

                      <Text style={[styles.discTitle, { color: colors.textPrimary }]} numberOfLines={2}>
                        {d.title}
                      </Text>
                      <Text style={[styles.discAuthor, { color: colors.textSecondary }]}>
                        Posted by {d.author?.first_name || 'Member'} (@{d.author?.username || 'user'})
                      </Text>

                      <View style={styles.modActionRow}>
                        <TouchableOpacity
                          style={[styles.smallActionBtn, { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#F1F5F9' }]}
                          onPress={() => handleTogglePin(d.id, d.is_pinned)}
                        >
                          <Ionicons name={d.is_pinned ? 'pin' : 'pin-outline'} size={14} color="#FBBF24" />
                          <Text style={[styles.smallActionBtnText, { color: colors.textPrimary }]}>
                            {d.is_pinned ? 'Unpin' : 'Pin'}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.smallActionBtn, { backgroundColor: 'rgba(239, 68, 68, 0.1)' }]}
                          onPress={() => handleDeleteDiscussion(d.id, d.title)}
                        >
                          <Ionicons name="trash-outline" size={14} color="#EF4444" />
                          <Text style={[styles.smallActionBtnText, { color: '#EF4444' }]}>Delete</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {/* ── JOIN REQUESTS TAB ── */}
            {activeTab === 'requests' && (
              <View>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
                    Membership Applications
                  </Text>
                  <Text style={[styles.sectionCounter, { color: colors.textSecondary }]}>
                    {requests.length} pending
                  </Text>
                </View>

                {requests.length === 0 ? (
                  <View style={[styles.emptyCard, { backgroundColor: isDark ? '#131823' : '#F9FAFB' }]}>
                    <Ionicons name="checkmark-done-circle-outline" size={38} color="#E5E7EB" />
                    <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>All Applications Reviewed</Text>
                    <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                      No pending membership requests waiting.
                    </Text>
                  </View>
                ) : (
                  requests.map((req) => (
                    <View
                      key={req.id}
                      style={[
                        styles.card,
                        {
                          backgroundColor: isDark ? '#131823' : '#FFFFFF',
                          borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : colors.border,
                        },
                      ]}
                    >
                      <View style={styles.applicantRow}>
                        <Image
                          source={{
                            uri:
                              req.profile?.avatar_url ||
                              getAvatarImageUrl(req.profile?.first_name || 'Applicant'),
                          }}
                          style={styles.avatarImg}
                        />
                        <View style={{ flex: 1, marginLeft: 12 }}>
                          <Text style={[styles.applicantName, { color: colors.textPrimary }]}>
                            {req.profile?.first_name || 'Applicant'}
                          </Text>
                          <Text style={[styles.applicantHandle, { color: colors.textSecondary }]}>
                            @{req.profile?.username || 'user'} • Applied{' '}
                            {new Date(req.created_at).toLocaleDateString([], {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </Text>
                        </View>
                      </View>

                      {req.note ? (
                        <View style={[styles.noteBox, { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#F8FAFC' }]}>
                          <Text style={[styles.noteText, { color: colors.textSecondary }]}>
                            "{req.note}"
                          </Text>
                        </View>
                      ) : null}

                      <View style={styles.reqActionRow}>
                        <TouchableOpacity
                          style={[styles.actionBtn, { backgroundColor: '#FFFFFF' }]}
                          onPress={() => handleReviewRequest(req.id, 'accept')}
                        >
                          <Text style={[styles.actionBtnText, { color: '#0D1117' }]}>Approve</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.actionBtn, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}
                          onPress={() => handleReviewRequest(req.id, 'reject')}
                        >
                          <Text style={[styles.actionBtnText, { color: '#EF4444' }]}>Decline</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {/* ── ACTIVITIES TAB ── */}
            {activeTab === 'activities' && (
              <View>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
                    Organized Activities
                  </Text>
                  {onOpenCreateActivity && (
                    <TouchableOpacity
                      style={[styles.smallPillBtn, { backgroundColor: '#FFFFFF' }]}
                      onPress={() => {
                        onClose();
                        onOpenCreateActivity();
                      }}
                    >
                      <Ionicons name="add" size={14} color="#0D1117" />
                      <Text style={[styles.smallPillBtnText, { color: '#0D1117' }]}>+ Host Activity</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {activities.length === 0 ? (
                  <View style={[styles.emptyCard, { backgroundColor: isDark ? '#131823' : '#F9FAFB' }]}>
                    <Ionicons name="calendar-outline" size={38} color="#94A3B8" />
                    <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No Activities Hosted</Text>
                  </View>
                ) : (
                  activities.map((act) => (
                    <View
                      key={act.id}
                      style={[
                        styles.card,
                        {
                          backgroundColor: isDark ? '#131823' : '#FFFFFF',
                          borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.discTitle, { color: colors.textPrimary }]}>{act.title}</Text>
                      <Text style={[styles.discAuthor, { color: colors.textSecondary }]}>
                        {new Date(act.scheduled_at).toLocaleDateString([], {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        • {act.location_name || 'Bengaluru'}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerBtn: {
    padding: 6,
    marginRight: 8,
  },
  headerTitleCol: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerSub: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: '#FFFFFF',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    marginTop: 2,
  },
  roleBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  roleBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  tabBar: {
    borderBottomWidth: 1,
  },
  tabBarContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomWidth: 2,
  },
  tabLabel: {
    fontSize: 13,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  centerSub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  sectionCounter: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  smallPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.full,
  },
  smallPillBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#0D1117',
  },
  card: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  reportTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  reportTypeBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#EF4444',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.full,
  },
  statusPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
  },
  reportReason: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    marginBottom: 4,
  },
  reportDetails: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    marginBottom: 8,
    fontStyle: 'italic',
  },
  reporterRow: {
    marginBottom: 10,
  },
  reporterText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
  },
  reportActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.button,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  actionBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  typeBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
  },
  pinnedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radii.full,
  },
  pinnedBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 9,
    color: '#FBBF24',
  },
  cardDate: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
  },
  discTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    marginBottom: 4,
  },
  discAuthor: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginBottom: 10,
  },
  modActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  smallActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.button,
  },
  smallActionBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  applicantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  avatarImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  applicantName: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  applicantHandle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 2,
  },
  noteBox: {
    padding: 10,
    borderRadius: Radii.sm,
    marginBottom: 10,
  },
  noteText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    fontStyle: 'italic',
  },
  reqActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    borderRadius: Radii.lg,
    gap: 8,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  emptySub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    textAlign: 'center',
  },
});