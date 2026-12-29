// ActivityDetailView — Unified role-aware orchestrator for FORAY Activity Detail
// Connects production Supabase services (ActivityService, ProfessionalService,
// CommunityService, SavedService, PlanService, ReputationService, TurfBookingService)
// to AttendeeActivityDetail, HostActivityDetail, and ActivityParticipantManagement.

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Share,
  Modal,
  FlatList,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

import { Avatar, AppDialog } from '../../../components/ui';
import { FontFamily } from '../../../theme';
import { getAvatarImageUrl } from '../../../constants/images';
import { supabase } from '../../../lib/supabase';
import { ActivityService } from '../../../services/activity.service';
import { CommunityService } from '../../../services/community.service';
import { SavedService } from '../../../services/saved.service';
import { PlanService } from '../../../services/plan.service';
import { ProfessionalService } from '../../../services/professional.service';
import { ReputationService } from '../../../services/reputation.service';
import { ConnectionService } from '../../../services/connection.service';
import { TurfBookingService } from '../../../services/turf-booking.service';
import { SyncService } from '../../../services/sync.service';
import type { ActivityWithDetails, ProfileRow } from '../../../types/database';
import type { CommunityWithDetails } from '../../../types/community';
import type { EventApplicationRow } from '../../../types/professional';
import type { OrganizerReportReason } from '../../../types/reputation';

import { F, formatActivityDetailSchedule } from './detailTheme';
import { AttendeeActivityDetail } from './AttendeeActivityDetail';
import { HostActivityDetail } from './HostActivityDetail';
import { ActivityParticipantManagement } from './ActivityParticipantManagement';

export interface ActivityDetailViewProps {
  visible?: boolean;
  activityId?: string;
  initialActivity?: ActivityWithDetails | null;
  currentUserId: string;
  initialView?: 'details' | 'manage' | 'people';
  onClose: () => void;
  onJoin?: (activity: ActivityWithDetails) => Promise<void> | void;
  onLeave?: (activity: ActivityWithDetails) => Promise<void> | void;
  onOpenChat?: (activity: ActivityWithDetails) => void;
  onBookCourt?: (activity: ActivityWithDetails) => void;
  onRefresh?: () => void;
}

