// src/screens/communities/CommunityControlCentreModal.tsx
// FORAY — Dedicated Community Control Center (Management Hub for Circle Owners)
// Follows Apple's Design Language: Clean, minimal, intuitive, sophisticated hierarchy
// 5 Core Management Hubs (Section 10):
// 1. Members & Roles (Members, Role assignment, Custom Moderator Permissions, Join Requests, Invites)
// 2. Activity Management (Community activities list, Create Activity/Event, Cancel/Manage)
// 3. Content & Communication (Announcements, Discussions moderation, Welcome message, Permissions)
// 4. Moderation & Safety (Safety reports queue from public.community_reports, Flagged items, Rules)
// 5. Community Settings (Identity, Logo/Cover, Visibility, Joining rules, Questions, Danger Zone)

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Switch,
  Share,
  Platform,
  Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAppTheme, FontFamily, FontSize, Radii, Spacing } from '../../theme';
import type {
  CommunityWithDetails,
  CommunityMemberWithProfile,
  CommunityJoinRequestWithProfile,
  CommunityRole,
  CommunityVisibility,
  CommunityMembershipMode,
  CommunityRule,
  ApplicationQuestion,
} from '../../types/community';
import { CommunityService } from '../../services/community.service';
import { ActivityService } from '../../services/activity.service';
import { CommunityDiscussionService } from '../../services/community-discussion.service';
import { AppAlert, AppDialog } from '../../components/ui';
import { getAvatarImageUrl } from '../../constants/images';

export type ControlCenterTab = 'members' | 'activities' | 'content' | 'moderation' | 'settings';

interface CommunityControlCentreModalProps {
  visible: boolean;
  community: CommunityWithDetails;
  currentUserId: string;
  initialTab?: ControlCenterTab;
  onClose: () => void;
  onCommunityUpdated: () => void;
  onCommunityDeleted: () => void;
  onOpenCreateActivity?: () => void;
  onOpenCreateEvent?: () => void;
  onOpenCreateDiscussion?: () => void;
  onOpenActivity?: (activityId: string) => void;
  onOpenDiscussion?: (discussionId: string) => void;
}

