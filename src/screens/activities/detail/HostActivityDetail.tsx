// HostActivityDetail — Dedicated Host Activity Management Workspace
// Focuses on performance metrics, participant management entry, editing,
// registration/capacity controls, announcements, photos, and lifecycle actions.

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Divider, AppDialog } from '../../../components/ui';
import { FontFamily } from '../../../theme';
import type { ActivityWithDetails } from '../../../types/database';
import type { CommunityWithDetails } from '../../../types/community';
import type { EventApplicationRow } from '../../../types/professional';
import {
  F,
  formatActivityDetailSchedule,
  resolveActivityLifecycle,
  openAddToCalendar,
} from './detailTheme';
import {
  DetailTopBar,
  ActivityCoverBanner,
  ActivityDateTimeRow,
  ActivityLocationRow,
  ActivityCommunitySection,
  ActivityMoreMenuModal,
  ActivityPhotoGalleryModal,
  EditActivitySheet,
  PostAnnouncementSheet,
} from './ActivitySharedSections';

const LIMIT_PRESETS = [2, 4, 6, 8, 12];

interface HostActivityDetailProps {
  activity: ActivityWithDetails;
  community: CommunityWithDetails | null;
  photos: string[];
  applications: EventApplicationRow[];
  isActionLoading: boolean;
  onBack: () => void;
  onShare: () => void;
  onOpenParticipants: () => void;
  onOpenInvite: () => void;
  onOpenChat?: () => void;
  onOpenCommunity: (communityId: string) => void;
  onOpenApplications?: () => void;
  onOpenAttendance: () => void;
  onSaveEdit: (updates: {
    title: string;
    description: string;
    location_name: string;
    instructions: string;
  }) => Promise<void>;
  onUploadPhoto: () => Promise<void>;
  onSetLimit: (limit: number | null) => Promise<void>;
  onToggleRequestsClosed: () => Promise<void>;
  onPostAnnouncement: (message: string) => Promise<void>;
  onCompleteActivity: () => Promise<void>;
  onCancelActivity: () => Promise<void>;
}

