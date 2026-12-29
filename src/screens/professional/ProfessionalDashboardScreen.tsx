// src/screens/professional/ProfessionalDashboardScreen.tsx
// Professional Workspace Dashboard — Mobile-first, Dark Theme, Organizations, and Event Operations

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuth } from '../../hooks/useAuth';
import { ProfessionalService } from '../../services/professional.service';
import type {
  OrganizationMemberRow,
  OrganizationRow,
  ProfessionalDashboardStats,
  OrgRole,
} from '../../types/professional';
import type { ActivityRow } from '../../types/database';
import { DEFAULT_ACTIVITY_BANNER } from '../../constants/images';

export function ProfessionalDashboardScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Organizations
  const [organizations, setOrganizations] = useState<OrganizationMemberRow[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(
    route.params?.organizationId || null
  );
  const [selectedOrg, setSelectedOrg] = useState<OrganizationRow | null>(null);

  // Dashboard Stats & Events
  const [stats, setStats] = useState<ProfessionalDashboardStats | null>(null);
  const [events, setEvents] = useState<ActivityRow[]>([]);
  const [eventFilter, setEventFilter] = useState<'all' | 'upcoming' | 'drafts' | 'ended'>('all');

  // Org Create Modal
  const [isCreateOrgModalVisible, setIsCreateOrgModalVisible] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgDesc, setNewOrgDesc] = useState('');
  const [newOrgLocation, setNewOrgLocation] = useState('');
  const [isCreatingOrg, setIsCreatingOrg] = useState(false);

  // Team Management Modal
  const [isTeamModalVisible, setIsTeamModalVisible] = useState(false);
  const [teamMembers, setTeamMembers] = useState<OrganizationMemberRow[]>([]);
  const [inviteUserId, setInviteUserId] = useState('');
  const [inviteRole, setInviteRole] = useState<OrgRole>('reviewer');

  const loadDashboard = useCallback(async () => {
    if (!user?.id) return;
    try {
      setLoading(true);
      const orgs = await ProfessionalService.getMyOrganizations(user.id);
      setOrganizations(orgs);

      let currentOrg: OrganizationRow | null = null;
      if (selectedOrgId) {
        currentOrg = await ProfessionalService.getOrganization(selectedOrgId);
        setSelectedOrg(currentOrg);
      } else {
        setSelectedOrg(null);
      }

      const [statsRes, eventsRes] = await Promise.all([
        ProfessionalService.getProfessionalDashboardStats(user.id, selectedOrgId),
        ProfessionalService.getProfessionalEvents(user.id, selectedOrgId),
      ]);

      setStats(statsRes);
      setEvents(eventsRes);

      if (selectedOrgId) {
        const members = await ProfessionalService.getOrgMembers(selectedOrgId);
        setTeamMembers(members);
      }
    } catch (err) {
      console.warn('[ProfessionalDashboardScreen] loadDashboard error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id, selectedOrgId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadDashboard();
  };

  const handleCreateOrganization = async () => {
    if (!newOrgName.trim() || !user?.id) {
      Alert.alert('Required', 'Please provide an organization name.');
      return;
    }

    try {
      setIsCreatingOrg(true);
      const newOrg = await ProfessionalService.createOrganization(
        user.id,
        newOrgName.trim(),
        newOrgDesc.trim(),
        undefined,
        newOrgLocation.trim()
      );
      Alert.alert('Organization Created', `Welcome to ${newOrg.name}!`);
      setIsCreateOrgModalVisible(false);
      setNewOrgName('');
      setNewOrgDesc('');
      setSelectedOrgId(newOrg.id);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not create organization.');
    } finally {
      setIsCreatingOrg(false);
    }
  };

  const handleInviteMember = async () => {
    if (!selectedOrgId || !inviteUserId.trim()) {
      Alert.alert('Required', 'Please provide the user ID or email to invite.');
      return;
    }

    try {
      await ProfessionalService.inviteOrgMember(selectedOrgId, inviteUserId.trim(), inviteRole);
      Alert.alert('Member Added', 'User has been assigned to the organization.');
      setInviteUserId('');
      const updatedMembers = await ProfessionalService.getOrgMembers(selectedOrgId);
      setTeamMembers(updatedMembers);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not add team member.');
    }
  };

  // Filter events
  const filteredEvents = events.filter((e) => {
    const isEnded = new Date(e.end_at).getTime() <= Date.now();
    const isDraft = (e as any).approval_status === 'pending_approval';

    if (eventFilter === 'upcoming') return !isEnded && !isDraft && e.status !== 'cancelled';
    if (eventFilter === 'drafts') return isDraft;
    if (eventFilter === 'ended') return isEnded;
    return true;
  });

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Professional Workspace</Text>
        <TouchableOpacity
          style={styles.reputationHeaderBtn}
          onPress={() =>
            navigation.navigate('ReputationDetail', {
              entityType: selectedOrgId ? 'organization' : 'organizer',
              entityId: selectedOrgId || user?.id,
            })
          }
        >
          <Ionicons name="shield-checkmark" size={16} color="#00E676" />
          <Text style={styles.reputationHeaderScore}>{stats?.reputationScore ?? 100}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#FFFFFF" />
        }
      >
        {/* Workspace Identity & Mode Switcher */}
        <View style={styles.identityCard}>
          <View style={styles.identityTopRow}>
            <View style={styles.identityIconBox}>
              <Ionicons
                name={selectedOrgId ? 'business' : 'briefcase'}
                size={22}
                color="#087BFF"
              />
            </View>
            <View style={styles.identityTextCol}>
              <Text style={styles.identityName}>
                {selectedOrg ? selectedOrg.name : 'Personal Professional Mode'}
              </Text>
              <Text style={styles.identitySubtitle}>
                {selectedOrg ? selectedOrg.location || 'Organization Workspace' : 'Hosting under your personal profile'}
              </Text>
            </View>
          </View>

          {/* Verification Badge - Honest Display */}
          {selectedOrg && (
            <View style={styles.verificationRow}>
              <View
                style={[
                  styles.verificationBadge,
                  selectedOrg.verification_status === 'verified'
                    ? styles.verifiedBadge
                    : styles.unverifiedBadge,
                ]}
              >
                <Ionicons
                  name={
                    selectedOrg.verification_status === 'verified'
                      ? 'shield-checkmark'
                      : 'shield-outline'
                  }
                  size={12}
                  color={
                    selectedOrg.verification_status === 'verified'
                      ? '#00E676'
                      : '#888888'
                  }
                />
                <Text
                  style={[
                    styles.verificationText,
                    selectedOrg.verification_status === 'verified'
                      ? styles.verifiedText
                      : styles.unverifiedText,
                  ]}
                >
                  {selectedOrg.verification_status === 'verified'
                    ? 'Verified Organization'
                    : selectedOrg.verification_status === 'verification_pending'
                    ? 'Verification Pending'
                    : 'Unverified Organization'}
                </Text>
              </View>

              {/* Team Management Shortcut */}
              <TouchableOpacity
                style={styles.teamShortcutBtn}
                onPress={() => setIsTeamModalVisible(true)}
              >
                <Ionicons name="people-outline" size={14} color="#FFFFFF" />
                <Text style={styles.teamShortcutText}>Team ({teamMembers.length})</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Account Switcher Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.switcherRow}
          >
            <TouchableOpacity
              style={[
                styles.switcherPill,
                !selectedOrgId && styles.switcherPillActive,
              ]}
              onPress={() => setSelectedOrgId(null)}
            >
              <Text
                style={[
                  styles.switcherPillText,
                  !selectedOrgId && styles.switcherPillTextActive,
                ]}
              >
                Personal
              </Text>
            </TouchableOpacity>

            {organizations.map((m) => {
              const isSelected = selectedOrgId === m.organization_id;
              return (
                <TouchableOpacity
                  key={m.id}
                  style={[
                    styles.switcherPill,
                    isSelected && styles.switcherPillActive,
                  ]}
                  onPress={() => setSelectedOrgId(m.organization_id)}
                >
                  <Text
                    style={[
                      styles.switcherPillText,
                      isSelected && styles.switcherPillTextActive,
                    ]}
                  >
                    {m.organization?.name || 'Organization'}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              style={styles.createOrgPill}
              onPress={() => setIsCreateOrgModalVisible(true)}
            >
              <Ionicons name="add" size={14} color="#087BFF" />
              <Text style={styles.createOrgPillText}>New Org</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Overview Metric Cards */}
        <View style={styles.metricsGrid}>
          <View style={styles.metricCard}>
            <Text style={styles.metricValue}>{stats?.upcomingEventsCount ?? 0}</Text>
            <Text style={styles.metricLabel}>Upcoming Events</Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={styles.metricValue}>{stats?.totalRegistrationsCount ?? 0}</Text>
            <Text style={styles.metricLabel}>Total Registrations</Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={[styles.metricValue, { color: '#FF9500' }]}>
              {stats?.pendingReviewCount ?? 0}
            </Text>
            <Text style={styles.metricLabel}>Awaiting Review</Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={[styles.metricValue, { color: '#00E676' }]}>
              {stats?.acceptedCount ?? 0}
            </Text>
            <Text style={styles.metricLabel}>Accepted</Text>
          </View>
        </View>

        {/* Quick Action Shortcuts */}
        <View style={styles.quickActionsRow}>
          <TouchableOpacity
            style={styles.primaryActionBtn}
            onPress={() =>
              navigation.navigate('ProfessionalEventBuilder', {
                organizationId: selectedOrgId || undefined,
              })
            }
          >
            <Ionicons name="add-circle" size={18} color="#FFFFFF" />
            <Text style={styles.primaryActionText}>Create Professional Event</Text>
          </TouchableOpacity>
        </View>

        {/* Professional Events Section */}
        <View style={styles.eventsSection}>
          <View style={styles.eventsSectionHeader}>
            <Text style={styles.sectionTitle}>My Managed Events ({events.length})</Text>
          </View>

          {/* Event Filter Tabs */}
          <View style={styles.filterTabsRow}>
            {(['all', 'upcoming', 'drafts', 'ended'] as const).map((tab) => (
              <TouchableOpacity
                key={tab}
                style={[styles.filterTab, eventFilter === tab && styles.filterTabActive]}
                onPress={() => setEventFilter(tab)}
              >
                <Text
                  style={[
                    styles.filterTabText,
                    eventFilter === tab && styles.filterTabTextActive,
                  ]}
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {loading ? (
            <View style={styles.eventsLoader}>
              <ActivityIndicator size="small" color="#FFFFFF" />
            </View>
          ) : filteredEvents.length === 0 ? (
            <View style={styles.emptyEventsBox}>
              <Ionicons name="calendar-outline" size={32} color="#64748B" />
              <Text style={styles.emptyEventsTitle}>No events in this category</Text>
              <Text style={styles.emptyEventsText}>
                Create workshops, hackathons, competitions, or club sessions.
              </Text>
            </View>
          ) : (
            filteredEvents.map((act) => {
              const banner = act.photo_url || DEFAULT_ACTIVITY_BANNER;
              const isApplication = act.registration_mode === 'application';
              const dateFormatted = new Date(act.scheduled_at).toLocaleDateString(undefined, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <View key={act.id} style={styles.eventItemCard}>
                  <Image source={{ uri: banner }} style={styles.eventThumb} />
                  <View style={styles.eventDetails}>
                    <Text style={styles.eventTitle} numberOfLines={1}>
                      {act.title}
                    </Text>
                    <Text style={styles.eventDate}>{dateFormatted}</Text>
                    <Text style={styles.eventVenue} numberOfLines={1}>
                      {act.location_name || 'Online / Venue'}
                    </Text>

                    <View style={styles.eventBadgeRow}>
                      <View style={styles.eventModeBadge}>
                        <Text style={styles.eventModeText}>
                          {isApplication ? 'Application Form' : 'Instant Join'}
                        </Text>
                      </View>
                      {act.max_participants && (
                        <Text style={styles.capacityText}>Cap: {act.max_participants}</Text>
                      )}
                    </View>

                    {/* Operational Action Buttons */}
                    <View style={styles.cardActionsRow}>
                      <TouchableOpacity
                        style={styles.cardActionPill}
                        onPress={() =>
                          navigation.navigate('ManageEventApplications', {
                            activityId: act.id,
                            activityTitle: act.title,
                          })
                        }
                      >
                        <Ionicons name="people" size={13} color="#FFFFFF" />
                        <Text style={styles.cardActionPillText}>Applicants</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.cardActionPill}
                        onPress={() =>
                          navigation.navigate('AttendanceManagement', {
                            activityId: act.id,
                            activityTitle: act.title,
                          })
                        }
                      >
                        <Ionicons name="checkbox-outline" size={13} color="#FFFFFF" />
                        <Text style={styles.cardActionPillText}>Attendance</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Create Organization Modal */}
      <Modal
        visible={isCreateOrgModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsCreateOrgModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Ionicons name="business" size={20} color="#087BFF" />
              <Text style={styles.modalTitle}>Create Organization</Text>
            </View>

            <Text style={styles.inputLabel}>Organization Name *</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Bangalore Coders Club"
              placeholderTextColor="#64748B"
              value={newOrgName}
              onChangeText={setNewOrgName}
            />

            <Text style={styles.inputLabel}>Location / City</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Bangalore, India"
              placeholderTextColor="#64748B"
              value={newOrgLocation}
              onChangeText={setNewOrgLocation}
            />

            <Text style={styles.inputLabel}>Description</Text>
            <TextInput
              style={[styles.modalInput, { minHeight: 60 }]}
              placeholder="About your club, community, or company..."
              placeholderTextColor="#64748B"
              value={newOrgDesc}
              onChangeText={setNewOrgDesc}
              multiline
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsCreateOrgModalVisible(false)}
                disabled={isCreatingOrg}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalConfirmBtn}
                onPress={handleCreateOrganization}
                disabled={isCreatingOrg}
              >
                {isCreatingOrg ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalConfirmText}>Create</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Team Management Modal */}
      <Modal
        visible={isTeamModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsTeamModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '80%' }]}>
            <View style={styles.modalHeader}>
              <Ionicons name="people" size={20} color="#087BFF" />
              <Text style={styles.modalTitle}>Organization Team ({teamMembers.length})</Text>
            </View>

            <ScrollView style={{ maxHeight: 240 }}>
              {teamMembers.map((m) => (
                <View key={m.id} style={styles.memberRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberName}>
                      {m.profile?.first_name || 'Member'} {m.profile?.username ? `(@${m.profile.username})` : ''}
                    </Text>
                    <Text style={styles.memberRole}>Role: {m.role.toUpperCase()}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>

            <View style={styles.inviteSection}>
              <Text style={styles.inputLabel}>Add Team Member (User ID)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="User UUID..."
                placeholderTextColor="#64748B"
                value={inviteUserId}
                onChangeText={setInviteUserId}
              />

              <View style={styles.rolePickerRow}>
                {(['event_manager', 'reviewer', 'admin'] as OrgRole[]).map((r) => (
                  <TouchableOpacity
                    key={r}
                    style={[styles.rolePill, inviteRole === r && styles.rolePillActive]}
                    onPress={() => setInviteRole(r)}
                  >
                    <Text style={[styles.rolePillText, inviteRole === r && styles.rolePillTextActive]}>
                      {r.replace('_', ' ')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity style={styles.inviteBtn} onPress={handleInviteMember}>
                <Text style={styles.inviteBtnText}>Assign Member</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.teamCloseBtn}
              onPress={() => setIsTeamModalVisible(false)}
            >
              <Text style={styles.teamCloseBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#08090C' },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#12141C',
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  reputationHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0E1017',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#161922',
  },
  reputationHeaderScore: { color: '#00E676', fontSize: 12, fontWeight: '700', marginLeft: 4 },
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  identityCard: {
    backgroundColor: '#0E1017',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#161922',
    marginBottom: 16,
  },
  identityTopRow: { flexDirection: 'row', alignItems: 'center' },
  identityIconBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: 'rgba(8, 123, 255, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  identityTextCol: { flex: 1 },
  identityName: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  identitySubtitle: { color: '#888888', fontSize: 12, marginTop: 2 },
  verificationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#12141C',
  },
  verificationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  verifiedBadge: { backgroundColor: 'rgba(0, 230, 118, 0.12)' },
  unverifiedBadge: { backgroundColor: 'rgba(255, 255, 255, 0.05)' },
  verificationText: { fontSize: 11, fontWeight: '600', marginLeft: 4 },
  verifiedText: { color: '#00E676' },
  unverifiedText: { color: '#888888' },
  teamShortcutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161922',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  teamShortcutText: { color: '#FFFFFF', fontSize: 11, fontWeight: '600', marginLeft: 4 },
  switcherRow: { marginTop: 12, gap: 8 },
  switcherPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#12141C',
  },
  switcherPillActive: { backgroundColor: '#087BFF' },
  switcherPillText: { color: '#888888', fontSize: 12, fontWeight: '600' },
  switcherPillTextActive: { color: '#FFFFFF' },
  createOrgPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#087BFF',
  },
  createOrgPillText: { color: '#087BFF', fontSize: 12, fontWeight: '600', marginLeft: 2 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  metricCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#0E1017',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#161922',
  },
  metricValue: { fontSize: 24, fontWeight: '800', color: '#FFFFFF' },
  metricLabel: { color: '#888888', fontSize: 11, marginTop: 4 },
  quickActionsRow: { marginBottom: 20 },
  primaryActionBtn: {
    flexDirection: 'row',
    backgroundColor: '#087BFF',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryActionText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  eventsSection: {
    backgroundColor: '#0E1017',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#161922',
  },
  eventsSectionHeader: { marginBottom: 12 },
  sectionTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  filterTabsRow: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  filterTab: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: '#12141C' },
  filterTabActive: { backgroundColor: '#1E2330' },
  filterTabText: { color: '#888888', fontSize: 12, fontWeight: '600' },
  filterTabTextActive: { color: '#FFFFFF' },
  eventsLoader: { padding: 30, alignItems: 'center' },
  emptyEventsBox: { padding: 30, alignItems: 'center' },
  emptyEventsTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '600', marginTop: 8 },
  emptyEventsText: { color: '#777777', fontSize: 12, textAlign: 'center', marginTop: 4 },
  eventItemCard: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#12141C',
  },
  eventThumb: { width: 72, height: 72, borderRadius: 10, marginRight: 12 },
  eventDetails: { flex: 1 },
  eventTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  eventDate: { color: '#AAAAAA', fontSize: 11, marginTop: 2 },
  eventVenue: { color: '#666666', fontSize: 11, marginTop: 1 },
  eventBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  eventModeBadge: { backgroundColor: '#1E1E1E', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  eventModeText: { color: '#BBBBBB', fontSize: 10, fontWeight: '600' },
  capacityText: { color: '#888888', fontSize: 10 },
  cardActionsRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  cardActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#161922',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  cardActionPillText: { color: '#FFFFFF', fontSize: 11, fontWeight: '600' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#12141C', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#1E2330' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  modalTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginLeft: 8 },
  inputLabel: { color: '#CCCCCC', fontSize: 12, fontWeight: '600', marginTop: 10, marginBottom: 4 },
  modalInput: {
    backgroundColor: '#08090C',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: 8,
    padding: 10,
    color: '#FFFFFF',
    fontSize: 13,
  },
  modalActions: { flexDirection: 'row', marginTop: 18, gap: 10 },
  modalCancelBtn: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 8, backgroundColor: '#161922' },
  modalCancelText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  modalConfirmBtn: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 8, backgroundColor: '#087BFF' },
  modalConfirmText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  memberRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#161922' },
  memberName: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  memberRole: { color: '#888888', fontSize: 11, marginTop: 2 },
  inviteSection: { marginTop: 14, borderTopWidth: 1, borderTopColor: '#161922', paddingTop: 12 },
  rolePickerRow: { flexDirection: 'row', gap: 6, marginTop: 8 },
  rolePill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: '#161922' },
  rolePillActive: { backgroundColor: '#087BFF' },
  rolePillText: { color: '#888888', fontSize: 11, textTransform: 'capitalize' },
  rolePillTextActive: { color: '#FFFFFF', fontWeight: '700' },
  inviteBtn: { backgroundColor: '#087BFF', borderRadius: 8, paddingVertical: 10, alignItems: 'center', marginTop: 12 },
  inviteBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  teamCloseBtn: { paddingVertical: 12, alignItems: 'center', marginTop: 14, backgroundColor: '#161922', borderRadius: 8 },
  teamCloseBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
});
