// ActivityParticipantManagement — Dedicated full-screen participant & application
// management screen for FORAY Hosts.
// Organizes participants into Pending, Approved, Waitlisted, and Declined/Left tabs.

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, AppDialog } from '../../../components/ui';
import { FontFamily } from '../../../theme';
import { getAvatarImageUrl } from '../../../constants/images';
import type { ActivityParticipantRow, ActivityWithDetails, ProfileRow } from '../../../types/database';
import type { EventApplicationRow } from '../../../types/professional';
import { F } from './detailTheme';

type ParticipantWithProfile = ActivityParticipantRow & { profile: ProfileRow };
type MgmtTab = 'pending' | 'approved' | 'waitlisted' | 'other';

interface ActivityParticipantManagementProps {
  activity: ActivityWithDetails;
  currentUserId: string;
  applications: EventApplicationRow[];
  isActionLoading: boolean;
  onBack: () => void;
  onAcceptRequest: (userId: string) => Promise<void>;
  onDeclineRequest: (userId: string) => Promise<void>;
  onRemoveParticipant: (userId: string, name: string) => Promise<void>;
  onReviewApplication: (
    applicationId: string,
    status: 'accepted' | 'rejected' | 'waitlisted'
  ) => Promise<void>;
  onOpenProfile: (userId: string) => void;
  onOpenAttendance: () => void;
  onOpenFullApplications?: () => void;
}

