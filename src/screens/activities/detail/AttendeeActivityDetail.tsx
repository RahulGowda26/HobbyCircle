// AttendeeActivityDetail — Complete 16-section editorial FORAY Attendee experience
// Vertically scrollable layout with persistent bottom participation action bar.

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  FlatList,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, Divider } from '../../../components/ui';
import { FontFamily } from '../../../theme';
import { getAvatarImageUrl, getHobbyImageUrl } from '../../../constants/images';
import type { ActivityWithDetails } from '../../../types/database';
import type { CommunityWithDetails } from '../../../types/community';
import type { EventApplicationRow } from '../../../types/professional';
import type { OrganizerReportReason } from '../../../types/reputation';
import {
  F,
  SKILL_LABELS,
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
  ActivityReportModal,
  ActivityPhotoGalleryModal,
} from './ActivitySharedSections';

interface AttendeeActivityDetailProps {
  activity: ActivityWithDetails;
  currentUserId: string;
  community: CommunityWithDetails | null;
  photos: string[];
  messages: any[];
  isMessagesLoading: boolean;
  upcomingFromHostOrCommunity: ActivityWithDetails[];
  similarActivities: ActivityWithDetails[];
  attachedBookingPrice: number | null;
  userApplication: EventApplicationRow | null;
  invitationStatus: 'checking' | 'pending' | 'accepted' | 'declined' | 'missing' | 'error';
  isSaved: boolean;
  isSaving: boolean;
  isActionLoading: boolean;
  onBack: () => void;
  onShare: () => void;
  onToggleSave: () => void;
  onRequestToJoin: () => Promise<void>;
  onCancelRequest: () => Promise<void>;
  onLeaveSession: () => Promise<void>;
  onAcceptInvite: () => Promise<void>;
  onDeclineInvite: () => Promise<void>;
  onRetryInviteCheck: () => void;
  onApplyToEvent: () => void;
  onOpenChat?: () => void;
  onOpenHostProfile: () => void;
  onOpenParticipantProfile: (userId: string) => void;
  onOpenCommunity: (communityId: string) => void;
  onSelectRelatedActivity: (act: ActivityWithDetails) => void;
  onSelectInterest: (hobbyId: string, hobbyName: string) => void;
  onSubmitReport: (reason: OrganizerReportReason, details: string) => Promise<void>;
}