export function HostActivityDetail({
  activity,
  community,
  photos,
  applications,
  isActionLoading,
  onBack,
  onShare,
  onOpenParticipants,
  onOpenInvite,
  onOpenChat,
  onOpenCommunity,
  onOpenApplications,
  onOpenAttendance,
  onSaveEdit,
  onUploadPhoto,
  onSetLimit,
  onToggleRequestsClosed,
  onPostAnnouncement,
  onCompleteActivity,
  onCancelActivity,
}: HostActivityDetailProps) {
  const insets = useSafeAreaInsets();
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isAnnouncementOpen, setIsAnnouncementOpen] = useState(false);
  const [isLimitOpen, setIsLimitOpen] = useState(false);
  const [customLimitText, setCustomLimitText] = useState(
    activity.max_participants ? String(activity.max_participants) : '10'
  );
  const [galleryIndex, setGalleryIndex] = useState<number | null>(null);

  const schedule = formatActivityDetailSchedule(activity.scheduled_at, activity.end_at);
  const lifecycle = resolveActivityLifecycle(activity);

  const pendingReqsCount = (activity.participants ?? []).filter(
    (p) => p.status === 'requested'
  ).length;
  const pendingAppsCount =
    activity.registration_mode === 'application'
      ? applications.filter((a) => a.status === 'submitted' || a.status === 'under_review').length
      : 0;
  const totalPending = pendingReqsCount + pendingAppsCount;

  const waitlistedCount =
    (activity.participants ?? []).filter((p) => p.status === 'waitlisted').length +
    (activity.registration_mode === 'application'
      ? applications.filter((a) => a.status === 'waitlisted').length
      : 0);

  const canComplete = !lifecycle.isCancelled && !lifecycle.isCompleted;
  const canCancel = !lifecycle.isCancelled && !lifecycle.isCompleted;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <DetailTopBar
        onBack={onBack}
        onShare={onShare}
        isHost
        onEdit={() => setIsEditOpen(true)}
        onMore={() => setIsMoreOpen(true)}
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 110 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Cover Photo */}
        <ActivityCoverBanner
          photos={photos}
          categoryName={activity.hobby?.name}
          onPressPhoto={(idx) => setGalleryIndex(idx)}
        />

        {/* 2. Identity & Publication Status */}
        <View style={styles.section}>
          <View style={styles.metaLine}>
            <Text style={styles.categoryEyebrow}>
              {(activity.hobby?.name || 'Activity').toUpperCase()}
              {activity.event_type ? ` · ${activity.event_type.replace(/_/g, ' ').toUpperCase()}` : ''}
            </Text>
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>{lifecycle.publicationStatusLabel}</Text>
            </View>
          </View>
          <Text style={styles.title}>{activity.title}</Text>
          <Text style={styles.hostRoleText}>Host Workspace · {lifecycle.registrationLabel}</Text>
        </View>

        {/* 3. Compact Host Overview Metrics */}
        <View style={styles.metricsGrid}>
          <View style={styles.metricCell}>
            <Text style={styles.metricValue}>
              {lifecycle.spotsFilled}
              {lifecycle.isNoLimit ? '' : `/${lifecycle.maxSpots}`}
            </Text>
            <Text style={styles.metricLabel}>Approved</Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={styles.metricValue}>{totalPending}</Text>
            <Text style={styles.metricLabel}>Pending</Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={styles.metricValue}>
              {lifecycle.isNoLimit ? 'Open' : lifecycle.spotsLeft}
            </Text>
            <Text style={styles.metricLabel}>
              {lifecycle.isNoLimit ? 'Capacity' : 'Spots left'}
            </Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={styles.metricValue}>{waitlistedCount}</Text>
            <Text style={styles.metricLabel}>Waitlist</Text>
          </View>
        </View>

        {/* 4. Participant Management Entry Card (kept compact, opens dedicated screen) */}
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.mgmtEntryCard}
            onPress={onOpenParticipants}
            activeOpacity={0.82}
          >
            <View style={styles.mgmtEntryLeft}>
              <View style={styles.mgmtIconBox}>
                <Ionicons name="people-outline" size={20} color={F.textPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.mgmtEntryTitle}>Manage Participants</Text>
                <Text style={styles.mgmtEntrySub}>
                  {totalPending > 0
                    ? `${totalPending} pending review · ${lifecycle.spotsFilled} going`
                    : `${lifecycle.spotsFilled} approved · ${waitlistedCount} waitlisted`}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={F.textSecondary} />
          </TouchableOpacity>
        </View>

        <Divider spacing="sm" />

        {/* 5. Date, Time & Location Summary */}
        <View style={styles.section}>
          <ActivityDateTimeRow
            schedule={schedule}
            isEnded={lifecycle.isEnded}
            isCancelled={lifecycle.isCancelled}
            onAddToCalendar={() => openAddToCalendar(activity)}
          />
          <View style={{ height: 16 }} />
          <ActivityLocationRow
            activity={activity}
            canViewExactLocation
            meetingDirections={activity.instructions || undefined}
          />
          {community && (
            <View style={{ marginTop: 16 }}>
              <ActivityCommunitySection
                community={community}
                onPressCommunity={() => onOpenCommunity(community.id)}
              />
            </View>
          )}
        </View>

        <Divider spacing="sm" />

        {/* 6. Management Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>Management Actions</Text>

          <View style={styles.actionsList}>
            <ActionRow
              icon="create-outline"
              title="Edit Activity Details"
              subtitle="Update title, description, location, and instructions"
              onPress={() => setIsEditOpen(true)}
            />
            <ActionRow
              icon="options-outline"
              title="Registration & Capacity"
              subtitle={`Limit: ${
                lifecycle.isNoLimit ? 'Unlimited' : `${lifecycle.maxSpots} spots`
              } · ${activity.requests_closed ? 'Closed' : 'Open'}`}
              onPress={() => setIsLimitOpen(true)}
            />
            <ActionRow
              icon={activity.requests_closed ? 'lock-open-outline' : 'lock-closed-outline'}
              title={activity.requests_closed ? 'Reopen Registration' : 'Close Registration'}
              subtitle={
                activity.requests_closed
                  ? 'Allow new members to join or request'
                  : 'Pause new incoming join requests'
              }
              onPress={onToggleRequestsClosed}
            />
            <ActionRow
              icon="megaphone-outline"
              title="Post Update"
              subtitle="Send an update to this activity's group discussion"
              onPress={() => setIsAnnouncementOpen(true)}
            />
            <ActionRow
              icon="image-outline"
              title="Update Cover Photo"
              subtitle="Upload or replace the activity cover image"
              onPress={onUploadPhoto}
            />
            <ActionRow
              icon="person-add-outline"
              title="Invite Connections"
              subtitle="Invite friends or community members directly"
              onPress={onOpenInvite}
            />
            <ActionRow
              icon="checkmark-circle-outline"
              title="Attendance & Trust"
              subtitle="Verify attendance and manage host records"
              onPress={onOpenAttendance}
            />
            {activity.registration_mode === 'application' && onOpenApplications && (
              <ActionRow
                icon="document-text-outline"
                title="Application Submissions"
                subtitle={`${pendingAppsCount} submitted · review questionnaires & exports`}
                onPress={onOpenApplications}
              />
            )}
            {canComplete && (
              <ActionRow
                icon="checkmark-done-outline"
                title="Mark Activity Completed"
                subtitle="Finalize this session once finished"
                onPress={onCompleteActivity}
              />
            )}
            {canCancel && (
              <ActionRow
                icon="close-circle-outline"
                title="Cancel Activity"
                subtitle="Cancel session and notify confirmed participants"
                onPress={onCancelActivity}
                isDestructive
              />
            )}
          </View>
        </View>
      </ScrollView>

      {/* Persistent Host Bottom Bar */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <TouchableOpacity
          style={styles.bottomSecondaryBtn}
          onPress={() => (onOpenChat ? onOpenChat() : setIsEditOpen(true))}
          activeOpacity={0.82}
        >
          <Ionicons
            name={onOpenChat ? 'chatbubbles-outline' : 'create-outline'}
            size={17}
            color={F.textPrimary}
          />
          <Text style={styles.bottomSecondaryText}>
            {onOpenChat ? 'Group Chat' : 'Edit'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.bottomPrimaryBtn}
          onPress={onOpenParticipants}
          disabled={isActionLoading}
          activeOpacity={0.88}
        >
          {isActionLoading ? (
            <ActivityIndicator size="small" color={F.ctaText} />
          ) : (
            <Text style={styles.bottomPrimaryText}>
              {totalPending > 0
                ? `Review Pending (${totalPending})`
                : `Participants (${lifecycle.spotsFilled})`}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Sub-modals */}
      <ActivityMoreMenuModal
        visible={isMoreOpen}
        isHost
        canComplete={canComplete}
        canCancel={canCancel}
        onClose={() => setIsMoreOpen(false)}
        onShare={onShare}
        onEdit={() => setIsEditOpen(true)}
        onComplete={onCompleteActivity}
        onCancel={onCancelActivity}
      />

      <EditActivitySheet
        visible={isEditOpen}
        activity={activity}
        isSaving={isActionLoading}
        onClose={() => setIsEditOpen(false)}
        onSave={async (updates) => {
          await onSaveEdit(updates);
          setIsEditOpen(false);
        }}
      />

      <PostAnnouncementSheet
        visible={isAnnouncementOpen}
        isSending={isActionLoading}
        onClose={() => setIsAnnouncementOpen(false)}
        onSend={async (msg) => {
          await onPostAnnouncement(msg);
          setIsAnnouncementOpen(false);
        }}
      />

      <ActivityPhotoGalleryModal
        visible={galleryIndex !== null}
        photos={photos}
        initialIndex={galleryIndex ?? 0}
        onClose={() => setGalleryIndex(null)}
      />

      {/* Participant Limit Sheet */}
      <Modal
        visible={isLimitOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsLimitOpen(false)}
      >
        <View style={styles.limitOverlay}>
          <View style={styles.limitCard}>
            <Text style={styles.limitTitle}>Participant Limit</Text>
            <Text style={styles.limitSub}>
              Existing approved attendees remain confirmed when capacity changes.
            </Text>
            <View style={styles.presetRow}>
              {LIMIT_PRESETS.map((n) => (
                <TouchableOpacity
                  key={n}
                  style={styles.presetChip}
                  onPress={async () => {
                    await onSetLimit(n);
                    setIsLimitOpen(false);
                  }}
                >
                  <Text style={styles.presetText}>{n}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={styles.presetChip}
                onPress={async () => {
                  await onSetLimit(null);
                  setIsLimitOpen(false);
                }}
              >
                <Text style={styles.presetText}>No Limit</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.customRow}>
              <TextInput
                style={styles.customInput}
                keyboardType="number-pad"
                value={customLimitText}
                onChangeText={setCustomLimitText}
                placeholder="10"
                placeholderTextColor={F.textMuted}
                maxLength={3}
              />
              <TouchableOpacity
                style={styles.applyBtn}
                onPress={async () => {
                  const parsed = parseInt(customLimitText, 10);
                  if (!parsed || parsed < 2) {
                    AppDialog.warning('Invalid Limit', 'Minimum capacity is 2.');
                    return;
                  }
                  await onSetLimit(parsed);
                  setIsLimitOpen(false);
                }}
              >
                <Text style={styles.applyBtnText}>Apply</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={() => setIsLimitOpen(false)} style={{ marginTop: 12 }}>
              <Text style={styles.cancelLink}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function ActionRow({
  icon,
  title,
  subtitle,
  onPress,
  isDestructive = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
  isDestructive?: boolean;
}) {
  return (
    <TouchableOpacity style={styles.actionRow} onPress={onPress} activeOpacity={0.78}>
      <View style={styles.actionIconBox}>
        <Ionicons
          name={icon}
          size={18}
          color={isDestructive ? F.dangerText : F.textPrimary}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.actionTitle, isDestructive && { color: F.dangerText }]}>
          {title}
        </Text>
        <Text style={styles.actionSub}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={F.textMuted} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: F.bg,
  },
  scrollContent: {
    paddingTop: 4,
  },
  section: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  categoryEyebrow: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: F.textSecondary,
    letterSpacing: 0.7,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: F.surfaceElevated,
    borderWidth: 1,
    borderColor: F.borderStrong,
  },
  statusPillText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: F.textPrimary,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 24,
    color: F.textPrimary,
    letterSpacing: -0.5,
    lineHeight: 30,
  },
  hostRoleText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: F.textSecondary,
    marginTop: 5,
  },
  metricsGrid: {
    flexDirection: 'row',
    marginHorizontal: 16,
    backgroundColor: F.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: F.border,
    overflow: 'hidden',
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRightWidth: 1,
    borderRightColor: F.border,
  },
  metricValue: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: F.textPrimary,
  },
  metricLabel: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: F.textSecondary,
    marginTop: 2,
  },
  mgmtEntryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: F.surfaceElevated,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: F.borderStrong,
    padding: 14,
  },
  mgmtEntryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  mgmtIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: F.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mgmtEntryTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: F.textPrimary,
  },
  mgmtEntrySub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: F.textSecondary,
    marginTop: 2,
  },
  sectionHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: F.textPrimary,
    marginBottom: 10,
  },
  actionsList: {
    gap: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: F.border,
  },
  actionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: F.surface,
    borderWidth: 1,
    borderColor: F.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: F.textPrimary,
  },
  actionSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: F.textSecondary,
    marginTop: 1,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: F.bg,
    borderTopWidth: 1,
    borderTopColor: F.border,
    paddingHorizontal: 16,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bottomSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: F.surface,
    borderWidth: 1,
    borderColor: F.borderStrong,
  },
  bottomSecondaryText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: F.textPrimary,
  },
  bottomPrimaryBtn: {
    flex: 1,
    backgroundColor: F.ctaBg,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomPrimaryText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: F.ctaText,
  },
  limitOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  limitCard: {
    width: '100%',
    backgroundColor: F.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: F.borderStrong,
    padding: 20,
  },
  limitTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: F.textPrimary,
    marginBottom: 6,
  },
  limitSub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: F.textSecondary,
    marginBottom: 16,
    lineHeight: 18,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  presetChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: F.surfaceElevated,
    borderWidth: 1,
    borderColor: F.border,
  },
  presetText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: F.textPrimary,
  },
  customRow: {
    flexDirection: 'row',
    gap: 8,
  },
  customInput: {
    flex: 1,
    backgroundColor: F.surfaceElevated,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: F.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: F.textPrimary,
  },
  applyBtn: {
    backgroundColor: F.ctaBg,
    borderRadius: 10,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  applyBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: F.ctaText,
  },
  cancelLink: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: F.textSecondary,
    textAlign: 'center',
  },
});
