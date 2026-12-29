// src/screens/communities/CommunityDetailScreen.tsx
// FORAY — Logo-First Minimal Community Detail Screen
// Monochromatic editorial experience with full role awareness (Visitor, Pending, Invited,
// Member, Moderator, Admin, Owner), 4-section navigation (Feed | Activities | Members | About),
// privacy/visibility enforcement, and real service integration.

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Share,
  Alert,
  TextInput,
  RefreshControl,
  Modal,
} from 'react-native';
import { useRoute, useNavigation, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { AppStackParamList } from '../../types/navigation';
import type {
  CommunityWithDetails,
  CommunityMemberWithProfile,
  CommunityJoinRequestWithProfile,
  CommunityDiscussionWithAuthor,
  CommunityPlaceWithVenue,
  DiscussionType,
} from '../../types/community';
import type { ActivityWithDetails } from '../../types/database';

import { CommunityService } from '../../services/community.service';
import { ActivityService } from '../../services/activity.service';
import { CommunityDiscussionService } from '../../services/community-discussion.service';
import { CommunityChatService } from '../../services/community-chat.service';
import { SyncService } from '../../services/sync.service';
import { useAuth } from '../../hooks/useAuth';
import { FontFamily } from '../../theme';
import { AppDialog } from '../../components/ui';

import { CommunityControlCentreModal, type ControlCenterTab } from './CommunityControlCentreModal';
import { ModeratorWorkspaceModal, type ModWorkspaceTab } from './components/ModeratorWorkspaceModal';
import { CreateCommunityActivityModal } from './components/CreateCommunityActivityModal';
import { CreateDiscussionModal } from './components/CreateDiscussionModal';
import { MemberActionModal } from './components/MemberActionModal';
import { DiscussionCard } from './components/DiscussionCard';

export type CommunityTabType = 'feed' | 'activities' | 'members' | 'about';

type CommunityDetailRouteProp = RouteProp<AppStackParamList, 'CommunityDetail'>;
type CommunityDetailNavProp = NativeStackNavigationProp<AppStackParamList>;

const DISCUSSION_FILTERS: { key: DiscussionType | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'announcement', label: 'Announcements' },
  { key: 'post', label: 'Posts' },
  { key: 'question', label: 'Questions' },
  { key: 'poll', label: 'Polls' },
  { key: 'recommendation', label: 'Recs' },
];

function getCommunityIcon(name: string, hobbyName?: string): keyof typeof Ionicons.glyphMap {
  const txt = `${name} ${hobbyName || ''}`.toLowerCase();
  if (txt.includes('run') || txt.includes('jog') || txt.includes('marathon')) return 'walk-outline';
  if (txt.includes('cycl') || txt.includes('bike')) return 'bicycle-outline';
  if (txt.includes('badminton') || txt.includes('tennis')) return 'tennisball-outline';
  if (txt.includes('football') || txt.includes('soccer')) return 'football-outline';
  if (txt.includes('basketball')) return 'basketball-outline';
  if (txt.includes('coffee') || txt.includes('cafe')) return 'cafe-outline';
  if (txt.includes('music') || txt.includes('jam')) return 'musical-notes-outline';
  if (txt.includes('photo') || txt.includes('camera')) return 'camera-outline';
  if (txt.includes('book') || txt.includes('read')) return 'book-outline';
  if (txt.includes('art') || txt.includes('paint') || txt.includes('craft')) return 'color-palette-outline';
  if (txt.includes('tech') || txt.includes('code')) return 'code-slash-outline';
  if (txt.includes('hike') || txt.includes('trek') || txt.includes('climb')) return 'compass-outline';
  return 'people-outline';
}