export function CommunityControlCentreModal({
  visible,
  community,
  currentUserId,
  initialTab = 'members',
  onClose,
  onCommunityUpdated,
  onCommunityDeleted,
  onOpenCreateActivity,
  onOpenCreateEvent,
  onOpenCreateDiscussion,
  onOpenActivity,
  onOpenDiscussion,
}: CommunityControlCentreModalProps) {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<ControlCenterTab>(initialTab);

  useEffect(() => {
    if (visible && initialTab) {
      setActiveTab(initialTab);
    }
  }, [visible, initialTab]);

  // Members & Requests State
  const [members, setMembers] = useState<CommunityMemberWithProfile[]>([]);
  const [requests, setRequests] = useState<CommunityJoinRequestWithProfile[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<CommunityJoinRequestWithProfile | null>(null);

  // Custom Moderator Permissions State
  const [isModPermsModalVisible, setIsModPermsModalVisible] = useState(false);
  const [modPerms, setModPerms] = useState<Record<string, boolean>>({
    view_reports: true,
    moderate_content: true,
    manage_discussions: true,
    review_applications: false,
    organize_activities: false,
    moderate_chat: true,
    publish_announcements: false,
  });
  const [isSavingModPerms, setIsSavingModPerms] = useState(false);

  // Activities State
  const [activities, setActivities] = useState<any[]>([]);
  const [isLoadingActivities, setIsLoadingActivities] = useState(false);

  // Content & Discussions State
  const [discussions, setDiscussions] = useState<any[]>([]);
  const [welcomeMessage, setWelcomeMessage] = useState(community.welcome_message || '');
  const [isSavingWelcomeMsg, setIsSavingWelcomeMsg] = useState(false);

  // Moderation & Safety Reports State
  const [reports, setReports] = useState<any[]>([]);
  const [isLoadingReports, setIsLoadingReports] = useState(false);
  const [rules, setRules] = useState<CommunityRule[]>(community.rules || []);
  const [newRuleTitle, setNewRuleTitle] = useState('');
  const [newRuleDesc, setNewRuleDesc] = useState('');
  const [isAddingRule, setIsAddingRule] = useState(false);

  // Settings State
  const [name, setName] = useState(community.name);
  const [handle, setHandle] = useState(community.handle || '');
  const [tagline, setTagline] = useState(community.tagline || '');
  const [description, setDescription] = useState(community.description || '');
  const [visibility, setVisibility] = useState<CommunityVisibility>(community.visibility);
  const [membershipMode, setMembershipMode] = useState<CommunityMembershipMode>(
    community.membership_mode || (community.join_rule === 'request_to_join' ? 'request_to_join' : 'direct_join')
  );
  const [avatarUrl, setAvatarUrl] = useState(community.avatar_url || null);
  const [coverUrl, setCoverUrl] = useState(community.cover_url || null);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);

  const isOwner = community.owner_id === currentUserId || community.user_role === 'owner';
  const accentColor = '#FFFFFF';

  useEffect(() => {
    setName(community.name || '');
    setHandle(community.handle || '');
    setTagline(community.tagline || '');
    setDescription(community.description || '');
    setVisibility(community.visibility);
    setMembershipMode(
      community.membership_mode || (community.join_rule === 'request_to_join' ? 'request_to_join' : 'direct_join')
    );
    setAvatarUrl(community.avatar_url || null);
    setCoverUrl(community.cover_url || null);
    setWelcomeMessage(community.welcome_message || '');
    setRules(community.rules || []);
  }, [community]);

  // Load Initial Management Data
  const loadManagementData = useCallback(async () => {
    setIsLoadingMembers(true);
    setIsLoadingReports(true);
    setIsLoadingActivities(true);

    try {
      const [membersData, requestsData, reportsData, activitiesData, discussionsData] = await Promise.all([
        CommunityService.getCommunityMembers(community.id),
        CommunityService.getPendingJoinRequests(community.id),
        CommunityService.getCommunityReports(community.id),
        ActivityService.getCommunityActivities(community.id, currentUserId, true),
        CommunityDiscussionService.getDiscussions(community.id, 'all', currentUserId),
      ]);

      setMembers(membersData || []);
      setRequests(requestsData || []);
      setReports(reportsData || []);
      setActivities(activitiesData || []);
      setDiscussions(discussionsData || []);

      // Initialize role permissions from server
      if (community.role_permissions?.moderator) {
        setModPerms((prev) => ({
          ...prev,
          ...community.role_permissions?.moderator,
        }));
      }
    } catch {
      // non-fatal
    } finally {
      setIsLoadingMembers(false);
      setIsLoadingReports(false);
      setIsLoadingActivities(false);
    }
  }, [community.id, community.role_permissions, currentUserId]);

  useEffect(() => {
    if (visible) {
      loadManagementData();
    }
  }, [visible, loadManagementData]);

  // Filtered Members
  const filteredMembers = useMemo(() => {
    if (!memberSearch.trim()) return members;
    const q = memberSearch.toLowerCase().trim();
    return members.filter(
      (m) =>
        m.profile.first_name.toLowerCase().includes(q) ||
        (m.profile.username && m.profile.username.toLowerCase().includes(q))
    );
  }, [members, memberSearch]);

  // Review Join Request
  const handleReviewRequest = async (requestId: string, action: 'accept' | 'reject') => {
    const res = await CommunityService.reviewJoinRequest(requestId, action);
    if (res.success) {
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
      setSelectedRequest(null);
      AppAlert.alert(
        action === 'accept' ? 'Member Approved' : 'Request Declined',
        action === 'accept' ? 'New member has been added to the circle.' : 'Join request declined.'
      );
      loadManagementData();
      onCommunityUpdated();
    } else {
      Alert.alert('Error', res.error || 'Failed to review request');
    }
  };

  // Change Member Role
  const handleChangeRole = (member: CommunityMemberWithProfile) => {
    if (!isOwner) {
      Alert.alert('Owner Only', 'Only the circle owner can manage member roles.');
      return;
    }
    if (member.role === 'owner') {
      Alert.alert('Owner Protected', 'The owner role cannot be changed here. Use transfer ownership in settings.');
      return;
    }

    Alert.alert(
      `Manage Role for ${member.profile.first_name}`,
      `Current Role: ${member.role.toUpperCase()}`,
      [
        {
          text: 'Make Admin',
          onPress: async () => {
            const res = await CommunityService.setMemberRole(community.id, member.user_id, 'admin');
            if (res.success) {
              setMembers((prev) =>
                prev.map((m) => (m.user_id === member.user_id ? { ...m, role: 'admin' } : m))
              );
              AppAlert.alert('Role Updated', `${member.profile.first_name} is now an Admin.`);
            } else {
              Alert.alert('Error', res.error || 'Failed to update role');
            }
          },
        },
        {
          text: 'Make Moderator',
          onPress: async () => {
            const res = await CommunityService.setMemberRole(community.id, member.user_id, 'moderator');
            if (res.success) {
              setMembers((prev) =>
                prev.map((m) => (m.user_id === member.user_id ? { ...m, role: 'moderator' } : m))
              );
              AppAlert.alert('Role Updated', `${member.profile.first_name} is now a Moderator.`);
            } else {
              Alert.alert('Error', res.error || 'Failed to update role');
            }
          },
        },
        {
          text: 'Set as Regular Member',
          onPress: async () => {
            const res = await CommunityService.setMemberRole(community.id, member.user_id, 'member');
            if (res.success) {
              setMembers((prev) =>
                prev.map((m) => (m.user_id === member.user_id ? { ...m, role: 'member' } : m))
              );
              AppAlert.alert('Role Updated', `${member.profile.first_name} is now a Regular Member.`);
            } else {
              Alert.alert('Error', res.error || 'Failed to update role');
            }
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  // Remove Member
  const handleRemoveMember = (member: CommunityMemberWithProfile) => {
    if (member.role === 'owner') {
      Alert.alert('Cannot Remove', 'The community owner cannot be removed.');
      return;
    }

    Alert.alert(
      `Remove ${member.profile.first_name}?`,
      `Are you sure you want to remove ${member.profile.first_name} from ${community.name}? They will lose access to member conversations and private activities.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove Member',
          style: 'destructive',
          onPress: async () => {
            const res = await CommunityService.removeMember(community.id, member.user_id);
            if (res.success) {
              setMembers((prev) => prev.filter((m) => m.user_id !== member.user_id));
              AppAlert.alert('Removed', `${member.profile.first_name} was removed.`);
              onCommunityUpdated();
            } else {
              Alert.alert('Error', res.error || 'Failed to remove member');
            }
          },
        },
      ]
    );
  };

  // Custom Moderator Permissions Preset Selector
  const applyModPreset = (preset: 'content' | 'host' | 'full') => {
    if (preset === 'content') {
      setModPerms({
        view_reports: true,
        moderate_content: true,
        manage_discussions: true,
        review_applications: false,
        organize_activities: false,
        moderate_chat: true,
        publish_announcements: false,
      });
    } else if (preset === 'host') {
      setModPerms({
        view_reports: false,
        moderate_content: false,
        manage_discussions: false,
        review_applications: true,
        organize_activities: true,
        moderate_chat: false,
        publish_announcements: true,
      });
    } else if (preset === 'full') {
      setModPerms({
        view_reports: true,
        moderate_content: true,
        manage_discussions: true,
        review_applications: true,
        organize_activities: true,
        moderate_chat: true,
        publish_announcements: true,
      });
    }
  };

  // Save Custom Moderator Permissions
  const handleSaveModPerms = async () => {
    setIsSavingModPerms(true);
    try {
      const updatedRolePermissions = {
        ...(community.role_permissions || {}),
        moderator: modPerms,
      };
      const res = await CommunityService.updateModeratorPermissions(community.id, updatedRolePermissions);
      if (res.success) {
        setIsModPermsModalVisible(false);
        AppDialog.success('Permissions Updated', 'Custom moderator permissions have been saved.');
        onCommunityUpdated();
      } else {
        AppDialog.error('Error', res.error || 'Failed to save moderator permissions');
      }
    } finally {
      setIsSavingModPerms(false);
    }
  };

  // Save Welcome Message
  const handleSaveWelcomeMessage = async () => {
    setIsSavingWelcomeMsg(true);
    try {
      const res = await CommunityService.updateCommunitySettings(community.id, {
        welcome_message: welcomeMessage.trim() || null,
      });
      if (res.success) {
        AppDialog.success('Welcome Message Saved', 'New members will see this note upon joining.');
        onCommunityUpdated();
      } else {
        AppDialog.error('Error', res.error || 'Failed to save welcome message');
      }
    } finally {
      setIsSavingWelcomeMsg(false);
    }
  };

  // Update Report Status
  const handleUpdateReportStatus = async (reportId: string, status: 'actioned' | 'dismissed') => {
    const res = await CommunityService.updateReportStatus(reportId, status);
    if (res.success) {
      setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status } : r)));
      AppDialog.success('Report Updated', `Report marked as ${status}.`);
    } else {
      AppDialog.error('Error', res.error || 'Failed to update report status');
    }
  };

  // Add Rule
  const handleAddRule = () => {
    if (!newRuleTitle.trim()) {
      Alert.alert('Rule Title Required', 'Please provide a title for the guideline.');
      return;
    }
    const updated = [
      ...rules,
      {
        id: `rule_${Date.now()}`,
        title: newRuleTitle.trim(),
        description: newRuleDesc.trim(),
      },
    ];
    setRules(updated);
    setNewRuleTitle('');
    setNewRuleDesc('');
    setIsAddingRule(false);
    CommunityService.updateCommunitySettings(community.id, { rules: updated });
    AppDialog.success('Rule Added', 'Community guidelines updated.');
  };

  // Remove Rule
  const handleRemoveRule = (ruleId: string) => {
    const updated = rules.filter((r) => r.id !== ruleId);
    setRules(updated);
    CommunityService.updateCommunitySettings(community.id, { rules: updated });
  };

  // Pick Custom Logo
  const handlePickLogo = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        setIsUploadingLogo(true);
        const uploaded = await CommunityService.uploadCommunityAvatar(community.id, result.assets[0].uri);
        if (uploaded.success && uploaded.url) {
          setAvatarUrl(uploaded.url);
          AppDialog.success('Logo Updated', 'Community logo has been updated.');
          onCommunityUpdated();
        } else {
          AppDialog.error('Upload Failed', uploaded.error || 'Could not upload image. Please try again.');
        }
      }
    } catch {
      AppDialog.error('Error', 'Failed to pick image');
    } finally {
      setIsUploadingLogo(false);
    }
  };

  // Pick Cover Banner
  const handlePickCover = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        setIsUploadingCover(true);
        const uploaded = await CommunityService.uploadCommunityCover(community.id, result.assets[0].uri);
        if (uploaded.success && uploaded.url) {
          setCoverUrl(uploaded.url);
          AppDialog.success('Cover Updated', 'Community cover banner has been updated.');
          onCommunityUpdated();
        } else {
          AppDialog.error('Upload Failed', uploaded.error || 'Could not upload cover image.');
        }
      }
    } catch {
      AppDialog.error('Error', 'Failed to pick cover image');
    } finally {
      setIsUploadingCover(false);
    }
  };

  // Save Settings
  const handleSaveSettings = async () => {
    if (name.trim().length < 3) {
      Alert.alert('Invalid Name', 'Community name must be at least 3 characters.');
      return;
    }

    try {
      setIsSavingSettings(true);
      const res = await CommunityService.updateCommunitySettings(community.id, {
        name: name.trim(),
        handle: handle.trim().replace(/^@/, '') || null,
        tagline: tagline.trim() || null,
        description: description.trim(),
        visibility,
        membership_mode: membershipMode,
        join_rule: membershipMode === 'direct_join' ? 'anyone_can_join' : 'request_to_join',
        avatar_url: avatarUrl,
        cover_url: coverUrl,
      });

      if (res.success) {
        AppDialog.success('Settings Saved', 'Community details updated successfully.');
        onCommunityUpdated();
      } else {
        AppDialog.error('Error', res.error || 'Failed to update settings');
      }
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Delete Community
  const handleDeleteCommunity = () => {
    if (!isOwner) {
      Alert.alert('Owner Only', 'Only the circle owner can delete this community.');
      return;
    }

    Alert.alert(
      'Delete Community',
      `Are you completely sure you want to permanently delete "${community.name}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Permanently',
          style: 'destructive',
          onPress: async () => {
            const res = await CommunityService.deleteCommunity(community.id);
            if (res.success) {
              AppAlert.alert('Community Deleted', 'The community was removed.');
              onClose();
              onCommunityDeleted();
            } else {
              Alert.alert('Error', res.error || 'Failed to delete community');
            }
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safeArea, { backgroundColor: isDark ? '#0A0D14' : colors.bg }]} edges={['top', 'bottom']}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.08)' : colors.border }]}>
          <TouchableOpacity onPress={onClose} style={styles.headerBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </TouchableOpacity>

          <View style={styles.headerTitleCol}>
            <View style={styles.headerBadgeRow}>
              <Text style={[styles.headerSub, { color: '#9CA3AF' }]}>CONTROL CENTER</Text>
            </View>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {community.name}
            </Text>
          </View>

          <View style={[styles.roleBadge, { backgroundColor: 'rgba(255, 255, 255, 0.08)' }]}>
            <Text style={[styles.roleBadgeText, { color: '#FFFFFF' }]}>{isOwner ? 'Owner' : 'Admin'}</Text>
          </View>
        </View>

        {/* 5 Core Management Hub Tabs (Section 10) */}
        <View style={[styles.tabBar, { borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.08)' : colors.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabBarContent}>
            {[
              {
                id: 'members' as ControlCenterTab,
                label: `Members & Roles (${members.length})`,
                icon: 'people-outline',
                badge: requests.length > 0 ? requests.length : undefined,
              },
              {
                id: 'activities' as ControlCenterTab,
                label: `Activities (${activities.length})`,
                icon: 'calendar-outline',
              },
              {
                id: 'content' as ControlCenterTab,
                label: `Content & Comms`,
                icon: 'newspaper-outline',
              },
              {
                id: 'moderation' as ControlCenterTab,
                label: `Safety & Reports (${reports.filter((r) => r.status === 'pending').length})`,
                icon: 'shield-outline',
                badge: reports.filter((r) => r.status === 'pending').length > 0 ? reports.filter((r) => r.status === 'pending').length : undefined,
              },
              ...(isOwner || community.user_role === 'admin'
                ? [{
                    id: 'settings' as ControlCenterTab,
                    label: 'Settings',
                    icon: 'settings-outline',
                  }]
                : []),
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  style={[styles.tabItem, isActive && [styles.tabItemActive, { borderBottomColor: '#FFFFFF' }]]}
                  onPress={() => setActiveTab(tab.id)}
                >
                  <Ionicons
                    name={tab.icon as any}
                    size={16}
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
                  {tab.badge ? (
                    <View style={styles.tabBadge}>
                      <Text style={styles.tabBadgeText}>{tab.badge}</Text>
                    </View>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Tab Body */}
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.contentContainer}>
          {/* ── HUB 1: MEMBERS & ROLES ── */}
          {activeTab === 'members' && (
            <View>
              {/* Custom Moderator Permissions Shortcut Card */}
              <TouchableOpacity
                style={[
                  styles.cardActionHighlight,
                  {
                    backgroundColor: isDark ? '#131823' : '#FFFFFF',
                    borderColor: 'rgba(167, 139, 250, 0.35)',
                  },
                ]}
                onPress={() => setIsModPermsModalVisible(true)}
                activeOpacity={0.85}
              >
                <View style={[styles.actionIconCircle, { backgroundColor: 'rgba(167, 139, 250, 0.15)' }]}>
                  <Ionicons name="options-outline" size={20} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.actionHighlightTitle, { color: colors.textPrimary }]}>
                    Custom Moderator Permissions
                  </Text>
                  <Text style={[styles.actionHighlightSub, { color: colors.textSecondary }]}>
                    Configure independent capabilities for circle moderators
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
              </TouchableOpacity>

              {/* Pending Join Requests Queue */}
              {requests.length > 0 && (
                <View style={styles.subSection}>
                  <View style={styles.sectionHeaderRow}>
                    <Text style={[styles.subSectionHeading, { color: colors.textPrimary }]}>
                      Pending Applications ({requests.length})
                    </Text>
                  </View>

                  {requests.map((req) => (
                    <View
                      key={req.id}
                      style={[
                        styles.card,
                        {
                          backgroundColor: isDark ? '#131823' : '#FFFFFF',
                          borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
                        },
                      ]}
                    >
                      <View style={styles.applicantRow}>
                        <Image
                          source={{
                            uri: req.profile?.avatar_url || getAvatarImageUrl(req.profile?.first_name || 'Applicant'),
                          }}
                          style={styles.avatarImg}
                        />
                        <View style={{ flex: 1, marginLeft: 12 }}>
                          <Text style={[styles.applicantName, { color: colors.textPrimary }]}>
                            {req.profile?.first_name} {req.profile?.last_name || ''}
                          </Text>
                          <Text style={[styles.applicantHandle, { color: colors.textSecondary }]}>
                            @{req.profile?.username || 'user'} • Applied{' '}
                            {new Date(req.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                          </Text>
                        </View>
                      </View>

                      {req.note ? (
                        <View style={[styles.noteBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F8FAFC' }]}>
                          <Text style={[styles.noteText, { color: colors.textSecondary }]}>"{req.note}"</Text>
                        </View>
                      ) : null}

                      <View style={styles.reqActionRow}>
                        <TouchableOpacity
                          style={[styles.smallBtnPrimary, { backgroundColor: '#FFFFFF' }]}
                          onPress={() => handleReviewRequest(req.id, 'accept')}
                        >
                          <Text style={[styles.smallBtnText, { color: '#0D1117' }]}>Approve</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.smallBtnSecondary, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}
                          onPress={() => handleReviewRequest(req.id, 'reject')}
                        >
                          <Text style={[styles.smallBtnText, { color: '#EF4444' }]}>Decline</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* All Members List with Role Assignment */}
              <View style={styles.subSection}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.subSectionHeading, { color: colors.textPrimary }]}>
                    All Members ({members.length})
                  </Text>
                </View>

                {/* Member Search Bar */}
                <View
                  style={[
                    styles.searchBar,
                    {
                      backgroundColor: isDark ? '#131823' : '#F9FAFB',
                      borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
                    },
                  ]}
                >
                  <Ionicons name="search" size={16} color={colors.textSecondary} style={{ marginRight: 8 }} />
                  <TextInput
                    style={[styles.searchInput, { color: colors.textPrimary }]}
                    placeholder="Search by name or handle..."
                    placeholderTextColor={colors.textSecondary}
                    value={memberSearch}
                    onChangeText={setMemberSearch}
                  />
                  {memberSearch.length > 0 && (
                    <TouchableOpacity onPress={() => setMemberSearch('')}>
                      <Ionicons name="close-circle" size={16} color={colors.textSecondary} />
                    </TouchableOpacity>
                  )}
                </View>

                {filteredMembers.map((m) => (
                  <View
                    key={m.id || m.user_id}
                    style={[
                      styles.memberRow,
                      { borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : colors.border },
                    ]}
                  >
                    <Image
                      source={{
                        uri: m.profile?.avatar_url || getAvatarImageUrl(m.profile?.first_name || 'Member'),
                      }}
                      style={styles.avatarImg}
                    />

                    <View style={styles.memberInfoCol}>
                      <View style={styles.nameRoleRow}>
                        <Text style={[styles.memberName, { color: colors.textPrimary }]}>
                          {m.profile?.first_name} {m.profile?.last_name || ''}
                        </Text>
                        <View
                          style={[
                            styles.rolePill,
                            {
                              backgroundColor:
                                m.role === 'owner'
                                  ? 'rgba(245, 158, 11, 0.15)'
                                  : m.role === 'admin'
                                  ? 'rgba(56, 189, 248, 0.15)'
                                  : m.role === 'moderator'
                                  ? 'rgba(167, 139, 250, 0.15)'
                                  : 'rgba(148, 163, 184, 0.15)',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.rolePillText,
                              {
                                color:
                                  m.role === 'owner'
                                    ? '#FFFFFF'
                                    : m.role === 'admin'
                                    ? '#FFFFFF'
                                    : m.role === 'moderator'
                                    ? '#FFFFFF'
                                    : '#94A3B8',
                              },
                            ]}
                          >
                            {m.role.toUpperCase()}
                          </Text>
                        </View>
                      </View>
                      <Text style={[styles.memberHandle, { color: colors.textSecondary }]}>
                        @{m.profile?.username || 'user'} • Joined{' '}
                        {new Date(m.joined_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                      </Text>
                    </View>

                    {m.role !== 'owner' && (
                      <View style={styles.memberActionGroup}>
                        <TouchableOpacity
                          style={[styles.iconBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}
                          onPress={() => handleChangeRole(m)}
                        >
                          <Ionicons name="shield-outline" size={15} color={colors.textPrimary} />
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.iconBtn, { backgroundColor: 'rgba(239, 68, 68, 0.1)' }]}
                          onPress={() => handleRemoveMember(m)}
                        >
                          <Ionicons name="trash-outline" size={15} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* ── HUB 2: ACTIVITY MANAGEMENT ── */}
          {activeTab === 'activities' && (
            <View>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.subSectionHeading, { color: colors.textPrimary }]}>
                  Community Activities ({activities.length})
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
                  <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                    Create activities, sports matches, and meetups for circle members.
                  </Text>
                </View>
              ) : (
                activities.map((act) => (
                  <TouchableOpacity
                    key={act.id}
                    activeOpacity={0.78}
                    onPress={() => onOpenActivity?.(act.id)}
                    style={[
                      styles.card,
                      {
                        backgroundColor: isDark ? '#131823' : '#FFFFFF',
                        borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.actTitle, { color: colors.textPrimary }]}>{act.title}</Text>
                        <Text style={[styles.actSub, { color: colors.textSecondary }]}>
                          {new Date(act.scheduled_at).toLocaleDateString([], {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          • {act.location_name || 'Bengaluru'}
                        </Text>
                        <View style={styles.actFooterRow}>
                          <Text style={[styles.actSpots, { color: '#FFFFFF' }]}>
                            {act.participants?.length || 0} participants going
                          </Text>
                        </View>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}

          {/* ── HUB 3: CONTENT & COMMUNICATION ── */}
          {activeTab === 'content' && (
            <View>
              {/* Welcome Message Card */}
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: isDark ? '#131823' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
                  },
                ]}
              >
                <Text style={[styles.cardHeaderTitle, { color: colors.textPrimary }]}>
                  Welcome Message for New Members
                </Text>
                <Text style={[styles.cardHeaderSub, { color: colors.textSecondary }]}>
                  Displayed to members upon joining this community.
                </Text>
                <TextInput
                  style={[
                    styles.textArea,
                    {
                      backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F9FAFB',
                      borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
                      color: colors.textPrimary,
                    },
                  ]}
                  placeholder="Welcome to our circle! Introduce yourself in the discussions..."
                  placeholderTextColor={colors.textSecondary}
                  value={welcomeMessage}
                  onChangeText={setWelcomeMessage}
                  multiline
                  numberOfLines={3}
                />
                <TouchableOpacity
                  style={[styles.smallBtnPrimary, { backgroundColor: '#FFFFFF', marginTop: 10 }]}
                  onPress={handleSaveWelcomeMessage}
                  disabled={isSavingWelcomeMsg}
                >
                  {isSavingWelcomeMsg ? (
                    <ActivityIndicator size="small" color="#0D1117" />
                  ) : (
                    <Text style={[styles.smallBtnText, { color: '#0D1117' }]}>Save Welcome Message</Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* Discussions & Announcements Moderation */}
              <View style={[styles.subSection, { marginTop: 16 }]}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.subSectionHeading, { color: colors.textPrimary }]}>
                    Discussions & Announcements ({discussions.length})
                  </Text>
                  {onOpenCreateDiscussion && (
                    <TouchableOpacity
                      style={[styles.smallPillBtn, { backgroundColor: '#FFFFFF' }]}
                      onPress={() => {
                        onClose();
                        onOpenCreateDiscussion();
                      }}
                    >
                      <Ionicons name="megaphone-outline" size={13} color="#0D1117" />
                      <Text style={[styles.smallPillBtnText, { color: '#0D1117' }]}>+ Announcement</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {discussions.map((d) => (
                  <TouchableOpacity
                    key={d.id}
                    activeOpacity={0.78}
                    onPress={() => onOpenDiscussion?.(d.id)}
                    style={[
                      styles.card,
                      {
                        backgroundColor: isDark ? '#131823' : '#FFFFFF',
                        borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
                      },
                    ]}
                  >
                    <View style={styles.nameRoleRow}>
                      <View style={[styles.rolePill, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}>
                        <Text style={[styles.rolePillText, { color: '#FFFFFF' }]}>{d.type.toUpperCase()}</Text>
                      </View>
                      {d.is_pinned && (
                        <View style={[styles.rolePill, { backgroundColor: 'rgba(251, 191, 36, 0.15)' }]}>
                          <Text style={[styles.rolePillText, { color: '#FBBF24' }]}>PINNED</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.actTitle, { color: colors.textPrimary, marginTop: 6 }]}>{d.title}</Text>
                    <Text style={[styles.actSub, { color: colors.textSecondary }]}>
                      By {d.author?.first_name || 'Member'} •{' '}
                      {new Date(d.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </Text>
                    <View style={[styles.reqActionRow, { marginTop: 10 }]}>
                      <TouchableOpacity
                        style={[styles.smallBtnSecondary, { backgroundColor: 'rgba(255,255,255,0.08)' }]}
                        onPress={async () => {
                          const ok = await CommunityDiscussionService.togglePinDiscussion(d.id, !d.is_pinned);
                          if (ok) {
                            loadManagementData();
                            onCommunityUpdated();
                          } else {
                            AppAlert.alert('Error', 'Could not update pin state');
                          }
                        }}
                      >
                        <Text style={[styles.smallBtnText, { color: colors.textPrimary }]}>
                          {d.is_pinned ? 'Unpin' : 'Pin'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.smallBtnSecondary, { backgroundColor: 'rgba(239, 68, 68, 0.14)' }]}
                        onPress={async () => {
                          const confirmed = await AppDialog.confirm({
                            title: 'Delete Post',
                            message: `Remove "${d.title}" from the community feed?`,
                            confirmText: 'Delete',
                            cancelText: 'Cancel',
                            isDestructive: true,
                          });
                          if (!confirmed) return;
                          const ok = await CommunityDiscussionService.deleteDiscussion(d.id);
                          if (ok) {
                            loadManagementData();
                            onCommunityUpdated();
                          } else {
                            AppAlert.alert('Error', 'Could not delete post');
                          }
                        }}
                      >
                        <Text style={[styles.smallBtnText, { color: '#EF4444' }]}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* ── HUB 4: MODERATION & SAFETY ── */}
          {activeTab === 'moderation' && (
            <View>
              {/* Reports Queue */}
              <View style={styles.subSection}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.subSectionHeading, { color: colors.textPrimary }]}>
                    Safety Reports Queue ({reports.length})
                  </Text>
                </View>

                {reports.length === 0 ? (
                  <View style={[styles.emptyCard, { backgroundColor: isDark ? '#131823' : '#F9FAFB' }]}>
                    <Ionicons name="shield-checkmark-outline" size={38} color="#FFFFFF" />
                    <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>Reports Queue Clean</Text>
                    <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                      No members or posts have been reported in this circle.
                    </Text>
                  </View>
                ) : (
                  reports.map((report) => (
                    <View
                      key={report.id}
                      style={[
                        styles.card,
                        {
                          backgroundColor: isDark ? '#131823' : '#FFFFFF',
                          borderColor:
                            report.status === 'pending'
                              ? 'rgba(239, 68, 68, 0.35)'
                              : isDark
                              ? 'rgba(255,255,255,0.08)'
                              : colors.border,
                        },
                      ]}
                    >
                      <View style={styles.nameRoleRow}>
                        <View style={[styles.rolePill, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
                          <Text style={[styles.rolePillText, { color: '#EF4444' }]}>
                            {report.target_type.toUpperCase()}
                          </Text>
                        </View>
                        <Text style={[styles.rolePillText, { color: colors.textSecondary }]}>
                          Status: {report.status.toUpperCase()}
                        </Text>
                      </View>
                      <Text style={[styles.actTitle, { color: colors.textPrimary, marginTop: 6 }]}>
                        Reason: {report.reason}
                      </Text>
                      {report.details ? (
                        <Text style={[styles.actSub, { color: colors.textSecondary }]}>
                          "{report.details}"
                        </Text>
                      ) : null}

                      {report.status === 'pending' && (
                        <View style={[styles.reqActionRow, { marginTop: 10 }]}>
                          <TouchableOpacity
                            style={[styles.smallBtnPrimary, { backgroundColor: '#FFFFFF' }]}
                            onPress={() => handleUpdateReportStatus(report.id, 'actioned')}
                          >
                            <Text style={[styles.smallBtnText, { color: '#0D1117' }]}>Mark Actioned</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={[styles.smallBtnSecondary, { backgroundColor: 'rgba(255,255,255,0.08)' }]}
                            onPress={() => handleUpdateReportStatus(report.id, 'dismissed')}
                          >
                            <Text style={[styles.smallBtnText, { color: colors.textSecondary }]}>Dismiss</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  ))
                )}
              </View>

              {/* Guidelines & Rules Editor */}
              <View style={[styles.subSection, { marginTop: 16 }]}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.subSectionHeading, { color: colors.textPrimary }]}>
                    Community Guidelines ({rules.length})
                  </Text>
                  <TouchableOpacity
                    style={[styles.smallPillBtn, { backgroundColor: '#FFFFFF' }]}
                    onPress={() => setIsAddingRule(!isAddingRule)}
                  >
                    <Ionicons name={isAddingRule ? 'close' : 'add'} size={14} color="#0D1117" />
                    <Text style={[styles.smallPillBtnText, { color: '#0D1117' }]}>
                      {isAddingRule ? 'Cancel' : '+ Add Rule'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {isAddingRule && (
                  <View
                    style={[
                      styles.card,
                      {
                        backgroundColor: isDark ? '#131823' : '#FFFFFF',
                        borderColor: '#FFFFFF',
                        marginBottom: 12,
                      },
                    ]}
                  >
                    <Text style={[styles.inputLabel, { color: colors.textPrimary }]}>Rule Title</Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F9FAFB',
                          borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
                          color: colors.textPrimary,
                        },
                      ]}
                      placeholder="e.g. Respect everyone"
                      placeholderTextColor={colors.textSecondary}
                      value={newRuleTitle}
                      onChangeText={setNewRuleTitle}
                    />

                    <Text style={[styles.inputLabel, { color: colors.textPrimary, marginTop: 10 }]}>
                      Description
                    </Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F9FAFB',
                          borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
                          color: colors.textPrimary,
                        },
                      ]}
                      placeholder="Brief explanation of the guideline"
                      placeholderTextColor={colors.textSecondary}
                      value={newRuleDesc}
                      onChangeText={setNewRuleDesc}
                    />

                    <TouchableOpacity
                      style={[styles.smallBtnPrimary, { backgroundColor: '#FFFFFF', marginTop: 12 }]}
                      onPress={handleAddRule}
                    >
                      <Text style={[styles.smallBtnText, { color: '#0D1117' }]}>Save Guideline</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {rules.map((rule, idx) => (
                  <View
                    key={rule.id || idx}
                    style={[
                      styles.card,
                      {
                        backgroundColor: isDark ? '#131823' : '#FFFFFF',
                        borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
                      },
                    ]}
                  >
                    <View style={styles.sectionHeaderRow}>
                      <Text style={[styles.actTitle, { color: colors.textPrimary }]}>
                        {idx + 1}. {rule.title}
                      </Text>
                      <TouchableOpacity onPress={() => handleRemoveRule(rule.id || String(idx))}>
                        <Ionicons name="trash-outline" size={15} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                    {rule.description ? (
                      <Text style={[styles.actSub, { color: colors.textSecondary, marginTop: 4 }]}>
                        {rule.description}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* ── HUB 5: COMMUNITY SETTINGS ── */}
          {activeTab === 'settings' && (
            <View>
              {/* Logo & Cover Banner Controls */}
              <View style={styles.subSection}>
                <Text style={[styles.subSectionHeading, { color: colors.textPrimary }]}>
                  Community Identity
                </Text>

                <View style={styles.assetsRow}>
                  {/* Custom Logo Upload */}
                  <View style={styles.assetCol}>
                    <Text style={[styles.inputLabel, { color: colors.textPrimary }]}>Custom Logo</Text>
                    <TouchableOpacity
                      style={[
                        styles.logoContainer,
                        {
                          backgroundColor: isDark ? '#131823' : '#F1F5F9',
                          borderColor: isDark ? 'rgba(255,255,255,0.1)' : colors.border,
                        },
                      ]}
                      onPress={handlePickLogo}
                      disabled={isUploadingLogo}
                    >
                      {avatarUrl ? (
                        <Image source={{ uri: avatarUrl }} style={styles.logoImg} />
                      ) : (
                        <Ionicons name="camera-outline" size={24} color={colors.textSecondary} />
                      )}
                      {isUploadingLogo && (
                        <View style={styles.uploadingScrim}>
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        </View>
                      )}
                    </TouchableOpacity>
                  </View>

                  {/* Cover Banner Upload */}
                  <View style={[styles.assetCol, { flex: 2 }]}>
                    <Text style={[styles.inputLabel, { color: colors.textPrimary }]}>Cover Banner</Text>
                    <TouchableOpacity
                      style={[
                        styles.coverContainer,
                        {
                          backgroundColor: isDark ? '#131823' : '#F1F5F9',
                          borderColor: isDark ? 'rgba(255,255,255,0.1)' : colors.border,
                        },
                      ]}
                      onPress={handlePickCover}
                      disabled={isUploadingCover}
                    >
                      {coverUrl ? (
                        <Image source={{ uri: coverUrl }} style={styles.coverImg} />
                      ) : (
                        <Ionicons name="image-outline" size={24} color={colors.textSecondary} />
                      )}
                      {isUploadingCover && (
                        <View style={styles.uploadingScrim}>
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        </View>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* Text Fields */}
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.textPrimary }]}>Community Name</Text>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: isDark ? '#131823' : '#F9FAFB',
                      borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
                      color: colors.textPrimary,
                    },
                  ]}
                  value={name}
                  onChangeText={setName}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.textPrimary }]}>Handle</Text>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: isDark ? '#131823' : '#F9FAFB',
                      borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
                      color: colors.textPrimary,
                    },
                  ]}
                  placeholder="e.g. runners_circle"
                  placeholderTextColor={colors.textSecondary}
                  value={handle}
                  onChangeText={setHandle}
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.textPrimary }]}>Tagline</Text>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: isDark ? '#131823' : '#F9FAFB',
                      borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
                      color: colors.textPrimary,
                    },
                  ]}
                  placeholder="One sentence summary of the circle"
                  placeholderTextColor={colors.textSecondary}
                  value={tagline}
                  onChangeText={setTagline}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.textPrimary }]}>Description</Text>
                <TextInput
                  style={[
                    styles.textArea,
                    {
                      backgroundColor: isDark ? '#131823' : '#F9FAFB',
                      borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
                      color: colors.textPrimary,
                    },
                  ]}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={4}
                />
              </View>

              {/* Visibility & Membership Mode */}
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.textPrimary }]}>Visibility</Text>
                <View style={styles.toggleRow}>
                  {[
                    { id: 'public' as const, label: 'Public' },
                    { id: 'private' as const, label: 'Private' },
                  ].map((v) => (
                    <TouchableOpacity
                      key={v.id}
                      style={[
                        styles.togglePill,
                        {
                          backgroundColor:
                            visibility === v.id
                              ? '#FFFFFF'
                              : isDark
                              ? 'rgba(255,255,255,0.06)'
                              : '#F1F5F9',
                        },
                      ]}
                      onPress={() => setVisibility(v.id)}
                    >
                      <Text
                        style={[
                          styles.togglePillText,
                          { color: visibility === v.id ? '#0D1117' : colors.textSecondary },
                        ]}
                      >
                        {v.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.textPrimary }]}>Joining Rule</Text>
                <View style={styles.toggleRow}>
                  {[
                    { id: 'direct_join' as const, label: 'Direct Join' },
                    { id: 'request_to_join' as const, label: 'Require Approval' },
                  ].map((m) => (
                    <TouchableOpacity
                      key={m.id}
                      style={[
                        styles.togglePill,
                        {
                          backgroundColor:
                            membershipMode === m.id
                              ? '#FFFFFF'
                              : isDark
                              ? 'rgba(255,255,255,0.06)'
                              : '#F1F5F9',
                        },
                      ]}
                      onPress={() => setMembershipMode(m.id)}
                    >
                      <Text
                        style={[
                          styles.togglePillText,
                          { color: membershipMode === m.id ? '#0D1117' : colors.textSecondary },
                        ]}
                      >
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: '#FFFFFF', opacity: isSavingSettings ? 0.7 : 1 }]}
                onPress={handleSaveSettings}
                disabled={isSavingSettings}
              >
                {isSavingSettings ? (
                  <ActivityIndicator size="small" color="#0D1117" />
                ) : (
                  <Text style={styles.saveBtnText}>Save All Settings</Text>
                )}
              </TouchableOpacity>

              {/* Danger Zone */}
              {isOwner && (
                <View
                  style={[
                    styles.dangerZone,
                    {
                      backgroundColor: 'rgba(239, 68, 68, 0.05)',
                      borderColor: 'rgba(239, 68, 68, 0.25)',
                    },
                  ]}
                >
                  <Text style={styles.dangerZoneTitle}>DANGER ZONE</Text>
                  <Text style={[styles.dangerZoneSub, { color: colors.textSecondary }]}>
                    Permanently delete this community and remove all discussions, member relationships, and files.
                  </Text>
                  <TouchableOpacity style={styles.deleteBtn} onPress={handleDeleteCommunity}>
                    <Ionicons name="trash-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.deleteBtnText}>Delete Community</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        </ScrollView>

        {/* ── MODAL: CUSTOM MODERATOR PERMISSIONS EDITOR (SECTION 9) ── */}
        <Modal
          visible={isModPermsModalVisible}
          animationType="slide"
          presentationStyle="formSheet"
          onRequestClose={() => setIsModPermsModalVisible(false)}
        >
          <SafeAreaView
            style={[styles.safeArea, { backgroundColor: isDark ? '#0A0D14' : colors.bg }]}
            edges={['top', 'bottom']}
          >
            <View style={[styles.header, { borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.08)' : colors.border }]}>
              <TouchableOpacity onPress={() => setIsModPermsModalVisible(false)} style={styles.headerBtn}>
                <Ionicons name="close" size={22} color={colors.textPrimary} />
              </TouchableOpacity>
              <View style={styles.headerTitleCol}>
                <Text style={[styles.headerSub, { color: '#FFFFFF' }]}>CUSTOM PERMISSIONS</Text>
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Moderator Capabilities</Text>
              </View>
            </View>

            <ScrollView contentContainerStyle={styles.contentContainer}>
              <Text style={[styles.subSectionHeading, { color: colors.textPrimary }]}>
                Preset Permission Profiles
              </Text>
              <View style={styles.presetRow}>
                <TouchableOpacity
                  style={[styles.presetChip, { backgroundColor: isDark ? '#131823' : '#F1F5F9' }]}
                  onPress={() => applyModPreset('content')}
                >
                  <Ionicons name="newspaper-outline" size={14} color="#FFFFFF" />
                  <Text style={[styles.presetChipText, { color: colors.textPrimary }]}>Content Mod</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.presetChip, { backgroundColor: isDark ? '#131823' : '#F1F5F9' }]}
                  onPress={() => applyModPreset('host')}
                >
                  <Ionicons name="calendar-outline" size={14} color="#FFFFFF" />
                  <Text style={[styles.presetChipText, { color: colors.textPrimary }]}>Host Mod</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.presetChip, { backgroundColor: isDark ? '#131823' : '#F1F5F9' }]}
                  onPress={() => applyModPreset('full')}
                >
                  <Ionicons name="shield-checkmark-outline" size={14} color="#FFFFFF" />
                  <Text style={[styles.presetChipText, { color: colors.textPrimary }]}>Full Mod</Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.subSectionHeading, { color: colors.textPrimary, marginTop: 20 }]}>
                Independent Capabilities
              </Text>

              {[
                { key: 'view_reports', label: 'View Reports Queue', desc: 'Inspect safety and harassment reports' },
                { key: 'moderate_content', label: 'Moderate Posts & Content', desc: 'Delete spam or abusive discussion posts' },
                { key: 'manage_discussions', label: 'Manage & Pin Discussions', desc: 'Pin important topics to feed top' },
                { key: 'review_applications', label: 'Review Join Applications', desc: 'Approve or decline prospective members' },
                { key: 'organize_activities', label: 'Organize Activities', desc: 'Create and manage community meetups' },
                { key: 'moderate_chat', label: 'Moderate Group Chat', desc: 'Delete chat messages and enforce safety' },
                { key: 'publish_announcements', label: 'Publish Announcements', desc: 'Broadcast official alerts to members' },
              ].map((perm) => (
                <View
                  key={perm.key}
                  style={[
                    styles.permRow,
                    { borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : colors.border },
                  ]}
                >
                  <View style={{ flex: 1, marginRight: 12 }}>
                    <Text style={[styles.permLabel, { color: colors.textPrimary }]}>{perm.label}</Text>
                    <Text style={[styles.permDesc, { color: colors.textSecondary }]}>{perm.desc}</Text>
                  </View>
                  <Switch
                    value={Boolean(modPerms[perm.key])}
                    onValueChange={(val) => setModPerms((prev) => ({ ...prev, [perm.key]: val }))}
                    trackColor={{ false: isDark ? '#27272A' : '#E2E8F0', true: '#FFFFFF' }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              ))}

              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: '#FFFFFF', marginTop: 24 }]}
                onPress={handleSaveModPerms}
                disabled={isSavingModPerms}
              >
                {isSavingModPerms ? (
                  <ActivityIndicator size="small" color="#0D1117" />
                ) : (
                  <Text style={[styles.saveBtnText, { color: '#0D1117' }]}>Save Moderator Permissions</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </SafeAreaView>
        </Modal>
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
  headerBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerSub: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.8,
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
  tabBadge: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 8,
    marginLeft: 6,
  },
  tabBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  cardActionHighlight: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: Radii.lg,
    borderWidth: 1,
    marginBottom: 16,
    gap: 12,
  },
  actionIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionHighlightTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  actionHighlightSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 2,
  },
  subSection: {
    marginBottom: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  subSectionHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  smallPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  smallPillBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  card: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
  },
  cardHeaderTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  cardHeaderSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 2,
    marginBottom: 10,
  },
  applicantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  avatarImg: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  applicantName: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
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
  smallBtnPrimary: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.button,
  },
  smallBtnSecondary: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.button,
  },
  smallBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: Radii.button,
    borderWidth: 1,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    height: '100%',
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  memberInfoCol: {
    flex: 1,
    marginLeft: 12,
  },
  nameRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  memberName: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  memberHandle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 2,
  },
  rolePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radii.full,
  },
  rolePillText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
  },
  memberActionGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  actSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 3,
  },
  actSpots: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  actFooterRow: {
    marginTop: 8,
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 30,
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
  assetsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  assetCol: {
    flex: 1,
  },
  logoContainer: {
    width: 80,
    height: 80,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImg: {
    width: '100%',
    height: '100%',
  },
  coverContainer: {
    height: 80,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverImg: {
    width: '100%',
    height: '100%',
  },
  uploadingScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    marginBottom: 6,
  },
  textInput: {
    height: 46,
    borderRadius: Radii.button,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  textArea: {
    minHeight: 80,
    borderRadius: Radii.button,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  togglePill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Radii.button,
  },
  togglePillText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
  saveBtn: {
    height: 46,
    borderRadius: Radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    marginBottom: 20,
  },
  saveBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#0D1117',
  },
  dangerZone: {
    padding: 16,
    borderRadius: Radii.lg,
    borderWidth: 1,
    marginTop: 10,
  },
  dangerZoneTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#EF4444',
    letterSpacing: 0.5,
  },
  dangerZoneSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 4,
    marginBottom: 12,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EF4444',
    paddingVertical: 10,
    borderRadius: Radii.button,
  },
  deleteBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.button,
  },
  presetChipText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  permLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
  permDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 2,
  },
});