export function ActivityDetailView({
  visible = true,
  activityId,
  initialActivity = null,
  currentUserId,
  initialView = 'details',
  onClose,
  onLeave,
  onOpenChat,
  onRefresh,
}: ActivityDetailViewProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();

  const [activeActivityId, setActiveActivityId] = useState<string | null>(
    initialActivity?.id || activityId || null
  );
  useEffect(() => {
    setActiveActivityId(initialActivity?.id || activityId || null);
  }, [initialActivity?.id, activityId]);

  const targetId = activeActivityId;

  const [currentAct, setCurrentAct] = useState<ActivityWithDetails | null>(initialActivity);
  const [isInitialLoading, setIsInitialLoading] = useState(!initialActivity && Boolean(targetId));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showParticipantMgmt, setShowParticipantMgmt] = useState(initialView === 'manage');
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Auxiliary data
  const [community, setCommunity] = useState<CommunityWithDetails | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [isMessagesLoading, setIsMessagesLoading] = useState(false);
  const [upcomingRelated, setUpcomingRelated] = useState<ActivityWithDetails[]>([]);
  const [similarActivities, setSimilarActivities] = useState<ActivityWithDetails[]>([]);
  const [attachedBookingPrice, setAttachedBookingPrice] = useState<number | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Applications & Invites
  const [userApplication, setUserApplication] = useState<EventApplicationRow | null>(null);
  const [hostApplications, setHostApplications] = useState<EventApplicationRow[]>([]);
  const [invitationStatus, setInvitationStatus] = useState<
    'checking' | 'pending' | 'accepted' | 'declined' | 'missing' | 'error'
  >('missing');
  const [invitationCheckAttempt, setInvitationCheckAttempt] = useState(0);

  // Invite friends modal
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [eligibleFriends, setEligibleFriends] = useState<ProfileRow[]>([]);
  const [isLoadingFriends, setIsLoadingFriends] = useState(false);
  const [invitedUserIds, setInvitedUserIds] = useState<Set<string>>(new Set());
  const [isInvitingId, setIsInvitingId] = useState<string | null>(null);

  useEffect(() => {
    if (initialActivity) {
      setCurrentAct(initialActivity);
      setIsInitialLoading(false);
      setLoadError(null);
    }
    setShowParticipantMgmt(initialView === 'manage');
  }, [initialActivity?.id, initialView]);

  const isHost = Boolean(currentAct && currentUserId && currentAct.creator_id === currentUserId);

  const userParticipant = (currentAct?.participants ?? []).find(
    (p) => p.user_id === currentUserId
  );
  const userStatus = currentAct?.user_participant_status ?? userParticipant?.status ?? null;
  const isGoing = isHost || userStatus === 'accepted' || userStatus === 'joined';

  // Fetch core activity details & auxiliary info
  const loadFullDetails = useCallback(async () => {
    if (!targetId) return;
    try {
      setLoadError(null);
      const fresh = await ActivityService.getActivityById(targetId, currentUserId);
      if (fresh) {
        setCurrentAct(fresh);
      } else if (!currentAct) {
        setLoadError('This activity could not be found or is no longer available.');
      }
    } catch (err: any) {
      if (!currentAct) {
        setLoadError(err?.message || 'Failed to load activity details.');
      }
    } finally {
      setIsInitialLoading(false);
    }
  }, [targetId, currentUserId]);

  useEffect(() => {
    if (!visible || !targetId) return;
    loadFullDetails();
  }, [visible, targetId, loadFullDetails]);

  // Saved state via SavedService
  useEffect(() => {
    if (!visible || !targetId || !currentUserId) return;
    SavedService.isSaved(currentUserId, targetId).then(setIsSaved).catch(() => {});
    const unsub = SyncService.subscribe('saved_items_changed', (payload) => {
      if (payload?.targetId === targetId) {
        setIsSaved(Boolean(payload.saved));
      }
    });
    return () => unsub();
  }, [visible, targetId, currentUserId]);

  // Community, Applications, Messages, Bookings, Related Activities
  useEffect(() => {
    if (!visible || !currentAct) return;
    let cancelled = false;

    // 1. Organising Community
    if (currentAct.community_id) {
      CommunityService.getCommunityById(currentAct.community_id, currentUserId)
        .then((comm) => {
          if (!cancelled) setCommunity(comm);
        })
        .catch(() => {});
    } else {
      setCommunity(null);
    }

    // 2. Applications (Attendee vs Host)
    if (currentAct.registration_mode === 'application' && currentUserId) {
      if (currentAct.creator_id === currentUserId) {
        ProfessionalService.getActivityApplications(currentAct.id)
          .then((apps) => {
            if (!cancelled) setHostApplications(apps);
          })
          .catch(() => {});
      } else {
        ProfessionalService.getMyApplication(currentAct.id, currentUserId)
          .then((app) => {
            if (!cancelled) setUserApplication(app);
          })
          .catch(() => {});
      }
    } else {
      setHostApplications([]);
      setUserApplication(null);
    }

    // 3. Messages preview (only if authorised participant or host)
    const canViewDiscussion =
      currentAct.creator_id === currentUserId ||
      (currentAct.participants ?? []).some(
        (p) =>
          p.user_id === currentUserId && (p.status === 'accepted' || p.status === 'joined')
      );
    if (canViewDiscussion) {
      setIsMessagesLoading(true);
      ActivityService.getActivityMessages(currentAct.id)
        .then((msgs) => {
          if (!cancelled) setMessages(msgs || []);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setIsMessagesLoading(false);
        });
    } else {
      setMessages([]);
    }

    // 4. Booking metadata / cost
    const bookingMeta = PlanService.extractBookingMetadata(currentAct.description);
    if (bookingMeta) {
      setAttachedBookingPrice(bookingMeta.finalAmount);
    } else {
      TurfBookingService.getUserBookings()
        .then((res) => {
          if (cancelled) return;
          const actDate = currentAct.scheduled_at.slice(0, 10);
          const matched = (res.upcoming || []).find(
            (b) =>
              b.status === 'confirmed' &&
              b.slot_date === actDate &&
              (currentAct.location_name || '')
                .toLowerCase()
                .includes((b.venue_name || '').toLowerCase())
          );
          setAttachedBookingPrice(matched ? matched.final_amount : null);
        })
        .catch(() => {});
    }

    // 5. Related upcoming & similar nearby (for Attendee view)
    if (currentUserId && currentAct.creator_id !== currentUserId) {
      ActivityService.getActivities(currentUserId)
        .then((all) => {
          if (cancelled) return;
          const others = (all || []).filter((a) => a.id !== currentAct.id);
          const fromOrganiser = others
            .filter(
              (a) =>
                a.creator_id === currentAct.creator_id ||
                (currentAct.community_id && a.community_id === currentAct.community_id)
            )
            .slice(0, 6);
          const fromOrganiserIds = new Set(fromOrganiser.map((a) => a.id));
          const similar = others
            .filter(
              (a) =>
                !fromOrganiserIds.has(a.id) &&
                (a.hobby_id === currentAct.hobby_id ||
                  a.hobby?.category === currentAct.hobby?.category)
            )
            .slice(0, 6);
          setUpcomingRelated(fromOrganiser);
          setSimilarActivities(similar);
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [visible, currentAct?.id, currentAct?.creator_id, currentAct?.community_id, currentUserId]);

  // Check invite-only status
  useEffect(() => {
    if (
      !visible ||
      !currentAct ||
      currentAct.who_can_join !== 'invite_only' ||
      currentAct.creator_id === currentUserId
    ) {
      setInvitationStatus('missing');
      return;
    }
    let cancelled = false;
    setInvitationStatus('checking');
    PlanService.getActivityInvitationStatus(currentAct.id)
      .then((status) => {
        if (!cancelled) setInvitationStatus(status);
      })
      .catch(() => {
        if (!cancelled) setInvitationStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [visible, currentAct?.id, currentAct?.who_can_join, currentUserId, invitationCheckAttempt]);

  // Realtime subscription
  useEffect(() => {
    if (!visible || !targetId) return;
    const channel = supabase
      .channel(`activity_detail_${targetId}_${Date.now()}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'activity_participants', filter: `activity_id=eq.${targetId}` },
        () => loadFullDetails()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'activities', filter: `id=eq.${targetId}` },
        () => loadFullDetails()
      )
      .subscribe();

    const unsub = SyncService.subscribe('activities_changed', (payload) => {
      if (!payload?.activityId || payload.activityId === targetId) {
        loadFullDetails();
      }
    });

    return () => {
      supabase.removeChannel(channel);
      unsub();
    };
  }, [visible, targetId, loadFullDetails]);

  // Load inviteable friends when Invite modal opens
  useEffect(() => {
    if (!isInviteModalOpen || !currentUserId || !currentAct) return;
    let cancelled = false;
    setIsLoadingFriends(true);
    ConnectionService.getAcceptedConnections(currentUserId)
      .then((conns) => {
        if (cancelled) return;
        const existing = new Set((currentAct.participants ?? []).map((p) => p.user_id));
        existing.add(currentAct.creator_id);
        setEligibleFriends(conns.filter((c) => !existing.has(c.id)));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoadingFriends(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isInviteModalOpen, currentUserId, currentAct]);

  // Real photos array (cover photo + message image attachments, zero fabricated photos)
  const realPhotos = useMemo(() => {
    const list: string[] = [];
    if (currentAct?.photo_url) list.push(currentAct.photo_url);
    for (const m of messages) {
      if (m.media_path && typeof m.media_path === 'string' && !list.includes(m.media_path)) {
        list.push(m.media_path);
      }
      if (Array.isArray(m.media_paths)) {
        for (const p of m.media_paths) {
          if (typeof p === 'string' && p && !list.includes(p)) list.push(p);
        }
      }
    }
    return list;
  }, [currentAct?.photo_url, messages]);

  // Actions
  const handleShare = useCallback(async () => {
    if (!currentAct) return;
    const sched = formatActivityDetailSchedule(currentAct.scheduled_at, currentAct.end_at);
    try {
      await Share.share({
        title: currentAct.title,
        message: `${currentAct.title}\n${sched.dateLabel} · ${sched.timeRangeLabel}\n${currentAct.location_name || ''}\n\nJoin on FORAY`,
      });
    } catch {}
  }, [currentAct]);

  const handleToggleSave = useCallback(async () => {
    if (!currentAct || !currentUserId || isSaving) return;
    setIsSaving(true);
    try {
      const next = await SavedService.toggleSave(currentUserId, {
        id: currentAct.id,
        targetId: currentAct.id,
        type: 'activity',
        title: currentAct.title,
        subtitle: currentAct.hobby?.name || null,
        imageUrl: currentAct.photo_url || null,
        dateText: currentAct.scheduled_at,
        locationText: currentAct.location_name,
      });
      setIsSaved(next);
    } finally {
      setIsSaving(false);
    }
  }, [currentAct, currentUserId, isSaving]);

  const handleRequestToJoin = useCallback(async () => {
    if (!currentAct || isActionLoading) return;
    try {
      setIsActionLoading(true);
      const res = await ActivityService.requestToJoin(currentAct.id);
      await loadFullDetails();
      onRefresh?.();
      if (res?.status === 'accepted' || res?.status === 'joined') {
        AppDialog.success('You’re Going', 'You have joined this activity.');
      } else if (res?.status === 'waitlisted') {
        AppDialog.info('Added to Waitlist', 'You have been placed on the waitlist.');
      } else {
        AppDialog.success('Request Sent', 'Your request has been sent to the organiser.');
      }
    } catch (err: any) {
      AppDialog.error('Unable to Join', err?.message || 'Please try again.');
    } finally {
      setIsActionLoading(false);
    }
  }, [currentAct, isActionLoading, loadFullDetails, onRefresh]);

  const handleCancelRequest = useCallback(async () => {
    if (!currentAct || isActionLoading) return;
    const confirmed = await AppDialog.confirm({
      title: 'Withdraw Request',
      message: 'Are you sure you want to withdraw your join request?',
      confirmText: 'Withdraw',
      cancelText: 'Keep',
      isDestructive: true,
    });
    if (!confirmed) return;
    try {
      setIsActionLoading(true);
      await ActivityService.cancelJoinRequest(currentAct.id);
      await loadFullDetails();
      onRefresh?.();
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Could not withdraw request.');
    } finally {
      setIsActionLoading(false);
    }
  }, [currentAct, isActionLoading, loadFullDetails, onRefresh]);

  const handleLeaveSession = useCallback(async () => {
    if (!currentAct || isActionLoading) return;
    const isWaitlistedApp = userApplication?.status === 'waitlisted';
    const confirmed = await AppDialog.confirm({
      title: isWaitlistedApp ? 'Leave Waitlist' : 'Cancel Attendance',
      message: isWaitlistedApp
        ? 'Remove yourself from the waitlist for this activity?'
        : 'Leave this activity? You will lose access to the group discussion.',
      confirmText: isWaitlistedApp ? 'Leave Waitlist' : 'Leave Activity',
      cancelText: 'Stay',
      isDestructive: true,
    });
    if (!confirmed) return;
    try {
      setIsActionLoading(true);
      if (isWaitlistedApp && userApplication) {
        await ProfessionalService.updateApplicationStatus(userApplication.id, 'withdrawn');
      } else {
        await ActivityService.leaveActivity(currentAct.id);
      }
      await onLeave?.(currentAct);
      await loadFullDetails();
      onRefresh?.();
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Could not leave activity.');
    } finally {
      setIsActionLoading(false);
    }
  }, [currentAct, isActionLoading, userApplication, onLeave, loadFullDetails, onRefresh]);

  const handleAcceptInvite = useCallback(async () => {
    if (!currentAct || isActionLoading) return;
    try {
      setIsActionLoading(true);
      await PlanService.acceptPlanInvitation(currentAct.id);
      setInvitationStatus('accepted');
      await loadFullDetails();
      onRefresh?.();
      AppDialog.success('Joined', 'You accepted the invitation.');
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Could not accept invitation.');
    } finally {
      setIsActionLoading(false);
    }
  }, [currentAct, isActionLoading, loadFullDetails, onRefresh]);

  const handleDeclineInvite = useCallback(async () => {
    if (!currentAct || isActionLoading) return;
    try {
      setIsActionLoading(true);
      await PlanService.declinePlanInvitation(currentAct.id);
      setInvitationStatus('declined');
      await loadFullDetails();
      onClose();
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Could not decline invitation.');
    } finally {
      setIsActionLoading(false);
    }
  }, [currentAct, isActionLoading, loadFullDetails, onClose]);

  const handleSubmitReport = useCallback(
    async (reason: OrganizerReportReason, details: string) => {
      if (!currentAct) return;
      try {
        await ReputationService.reportOrganizer(
          currentAct.id,
          reason,
          details.trim() || `Reported activity: ${currentAct.title}`
        );
        AppDialog.success('Report Submitted', 'Thank you. Our safety team will review this report.');
      } catch (err: any) {
        // Fallback to user_reports if organizer RPC is restricted to past participants
        if (currentUserId && currentAct.creator_id) {
          const ok = await ConnectionService.reportUser(
            currentUserId,
            currentAct.creator_id,
            reason,
            `Activity ${currentAct.id}: ${details}`
          );
          if (ok) {
            AppDialog.success('Report Submitted', 'Thank you. Your report has been recorded.');
            return;
          }
        }
        AppDialog.error('Unable to Submit', err?.message || 'Please try again later.');
      }
    },
    [currentAct, currentUserId]
  );

  // Host actions
  const handleSaveEdit = useCallback(
    async (updates: {
      title: string;
      description: string;
      location_name: string;
      instructions: string;
    }) => {
      if (!currentAct) return;
      const venueChanged =
        updates.location_name.trim().length > 0 &&
        updates.location_name.trim() !== (currentAct.location_name || '').trim();
      try {
        setIsActionLoading(true);
        await ActivityService.updateActivity(currentAct.id, updates);
        if (venueChanged && currentUserId) {
          await ActivityService.sendActivityMessage(
            currentAct.id,
            currentUserId,
            `Venue updated to "${updates.location_name.trim()}". Please reconfirm attendance within 12 hours or let the host know if you cannot attend.`
          ).catch(() => {});
        }
        await loadFullDetails();
        onRefresh?.();
        AppDialog.success(
          'Updated',
          venueChanged
            ? 'Venue updated. Participants have been notified to reconfirm within 12 hours.'
            : 'Activity details saved.'
        );
      } catch (err: any) {
        AppDialog.error('Update Failed', err?.message || 'Could not save changes.');
      } finally {
        setIsActionLoading(false);
      }
    },
    [currentAct, currentUserId, loadFullDetails, onRefresh]
  );

  const handleUploadPhoto = useCallback(async () => {
    if (!currentAct) return;
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        AppDialog.warning('Permission Needed', 'Please allow photo library access to upload an image.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [16, 10],
        quality: 0.8,
      });
      if (res.canceled || !res.assets?.[0]?.uri) return;
      setIsActionLoading(true);
      const uploadRes = await ActivityService.uploadActivityPhoto(currentAct.id, res.assets[0].uri);
      if (!uploadRes.success) throw new Error(uploadRes.error || 'Upload failed.');
      await loadFullDetails();
      onRefresh?.();
      AppDialog.success('Photo Updated', 'Activity cover photo updated.');
    } catch (err: any) {
      AppDialog.error('Upload Error', err?.message || 'Failed to upload photo.');
    } finally {
      setIsActionLoading(false);
    }
  }, [currentAct, loadFullDetails, onRefresh]);

  const handlePostAnnouncement = useCallback(
    async (message: string) => {
      if (!currentAct || !currentUserId) return;
      try {
        setIsActionLoading(true);
        await ActivityService.sendActivityMessage(currentAct.id, currentUserId, message);
        const msgs = await ActivityService.getActivityMessages(currentAct.id);
        setMessages(msgs || []);
        AppDialog.success('Update Published', 'Your update was posted to the activity discussion.');
      } catch (err: any) {
        AppDialog.error('Error', err?.message || 'Could not post update.');
      } finally {
        setIsActionLoading(false);
      }
    },
    [currentAct, currentUserId]
  );

  const handleCompleteActivity = useCallback(async () => {
    if (!currentAct) return;
    const confirmed = await AppDialog.confirm({
      title: 'Complete Activity',
      message: 'Mark this activity as completed? Registration will close.',
      confirmText: 'Mark Completed',
      cancelText: 'Cancel',
    });
    if (!confirmed) return;
    try {
      setIsActionLoading(true);
      await ActivityService.completeActivity(currentAct.id);
      await loadFullDetails();
      onRefresh?.();
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Could not complete activity.');
    } finally {
      setIsActionLoading(false);
    }
  }, [currentAct, loadFullDetails, onRefresh]);

  const handleCancelActivity = useCallback(async () => {
    if (!currentAct) return;
    const confirmed = await AppDialog.confirm({
      title: 'Cancel Activity',
      message: 'Cancel this activity? Confirmed attendees will be notified and registration will stop.',
      confirmText: 'Cancel Activity',
      cancelText: 'Keep Activity',
      isDestructive: true,
    });
    if (!confirmed) return;
    try {
      setIsActionLoading(true);
      const ok = await ActivityService.cancelActivity(currentAct.id);
      if (!ok) throw new Error('Could not cancel activity.');
      await loadFullDetails();
      onRefresh?.();
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Failed to cancel activity.');
    } finally {
      setIsActionLoading(false);
    }
  }, [currentAct, loadFullDetails, onRefresh]);

  const handleAcceptRequest = useCallback(
    async (participantUserId: string) => {
      if (!currentAct) return;
      try {
        setIsActionLoading(true);
        await ActivityService.reviewJoinRequest(currentAct.id, participantUserId, 'accept');
        await loadFullDetails();
        onRefresh?.();
      } catch (err: any) {
        AppDialog.error('Error', err?.message || 'Could not approve request.');
      } finally {
        setIsActionLoading(false);
      }
    },
    [currentAct, loadFullDetails, onRefresh]
  );

  const handleDeclineRequest = useCallback(
    async (participantUserId: string) => {
      if (!currentAct) return;
      try {
        setIsActionLoading(true);
        await ActivityService.reviewJoinRequest(currentAct.id, participantUserId, 'decline');
        await loadFullDetails();
        onRefresh?.();
      } catch (err: any) {
        AppDialog.error('Error', err?.message || 'Could not decline request.');
      } finally {
        setIsActionLoading(false);
      }
    },
    [currentAct, loadFullDetails, onRefresh]
  );

  const handleRemoveParticipant = useCallback(
    async (participantUserId: string, name: string) => {
      if (!currentAct) return;
      const confirmed = await AppDialog.confirm({
        title: 'Remove Participant',
        message: `Remove ${name} from this activity?`,
        confirmText: 'Remove',
        cancelText: 'Cancel',
        isDestructive: true,
      });
      if (!confirmed) return;
      try {
        setIsActionLoading(true);
        await ActivityService.removeParticipant(currentAct.id, participantUserId);
        await loadFullDetails();
        onRefresh?.();
      } catch (err: any) {
        AppDialog.error('Error', err?.message || 'Could not remove participant.');
      } finally {
        setIsActionLoading(false);
      }
    },
    [currentAct, loadFullDetails, onRefresh]
  );

  const handleReviewApplication = useCallback(
    async (applicationId: string, status: 'accepted' | 'rejected' | 'waitlisted') => {
      if (!currentAct) return;
      try {
        setIsActionLoading(true);
        await ProfessionalService.updateApplicationStatus(applicationId, status);
        await loadFullDetails();
        onRefresh?.();
      } catch (err: any) {
        AppDialog.error('Error', err?.message || 'Could not update application.');
      } finally {
        setIsActionLoading(false);
      }
    },
    [currentAct, loadFullDetails, onRefresh]
  );

  const handleInviteFriend = useCallback(
    async (friend: ProfileRow) => {
      if (!currentAct || !currentUserId) return;
      try {
        setIsInvitingId(friend.id);
        await PlanService.inviteToPlan({
          activityId: currentAct.id,
          activityTitle: currentAct.title,
          hobbyName: currentAct.hobby?.name || 'Activity',
          scheduledAt: currentAct.scheduled_at,
          locationName: currentAct.location_name,
          inviterId: currentUserId,
          inviterName: currentAct.creator?.first_name || 'Host',
          invitee: friend,
        });
        setInvitedUserIds((prev) => new Set(prev).add(friend.id));
      } catch (err: any) {
        AppDialog.error('Error', err?.message || 'Could not send invite.');
      } finally {
        setIsInvitingId(null);
      }
    },
    [currentAct, currentUserId]
  );

  const openChatSafe = useMemo(() => {
    if (!currentAct || !isGoing) return undefined;
    return () => {
      if (onOpenChat) {
        onOpenChat(currentAct);
      } else {
        onClose();
        navigation.navigate('Chat', {
          isActivityChat: true,
          activityId: currentAct.id,
          activityTitle: currentAct.title,
        });
      }
    };
  }, [currentAct, isGoing, onOpenChat, onClose, navigation]);

  if (isInitialLoading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={F.textPrimary} />
        <Text style={styles.statusText}>Loading activity...</Text>
      </SafeAreaView>
    );
  }

  if (loadError || !currentAct) {
    return (
      <SafeAreaView style={styles.center}>
        <Ionicons name="alert-circle-outline" size={38} color={F.textSecondary} />
        <Text style={styles.errorTitle}>Activity unavailable</Text>
        <Text style={styles.errorSub}>
          {loadError || 'This activity could not be loaded.'}
        </Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <TouchableOpacity style={styles.retryBtn} onPress={loadFullDetails}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.backFallbackBtn} onPress={onClose}>
            <Text style={styles.backFallbackText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: F.bg }}>
      {isHost && showParticipantMgmt ? (
        <ActivityParticipantManagement
          activity={currentAct}
          currentUserId={currentUserId}
          applications={hostApplications}
          isActionLoading={isActionLoading}
          onBack={() => setShowParticipantMgmt(false)}
          onAcceptRequest={handleAcceptRequest}
          onDeclineRequest={handleDeclineRequest}
          onRemoveParticipant={handleRemoveParticipant}
          onReviewApplication={handleReviewApplication}
          onOpenProfile={(uid) => {
            onClose();
            navigation.navigate('PersonProfile', { userId: uid });
          }}
          onOpenAttendance={() => {
            onClose();
            navigation.navigate('AttendanceManagement', {
              activityId: currentAct.id,
              activityTitle: currentAct.title,
            });
          }}
          onOpenFullApplications={() => {
            onClose();
            navigation.navigate('ManageEventApplications', {
              activityId: currentAct.id,
              activityTitle: currentAct.title,
            });
          }}
        />
      ) : isHost ? (
        <HostActivityDetail
          activity={currentAct}
          community={community}
          photos={realPhotos}
          applications={hostApplications}
          isActionLoading={isActionLoading}
          onBack={onClose}
          onShare={handleShare}
          onOpenParticipants={() => setShowParticipantMgmt(true)}
          onOpenInvite={() => setIsInviteModalOpen(true)}
          onOpenChat={openChatSafe}
          onOpenCommunity={(cid) => {
            onClose();
            navigation.navigate('CommunityDetail', { communityId: cid });
          }}
          onOpenApplications={() => {
            onClose();
            navigation.navigate('ManageEventApplications', {
              activityId: currentAct.id,
              activityTitle: currentAct.title,
            });
          }}
          onOpenAttendance={() => {
            onClose();
            navigation.navigate('AttendanceManagement', {
              activityId: currentAct.id,
              activityTitle: currentAct.title,
            });
          }}
          onSaveEdit={handleSaveEdit}
          onUploadPhoto={handleUploadPhoto}
          onSetLimit={async (limit) => {
            setIsActionLoading(true);
            try {
              await ActivityService.setParticipantLimit(currentAct.id, limit);
              await loadFullDetails();
              onRefresh?.();
            } finally {
              setIsActionLoading(false);
            }
          }}
          onToggleRequestsClosed={async () => {
            setIsActionLoading(true);
            try {
              await ActivityService.setRequestsClosed(
                currentAct.id,
                !currentAct.requests_closed
              );
              await loadFullDetails();
              onRefresh?.();
            } finally {
              setIsActionLoading(false);
            }
          }}
          onPostAnnouncement={handlePostAnnouncement}
          onCompleteActivity={handleCompleteActivity}
          onCancelActivity={handleCancelActivity}
        />
      ) : (
        <AttendeeActivityDetail
          activity={currentAct}
          currentUserId={currentUserId}
          community={community}
          photos={realPhotos}
          messages={messages}
          isMessagesLoading={isMessagesLoading}
          upcomingFromHostOrCommunity={upcomingRelated}
          similarActivities={similarActivities}
          attachedBookingPrice={attachedBookingPrice}
          userApplication={userApplication}
          invitationStatus={invitationStatus}
          isSaved={isSaved}
          isSaving={isSaving}
          isActionLoading={isActionLoading}
          onBack={onClose}
          onShare={handleShare}
          onToggleSave={handleToggleSave}
          onRequestToJoin={handleRequestToJoin}
          onCancelRequest={handleCancelRequest}
          onLeaveSession={handleLeaveSession}
          onAcceptInvite={handleAcceptInvite}
          onDeclineInvite={handleDeclineInvite}
          onRetryInviteCheck={() => setInvitationCheckAttempt((n) => n + 1)}
          onApplyToEvent={() => {
            onClose();
            navigation.navigate('ApplyToEvent', { activityId: currentAct.id });
          }}
          onOpenChat={openChatSafe}
          onOpenHostProfile={() => {
            onClose();
            navigation.navigate('PersonProfile', { userId: currentAct.creator_id });
          }}
          onOpenParticipantProfile={(uid) => {
            onClose();
            navigation.navigate('PersonProfile', { userId: uid });
          }}
          onOpenCommunity={(cid) => {
            onClose();
            navigation.navigate('CommunityDetail', { communityId: cid });
          }}
          onSelectRelatedActivity={(rel) => {
            setCurrentAct(rel);
            setActiveActivityId(rel.id);
          }}
          onSelectInterest={(hid, hname) => {
            onClose();
            navigation.navigate('DiscoverTab', {
              filterHobbyId: hid,
              filterHobbyName: hname,
            });
          }}
          onSubmitReport={handleSubmitReport}
        />
      )}

      {/* Host Invite Connections Modal */}
      <Modal
        visible={isInviteModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsInviteModalOpen(false)}
      >
        <View style={styles.inviteOverlay}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setIsInviteModalOpen(false)}
          />
          <View style={[styles.inviteSheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
            <View style={styles.inviteHandle} />
            <Text style={styles.inviteTitle}>Invite Connections</Text>
            {isLoadingFriends ? (
              <ActivityIndicator size="small" color={F.textSecondary} style={{ marginVertical: 20 }} />
            ) : eligibleFriends.length === 0 ? (
              <Text style={styles.emptyFriendsText}>No connections available to invite.</Text>
            ) : (
              <FlatList
                data={eligibleFriends}
                keyExtractor={(f) => f.id}
                style={{ maxHeight: 340 }}
                renderItem={({ item }) => {
                  const sent = invitedUserIds.has(item.id);
                  const busy = isInvitingId === item.id;
                  return (
                    <View style={styles.friendRow}>
                      <Avatar
                        source={
                          item.avatar_url
                            ? { uri: item.avatar_url }
                            : { uri: getAvatarImageUrl(item.first_name || 'F') }
                        }
                        name={item.first_name || 'Member'}
                        size={38}
                      />
                      <Text style={styles.friendName}>{item.first_name || 'Member'}</Text>
                      <TouchableOpacity
                        style={[styles.inviteBtn, sent && styles.inviteBtnSent]}
                        disabled={sent || busy}
                        onPress={() => handleInviteFriend(item)}
                      >
                        <Text style={[styles.inviteBtnText, sent && styles.inviteBtnTextSent]}>
                          {busy ? '...' : sent ? 'Invited' : 'Invite'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: F.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  statusText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: F.textSecondary,
    marginTop: 6,
  },
  errorTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: F.textPrimary,
    marginTop: 6,
  },
  errorSub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: F.textSecondary,
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: F.ctaBg,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  retryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: F.ctaText,
  },
  backFallbackBtn: {
    backgroundColor: F.surface,
    borderWidth: 1,
    borderColor: F.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  backFallbackText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: F.textPrimary,
  },
  inviteOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.68)',
  },
  inviteSheet: {
    backgroundColor: F.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderTopColor: F.border,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  inviteHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  inviteTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: F.textPrimary,
    marginBottom: 12,
  },
  emptyFriendsText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: F.textSecondary,
    paddingVertical: 20,
    textAlign: 'center',
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: F.border,
  },
  friendName: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: F.textPrimary,
  },
  inviteBtn: {
    backgroundColor: F.ctaBg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  inviteBtnSent: {
    backgroundColor: F.surfaceElevated,
    borderWidth: 1,
    borderColor: F.border,
  },
  inviteBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: F.ctaText,
  },
  inviteBtnTextSent: {
    color: F.textSecondary,
  },
});