export function AttendeeActivityDetail({
  activity,
  currentUserId,
  community,
  photos,
  messages,
  isMessagesLoading,
  upcomingFromHostOrCommunity,
  similarActivities,
  attachedBookingPrice,
  userApplication,
  invitationStatus,
  isSaved,
  isSaving,
  isActionLoading,
  onBack,
  onShare,
  onToggleSave,
  onRequestToJoin,
  onCancelRequest,
  onLeaveSession,
  onAcceptInvite,
  onDeclineInvite,
  onRetryInviteCheck,
  onApplyToEvent,
  onOpenChat,
  onOpenHostProfile,
  onOpenParticipantProfile,
  onOpenCommunity,
  onSelectRelatedActivity,
  onSelectInterest,
  onSubmitReport,
}: AttendeeActivityDetailProps) {
  const insets = useSafeAreaInsets();
  const [isDescExpanded, setIsDescExpanded] = useState(false);
  const [isAttendeesModalOpen, setIsAttendeesModalOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState<number | null>(null);

  const schedule = formatActivityDetailSchedule(activity.scheduled_at, activity.end_at);
  const lifecycle = resolveActivityLifecycle(activity);

  const userParticipant = (activity.participants ?? []).find(
    (p) => p.user_id === currentUserId
  );
  const userStatus = activity.user_participant_status ?? userParticipant?.status ?? null;
  const isGoing = userStatus === 'accepted' || userStatus === 'joined';
  const isRequested = userStatus === 'requested';
  const isWaitlisted =
    userStatus === 'waitlisted' || userApplication?.status === 'waitlisted';
  const isDeclined = userStatus === 'declined';
  const isInviteOnly = activity.who_can_join === 'invite_only';

  const acceptedParticipants = (activity.participants ?? []).filter(
    (p) => p.status === 'accepted' || p.status === 'joined'
  );

  // Privacy-aware location visibility: invite-only activities only reveal exact venue to approved/invited attendees
  const canViewExactLocation =
    !isInviteOnly || isGoing || invitationStatus === 'pending' || invitationStatus === 'accepted';

  const hostName = activity.creator?.first_name || 'FORAY Host';
  const hostAvatar = activity.creator?.avatar_url;
  const costLabel = attachedBookingPrice != null && attachedBookingPrice > 0
    ? `₹${attachedBookingPrice}`
    : 'Free';

  const descriptionText = activity.description || '';
  const isLongDesc = descriptionText.length > 220;

  // Compute bottom action bar button
  const renderBottomBar = () => {
    if (lifecycle.isCancelled) {
      return (
        <View style={styles.bottomBar}>
          <View style={styles.bottomLeft}>
            <Text style={styles.bottomLeftMain}>Cancelled</Text>
            <Text style={styles.bottomLeftSub}>This activity is no longer taking place</Text>
          </View>
          <View style={styles.ctaDisabled}>
            <Text style={styles.ctaDisabledText}>Cancelled</Text>
          </View>
        </View>
      );
    }

    if (lifecycle.isCompleted || lifecycle.isEnded) {
      return (
        <View style={styles.bottomBar}>
          <View style={styles.bottomLeft}>
            <Text style={styles.bottomLeftMain}>
              {lifecycle.isCompleted ? 'Completed' : 'Ended'}
            </Text>
            <Text style={styles.bottomLeftSub}>Session has concluded</Text>
          </View>
          <View style={styles.ctaDisabled}>
            <Text style={styles.ctaDisabledText}>
              {lifecycle.isCompleted ? 'Completed' : 'Ended'}
            </Text>
          </View>
        </View>
      );
    }

    if (isInviteOnly && !isGoing && !isDeclined && invitationStatus === 'pending') {
      return (
        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={styles.ctaSecondary}
            disabled={isActionLoading}
            onPress={onDeclineInvite}
          >
            <Text style={styles.ctaSecondaryText}>Decline</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.ctaPrimary, { flex: 1 }]}
            disabled={isActionLoading}
            onPress={onAcceptInvite}
          >
            {isActionLoading ? (
              <ActivityIndicator size="small" color={F.ctaText} />
            ) : (
              <Text style={styles.ctaPrimaryText}>Accept Invitation</Text>
            )}
          </TouchableOpacity>
        </View>
      );
    }

    if (isGoing) {
      return (
        <View style={styles.bottomBar}>
          <View style={styles.bottomLeft}>
            <Text style={styles.bottomLeftMain}>Going</Text>
            <TouchableOpacity onPress={onLeaveSession} disabled={isActionLoading}>
              <Text style={styles.withdrawLink}>Cancel attendance</Text>
            </TouchableOpacity>
          </View>
          {onOpenChat ? (
            <TouchableOpacity style={styles.ctaPrimary} onPress={onOpenChat}>
              <Text style={styles.ctaPrimaryText}>Open Discussion</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.ctaSecondary} onPress={onLeaveSession}>
              <Text style={styles.ctaSecondaryText}>Withdraw</Text>
            </TouchableOpacity>
          )}
        </View>
      );
    }

    if (isWaitlisted) {
      return (
        <View style={styles.bottomBar}>
          <View style={styles.bottomLeft}>
            <Text style={styles.bottomLeftMain}>Waitlisted</Text>
            <Text style={styles.bottomLeftSub}>We'll notify you if a spot opens</Text>
          </View>
          <TouchableOpacity
            style={styles.ctaSecondary}
            disabled={isActionLoading}
            onPress={isRequested ? onCancelRequest : onLeaveSession}
          >
            <Text style={styles.ctaSecondaryText}>Leave Waitlist</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (isRequested) {
      return (
        <View style={styles.bottomBar}>
          <View style={styles.bottomLeft}>
            <Text style={styles.bottomLeftMain}>Pending Approval</Text>
            <Text style={styles.bottomLeftSub}>Waiting for host review</Text>
          </View>
          <TouchableOpacity
            style={styles.ctaSecondary}
            disabled={isActionLoading}
            onPress={onCancelRequest}
          >
            <Text style={styles.ctaSecondaryText}>Withdraw</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (activity.registration_mode === 'application') {
      const st = userApplication?.status;
      if (st === 'submitted' || st === 'under_review') {
        return (
          <View style={styles.bottomBar}>
            <View style={styles.bottomLeft}>
              <Text style={styles.bottomLeftMain}>Pending Approval</Text>
              <Text style={styles.bottomLeftSub}>Application under review</Text>
            </View>
            <TouchableOpacity style={styles.ctaSecondary} onPress={onApplyToEvent}>
              <Text style={styles.ctaSecondaryText}>View Application</Text>
            </TouchableOpacity>
          </View>
        );
      }
      if (st === 'rejected' || isDeclined) {
        return (
          <View style={styles.bottomBar}>
            <View style={styles.bottomLeft}>
              <Text style={styles.bottomLeftMain}>Not Selected</Text>
              <Text style={styles.bottomLeftSub}>Application not accepted</Text>
            </View>
            <TouchableOpacity style={styles.ctaSecondary} onPress={onApplyToEvent}>
              <Text style={styles.ctaSecondaryText}>View Status</Text>
            </TouchableOpacity>
          </View>
        );
      }
      if (!lifecycle.isRegClosed) {
        return (
          <View style={styles.bottomBar}>
            <View style={styles.bottomLeft}>
              <Text style={styles.bottomLeftMain}>{costLabel}</Text>
              <Text style={styles.bottomLeftSub}>
                {lifecycle.isNoLimit
                  ? 'Application required'
                  : `${lifecycle.spotsLeft} spots left`}
              </Text>
            </View>
            <TouchableOpacity style={styles.ctaPrimary} onPress={onApplyToEvent}>
              <Text style={styles.ctaPrimaryText}>
                {st === 'withdrawn' ? 'Re-apply' : 'Apply to Join'}
              </Text>
            </TouchableOpacity>
          </View>
        );
      }
    }

    if (isInviteOnly && !isGoing) {
      return (
        <View style={styles.bottomBar}>
          <View style={styles.bottomLeft}>
            <Text style={styles.bottomLeftMain}>Invitation Only</Text>
            <Text style={styles.bottomLeftSub}>
              {invitationStatus === 'error'
                ? 'Could not verify invite'
                : 'Requires host invitation'}
            </Text>
          </View>
          {invitationStatus === 'error' ? (
            <TouchableOpacity style={styles.ctaSecondary} onPress={onRetryInviteCheck}>
              <Text style={styles.ctaSecondaryText}>Retry</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.ctaDisabled}>
              <Text style={styles.ctaDisabledText}>Invite Only</Text>
            </View>
          )}
        </View>
      );
    }

    if (lifecycle.isRegClosed) {
      return (
        <View style={styles.bottomBar}>
          <View style={styles.bottomLeft}>
            <Text style={styles.bottomLeftMain}>Registration Closed</Text>
            <Text style={styles.bottomLeftSub}>No longer accepting attendees</Text>
          </View>
          <View style={styles.ctaDisabled}>
            <Text style={styles.ctaDisabledText}>Closed</Text>
          </View>
        </View>
      );
    }

    if (lifecycle.isFull) {
      return (
        <View style={styles.bottomBar}>
          <View style={styles.bottomLeft}>
            <Text style={styles.bottomLeftMain}>Activity Full</Text>
            <Text style={styles.bottomLeftSub}>
              {activity.waitlist_enabled ? 'Waitlist open' : 'All spots filled'}
            </Text>
          </View>
          {activity.waitlist_enabled ? (
            <TouchableOpacity
              style={styles.ctaPrimary}
              disabled={isActionLoading}
              onPress={onRequestToJoin}
            >
              {isActionLoading ? (
                <ActivityIndicator size="small" color={F.ctaText} />
              ) : (
                <Text style={styles.ctaPrimaryText}>Join Waitlist</Text>
              )}
            </TouchableOpacity>
          ) : (
            <View style={styles.ctaDisabled}>
              <Text style={styles.ctaDisabledText}>Full</Text>
            </View>
          )}
        </View>
      );
    }

    return (
      <View style={styles.bottomBar}>
        <View style={styles.bottomLeft}>
          <Text style={styles.bottomLeftMain}>{costLabel}</Text>
          <Text style={styles.bottomLeftSub}>
            {lifecycle.isNoLimit
              ? `${lifecycle.spotsFilled} going`
              : `${lifecycle.spotsLeft} spots remaining`}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.ctaPrimary}
          disabled={isActionLoading}
          onPress={onRequestToJoin}
          activeOpacity={0.88}
        >
          {isActionLoading ? (
            <ActivityIndicator size="small" color={F.ctaText} />
          ) : (
            <Text style={styles.ctaPrimaryText}>Request to Join</Text>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {/* 1. Top Navigation */}
      <DetailTopBar
        onBack={onBack}
        onShare={onShare}
        isHost={false}
        isSaved={isSaved}
        isSaving={isSaving}
        onToggleSave={onToggleSave}
        onMore={() => setIsMoreOpen(true)}
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 108 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 2. Activity Cover Image */}
        <ActivityCoverBanner
          photos={photos}
          categoryName={activity.hobby?.name}
          onPressPhoto={(idx) => setGalleryIndex(idx)}
        />

        {/* 3. Title & Category */}
        <View style={styles.section}>
          <View style={styles.categoryRow}>
            <Text style={styles.categoryEyebrow}>
              {(activity.hobby?.name || 'Activity').toUpperCase()}
              {activity.event_type
                ? ` · ${activity.event_type.replace(/_/g, ' ').toUpperCase()}`
                : ''}
            </Text>
            {lifecycle.publicationStatusLabel !== 'Published' && (
              <View style={styles.statusChip}>
                <Text style={styles.statusChipText}>{lifecycle.publicationStatusLabel}</Text>
              </View>
            )}
          </View>
          <Text style={styles.title}>{activity.title}</Text>
        </View>

        {/* 4. Date & Time + 5. Location */}
        <View style={styles.section}>
          <ActivityDateTimeRow
            schedule={schedule}
            isEnded={lifecycle.isEnded}
            isCancelled={lifecycle.isCancelled}
            onAddToCalendar={() => openAddToCalendar(activity)}
          />
          <View style={{ height: 18 }} />
          <ActivityLocationRow
            activity={activity}
            canViewExactLocation={canViewExactLocation}
            meetingDirections={activity.instructions || undefined}
          />
        </View>

        {/* 6. Organising Community (omitted cleanly if none) */}
        {community && (
          <View style={styles.section}>
            <ActivityCommunitySection
              community={community}
              onPressCommunity={() => onOpenCommunity(community.id)}
            />
          </View>
        )}

        <Divider spacing="sm" />

        {/* 7. About This Activity */}
        {(Boolean(descriptionText) || Boolean(activity.eligibility_criteria)) && (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionHeading}>About this activity</Text>
              {descriptionText ? (
                <>
                  <Text
                    style={styles.bodyText}
                    numberOfLines={isDescExpanded ? undefined : 5}
                  >
                    {descriptionText}
                  </Text>
                  {isLongDesc && (
                    <TouchableOpacity
                      onPress={() => setIsDescExpanded((v) => !v)}
                      style={{ marginTop: 6 }}
                    >
                      <Text style={styles.readMoreLink}>
                        {isDescExpanded ? 'Show less' : 'Read more'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </>
              ) : null}

              {Boolean(activity.eligibility_criteria) && (
                <View style={styles.subBox}>
                  <Text style={styles.subBoxLabel}>ELIGIBILITY & REQUIREMENTS</Text>
                  <Text style={styles.subBoxText}>{activity.eligibility_criteria}</Text>
                </View>
              )}
            </View>
            <Divider spacing="sm" />
          </>
        )}

        {/* 8. Host Information */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>Organiser</Text>
          <TouchableOpacity
            style={styles.hostRow}
            onPress={onOpenHostProfile}
            activeOpacity={0.78}
          >
            <Avatar
              source={hostAvatar ? { uri: hostAvatar } : null}
              name={hostName}
              size={44}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.hostName}>{hostName}</Text>
              <Text style={styles.hostSub} numberOfLines={2}>
                {activity.creator?.bio || 'Activity Host'}
              </Text>
            </View>
            <Text style={styles.inlineLink}>View profile</Text>
          </TouchableOpacity>
        </View>

        <Divider spacing="sm" />

        {/* 9. Participation Information & 10. Attendee Preview */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeading}>
              Attendees ({lifecycle.spotsFilled}
              {lifecycle.isNoLimit ? '' : `/${lifecycle.maxSpots}`})
            </Text>
            {acceptedParticipants.length > 0 && (
              <TouchableOpacity onPress={() => setIsAttendeesModalOpen(true)}>
                <Text style={styles.inlineLink}>See all</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.participationMetaList}>
            <Text style={styles.metaDetailText}>
              {lifecycle.registrationLabel} · {SKILL_LABELS[activity.skill_level] || 'All Levels'}
            </Text>
            {!lifecycle.isNoLimit && lifecycle.spotsLeft != null && (
              <Text style={styles.metaDetailText}>
                {lifecycle.spotsLeft === 0
                  ? 'No spots remaining'
                  : `${lifecycle.spotsLeft} spot${lifecycle.spotsLeft === 1 ? '' : 's'} remaining`}
              </Text>
            )}
            {lifecycle.regClosesLabel && (
              <Text style={styles.metaDetailText}>
                Registration closes {lifecycle.regClosesLabel}
                {lifecycle.regClosesLabel && lifecycle.isRegClosingSoon ? ' (closing soon)' : ''}
              </Text>
            )}
          </View>

          {acceptedParticipants.length === 0 ? (
            <Text style={styles.emptySectionText}>No confirmed attendees yet.</Text>
          ) : (
            <TouchableOpacity
              style={styles.attendeePreviewRow}
              onPress={() => setIsAttendeesModalOpen(true)}
              activeOpacity={0.8}
            >
              <View style={styles.avatarStack}>
                {acceptedParticipants.slice(0, 5).map((p, idx) => {
                  const name = p.profile?.first_name || 'Member';
                  return (
                    <Image
                      key={p.id || idx}
                      source={{
                        uri: p.profile?.avatar_url || getAvatarImageUrl(name),
                      }}
                      style={[
                        styles.stackedAvatar,
                        { marginLeft: idx === 0 ? 0 : -10, zIndex: 5 - idx },
                      ]}
                    />
                  );
                })}
              </View>
              <Text style={styles.attendeeSummaryText}>
                {acceptedParticipants.length === 1
                  ? `${acceptedParticipants[0].profile?.first_name || '1 member'} is going`
                  : `${acceptedParticipants.length} people going`}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={F.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        <Divider spacing="sm" />

        {/* 11. Photos */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>Photos</Text>
          {photos.length === 0 ? (
            <Text style={styles.emptySectionText}>No activity photos yet.</Text>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.photoStrip}
            >
              {photos.map((uri, i) => (
                <TouchableOpacity
                  key={`${uri}-${i}`}
                  style={styles.photoThumbWrap}
                  onPress={() => setGalleryIndex(i)}
                  activeOpacity={0.86}
                >
                  <Image source={{ uri }} style={styles.photoThumb} resizeMode="cover" />
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>

        <Divider spacing="sm" />

        {/* 12. Discussion Preview */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeading}>Discussion</Text>
            {isGoing && onOpenChat && (
              <TouchableOpacity onPress={onOpenChat}>
                <Text style={styles.inlineLink}>Open chat →</Text>
              </TouchableOpacity>
            )}
          </View>

          {!isGoing ? (
            <View style={styles.lockedBox}>
              <Ionicons name="chatbubble-ellipses-outline" size={18} color={F.textSecondary} />
              <Text style={styles.lockedBoxText}>
                Join this activity to view and participate in the group discussion.
              </Text>
            </View>
          ) : isMessagesLoading ? (
            <ActivityIndicator size="small" color={F.textSecondary} />
          ) : messages.length === 0 ? (
            <TouchableOpacity style={styles.lockedBox} onPress={onOpenChat} disabled={!onOpenChat}>
              <Ionicons name="chatbubbles-outline" size={18} color={F.textSecondary} />
              <Text style={styles.lockedBoxText}>
                No messages yet. Tap to start the conversation with attendees.
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.discussionList}
              onPress={onOpenChat}
              disabled={!onOpenChat}
              activeOpacity={0.82}
            >
              {messages.slice(-3).map((m) => (
                <View key={m.id} style={styles.msgPreviewRow}>
                  <Text style={styles.msgSender}>
                    {m.sender?.first_name || 'Member'}:
                  </Text>
                  <Text style={styles.msgText} numberOfLines={2}>
                    {m.content || (m.media_path ? 'Shared a photo' : '')}
                  </Text>
                </View>
              ))}
            </TouchableOpacity>
          )}
        </View>

        {/* 13. Upcoming Activities from Host or Community */}
        {upcomingFromHostOrCommunity.length > 0 && (
          <>
            <Divider spacing="sm" />
            <View style={styles.section}>
              <Text style={styles.sectionHeading}>More from this organiser</Text>
              <FlatList
                data={upcomingFromHostOrCommunity}
                keyExtractor={(item) => item.id}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 12 }}
                renderItem={({ item }) => (
                  <RelatedActivityCard
                    activity={item}
                    onPress={() => onSelectRelatedActivity(item)}
                  />
                )}
              />
            </View>
          </>
        )}

        {/* 14. Similar Activities Nearby */}
        {similarActivities.length > 0 && (
          <>
            <Divider spacing="sm" />
            <View style={styles.section}>
              <Text style={styles.sectionHeading}>Similar activities nearby</Text>
              <FlatList
                data={similarActivities}
                keyExtractor={(item) => item.id}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 12 }}
                renderItem={({ item }) => (
                  <RelatedActivityCard
                    activity={item}
                    onPress={() => onSelectRelatedActivity(item)}
                  />
                )}
              />
            </View>
          </>
        )}

        {/* 15. Related Interests */}
        {activity.hobby && (
          <>
            <Divider spacing="sm" />
            <View style={styles.section}>
              <Text style={styles.sectionHeading}>Related interests</Text>
              <View style={styles.tagRow}>
                <TouchableOpacity
                  style={styles.interestTag}
                  onPress={() => onSelectInterest(activity.hobby.id, activity.hobby.name)}
                >
                  <Text style={styles.interestTagText}>{activity.hobby.name}</Text>
                </TouchableOpacity>
                {activity.hobby.category ? (
                  <TouchableOpacity
                    style={styles.interestTag}
                    onPress={() => onSelectInterest(activity.hobby.id, activity.hobby.name)}
                  >
                    <Text style={styles.interestTagText}>{activity.hobby.category}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          </>
        )}

        {/* 16. Report Activity footer entry */}
        <View style={styles.reportFooter}>
          <TouchableOpacity
            style={styles.reportLinkBtn}
            onPress={() => setIsReportOpen(true)}
            activeOpacity={0.75}
          >
            <Ionicons name="flag-outline" size={14} color={F.textMuted} />
            <Text style={styles.reportLinkText}>Report this activity</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Persistent Attendee Bottom Action Bar */}
      {renderBottomBar()}

      {/* Privacy-controlled Attendee List Modal */}
      <Modal
        visible={isAttendeesModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAttendeesModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setIsAttendeesModalOpen(false)}
          />
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>
              Attendees ({acceptedParticipants.length})
            </Text>
            <ScrollView style={{ maxHeight: 380 }}>
              {acceptedParticipants.map((p, idx) => {
                const name = p.profile?.first_name || 'Member';
                const avatar = p.profile?.avatar_url || getAvatarImageUrl(name);
                const isHostUser = p.user_id === activity.creator_id;
                return (
                  <TouchableOpacity
                    key={p.id || idx}
                    style={styles.attendeeListRow}
                    onPress={() => {
                      setIsAttendeesModalOpen(false);
                      onOpenParticipantProfile(p.user_id);
                    }}
                    activeOpacity={0.78}
                  >
                    <Avatar source={{ uri: avatar }} name={name} size={38} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.hostName}>
                        {p.user_id === currentUserId ? `${name} (You)` : name}
                      </Text>
                      <Text style={styles.hostSub}>
                        {isHostUser ? 'Organiser' : 'Going'}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={F.textMuted} />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <ActivityMoreMenuModal
        visible={isMoreOpen}
        isHost={false}
        isSaved={isSaved}
        onClose={() => setIsMoreOpen(false)}
        onShare={onShare}
        onToggleSave={onToggleSave}
        onReport={() => setIsReportOpen(true)}
      />

      <ActivityReportModal
        visible={isReportOpen}
        isSubmitting={isReporting}
        onClose={() => setIsReportOpen(false)}
        onSubmit={async (reason, details) => {
          setIsReporting(true);
          try {
            await onSubmitReport(reason, details);
            setIsReportOpen(false);
          } finally {
            setIsReporting(false);
          }
        }}
      />

      <ActivityPhotoGalleryModal
        visible={galleryIndex !== null}
        photos={photos}
        initialIndex={galleryIndex ?? 0}
        onClose={() => setGalleryIndex(null)}
      />
    </SafeAreaView>
  );
}

function RelatedActivityCard({
  activity,
  onPress,
}: {
  activity: ActivityWithDetails;
  onPress: () => void;
}) {
  const cover = activity.photo_url || getHobbyImageUrl(activity.hobby?.name, activity.title);
  const dateLabel = new Date(activity.scheduled_at).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
  const count = (activity.participants ?? []).filter(
    (p) => p.status === 'accepted' || p.status === 'joined'
  ).length;

  return (
    <TouchableOpacity style={styles.relatedCard} onPress={onPress} activeOpacity={0.85}>
      <Image source={{ uri: cover }} style={styles.relatedImage} resizeMode="cover" />
      <View style={styles.relatedBody}>
        <Text style={styles.relatedDate}>
          {dateLabel} · {count} going
        </Text>
        <Text style={styles.relatedTitle} numberOfLines={2}>
          {activity.title}
        </Text>
        <Text style={styles.relatedLoc} numberOfLines={1}>
          {activity.location_name || 'Location TBD'}
        </Text>
      </View>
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
  categoryRow: {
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
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: F.surfaceElevated,
    borderWidth: 1,
    borderColor: F.borderStrong,
  },
  statusChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: F.textPrimary,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 25,
    color: F.textPrimary,
    letterSpacing: -0.5,
    lineHeight: 31,
  },
  sectionHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: F.textPrimary,
    marginBottom: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inlineLink: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: F.textSecondary,
  },
  bodyText: {
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: F.textSecondary,
    lineHeight: 22,
  },
  readMoreLink: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: F.textPrimary,
  },
  subBox: {
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: F.surface,
    borderWidth: 1,
    borderColor: F.border,
    gap: 4,
  },
  subBoxLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: F.textMuted,
    letterSpacing: 0.7,
  },
  subBoxText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: F.textSecondary,
    lineHeight: 19,
  },
  hostRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  hostName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: F.textPrimary,
  },
  hostSub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: F.textSecondary,
    marginTop: 2,
  },
  participationMetaList: {
    gap: 4,
    marginBottom: 12,
  },
  metaDetailText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: F.textSecondary,
  },
  emptySectionText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: F.textMuted,
  },
  attendeePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: F.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: F.border,
    padding: 12,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stackedAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: F.surface,
    backgroundColor: F.surfaceElevated,
  },
  attendeeSummaryText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: F.textPrimary,
  },
  photoStrip: {
    gap: 10,
  },
  photoThumbWrap: {
    width: 112,
    height: 84,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: F.surface,
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  lockedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: F.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: F.border,
    padding: 14,
  },
  lockedBoxText: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: F.textSecondary,
    lineHeight: 18,
  },
  discussionList: {
    backgroundColor: F.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: F.border,
    padding: 12,
    gap: 8,
  },
  msgPreviewRow: {
    gap: 2,
  },
  msgSender: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: F.textPrimary,
  },
  msgText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: F.textSecondary,
  },
  relatedCard: {
    width: 210,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: F.surface,
    borderWidth: 1,
    borderColor: F.border,
  },
  relatedImage: {
    width: '100%',
    height: 112,
    backgroundColor: F.surfaceElevated,
  },
  relatedBody: {
    padding: 10,
    gap: 3,
  },
  relatedDate: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: F.textSecondary,
  },
  relatedTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: F.textPrimary,
    lineHeight: 18,
  },
  relatedLoc: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: F.textMuted,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  interestTag: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: F.surface,
    borderWidth: 1,
    borderColor: F.border,
  },
  interestTagText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: F.textPrimary,
  },
  reportFooter: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 16,
    alignItems: 'center',
  },
  reportLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  reportLinkText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: F.textMuted,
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
    paddingBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  bottomLeft: {
    flex: 1,
  },
  bottomLeftMain: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: F.textPrimary,
  },
  bottomLeftSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: F.textSecondary,
    marginTop: 1,
  },
  withdrawLink: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: F.textSecondary,
    textDecorationLine: 'underline',
    marginTop: 2,
  },
  ctaPrimary: {
    backgroundColor: F.ctaBg,
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaPrimaryText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: F.ctaText,
  },
  ctaSecondary: {
    backgroundColor: F.surface,
    borderWidth: 1,
    borderColor: F.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaSecondaryText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: F.textPrimary,
  },
  ctaDisabled: {
    backgroundColor: F.surfaceElevated,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaDisabledText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: F.textMuted,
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
    marginBottom: 12,
  },
  attendeeListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: F.border,
  },
});