function getLogoUrl(comm: CommunityWithDetails | null): string | null {
  if (!comm) return null;
  const raw = comm.avatar_url || (comm as any).logo_url;
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function formatCategoryLabel(category?: string | null): string {
  if (!category) return 'Community';
  const map: Record<string, string> = {
    hobbies_interests: 'Hobbies & Interests',
    sports_fitness: 'Sports & Fitness',
    social_lifestyle: 'Social & Lifestyle',
    learning_education: 'Learning',
    travel_exploration: 'Travel & Outdoors',
    college_university: 'College',
    organisations_clubs: 'Clubs & Orgs',
    professional_career: 'Professional',
    custom: 'Community',
  };
  return map[category] || category.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatScheduleLine(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 'Upcoming';
  return `${d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })} · ${d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })}`;
}

export function CommunityDetailScreen() {
  const route = useRoute<CommunityDetailRouteProp>();
  const navigation = useNavigation<CommunityDetailNavProp>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { communityId, initialTab } = route.params;

  const normalizedInitialTab = useMemo<CommunityTabType>(() => {
    const raw = (initialTab || '').toLowerCase();
    if (raw === 'events' || raw === 'activities') return 'activities';
    if (raw === 'members') return 'members';
    if (raw === 'about' || raw === 'memories' || raw === 'photos') return 'about';
    return 'feed';
  }, [initialTab]);

  const [activeTab, setActiveTab] = useState<CommunityTabType>(normalizedInitialTab);
  const [community, setCommunity] = useState<CommunityWithDetails | null>(null);
  const [discussions, setDiscussions] = useState<CommunityDiscussionWithAuthor[]>([]);
  const [activities, setActivities] = useState<ActivityWithDetails[]>([]);
  const [members, setMembers] = useState<CommunityMemberWithProfile[]>([]);
  const [pendingRequests, setPendingRequests] = useState<CommunityJoinRequestWithProfile[]>([]);
  const [places, setPlaces] = useState<CommunityPlaceWithVenue[]>([]);
  const [memories, setMemories] = useState<any[]>([]);
  const [chatUnreadHintCount, setChatUnreadHintCount] = useState<number>(0);
  const [pendingInviteId, setPendingInviteId] = useState<string | null>(null);

  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [selectedDiscussionFilter, setSelectedDiscussionFilter] = useState<DiscussionType | 'all'>('all');
  const [memberSearchQuery, setMemberSearchQuery] = useState('');
  const [activityFilter, setActivityFilter] = useState<'upcoming' | 'past' | 'my_rsvps' | 'pending'>('upcoming');
  const [selectedMemoryPreview, setSelectedMemoryPreview] = useState<any | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Modals
  const [isControlCentreVisible, setIsControlCentreVisible] = useState(false);
  const [controlCentreTab, setControlCentreTab] = useState<ControlCenterTab>('members');
  const [isModWorkspaceVisible, setIsModWorkspaceVisible] = useState(false);
  const [modWorkspaceTab, setModWorkspaceTab] = useState<ModWorkspaceTab>('reports');
  const [isCreateActivityVisible, setIsCreateActivityVisible] = useState(false);
  const [isCreateDiscussionVisible, setIsCreateDiscussionVisible] = useState(false);
  const [selectedMemberForAction, setSelectedMemberForAction] = useState<CommunityMemberWithProfile | null>(null);
  const [isNotificationsMuted, setIsNotificationsMuted] = useState(false);
  const [pendingReportsCount, setPendingReportsCount] = useState<number>(0);

  // Application screening & Report modals
  const [isApplicationModalVisible, setIsApplicationModalVisible] = useState(false);
  const [applicationNote, setApplicationNote] = useState('');
  const [isReportModalVisible, setIsReportModalVisible] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ type: 'community' | 'discussion'; id: string; label: string } | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  // Roles & Permissions
  const isOwner = useMemo(() => {
    if (!community || !user) return false;
    return community.owner_id === user.id || community.user_role === 'owner';
  }, [community, user]);

  const isAdmin = useMemo(() => {
    if (!community || !user) return false;
    return community.user_role === 'admin';
  }, [community, user]);

  const isModerator = useMemo(() => {
    if (!community || !user) return false;
    return community.user_role === 'moderator';
  }, [community, user]);

  const isOwnerOrAdmin = isOwner || isAdmin;
  const isLeaderRole = isOwner || isAdmin || isModerator;

  const isJoined = useMemo(() => {
    if (!community) return false;
    return community.user_membership_status === 'joined' || isLeaderRole;
  }, [community, isLeaderRole]);

  const isRequested = useMemo(() => {
    if (!community || isJoined) return false;
    return community.user_membership_status === 'requested';
  }, [community, isJoined]);

  const isInvited = useMemo(() => {
    if (!community || isJoined) return false;
    return community.user_membership_status === 'invited';
  }, [community, isJoined]);

  const isRejected = useMemo(() => {
    if (!community || isJoined || isRequested || isInvited) return false;
    return community.user_membership_status === 'rejected';
  }, [community, isJoined, isRequested, isInvited]);

  const isNonMember = !isJoined && !isRequested;

  const canViewReports = useMemo(() => {
    if (!community || !isJoined) return false;
    if (isOwnerOrAdmin) return true;
    return isModerator && CommunityService.checkModeratorPermission(community, 'moderator', 'view_reports');
  }, [community, isJoined, isOwnerOrAdmin, isModerator]);

  const canModerateContent = useMemo(() => {
    if (!community || !isJoined) return false;
    if (isOwnerOrAdmin) return true;
    return isModerator && CommunityService.checkModeratorPermission(community, 'moderator', 'moderate_content');
  }, [community, isJoined, isOwnerOrAdmin, isModerator]);

  const canCreateContent = useMemo(() => {
    if (!community || !isJoined) return false;
    if (isOwnerOrAdmin) return true;
    if (isModerator) {
      return (
        CommunityService.checkModeratorPermission(community, 'moderator', 'manage_discussions') ||
        CommunityService.checkModeratorPermission(community, 'moderator', 'moderate_content') ||
        CommunityService.checkModeratorPermission(community, 'moderator', 'publish_announcements')
      );
    }
    return true;
  }, [community, isJoined, isOwnerOrAdmin, isModerator]);

  const canOrganizeActivities = useMemo(() => {
    if (!community || !isJoined) return false;
    if (isOwnerOrAdmin) return true;
    if (isModerator) {
      return CommunityService.checkModeratorPermission(community, 'moderator', 'organize_activities');
    }
    return false;
  }, [community, isJoined, isOwnerOrAdmin, isModerator]);

  const canHostActivity = useMemo(() => {
    if (!community || !isJoined) return false;
    if (canOrganizeActivities) return true;
    return community.activity_creation_permission === 'all_members';
  }, [community, isJoined, canOrganizeActivities]);

  const canReviewApplications = useMemo(() => {
    if (!community || !isJoined) return false;
    if (isOwnerOrAdmin) return true;
    if (isModerator) {
      return CommunityService.checkModeratorPermission(community, 'moderator', 'review_applications');
    }
    return false;
  }, [community, isJoined, isOwnerOrAdmin, isModerator]);

  const hasAnyModeratorTool = useMemo(() => {
    if (!community || !isModerator) return false;
    return (
      CommunityService.checkModeratorPermission(community, 'moderator', 'view_reports') ||
      CommunityService.checkModeratorPermission(community, 'moderator', 'moderate_content') ||
      CommunityService.checkModeratorPermission(community, 'moderator', 'review_applications') ||
      CommunityService.checkModeratorPermission(community, 'moderator', 'organize_activities')
    );
  }, [community, isModerator]);

  // Open management modals on deep link ?initialTab=manage
  useEffect(() => {
    if (!community || (initialTab || '').toLowerCase() !== 'manage') return;
    if (isOwnerOrAdmin) {
      setIsControlCentreVisible(true);
    } else if (hasAnyModeratorTool) {
      setIsModWorkspaceVisible(true);
    }
  }, [initialTab, community, isOwnerOrAdmin, hasAnyModeratorTool]);

  // Open Chat directly if explicitly routed with initialTab=chat
  useEffect(() => {
    if (!community || !isJoined) return;
    const raw = (initialTab || '').toLowerCase();
    if (raw === 'chat' || raw === 'groupchat') {
      navigation.navigate('CommunityChat', { communityId: community.id, communityName: community.name });
    }
  }, [initialTab, community, isJoined, navigation]);

  const loadCommunityData = useCallback(
    async (silent = false) => {
      if (!silent) {
        setIsLoading(true);
        setLoadError(null);
      }

      try {
        const commData = await CommunityService.getCommunityById(communityId, user?.id);
        setCommunity(commData || null);

        if (!commData) {
          setDiscussions([]);
          setActivities([]);
          setMembers([]);
          setPendingRequests([]);
          setPlaces([]);
          setMemories([]);
          return;
        }

        const commIsOwnerOrAdmin =
          commData.owner_id === user?.id ||
          commData.user_role === 'owner' ||
          commData.user_role === 'admin';
        const commIsModerator = commData.user_role === 'moderator';
        const commCanReview =
          commIsOwnerOrAdmin ||
          (commIsModerator &&
            CommunityService.checkModeratorPermission(commData, 'moderator', 'review_applications'));
        const commIncludePendingActivities =
          commIsOwnerOrAdmin ||
          (commIsModerator &&
            CommunityService.checkModeratorPermission(commData, 'moderator', 'organize_activities'));
        const commCanViewReports =
          commIsOwnerOrAdmin ||
          (commIsModerator &&
            CommunityService.checkModeratorPermission(commData, 'moderator', 'view_reports'));
        const commIsMember = commData.user_membership_status === 'joined' || commIsOwnerOrAdmin || commIsModerator;

        const [
          discussionsData,
          activitiesData,
          membersData,
          requestsData,
          placesData,
          memoriesData,
          chatMsgs,
          invitesData,
          reportsData,
        ] = await Promise.all([
          CommunityDiscussionService.getDiscussions(communityId, selectedDiscussionFilter, user?.id),
          ActivityService.getCommunityActivities(communityId, user?.id, commIncludePendingActivities),
          CommunityService.getCommunityMembers(communityId),
          commCanReview ? CommunityService.getPendingJoinRequests(communityId) : Promise.resolve([]),
          CommunityService.getCommunityPlaces(communityId),
          CommunityService.getCommunityMemories(communityId),
          commIsMember ? CommunityChatService.getMessages(communityId, 10) : Promise.resolve([]),
          !commIsMember && user?.id && commData.user_membership_status === 'invited'
            ? CommunityService.getUserInvites(user.id)
            : Promise.resolve([]),
          commCanViewReports ? CommunityService.getCommunityReports(communityId) : Promise.resolve([]),
        ]);

        setDiscussions(discussionsData || []);
        setActivities(activitiesData || []);
        setMembers(membersData || []);
        setPendingRequests(requestsData || []);
        setPlaces(placesData || []);
        setMemories(memoriesData || []);
        setChatUnreadHintCount(chatMsgs?.length || 0);
        setPendingReportsCount(
          (reportsData || []).filter((r: any) => !r.status || r.status === 'pending').length
        );

        const matchedInvite = (invitesData || []).find((inv) => inv.community_id === communityId);
        setPendingInviteId(matchedInvite?.id || null);
        setLoadError(null);
      } catch (err: any) {
        console.warn('[CommunityDetailScreen] loadCommunityData error:', err);
        if (!silent) {
          setLoadError(err?.message || 'Unable to reach FORAY servers. Please check your connection.');
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [communityId, user?.id, selectedDiscussionFilter]
  );

  useEffect(() => {
    loadCommunityData();
  }, [loadCommunityData]);

  useEffect(() => {
    const unsub = SyncService.subscribe('communities_changed', () => {
      loadCommunityData(true);
    });
    return unsub;
  }, [loadCommunityData]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadCommunityData(true);
  };

  // Visibility-aware Feed
  const visibleDiscussions = useMemo(() => {
    if (!community) return [];
    const vis = community.visibility_settings;
    return discussions.filter((d) => {
      if (!isJoined && !isLeaderRole) {
        if (d.type === 'announcement' && vis?.show_announcements === false) return false;
        if (d.type === 'recommendation' && vis?.allow_recommendations === false) return false;
      }
      return true;
    });
  }, [discussions, community, isJoined, isLeaderRole]);

  const availableDiscussionFilters = useMemo(() => {
    const vis = community?.visibility_settings;
    return DISCUSSION_FILTERS.filter((f) => {
      if (!isJoined && !isLeaderRole) {
        if (f.key === 'announcement' && vis?.show_announcements === false) return false;
        if (f.key === 'recommendation' && vis?.allow_recommendations === false) return false;
      }
      return true;
    });
  }, [community?.visibility_settings, isJoined, isLeaderRole]);

  // Activities counts & filtering (real participants + approval status)
  const pendingApprovalActivities = useMemo(
    () => activities.filter((a) => (a as any).approval_status === 'pending_approval'),
    [activities]
  );

  const filteredActivities = useMemo(() => {
    const now = Date.now();
    if (activityFilter === 'pending') {
      return pendingApprovalActivities;
    }

    const published = activities.filter(
      (a) => !(a as any).approval_status || (a as any).approval_status === 'published'
    );

    if (activityFilter === 'my_rsvps') {
      return published.filter(
        (act) =>
          (act as any).is_user_joined ||
          act.creator_id === user?.id ||
          act.participants?.some((p: any) => p.user_id === user?.id) ||
          (act as any).is_saved
      );
    }

    return published.filter((evt) => {
      const scheduledMs = new Date(evt.scheduled_at).getTime();
      return activityFilter === 'upcoming' ? scheduledMs >= now : scheduledMs < now;
    });
  }, [activities, pendingApprovalActivities, activityFilter, user?.id]);

  // Filtered Members
  const filteredMembers = useMemo(() => {
    if (!memberSearchQuery.trim()) return members;
    const q = memberSearchQuery.toLowerCase();
    return members.filter((m) => {
      const name = m.profile?.first_name?.toLowerCase() || '';
      const uname = m.profile?.username?.toLowerCase() || '';
      return name.includes(q) || uname.includes(q);
    });
  }, [members, memberSearchQuery]);

  // ─── Actions ──────────────────────────────────────────────────────────────

  const handleAcceptOrDeclineInvite = async (accept: boolean) => {
    if (!community || !user?.id || !pendingInviteId || isActionLoading) return;
    setIsActionLoading(true);
    try {
      const res = await CommunityService.respondToInvite(pendingInviteId, accept, community.id, user.id);
      if (res.success) {
        AppDialog.success(
          accept ? 'Invitation Accepted' : 'Invitation Declined',
          accept ? `Welcome to ${community.name}.` : 'The invitation was declined.'
        );
        await loadCommunityData(true);
      } else {
        AppDialog.error('Error', res.error || 'Could not process invitation.');
      }
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleJoinOrRequest = async (submittedNote?: string) => {
    if (!community || isActionLoading) return;
    if (!user?.id) {
      AppDialog.info('Sign In Required', 'Sign in to join communities and participate.');
      return;
    }

    const isFull =
      community.is_capacity_locked ||
      (community.member_limit !== null && community.member_count >= community.member_limit);
    if (isFull) {
      AppDialog.info('Community Full', 'This community has reached its member capacity.');
      return;
    }

    const isApprovalRequired =
      community.join_rule === 'request_to_join' ||
      community.membership_mode === 'request_to_join' ||
      community.visibility === 'private' ||
      community.visibility === 'invite_only';

    if (
      isApprovalRequired &&
      community.is_application_form_enabled &&
      submittedNote === undefined
    ) {
      setApplicationNote('');
      setIsApplicationModalVisible(true);
      return;
    }

    setIsActionLoading(true);
    try {
      if (isApprovalRequired) {
        const res = await CommunityService.requestToJoin(community.id, submittedNote);
        if (res.success) {
          setIsApplicationModalVisible(false);
          setCommunity((prev) => (prev ? { ...prev, user_membership_status: 'requested' } : null));
          AppDialog.success('Request Sent', 'Your join request has been sent to organizers for review.');
        } else {
          AppDialog.error('Request Failed', res.error || 'Could not submit join request.');
        }
      } else {
        const res = await CommunityService.joinCommunity(community.id);
        if (res.success) {
          AppDialog.success('Joined', `You are now a member of ${community.name}.`);
          await loadCommunityData(true);
        } else {
          AppDialog.error('Unable to Join', res.error || 'Could not join community.');
        }
      }
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Action failed.');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleCancelRequest = () => {
    if (!community || !user?.id || isActionLoading) return;
    Alert.alert(
      'Withdraw Request?',
      `Withdraw your request to join ${community.name}?`,
      [
        { text: 'Keep Waiting', style: 'cancel' },
        {
          text: 'Withdraw',
          style: 'destructive',
          onPress: async () => {
            setIsActionLoading(true);
            try {
              const res = await CommunityService.cancelJoinRequest(community.id, user.id);
              if (res.success) {
                setCommunity((prev) => (prev ? { ...prev, user_membership_status: null } : null));
                AppDialog.info('Withdrawn', 'Your join request has been withdrawn.');
              } else {
                AppDialog.error('Error', res.error || 'Could not cancel request.');
              }
            } finally {
              setIsActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleLeaveCommunity = () => {
    if (!community || isActionLoading) return;
    if (isOwner) {
      Alert.alert(
        'Owner Required',
        'Transfer community ownership in Manage Circle before leaving.'
      );
      return;
    }
    Alert.alert(
      `Leave ${community.name}?`,
      'You will lose member access to feeds, member posts, and chat.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            setIsActionLoading(true);
            try {
              const res = await CommunityService.leaveCommunity(community.id);
              if (res.success) {
                AppDialog.info('Left Community', `You left ${community.name}.`);
                await loadCommunityData(true);
              } else {
                AppDialog.error('Error', res.error || 'Failed to leave community.');
              }
            } finally {
              setIsActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleVotePoll = async (discussionId: string, optionId: string): Promise<boolean> => {
    if (!user?.id || !isJoined) {
      AppDialog.info('Join to Vote', 'Become a member to vote in community polls.');
      return false;
    }
    const res = await CommunityDiscussionService.votePoll(discussionId, optionId, user.id);
    if (res.success) {
      SyncService.emitCommunitiesChanged({ action: 'poll_vote', communityId });
      loadCommunityData(true);
      return true;
    }
    return false;
  };

  const handleReviewJoinRequest = async (requestId: string, action: 'accept' | 'reject') => {
    setIsActionLoading(true);
    try {
      const res = await CommunityService.reviewJoinRequest(requestId, action);
      if (res.success) {
        setPendingRequests((prev) => prev.filter((r) => r.id !== requestId));
        AppDialog.success(
          action === 'accept' ? 'Approved' : 'Declined',
          action === 'accept' ? 'Member added to the community.' : 'Request declined.'
        );
        loadCommunityData(true);
      } else {
        AppDialog.error('Error', res.error || 'Could not process request.');
      }
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleReviewActivity = async (activityId: string, decision: 'published' | 'rejected') => {
    setIsActionLoading(true);
    try {
      const ok = await ActivityService.reviewCommunityActivity(activityId, decision);
      if (ok) {
        AppDialog.success(
          decision === 'published' ? 'Activity Published' : 'Activity Rejected',
          decision === 'published' ? 'Activity is now visible to members.' : 'Submission rejected.'
        );
        loadCommunityData(true);
      } else {
        AppDialog.error('Error', 'Could not update activity status.');
      }
    } finally {
      setIsActionLoading(false);
    }
  };

  const openControlCentre = useCallback((tab: ControlCenterTab = 'members') => {
    setControlCentreTab(tab);
    setIsControlCentreVisible(true);
  }, []);

  const openModWorkspace = useCallback((tab: ModWorkspaceTab = 'reports') => {
    setModWorkspaceTab(tab);
    setIsModWorkspaceVisible(true);
  }, []);

  const handleShare = async () => {
    if (!community) return;
    try {
      await Share.share({
        title: community.name,
        message: `Check out ${community.name} on FORAY.\nhobbicircle://community/${community.id}`,
      });
    } catch {}
  };

  const handleShareDiscussion = async (disc: CommunityDiscussionWithAuthor) => {
    if (!community) return;
    try {
      await Share.share({
        title: disc.title,
        message: `${disc.title} — in ${community.name} on FORAY\nhobbicircle://community/${community.id}`,
      });
    } catch {}
  };

  const handleTogglePinDiscussion = async (disc: CommunityDiscussionWithAuthor) => {
    const ok = await CommunityDiscussionService.togglePinDiscussion(disc.id, !disc.is_pinned);
    if (ok) {
      loadCommunityData(true);
    } else {
      AppDialog.error('Error', 'Could not update pin status.');
    }
  };

  const handleDeleteDiscussion = (disc: CommunityDiscussionWithAuthor) => {
    Alert.alert('Delete Post?', `Remove "${disc.title}" from the community feed?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const ok = await CommunityDiscussionService.deleteDiscussion(disc.id);
          if (ok) {
            setDiscussions((prev) => prev.filter((item) => item.id !== disc.id));
            AppDialog.info('Removed', 'Discussion removed from the feed.');
          } else {
            AppDialog.error('Error', 'Could not remove discussion.');
          }
        },
      },
    ]);
  };

  const openReportDialog = (type: 'community' | 'discussion', id: string, label: string) => {
    if (!user?.id) {
      AppDialog.info('Sign In Required', 'Please sign in to submit a report.');
      return;
    }
    setReportTarget({ type, id, label });
    setReportReason('');
    setIsReportModalVisible(true);
  };

  const submitReport = async () => {
    if (!user?.id || !community || !reportTarget || !reportReason.trim()) return;
    setIsSubmittingReport(true);
    try {
      const ok = await CommunityDiscussionService.reportContent(
        user.id,
        community.id,
        reportTarget.type,
        reportTarget.id,
        reportReason.trim()
      );
      setIsReportModalVisible(false);
      if (ok) {
        AppDialog.success('Report Submitted', 'Moderators have been notified for review.');
      } else {
        AppDialog.error('Report Failed', 'Could not submit report right now.');
      }
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const handleMoreOptions = () => {
    if (!community) return;
    const actions: any[] = [];
    if (isJoined && !isOwner) {
      actions.push({
        text: 'Leave Community',
        style: 'destructive',
        onPress: handleLeaveCommunity,
      });
    }
    actions.push(
      {
        text: isNotificationsMuted ? 'Unmute Notifications' : 'Mute Notifications',
        onPress: () => setIsNotificationsMuted((v) => !v),
      },
      {
        text: 'Report Community',
        style: 'destructive',
        onPress: () => openReportDialog('community', community.id, community.name),
      },
      { text: 'Cancel', style: 'cancel' }
    );
    Alert.alert(community.name, undefined, actions);
  };

  // ─── Loading / Error / Unavailable States ──────────────────────────────────
  if (isLoading && !community) {
    return (
      <View style={[styles.centerState, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color="#FFFFFF" />
      </View>
    );
  }

  if (!community && loadError) {
    return (
      <View style={[styles.centerState, { paddingTop: insets.top }]}>
        <Ionicons name="cloud-offline-outline" size={38} color="#9CA3AF" />
        <Text style={styles.stateTitle}>Connection Problem</Text>
        <Text style={styles.stateSubtitle}>{loadError}</Text>
        <View style={styles.stateActionsRow}>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => loadCommunityData()}>
            <Text style={styles.primaryBtnText}>Retry</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.ghostBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.ghostBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (!community) {
    return (
      <View style={[styles.centerState, { paddingTop: insets.top }]}>
        <Ionicons name="people-outline" size={38} color="#71717A" />
        <Text style={styles.stateTitle}>Community Unavailable</Text>
        <Text style={styles.stateSubtitle}>
          This community may have been deleted, restricted to invited members, or moved.
        </Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.primaryBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const logoUrl = getLogoUrl(community);
  const categoryIcon = getCommunityIcon(community.name, community.hobby?.name);
  const locationLabel = community.city || community.location_name || null;
  const showMemberCount =
    community.visibility_settings?.show_member_count !== false || isLeaderRole;
  const isFull =
    community.is_capacity_locked ||
    (community.member_limit !== null && community.member_count >= community.member_limit);
  const statusLabel =
    community.visibility === 'private'
      ? 'Private'
      : community.visibility === 'invite_only'
        ? 'Invite Only'
        : 'Public';

  const canViewDirectory = isJoined || community.visibility === 'public';

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Compact Monochrome Top Navigation */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.iconCircle}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={20} color="#F9FAFB" />
        </TouchableOpacity>

        <View style={styles.topActionsRight}>
          {isOwnerOrAdmin && (
            <TouchableOpacity
              onPress={() => setIsControlCentreVisible(true)}
              style={styles.iconCircle}
              accessibilityLabel="Community Settings"
            >
              <Ionicons name="settings-outline" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          )}
          {!isOwnerOrAdmin && hasAnyModeratorTool && (
            <TouchableOpacity
              onPress={() => setIsModWorkspaceVisible(true)}
              style={styles.iconCircle}
              accessibilityLabel="Moderator Workspace"
            >
              <Ionicons name="shield-outline" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={handleShare}
            style={styles.iconCircle}
            accessibilityLabel="Share Community"
          >
            <Ionicons name="share-outline" size={18} color="#F9FAFB" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleMoreOptions}
            style={styles.iconCircle}
            accessibilityLabel="More Options"
          >
            <Ionicons name="ellipsis-horizontal" size={18} color="#F9FAFB" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: Math.max(40, insets.bottom + 24) }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor="#FFFFFF" />
        }
      >
        {/* Cover Banner + Logo-First Identity Header */}
        <View style={styles.identityHeader}>
          {community.cover_url ? (
            <Image
              source={{ uri: community.cover_url }}
              style={styles.coverBanner}
              resizeMode="cover"
            />
          ) : null}

          <View style={styles.identityTopRow}>
            <View style={styles.logoFrame}>
              {logoUrl ? (
                <Image source={{ uri: logoUrl }} style={styles.logoImage} resizeMode="cover" />
              ) : (
                <Ionicons name={categoryIcon} size={30} color="#E5E7EB" />
              )}
            </View>

            <View style={styles.identityTextCol}>
              <View style={styles.nameRow}>
                <Text style={styles.communityName} numberOfLines={2}>
                  {community.name}
                </Text>
                {community.is_verified && (
                  <Ionicons
                    name="checkmark-circle"
                    size={16}
                    color="#FFFFFF"
                    style={{ marginLeft: 5, marginTop: 2 }}
                  />
                )}
              </View>

              {community.handle ? (
                <Text style={styles.handleText}>@{community.handle}</Text>
              ) : null}

              <Text style={styles.metaLine} numberOfLines={2}>
                {[
                  community.hobby?.name || formatCategoryLabel(community.category),
                  locationLabel,
                  showMemberCount
                    ? `${community.member_count} ${community.member_count === 1 ? 'member' : 'members'}`
                    : null,
                  statusLabel,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          </View>

          {community.description ? (
            <TouchableOpacity
              onPress={() => setIsDescriptionExpanded((v) => !v)}
              activeOpacity={0.8}
              style={styles.descTouch}
            >
              <Text
                style={styles.descriptionText}
                numberOfLines={isDescriptionExpanded ? undefined : 2}
              >
                {community.description}
              </Text>
            </TouchableOpacity>
          ) : null}

          {/* Role-Aware Primary Actions */}
          <View style={styles.actionRow}>
            {isOwnerOrAdmin ? (
              <>
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => setIsControlCentreVisible(true)}
                  activeOpacity={0.85}
                >
                  <Ionicons name="settings-outline" size={15} color="#050505" />
                  <Text style={styles.primaryBtnText}>Manage</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.ghostBtn}
                  onPress={() =>
                    navigation.navigate('CommunityChat', {
                      communityId: community.id,
                      communityName: community.name,
                    })
                  }
                  activeOpacity={0.85}
                >
                  <Ionicons name="chatbubbles-outline" size={15} color="#E5E7EB" />
                  <Text style={styles.ghostBtnText}>Chat</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.ghostBtn}
                  onPress={() => setIsCreateActivityVisible(true)}
                  activeOpacity={0.85}
                >
                  <Ionicons name="add" size={16} color="#E5E7EB" />
                  <Text style={styles.ghostBtnText}>Activity</Text>
                </TouchableOpacity>
              </>
            ) : isModerator ? (
              <>
                {hasAnyModeratorTool ? (
                  <TouchableOpacity
                    style={styles.primaryBtn}
                    onPress={() => setIsModWorkspaceVisible(true)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="shield-outline" size={15} color="#050505" />
                    <Text style={styles.primaryBtnText}>Mod Tools</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.statusPill}>
                    <Text style={styles.statusPillText}>Moderator</Text>
                  </View>
                )}
                <TouchableOpacity
                  style={styles.ghostBtn}
                  onPress={() =>
                    navigation.navigate('CommunityChat', {
                      communityId: community.id,
                      communityName: community.name,
                    })
                  }
                  activeOpacity={0.85}
                >
                  <Ionicons name="chatbubbles-outline" size={15} color="#E5E7EB" />
                  <Text style={styles.ghostBtnText}>Chat</Text>
                </TouchableOpacity>
                {canHostActivity && (
                  <TouchableOpacity
                    style={styles.ghostBtn}
                    onPress={() => setIsCreateActivityVisible(true)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="add" size={16} color="#E5E7EB" />
                    <Text style={styles.ghostBtnText}>Activity</Text>
                  </TouchableOpacity>
                )}
              </>
            ) : isJoined ? (
              <>
                <View style={styles.statusPill}>
                  <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                  <Text style={styles.statusPillText}>Joined</Text>
                </View>
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() =>
                    navigation.navigate('CommunityChat', {
                      communityId: community.id,
                      communityName: community.name,
                    })
                  }
                  activeOpacity={0.85}
                >
                  <Ionicons name="chatbubbles-outline" size={15} color="#050505" />
                  <Text style={styles.primaryBtnText}>
                    Chat{chatUnreadHintCount > 0 ? ` (${chatUnreadHintCount})` : ''}
                  </Text>
                </TouchableOpacity>
                {canHostActivity && (
                  <TouchableOpacity
                    style={styles.ghostBtn}
                    onPress={() => setIsCreateActivityVisible(true)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="add" size={16} color="#E5E7EB" />
                    <Text style={styles.ghostBtnText}>Host</Text>
                  </TouchableOpacity>
                )}
              </>
            ) : isRequested ? (
              <>
                <View style={styles.statusPill}>
                  <Ionicons name="time-outline" size={14} color="#D1D5DB" />
                  <Text style={styles.statusPillText}>Pending Approval</Text>
                </View>
                <TouchableOpacity
                  style={styles.ghostBtn}
                  onPress={handleCancelRequest}
                  disabled={isActionLoading}
                >
                  <Text style={styles.ghostBtnText}>Withdraw</Text>
                </TouchableOpacity>
              </>
            ) : isInvited ? (
              <>
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => handleAcceptOrDeclineInvite(true)}
                  disabled={isActionLoading}
                >
                  {isActionLoading ? (
                    <ActivityIndicator size="small" color="#050505" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Accept Invite</Text>
                  )}
                </TouchableOpacity>
              <TouchableOpacity
                style={styles.ghostBtn}
                onPress={() => handleAcceptOrDeclineInvite(false)}
                disabled={isActionLoading}
              >
                <Text style={styles.ghostBtnText}>Decline</Text>
              </TouchableOpacity>
            </>
          ) : isRejected ? (
            <>
              <View style={styles.statusPill}>
                <Ionicons name="close-circle-outline" size={14} color="#9CA3AF" />
                <Text style={styles.statusPillText}>Request Not Approved</Text>
              </View>
              {community.visibility !== 'invite_only' && !isFull && (
                <TouchableOpacity
                  style={styles.ghostBtn}
                  onPress={() => handleJoinOrRequest()}
                  disabled={isActionLoading}
                >
                  <Text style={styles.ghostBtnText}>Request Again</Text>
                </TouchableOpacity>
              )}
            </>
          ) : (
            <TouchableOpacity
              style={[styles.primaryBtn, isFull && styles.disabledBtn]}
              onPress={() => handleJoinOrRequest()}
              disabled={isActionLoading || isFull}
              activeOpacity={0.85}
            >
              {isActionLoading ? (
                <ActivityIndicator size="small" color="#050505" />
              ) : (
                <Text style={[styles.primaryBtnText, isFull && styles.disabledBtnText]}>
                  {isFull
                    ? 'Circle Full'
                    : community.join_rule === 'request_to_join' ||
                        community.membership_mode === 'request_to_join' ||
                        community.visibility === 'private'
                      ? 'Request to Join'
                      : 'Join Community'}
                </Text>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Direct On-Page Community Management (Creators / Owners & Admins) */}
      {isOwnerOrAdmin && (
        <View style={styles.mgmtCard}>
          <View style={styles.mgmtHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.mgmtEyebrow}>OWNER CONSOLE</Text>
              <Text style={styles.mgmtTitle}>Community Management</Text>
            </View>
            <View style={styles.mgmtBadgeRow}>
              {pendingRequests.length > 0 && (
                <TouchableOpacity
                  style={styles.mgmtAlertPill}
                  onPress={() => openControlCentre('members')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.mgmtAlertText}>{pendingRequests.length} requests</Text>
                </TouchableOpacity>
              )}
              {pendingReportsCount > 0 && (
                <TouchableOpacity
                  style={styles.mgmtAlertPill}
                  onPress={() => openControlCentre('moderation')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.mgmtAlertText}>{pendingReportsCount} reports</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={styles.mgmtGrid}>
            <TouchableOpacity
              style={styles.mgmtTile}
              onPress={() => openControlCentre('settings')}
              activeOpacity={0.82}
            >
              <Ionicons name="create-outline" size={16} color="#FFFFFF" />
              <Text style={styles.mgmtTileTitle}>Community Info</Text>
              <Text style={styles.mgmtTileSub} numberOfLines={1}>
                Edit details, logo, rules
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.mgmtTile}
              onPress={() => openControlCentre('members')}
              activeOpacity={0.82}
            >
              <Ionicons name="people-outline" size={16} color="#FFFFFF" />
              <Text style={styles.mgmtTileTitle}>Membership</Text>
              <Text style={styles.mgmtTileSub} numberOfLines={1}>
                {pendingRequests.length > 0
                  ? `${pendingRequests.length} pending · Members`
                  : `${community.member_count} members · Join rules`}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.mgmtTile}
              onPress={() => openControlCentre('activities')}
              activeOpacity={0.82}
            >
              <Ionicons name="calendar-outline" size={16} color="#FFFFFF" />
              <Text style={styles.mgmtTileTitle}>Activities</Text>
              <Text style={styles.mgmtTileSub} numberOfLines={1}>
                Create, edit or cancel
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.mgmtTile}
              onPress={() => openControlCentre('content')}
              activeOpacity={0.82}
            >
              <Ionicons name="megaphone-outline" size={16} color="#FFFFFF" />
              <Text style={styles.mgmtTileTitle}>Content</Text>
              <Text style={styles.mgmtTileSub} numberOfLines={1}>
                Posts, polls, notices
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.mgmtTile, styles.mgmtTileWide]}
              onPress={() => openControlCentre('moderation')}
              activeOpacity={0.82}
            >
              <Ionicons name="shield-checkmark-outline" size={16} color="#FFFFFF" />
              <View style={{ flex: 1 }}>
                <Text style={styles.mgmtTileTitle}>Moderation & Permissions</Text>
                <Text style={styles.mgmtTileSub} numberOfLines={1}>
                  Review reports, moderate posts, assign moderator permissions
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={15} color="#71717A" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Direct On-Page Moderator Controls (Strictly Scoped to Assigned Permissions) */}
      {isModerator && !isOwnerOrAdmin && hasAnyModeratorTool && (
        <View style={styles.mgmtCard}>
          <View style={styles.mgmtHeaderRow}>
            <Text style={styles.mgmtTitle}>Moderator Controls</Text>
            <Text style={styles.mgmtTileSub}>Permitted actions only</Text>
          </View>
          <View style={styles.mgmtChipRow}>
            {canReviewApplications && (
              <TouchableOpacity
                style={styles.mgmtChip}
                onPress={() => openModWorkspace('requests')}
                activeOpacity={0.82}
              >
                <Ionicons name="person-add-outline" size={14} color="#FFFFFF" />
                <Text style={styles.mgmtChipText}>
                  Requests{pendingRequests.length > 0 ? ` (${pendingRequests.length})` : ''}
                </Text>
              </TouchableOpacity>
            )}
            {canViewReports && (
              <TouchableOpacity
                style={styles.mgmtChip}
                onPress={() => openModWorkspace('reports')}
                activeOpacity={0.82}
              >
                <Ionicons name="flag-outline" size={14} color="#FFFFFF" />
                <Text style={styles.mgmtChipText}>
                  Reports{pendingReportsCount > 0 ? ` (${pendingReportsCount})` : ''}
                </Text>
              </TouchableOpacity>
            )}
            {canModerateContent && (
              <TouchableOpacity
                style={styles.mgmtChip}
                onPress={() => openModWorkspace('content')}
                activeOpacity={0.82}
              >
                <Ionicons name="chatbox-ellipses-outline" size={14} color="#FFFFFF" />
                <Text style={styles.mgmtChipText}>Moderate Content</Text>
              </TouchableOpacity>
            )}
            {canOrganizeActivities && (
              <TouchableOpacity
                style={styles.mgmtChip}
                onPress={() => openModWorkspace('activities')}
                activeOpacity={0.82}
              >
                <Ionicons name="calendar-outline" size={14} color="#FFFFFF" />
                <Text style={styles.mgmtChipText}>Activities</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

        {/* Simple 4-Section Underline Navigation */}
        <View style={styles.tabBar}>
          {(
            [
              { key: 'feed', label: 'Feed', count: visibleDiscussions.length },
              { key: 'activities', label: 'Activities', count: filteredActivities.length },
              {
                key: 'members',
                label: 'Members',
                count: showMemberCount ? community.member_count : undefined,
              },
              { key: 'about', label: 'About' },
            ] as { key: CommunityTabType; label: string; count?: number }[]
          ).map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={styles.tabBtn}
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.75}
              >
                <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                  {tab.label}
                  {tab.count !== undefined && tab.count > 0 ? ` · ${tab.count}` : ''}
                </Text>
                {isActive && <View style={styles.tabUnderline} />}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ─── TAB 1: EDITORIAL FEED ─────────────────────────────────────── */}
        {activeTab === 'feed' && (
          <View style={styles.sectionWrap}>
            {!isJoined && !isLeaderRole && community.visibility === 'private' ? (
              <View style={styles.emptyBlock}>
                <Ionicons name="lock-closed-outline" size={26} color="#71717A" />
                <Text style={styles.emptyTitle}>Private Community Feed</Text>
                <Text style={styles.emptyDesc}>
                  Request to join {community.name} to view posts, announcements, polls, and discussions.
                </Text>
              </View>
            ) : (
              <>
                {isJoined && canCreateContent ? (
                  <TouchableOpacity
                    style={styles.composerRow}
                    onPress={() => setIsCreateDiscussionVisible(true)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="create-outline" size={17} color="#9CA3AF" />
                    <Text style={styles.composerPlaceholder}>
                      Share an update, question, recommendation, or poll...
                    </Text>
                  </TouchableOpacity>
                ) : !isJoined ? (
                  <View style={styles.visitorNotice}>
                    <Text style={styles.visitorNoticeText}>
                      Join {community.name} to post updates, reply, share, and vote in polls.
                    </Text>
                  </View>
                ) : null}

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterStrip}
                >
                  {availableDiscussionFilters.map((f) => {
                    const selected = selectedDiscussionFilter === f.key;
                    return (
                      <TouchableOpacity
                        key={f.key}
                        style={[styles.filterPill, selected && styles.filterPillActive]}
                        onPress={() => setSelectedDiscussionFilter(f.key)}
                      >
                        <Text style={[styles.filterText, selected && styles.filterTextActive]}>
                          {f.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {visibleDiscussions.length === 0 ? (
                  <View style={styles.emptyBlock}>
                    <Ionicons name="newspaper-outline" size={26} color="#71717A" />
                    <Text style={styles.emptyTitle}>Nothing posted yet</Text>
                    <Text style={styles.emptyDesc}>
                      {isJoined
                        ? 'Start a discussion, poll, or recommendation for the community.'
                        : 'No public posts have been shared in this feed yet.'}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.feedList}>
                    {visibleDiscussions.map((disc) => (
                      <View key={disc.id} style={styles.feedItemWrap}>
                        <DiscussionCard
                          discussion={disc}
                          onVotePoll={handleVotePoll}
                          canVote={isJoined}
                          canModerate={canModerateContent}
                          onShare={handleShareDiscussion}
                          onReport={(d) => openReportDialog('discussion', d.id, d.title)}
                          onTogglePin={canModerateContent ? handleTogglePinDiscussion : undefined}
                          onDelete={canModerateContent ? handleDeleteDiscussion : undefined}
                          onPress={(d) =>
                            navigation.navigate('CommunityDiscussionDetail', {
                              communityId: community.id,
                              discussionId: d.id,
                            })
                          }
                        />
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}
          </View>
        )}

        {/* ─── TAB 2: ACTIVITIES ────────────────────────────────────────── */}
        {activeTab === 'activities' && (
          <View style={styles.sectionWrap}>
            {!isJoined && community.visibility_settings?.show_upcoming_events === false ? (
              <View style={styles.emptyBlock}>
                <Ionicons name="lock-closed-outline" size={26} color="#71717A" />
                <Text style={styles.emptyTitle}>Members-Only Activities</Text>
                <Text style={styles.emptyDesc}>
                  Join this community to view upcoming sessions and RSVP.
                </Text>
              </View>
            ) : (
              <>
                <View style={styles.subFilterHeader}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.filterStripInline}
                  >
                    {(
                      [
                        { key: 'upcoming', label: 'Upcoming' },
                        { key: 'past', label: 'Past' },
                        ...(isJoined ? [{ key: 'my_rsvps', label: 'My RSVPs' }] : []),
                        ...(canOrganizeActivities && pendingApprovalActivities.length > 0
                          ? [{ key: 'pending', label: `Pending (${pendingApprovalActivities.length})` }]
                          : []),
                      ] as { key: 'upcoming' | 'past' | 'my_rsvps' | 'pending'; label: string }[]
                    ).map((f) => {
                      const active = activityFilter === f.key;
                      return (
                        <TouchableOpacity
                          key={f.key}
                          style={[styles.filterPill, active && styles.filterPillActive]}
                          onPress={() => setActivityFilter(f.key)}
                        >
                          <Text style={[styles.filterText, active && styles.filterTextActive]}>
                            {f.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  {canHostActivity && (
                    <TouchableOpacity
                      style={styles.inlineHostBtn}
                      onPress={() => setIsCreateActivityVisible(true)}
                    >
                      <Ionicons name="add" size={14} color="#050505" />
                      <Text style={styles.inlineHostBtnText}>Host</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {filteredActivities.length === 0 ? (
                  <View style={styles.emptyBlock}>
                    <Ionicons name="calendar-outline" size={26} color="#71717A" />
                    <Text style={styles.emptyTitle}>
                      {activityFilter === 'my_rsvps'
                        ? 'No RSVPs yet'
                        : activityFilter === 'past'
                          ? 'No past activities'
                          : activityFilter === 'pending'
                            ? 'No pending approvals'
                            : 'No upcoming activities'}
                    </Text>
                    <Text style={styles.emptyDesc}>
                      {canHostActivity
                        ? 'Create the next session for members to join.'
                        : 'Check back soon for new community activities.'}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.rowsContainer}>
                    {filteredActivities.map((act) => {
                      const acceptedCount =
                        (act as any).accepted_participants?.length ?? act.participants?.length ?? 0;
                      const isPending = (act as any).approval_status === 'pending_approval';
                      return (
                        <View key={act.id} style={styles.activityRow}>
                          <TouchableOpacity
                            style={styles.activityRowMain}
                            onPress={() =>
                              navigation.navigate('ActivityDetail', { activityId: act.id })
                            }
                            activeOpacity={0.85}
                          >
                            {act.photo_url ? (
                              <Image
                                source={{ uri: act.photo_url }}
                                style={styles.activityThumb}
                                resizeMode="cover"
                              />
                            ) : (
                              <View style={styles.activityThumbFallback}>
                                <Ionicons name="calendar-outline" size={18} color="#9CA3AF" />
                              </View>
                            )}
                            <View style={styles.activityInfo}>
                              <View style={styles.activityTopLine}>
                                <Text style={styles.activityTitle} numberOfLines={1}>
                                  {act.title}
                                </Text>
                                {(act as any).is_user_joined && (
                                  <View style={styles.miniTag}>
                                    <Text style={styles.miniTagText}>Going</Text>
                                  </View>
                                )}
                              </View>
                              <Text style={styles.activityMeta} numberOfLines={1}>
                                {formatScheduleLine(act.scheduled_at)}
                              </Text>
                              <Text style={styles.activityMeta} numberOfLines={1}>
                                {act.location_name || 'Venue TBD'} ·{' '}
                                {act.max_participants
                                  ? `${acceptedCount}/${act.max_participants} spots`
                                  : `${acceptedCount} going`}
                              </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={16} color="#71717A" />
                          </TouchableOpacity>

                          {isPending && canOrganizeActivities && (
                            <View style={styles.pendingReviewBar}>
                              <TouchableOpacity
                                style={styles.primaryBtn}
                                onPress={() => handleReviewActivity(act.id, 'published')}
                              >
                                <Text style={styles.primaryBtnText}>Approve</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.ghostBtn}
                                onPress={() => handleReviewActivity(act.id, 'rejected')}
                              >
                                <Text style={styles.ghostBtnText}>Reject</Text>
                              </TouchableOpacity>
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>
                )}
              </>
            )}
          </View>
        )}

        {/* ─── TAB 3: MEMBERS ───────────────────────────────────────────── */}
        {activeTab === 'members' && (
          <View style={styles.sectionWrap}>
            {!canViewDirectory ? (
              <View style={styles.emptyBlock}>
                <Ionicons name="shield-outline" size={26} color="#71717A" />
                <Text style={styles.emptyTitle}>Private Member Directory</Text>
                <Text style={styles.emptyDesc}>
                  Member profiles are only visible to approved members of {community.name}.
                </Text>
              </View>
            ) : (
              <>
                {canReviewApplications && pendingRequests.length > 0 && (
                  <View style={styles.pendingSection}>
                    <Text style={styles.subHeading}>
                      Pending Join Requests ({pendingRequests.length})
                    </Text>
                    {pendingRequests.map((req) => (
                      <View key={req.id} style={styles.requestRow}>
                        <View style={styles.memberLeft}>
                          {req.profile?.avatar_url ? (
                            <Image
                              source={{ uri: req.profile.avatar_url }}
                              style={styles.memberAvatar}
                            />
                          ) : (
                            <View style={styles.memberAvatarFallback}>
                              <Text style={styles.memberInitial}>
                                {(req.profile?.first_name || 'M').charAt(0).toUpperCase()}
                              </Text>
                            </View>
                          )}
                          <View style={{ flex: 1 }}>
                            <Text style={styles.memberName}>
                              {req.profile?.first_name || 'Member'}
                            </Text>
                            {req.note ? (
                              <Text style={styles.memberSub} numberOfLines={2}>
                                "{req.note}"
                              </Text>
                            ) : (
                              <Text style={styles.memberSub}>Requested to join</Text>
                            )}
                          </View>
                        </View>
                        <View style={styles.requestBtns}>
                          <TouchableOpacity
                            style={styles.smallPrimaryBtn}
                            onPress={() => handleReviewJoinRequest(req.id, 'accept')}
                          >
                            <Text style={styles.smallPrimaryBtnText}>Approve</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.smallGhostBtn}
                            onPress={() => handleReviewJoinRequest(req.id, 'reject')}
                          >
                            <Text style={styles.smallGhostBtnText}>Decline</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                <View style={styles.searchBar}>
                  <Ionicons name="search" size={16} color="#71717A" />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search members..."
                    placeholderTextColor="#71717A"
                    value={memberSearchQuery}
                    onChangeText={setMemberSearchQuery}
                  />
                  {memberSearchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => setMemberSearchQuery('')}>
                      <Ionicons name="close-circle" size={16} color="#71717A" />
                    </TouchableOpacity>
                  )}
                </View>

                {filteredMembers.length === 0 ? (
                  <View style={styles.emptyBlock}>
                    <Ionicons name="people-outline" size={26} color="#71717A" />
                    <Text style={styles.emptyTitle}>No members found</Text>
                    <Text style={styles.emptyDesc}>
                      {memberSearchQuery
                        ? 'Try a different name or username.'
                        : 'No members in this community yet.'}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.rowsContainer}>
                    {filteredMembers.map((m) => {
                      const displayName = m.profile?.first_name || 'Member';
                      const canManageThisMember =
                        isOwnerOrAdmin && m.user_id !== user?.id && m.role !== 'owner';

                      return (
                        <View key={m.id} style={styles.memberRow}>
                          <TouchableOpacity
                            style={styles.memberLeft}
                            onPress={() =>
                              navigation.navigate('PersonProfile', { userId: m.user_id })
                            }
                            activeOpacity={0.8}
                          >
                            {m.profile?.avatar_url ? (
                              <Image
                                source={{ uri: m.profile.avatar_url }}
                                style={styles.memberAvatar}
                              />
                            ) : (
                              <View style={styles.memberAvatarFallback}>
                                <Text style={styles.memberInitial}>
                                  {displayName.charAt(0).toUpperCase()}
                                </Text>
                              </View>
                            )}
                            <View style={{ flex: 1 }}>
                              <View style={styles.memberNameRow}>
                                <Text style={styles.memberName} numberOfLines={1}>
                                  {displayName}
                                </Text>
                                {m.role !== 'member' && (
                                  <View style={styles.miniTag}>
                                    <Text style={styles.miniTagText}>
                                      {m.role.charAt(0).toUpperCase() + m.role.slice(1)}
                                    </Text>
                                  </View>
                                )}
                              </View>
                              {m.profile?.city ? (
                                <Text style={styles.memberSub} numberOfLines={1}>
                                  {m.profile.city}
                                </Text>
                              ) : null}
                            </View>
                          </TouchableOpacity>

                          {canManageThisMember && (
                            <TouchableOpacity
                              onPress={() => setSelectedMemberForAction(m)}
                              style={styles.memberManageBtn}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                              <Ionicons name="ellipsis-vertical" size={16} color="#9CA3AF" />
                            </TouchableOpacity>
                          )}
                        </View>
                      );
                    })}
                  </View>
                )}
              </>
            )}
          </View>
        )}

        {/* ─── TAB 4: ABOUT ─────────────────────────────────────────────── */}
        {activeTab === 'about' && (
          <View style={styles.sectionWrap}>
            <View style={styles.aboutBlock}>
              <Text style={styles.subHeading}>About</Text>
              <Text style={styles.aboutBody}>
                {community.description || 'No community description provided.'}
              </Text>
            </View>

            <View style={styles.aboutBlock}>
              <Text style={styles.subHeading}>Community Details</Text>
              <View style={styles.detailGrid}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Category</Text>
                  <Text style={styles.detailVal}>{community.hobby?.name || formatCategoryLabel(community.category)}</Text>
                </View>
                {community.tags && community.tags.length > 0 ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Tags</Text>
                    <Text style={styles.detailVal}>
                      {community.tags.map((t) => `#${t.replace(/^#/, '')}`).join('  ')}
                    </Text>
                  </View>
                ) : null}
                {locationLabel && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Location</Text>
                    <Text style={styles.detailVal}>{locationLabel}</Text>
                  </View>
                )}
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Visibility</Text>
                  <Text style={styles.detailVal}>{statusLabel}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Membership</Text>
                  <Text style={styles.detailVal}>
                    {community.join_rule === 'request_to_join' ||
                    community.membership_mode === 'request_to_join'
                      ? 'Approval required'
                      : 'Open to join'}
                    {community.member_limit ? ` · Cap ${community.member_limit}` : ''}
                  </Text>
                </View>
                {community.features_enabled ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Communication</Text>
                    <Text style={styles.detailVal}>
                      {[
                        community.features_enabled.feed ? 'Feed' : null,
                        community.features_enabled.discussions ? 'Discussions' : null,
                        community.features_enabled.activities ? 'Activities' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Enabled'}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {community.rules && community.rules.length > 0 ? (
              <View style={styles.aboutBlock}>
                <Text style={styles.subHeading}>Community Rules</Text>
                <View style={{ gap: 8 }}>
                  {community.rules.map((rule, idx) => (
                    <View key={rule.id || idx}>
                      <Text style={styles.memberName}>
                        {idx + 1}. {rule.title}
                      </Text>
                      {rule.description ? (
                        <Text style={styles.aboutBody}>{rule.description}</Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {community.owner && (
              <View style={styles.aboutBlock}>
                <Text style={styles.subHeading}>Organizer</Text>
                <TouchableOpacity
                  style={styles.organizerRow}
                  onPress={() =>
                    navigation.navigate('PersonProfile', { userId: community.owner_id })
                  }
                  activeOpacity={0.8}
                >
                  {community.owner.avatar_url ? (
                    <Image
                      source={{ uri: community.owner.avatar_url }}
                      style={styles.memberAvatar}
                    />
                  ) : (
                    <View style={styles.memberAvatarFallback}>
                      <Text style={styles.memberInitial}>
                        {(community.owner.first_name || 'O').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberName}>
                      {community.owner.first_name || 'Organizer'}
                    </Text>
                    <Text style={styles.memberSub}>Community Owner</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#71717A" />
                </TouchableOpacity>
              </View>
            )}

            {places.length > 0 && (
              <View style={styles.aboutBlock}>
                <Text style={styles.subHeading}>Preferred Places</Text>
                {places.map((p) => (
                  <View key={p.id} style={styles.placeRow}>
                    <Ionicons name="location-outline" size={15} color="#9CA3AF" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.memberName}>
                        {p.venue?.venue_name || p.venue?.business_name || 'Venue'}
                      </Text>
                      {p.notes ? <Text style={styles.memberSub}>{p.notes}</Text> : null}
                    </View>
                  </View>
                ))}
              </View>
            )}

            {memories.length > 0 && (
              <View style={styles.aboutBlock}>
                <Text style={styles.subHeading}>Memories ({memories.length})</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.memoriesStrip}
                >
                  {memories.map((mem) => (
                    <TouchableOpacity
                      key={mem.id}
                      onPress={() => setSelectedMemoryPreview(mem)}
                      activeOpacity={0.85}
                    >
                      <Image
                        source={{ uri: mem.photo_url }}
                        style={styles.memoryThumb}
                        resizeMode="cover"
                      />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Modals Preserved */}
      {isOwnerOrAdmin && (
        <CommunityControlCentreModal
          visible={isControlCentreVisible}
          community={community}
          currentUserId={user?.id || ''}
          initialTab={controlCentreTab}
          onClose={() => setIsControlCentreVisible(false)}
          onCommunityUpdated={() => loadCommunityData(true)}
          onCommunityDeleted={() => {
            setIsControlCentreVisible(false);
            navigation.goBack();
          }}
          onOpenCreateActivity={() => {
            setIsControlCentreVisible(false);
            setIsCreateActivityVisible(true);
          }}
          onOpenCreateDiscussion={() => {
            setIsControlCentreVisible(false);
            setIsCreateDiscussionVisible(true);
          }}
          onOpenActivity={(activityId) => {
            setIsControlCentreVisible(false);
            navigation.navigate('ActivityDetail', { activityId });
          }}
          onOpenDiscussion={(discussionId) => {
            setIsControlCentreVisible(false);
            navigation.navigate('CommunityDiscussionDetail', {
              discussionId,
              communityId: community.id,
            });
          }}
        />
      )}

      {isModerator && !isOwnerOrAdmin && (
        <ModeratorWorkspaceModal
          visible={isModWorkspaceVisible}
          community={community}
          currentUserId={user?.id || ''}
          initialTab={modWorkspaceTab}
          onClose={() => setIsModWorkspaceVisible(false)}
          onRefreshCommunity={() => loadCommunityData(true)}
          onOpenCreateActivity={() => {
            setIsModWorkspaceVisible(false);
            setIsCreateActivityVisible(true);
          }}
          onOpenCreateDiscussion={() => {
            setIsModWorkspaceVisible(false);
            setIsCreateDiscussionVisible(true);
          }}
        />
      )}

      <CreateCommunityActivityModal
        visible={isCreateActivityVisible}
        community={community}
        isLeader={isLeaderRole}
        currentUserId={user?.id || ''}
        onClose={() => setIsCreateActivityVisible(false)}
        onSuccess={() => {
          setIsCreateActivityVisible(false);
          loadCommunityData(true);
        }}
      />

      <CreateDiscussionModal
        visible={isCreateDiscussionVisible}
        communityId={community.id}
        currentUserId={user?.id || ''}
        isLeader={isLeaderRole}
        onClose={() => setIsCreateDiscussionVisible(false)}
        onSuccess={() => {
          setIsCreateDiscussionVisible(false);
          loadCommunityData(true);
        }}
      />

      <MemberActionModal
        visible={Boolean(selectedMemberForAction)}
        member={selectedMemberForAction}
        communityId={community.id}
        isOwner={isOwner}
        isAdmin={isAdmin}
        onClose={() => setSelectedMemberForAction(null)}
        onActionComplete={() => loadCommunityData(true)}
      />

      {/* Join Application Screening Modal */}
      <Modal
        visible={isApplicationModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsApplicationModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Request to Join {community.name}</Text>
            {community.application_questions && community.application_questions.length > 0 ? (
              <Text style={styles.sheetSubtitle}>
                {community.application_questions.join(' · ')}
              </Text>
            ) : (
              <Text style={styles.sheetSubtitle}>
                Share a brief note for the community organizers.
              </Text>
            )}
            <TextInput
              style={styles.sheetInput}
              placeholder="Write your introduction or answer..."
              placeholderTextColor="#71717A"
              multiline
              value={applicationNote}
              onChangeText={setApplicationNote}
            />
            <View style={styles.sheetBtns}>
              <TouchableOpacity
                style={styles.ghostBtn}
                onPress={() => setIsApplicationModalVisible(false)}
              >
                <Text style={styles.ghostBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => handleJoinOrRequest(applicationNote.trim())}
                disabled={isActionLoading}
              >
                <Text style={styles.primaryBtnText}>Submit Request</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Report Modal */}
      <Modal
        visible={isReportModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsReportModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Report {reportTarget?.label || 'Content'}</Text>
            <Text style={styles.sheetSubtitle}>
              Describe the issue for community moderators.
            </Text>
            <TextInput
              style={styles.sheetInput}
              placeholder="Reason for reporting..."
              placeholderTextColor="#71717A"
              multiline
              value={reportReason}
              onChangeText={setReportReason}
            />
            <View style={styles.sheetBtns}>
              <TouchableOpacity
                style={styles.ghostBtn}
                onPress={() => setIsReportModalVisible(false)}
              >
                <Text style={styles.ghostBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, !reportReason.trim() && styles.disabledBtn]}
                onPress={submitReport}
                disabled={isSubmittingReport || !reportReason.trim()}
              >
                <Text style={styles.primaryBtnText}>
                  {isSubmittingReport ? 'Submitting...' : 'Submit Report'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Memory Photo Preview */}
      <Modal
        visible={Boolean(selectedMemoryPreview)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedMemoryPreview(null)}
      >
        <View style={styles.lightboxBackdrop}>
          <TouchableOpacity
            style={styles.lightboxClose}
            onPress={() => setSelectedMemoryPreview(null)}
          >
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          {selectedMemoryPreview?.photo_url && (
            <Image
              source={{ uri: selectedMemoryPreview.photo_url }}
              style={styles.lightboxImage}
              resizeMode="contain"
            />
          )}
          {selectedMemoryPreview?.caption ? (
            <Text style={styles.lightboxCaption}>{selectedMemoryPreview.caption}</Text>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#050505',
  },
  centerState: {
    flex: 1,
    backgroundColor: '#050505',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 10,
  },
  stateTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#F9FAFB',
    textAlign: 'center',
  },
  stateSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
  },
  stateActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  topActionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  identityHeader: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 18,
  },
  coverBanner: {
    width: '100%',
    height: 120,
    borderRadius: 14,
    marginBottom: 14,
    backgroundColor: '#111216',
  },
  identityTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  logoFrame: {
    width: 72,
    height: 72,
    borderRadius: 16,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  identityTextCol: {
    flex: 1,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  communityName: {
    fontFamily: FontFamily.extraBold,
    fontSize: 22,
    lineHeight: 27,
    letterSpacing: -0.4,
    color: '#F9FAFB',
    flexShrink: 1,
  },
  handleText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#71717A',
  },
  metaLine: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    lineHeight: 17,
    color: '#9CA3AF',
  },
  descTouch: {
    marginTop: 12,
  },
  descriptionText: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: '#D1D5DB',
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  primaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#050505',
  },
  disabledBtn: {
    backgroundColor: '#1F2937',
  },
  disabledBtnText: {
    color: '#9CA3AF',
  },
  ghostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  ghostBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#E5E7EB',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  statusPillText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#F9FAFB',
  },
  mgmtCard: {
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    gap: 12,
  },
  mgmtHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  mgmtEyebrow: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    letterSpacing: 1.1,
    color: '#71717A',
    marginBottom: 2,
  },
  mgmtTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  mgmtBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mgmtAlertPill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  mgmtAlertText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#050505',
  },
  mgmtGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  mgmtTile: {
    width: '48.6%',
    backgroundColor: '#050505',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 11,
    padding: 11,
    gap: 4,
  },
  mgmtTileWide: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mgmtTileTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#F9FAFB',
  },
  mgmtTileSub: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#9CA3AF',
  },
  mgmtChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  mgmtChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#050505',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  mgmtChipText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#F9FAFB',
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 13,
    position: 'relative',
  },
  tabLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#71717A',
  },
  tabLabelActive: {
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  tabUnderline: {
    position: 'absolute',
    bottom: 0,
    left: 14,
    right: 14,
    height: 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 1,
  },
  sectionWrap: {
    paddingTop: 14,
  },
  composerRow: {
    marginHorizontal: 20,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  composerPlaceholder: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#9CA3AF',
  },
  visitorNotice: {
    marginHorizontal: 20,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  visitorNoticeText: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#9CA3AF',
  },
  filterStrip: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    gap: 8,
  },
  filterStripInline: {
    gap: 8,
    paddingRight: 10,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  filterPillActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  filterText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#9CA3AF',
  },
  filterTextActive: {
    fontFamily: FontFamily.bold,
    color: '#050505',
  },
  feedList: {
    paddingHorizontal: 20,
  },
  feedItemWrap: {
    marginBottom: 6,
  },
  subFilterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  inlineHostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
  },
  inlineHostBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#050505',
  },
  rowsContainer: {
    paddingHorizontal: 20,
  },
  activityRow: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    paddingVertical: 14,
    gap: 10,
  },
  activityRowMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  activityThumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: '#141923',
  },
  activityThumbFallback: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityInfo: {
    flex: 1,
    gap: 2,
  },
  activityTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activityTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#F9FAFB',
    flexShrink: 1,
  },
  activityMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#9CA3AF',
  },
  miniTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  miniTagText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: '#F9FAFB',
  },
  pendingReviewBar: {
    flexDirection: 'row',
    gap: 8,
  },
  pendingSection: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  subHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#F9FAFB',
    marginBottom: 10,
  },
  requestRow: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    gap: 10,
  },
  requestBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  smallPrimaryBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  smallPrimaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#050505',
  },
  smallGhostBtn: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  smallGhostBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#D1D5DB',
  },
  searchBar: {
    marginHorizontal: 20,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0C111A',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    color: '#F9FAFB',
    padding: 0,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  memberLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  memberAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#141923',
  },
  memberAvatarFallback: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#F9FAFB',
  },
  memberNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  memberName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#F9FAFB',
    flexShrink: 1,
  },
  memberSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#71717A',
    marginTop: 1,
  },
  memberManageBtn: {
    padding: 6,
  },
  aboutBlock: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  aboutBody: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
    color: '#D1D5DB',
  },
  detailGrid: {
    gap: 10,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  detailKey: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#71717A',
  },
  detailVal: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#F9FAFB',
    textAlign: 'right',
    flexShrink: 1,
  },
  organizerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  memoriesStrip: {
    gap: 10,
  },
  memoryThumb: {
    width: 112,
    height: 112,
    borderRadius: 10,
    backgroundColor: '#141923',
  },
  emptyBlock: {
    paddingHorizontal: 28,
    paddingVertical: 36,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#F9FAFB',
    marginTop: 4,
  },
  emptyDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 19,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#0C111A',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    padding: 20,
    gap: 12,
  },
  sheetTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#F9FAFB',
  },
  sheetSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#9CA3AF',
    lineHeight: 18,
  },
  sheetInput: {
    minHeight: 88,
    backgroundColor: '#050505',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    padding: 12,
    color: '#F9FAFB',
    fontFamily: FontFamily.regular,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  sheetBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 5, 5, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  lightboxClose: {
    position: 'absolute',
    top: 48,
    right: 20,
    zIndex: 10,
    padding: 8,
  },
  lightboxImage: {
    width: '100%',
    height: '72%',
  },
  lightboxCaption: {
    marginTop: 14,
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    color: '#D1D5DB',
    textAlign: 'center',
  },
});

export default CommunityDetailScreen;