export function ActivityParticipantManagement({
  activity,
  applications,
  isActionLoading,
  onBack,
  onAcceptRequest,
  onDeclineRequest,
  onRemoveParticipant,
  onReviewApplication,
  onOpenProfile,
  onOpenAttendance,
  onOpenFullApplications,
}: ActivityParticipantManagementProps) {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<MgmtTab>('pending');
  const [inspectApp, setInspectApp] = useState<EventApplicationRow | null>(null);

  const isAppMode = activity.registration_mode === 'application';
  const participants = activity.participants ?? [];

  const { pendingReqs, approvedList, waitlistedReqs, otherReqs } = useMemo(() => {
    const pReqs: ParticipantWithProfile[] = [];
    const appList: ParticipantWithProfile[] = [];
    const wList: ParticipantWithProfile[] = [];
    const oList: ParticipantWithProfile[] = [];

    for (const p of participants) {
      if (p.status === 'requested') pReqs.push(p);
      else if (p.status === 'accepted' || p.status === 'joined') appList.push(p);
      else if (p.status === 'waitlisted') wList.push(p);
      else if (p.status === 'declined' || p.status === 'left') oList.push(p);
    }

    return {
      pendingReqs: pReqs,
      approvedList: appList,
      waitlistedReqs: wList,
      otherReqs: oList,
    };
  }, [participants]);

  const pendingApps = useMemo(
    () => applications.filter((a) => a.status === 'submitted' || a.status === 'under_review'),
    [applications]
  );
  const waitlistedApps = useMemo(
    () => applications.filter((a) => a.status === 'waitlisted'),
    [applications]
  );
  const declinedApps = useMemo(
    () => applications.filter((a) => a.status === 'rejected' || a.status === 'withdrawn'),
    [applications]
  );

  const pendingTotal = pendingReqs.length + (isAppMode ? pendingApps.length : 0);
  const waitlistedTotal = waitlistedReqs.length + (isAppMode ? waitlistedApps.length : 0);
  const otherTotal = otherReqs.length + (isAppMode ? declinedApps.length : 0);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={onBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel="Back to host overview"
        >
          <Ionicons name="arrow-back" size={20} color={F.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Participants</Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {activity.title}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.attendancePill}
          onPress={onOpenAttendance}
          activeOpacity={0.8}
        >
          <Text style={styles.attendancePillText}>Attendance</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabsContent}
      >
        {(
          [
            { id: 'pending', label: `Pending (${pendingTotal})` },
            { id: 'approved', label: `Approved (${approvedList.length})` },
            { id: 'waitlisted', label: `Waitlisted (${waitlistedTotal})` },
            { id: 'other', label: `Declined / Left (${otherTotal})` },
          ] as { id: MgmtTab; label: string }[]
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tabPill, active && styles.tabPillActive]}
              onPress={() => setActiveTab(tab.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabPillText, active && styles.tabPillTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {isActionLoading && (
        <View style={styles.busyBar}>
          <ActivityIndicator size="small" color={F.textPrimary} />
          <Text style={styles.busyText}>Updating...</Text>
        </View>
      )}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.body, { paddingBottom: Math.max(insets.bottom, 24) }]}
        showsVerticalScrollIndicator={false}
      >
        {/* TAB: PENDING */}
        {activeTab === 'pending' && (
          <>
            {isAppMode && onOpenFullApplications && pendingApps.length > 0 && (
              <TouchableOpacity
                style={styles.bannerBtn}
                onPress={onOpenFullApplications}
                activeOpacity={0.82}
              >
                <Text style={styles.bannerBtnText}>Open Full Applications Workspace</Text>
                <Ionicons name="chevron-forward" size={16} color={F.textPrimary} />
              </TouchableOpacity>
            )}

            {pendingTotal === 0 ? (
              <EmptyState
                title="No pending requests"
                subtitle="New join requests or applications awaiting review will appear here."
              />
            ) : (
              <>
                {pendingReqs.map((req) => {
                  const name = req.profile?.first_name || 'Member';
                  const avatar = req.profile?.avatar_url || getAvatarImageUrl(name);
                  return (
                    <View key={req.id} style={styles.card}>
                      <TouchableOpacity
                        style={styles.personRow}
                        onPress={() => onOpenProfile(req.user_id)}
                        activeOpacity={0.75}
                      >
                        <Avatar source={{ uri: avatar }} name={name} size={42} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.personName}>{name}</Text>
                          <Text style={styles.personMeta} numberOfLines={1}>
                            Requested {new Date(req.created_at).toLocaleDateString()}
                          </Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={F.textMuted} />
                      </TouchableOpacity>
                      <View style={styles.actionRow}>
                        <TouchableOpacity
                          style={styles.secondaryBtn}
                          disabled={isActionLoading}
                          onPress={() => onDeclineRequest(req.user_id)}
                        >
                          <Text style={styles.secondaryBtnText}>Decline</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.primaryBtn}
                          disabled={isActionLoading}
                          onPress={() => onAcceptRequest(req.user_id)}
                        >
                          <Text style={styles.primaryBtnText}>Approve</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}

                {isAppMode &&
                  pendingApps.map((app) => {
                    const name = app.applicant?.first_name || 'Applicant';
                    const avatar = app.applicant?.avatar_url || getAvatarImageUrl(name);
                    return (
                      <View key={app.id} style={styles.card}>
                        <TouchableOpacity
                          style={styles.personRow}
                          onPress={() => onOpenProfile(app.applicant_id)}
                          activeOpacity={0.75}
                        >
                          <Avatar source={{ uri: avatar }} name={name} size={42} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.personName}>{name}</Text>
                            <Text style={styles.personMeta}>
                              Application · {new Date(app.submitted_at).toLocaleDateString()}
                            </Text>
                          </View>
                          <TouchableOpacity
                            style={styles.viewAppChip}
                            onPress={() => setInspectApp(app)}
                          >
                            <Text style={styles.viewAppChipText}>View Form</Text>
                          </TouchableOpacity>
                        </TouchableOpacity>
                        <View style={styles.actionRow}>
                          <TouchableOpacity
                            style={styles.secondaryBtn}
                            disabled={isActionLoading}
                            onPress={() => onReviewApplication(app.id, 'rejected')}
                          >
                            <Text style={styles.secondaryBtnText}>Reject</Text>
                          </TouchableOpacity>
                          {activity.waitlist_enabled && (
                            <TouchableOpacity
                              style={styles.secondaryBtn}
                              disabled={isActionLoading}
                              onPress={() => onReviewApplication(app.id, 'waitlisted')}
                            >
                              <Text style={styles.secondaryBtnText}>Waitlist</Text>
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            style={styles.primaryBtn}
                            disabled={isActionLoading}
                            onPress={() => onReviewApplication(app.id, 'accepted')}
                          >
                            <Text style={styles.primaryBtnText}>Approve</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
              </>
            )}
          </>
        )}

        {/* TAB: APPROVED */}
        {activeTab === 'approved' && (
          <>
            {approvedList.length === 0 ? (
              <EmptyState
                title="No approved participants yet"
                subtitle="Approved attendees and confirmed participants will appear here."
              />
            ) : (
              approvedList.map((p) => {
                const isHostUser = p.user_id === activity.creator_id;
                const name = p.profile?.first_name || (isHostUser ? 'Host' : 'Participant');
                const avatar = p.profile?.avatar_url || getAvatarImageUrl(name);
                return (
                  <View key={p.id} style={styles.listRow}>
                    <TouchableOpacity
                      style={[styles.personRow, { flex: 1 }]}
                      onPress={() => onOpenProfile(p.user_id)}
                      activeOpacity={0.75}
                    >
                      <Avatar source={{ uri: avatar }} name={name} size={40} />
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={styles.personName}>{name}</Text>
                          {isHostUser && (
                            <View style={styles.rolePill}>
                              <Text style={styles.rolePillText}>Host</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.personMeta} numberOfLines={1}>
                          {isHostUser ? 'Organiser' : 'Confirmed · Going'}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    {!isHostUser && (
                      <TouchableOpacity
                        style={styles.removeBtn}
                        disabled={isActionLoading}
                        onPress={() => onRemoveParticipant(p.user_id, name)}
                      >
                        <Text style={styles.removeBtnText}>Remove</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })
            )}
          </>
        )}

        {/* TAB: WAITLISTED */}
        {activeTab === 'waitlisted' && (
          <>
            {waitlistedTotal === 0 ? (
              <EmptyState
                title="Waitlist is empty"
                subtitle={
                  activity.waitlist_enabled
                    ? 'When spots fill up, waitlisted applicants appear here in order.'
                    : 'Waitlist is not enabled for this activity.'
                }
              />
            ) : (
              <>
                {waitlistedReqs.map((w, idx) => {
                  const name = w.profile?.first_name || 'Member';
                  const avatar = w.profile?.avatar_url || getAvatarImageUrl(name);
                  return (
                    <View key={w.id} style={styles.card}>
                      <TouchableOpacity
                        style={styles.personRow}
                        onPress={() => onOpenProfile(w.user_id)}
                      >
                        <Avatar source={{ uri: avatar }} name={name} size={40} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.personName}>
                            #{idx + 1} · {name}
                          </Text>
                          <Text style={styles.personMeta}>Waitlisted</Text>
                        </View>
                      </TouchableOpacity>
                      <View style={styles.actionRow}>
                        <TouchableOpacity
                          style={styles.secondaryBtn}
                          disabled={isActionLoading}
                          onPress={() => onDeclineRequest(w.user_id)}
                        >
                          <Text style={styles.secondaryBtnText}>Decline</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.primaryBtn}
                          disabled={isActionLoading}
                          onPress={() => onAcceptRequest(w.user_id)}
                        >
                          <Text style={styles.primaryBtnText}>Promote & Approve</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
                {isAppMode &&
                  waitlistedApps.map((app, idx) => {
                    const name = app.applicant?.first_name || 'Applicant';
                    const avatar = app.applicant?.avatar_url || getAvatarImageUrl(name);
                    return (
                      <View key={app.id} style={styles.card}>
                        <TouchableOpacity
                          style={styles.personRow}
                          onPress={() => onOpenProfile(app.applicant_id)}
                        >
                          <Avatar source={{ uri: avatar }} name={name} size={40} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.personName}>
                              #{idx + 1} · {name}
                            </Text>
                            <Text style={styles.personMeta}>Waitlisted application</Text>
                          </View>
                        </TouchableOpacity>
                        <View style={styles.actionRow}>
                          <TouchableOpacity
                            style={styles.secondaryBtn}
                            disabled={isActionLoading}
                            onPress={() => onReviewApplication(app.id, 'rejected')}
                          >
                            <Text style={styles.secondaryBtnText}>Decline</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.primaryBtn}
                            disabled={isActionLoading}
                            onPress={() => onReviewApplication(app.id, 'accepted')}
                          >
                            <Text style={styles.primaryBtnText}>Promote & Approve</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
              </>
            )}
          </>
        )}

        {/* TAB: DECLINED / WITHDRAWN */}
        {activeTab === 'other' && (
          <>
            {otherTotal === 0 ? (
              <EmptyState
                title="No declined or withdrawn entries"
                subtitle="Declined requests and withdrawn participants are listed here."
              />
            ) : (
              <>
                {otherReqs.map((p) => {
                  const name = p.profile?.first_name || 'Member';
                  const avatar = p.profile?.avatar_url || getAvatarImageUrl(name);
                  return (
                    <View key={p.id} style={styles.listRow}>
                      <Avatar source={{ uri: avatar }} name={name} size={38} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.personName}>{name}</Text>
                        <Text style={styles.personMeta}>
                          {p.status === 'declined' ? 'Declined' : 'Withdrawn'}
                        </Text>
                      </View>
                    </View>
                  );
                })}
                {isAppMode &&
                  declinedApps.map((app) => {
                    const name = app.applicant?.first_name || 'Applicant';
                    const avatar = app.applicant?.avatar_url || getAvatarImageUrl(name);
                    return (
                      <View key={app.id} style={styles.listRow}>
                        <Avatar source={{ uri: avatar }} name={name} size={38} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.personName}>{name}</Text>
                          <Text style={styles.personMeta}>
                            Application {app.status}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* Application Answers Inspector Modal */}
      {inspectApp && (
        <Modal
          visible={Boolean(inspectApp)}
          transparent
          animationType="slide"
          onRequestClose={() => setInspectApp(null)}
        >
          <View style={styles.modalOverlay}>
            <TouchableOpacity
              style={{ flex: 1 }}
              activeOpacity={1}
              onPress={() => setInspectApp(null)}
            />
            <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
              <View style={styles.modalHandle} />
              <Text style={styles.modalTitle}>
                {inspectApp.applicant?.first_name || 'Applicant'}'s Application
              </Text>
              <ScrollView style={{ maxHeight: 320 }}>
                {inspectApp.answers && Object.keys(inspectApp.answers).length > 0 ? (
                  Object.entries(inspectApp.answers).map(([k, v]) => (
                    <View key={k} style={styles.answerRow}>
                      <Text style={styles.answerQ}>{k}</Text>
                      <Text style={styles.answerA}>
                        {Array.isArray(v) ? v.join(', ') : String(v || '—')}
                      </Text>
                    </View>
                  ))
                ) : (
                  <Text style={styles.personMeta}>No questionnaire responses submitted.</Text>
                )}
              </ScrollView>
              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 14 }]}
                onPress={() => setInspectApp(null)}
              >
                <Text style={styles.primaryBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
}

function EmptyState({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={styles.emptyBox}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySub}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: F.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: F.border,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: F.surface,
    borderWidth: 1,
    borderColor: F.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: F.textPrimary,
  },
  headerSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: F.textSecondary,
  },
  attendancePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: F.surface,
    borderWidth: 1,
    borderColor: F.borderStrong,
  },
  attendancePillText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: F.textPrimary,
  },
  tabsScroll: {
    flexGrow: 0,
    borderBottomWidth: 1,
    borderBottomColor: F.border,
  },
  tabsContent: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: F.surface,
    borderWidth: 1,
    borderColor: F.border,
  },
  tabPillActive: {
    backgroundColor: F.ctaBg,
    borderColor: F.ctaBg,
  },
  tabPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: F.textSecondary,
  },
  tabPillTextActive: {
    color: F.ctaText,
    fontFamily: FontFamily.semiBold,
  },
  busyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
    backgroundColor: F.surface,
  },
  busyText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: F.textSecondary,
  },
  body: {
    padding: 16,
    gap: 12,
  },
  bannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: F.surfaceElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: F.borderStrong,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  bannerBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: F.textPrimary,
  },
  card: {
    backgroundColor: F.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: F.border,
    padding: 14,
    gap: 12,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: F.border,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  personName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: F.textPrimary,
  },
  personMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: F.textSecondary,
    marginTop: 2,
  },
  rolePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: F.surfaceElevated,
    borderWidth: 1,
    borderColor: F.border,
  },
  rolePillText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: F.textSecondary,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: F.ctaBg,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: F.ctaText,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: F.surfaceElevated,
    borderWidth: 1,
    borderColor: F.borderStrong,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: F.textPrimary,
  },
  removeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: F.borderStrong,
  },
  removeBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: F.textSecondary,
  },
  viewAppChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: F.surfaceElevated,
    borderWidth: 1,
    borderColor: F.border,
  },
  viewAppChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: F.textPrimary,
  },
  emptyBox: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: F.textPrimary,
  },
  emptySub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: F.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 19,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.68)',
  },
  modalSheet: {
    backgroundColor: F.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderTopColor: F.border,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: F.textPrimary,
    marginBottom: 14,
  },
  answerRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: F.border,
    gap: 4,
  },
  answerQ: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: F.textMuted,
  },
  answerA: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: F.textPrimary,
  },
});
