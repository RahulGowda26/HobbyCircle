// src/screens/professional/ManageEventApplicationsScreen.tsx
// Applicant Review, Capacity Tracking, Status Management, and TXT/CSV Exports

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
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { supabase } from '../../lib/supabase';
import { ProfessionalService } from '../../services/professional.service';
import type {
  EventApplicationRow,
  ApplicationStatus,
  EventApplicationForm,
} from '../../types/professional';
import { getAvatarImageUrl } from '../../constants/images';

export function ManageEventApplicationsScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  const activityId: string = route.params?.activityId;
  const activityTitle: string = route.params?.activityTitle || 'Event Applicants';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [activity, setActivity] = useState<any>(null);
  const [applications, setApplications] = useState<EventApplicationRow[]>([]);
  const [form, setForm] = useState<EventApplicationForm | null>(null);
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | 'all'>('all');

  // Review Modal State
  const [selectedApp, setSelectedApp] = useState<EventApplicationRow | null>(null);
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Export Modal State
  const [isExportModalVisible, setIsExportModalVisible] = useState(false);
  const [exportFormat, setExportFormat] = useState<'csv' | 'txt'>('csv');
  const [isExporting, setIsExporting] = useState(false);

  const loadData = useCallback(async () => {
    if (!activityId) return;
    try {
      setLoading(true);
      const [actRes, appsRes, formRes] = await Promise.all([
        supabase.from('activities').select('*').eq('id', activityId).single(),
        ProfessionalService.getActivityApplications(
          activityId,
          statusFilter === 'all' ? undefined : statusFilter
        ),
        ProfessionalService.getApplicationForm(activityId),
      ]);

      setActivity(actRes.data);
      setApplications(appsRes);
      setForm(formRes);
    } catch (err) {
      console.warn('[ManageEventApplicationsScreen] loadData error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activityId, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleUpdateStatus = async (newStatus: ApplicationStatus) => {
    if (!selectedApp) return;

    try {
      setIsUpdatingStatus(true);
      await ProfessionalService.updateApplicationStatus(
        selectedApp.id,
        newStatus,
        reviewerNotes.trim()
      );
      Alert.alert('Status Updated', `Application moved to ${newStatus.toUpperCase()}`);
      setSelectedApp(null);
      setReviewerNotes('');
      loadData();
    } catch (err: any) {
      Alert.alert('Update Failed', err?.message || 'Could not update status.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const res = await ProfessionalService.exportApplicants(
        activityId,
        exportFormat,
        statusFilter === 'all' ? undefined : statusFilter
      );

      setIsExportModalVisible(false);

      // Open Native Share Sheet with sanitized export content
      await Share.share({
        message: res.content,
        title: res.filename,
      });
    } catch (err: any) {
      Alert.alert('Export Failed', err?.message || 'Could not export records.');
    } finally {
      setIsExporting(false);
    }
  };

  // Compute counts
  const totalApps = applications.length;
  const acceptedCount = applications.filter((a) => a.status === 'accepted').length;
  const maxCap = activity?.max_participants ?? null;
  const remainingSpots = maxCap !== null ? Math.max(0, maxCap - acceptedCount) : null;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {activity?.title || activityTitle}
        </Text>
        <TouchableOpacity
          style={styles.exportHeaderBtn}
          onPress={() => setIsExportModalVisible(true)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="download-outline" size={20} color="#087BFF" />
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
        {/* Capacity Overview Bar */}
        <View style={styles.capacityCard}>
          <View style={styles.capacityRow}>
            <Text style={styles.capacityLabel}>Confirmed Registrations</Text>
            <Text style={styles.capacityNumbers}>
              {acceptedCount} {maxCap !== null ? `/ ${maxCap}` : 'accepted'}
            </Text>
          </View>

          {maxCap !== null && (
            <>
              <View style={styles.capacityBar}>
                <View
                  style={[
                    styles.capacityFill,
                    {
                      width: `${Math.min(100, (acceptedCount / maxCap) * 100)}%`,
                      backgroundColor: remainingSpots === 0 ? '#FF3B30' : '#00E676',
                    },
                  ]}
                />
              </View>
              <Text style={styles.remainingText}>
                {remainingSpots === 0
                  ? 'Capacity full • Waitlist active'
                  : `${remainingSpots} spots remaining`}
              </Text>
            </>
          )}
        </View>

        {/* Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {(['all', 'submitted', 'under_review', 'accepted', 'waitlisted', 'rejected'] as const).map(
            (tab) => {
              const isActive = statusFilter === tab;
              return (
                <TouchableOpacity
                  key={tab}
                  style={[styles.filterPill, isActive && styles.filterPillActive]}
                  onPress={() => setStatusFilter(tab)}
                >
                  <Text style={[styles.filterPillText, isActive && styles.filterPillTextActive]}>
                    {tab.replace('_', ' ').toUpperCase()}
                  </Text>
                </TouchableOpacity>
              );
            }
          )}
        </ScrollView>

        {/* Applications List */}
        {loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={styles.loaderText}>Loading applications...</Text>
          </View>
        ) : applications.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="documents-outline" size={36} color="#64748B" />
            <Text style={styles.emptyTitle}>No applications found</Text>
            <Text style={styles.emptySubtitle}>
              Applications submitted by participants will appear here for review.
            </Text>
          </View>
        ) : (
          applications.map((app) => {
            const name = app.applicant?.first_name || 'Applicant';
            const avatar = app.applicant?.avatar_url || getAvatarImageUrl(name);
            const answers = app.answers || {};
            const questions = form?.questions || [];

            return (
              <View key={app.id} style={styles.appCard}>
                <View style={styles.appCardTop}>
                  <Image source={{ uri: avatar }} style={styles.avatar} />
                  <View style={styles.applicantInfo}>
                    <Text style={styles.applicantName}>{name}</Text>
                    {app.applicant?.username && (
                      <Text style={styles.applicantHandle}>@{app.applicant.username}</Text>
                    )}
                    <Text style={styles.submittedDate}>
                      Submitted {new Date(app.submitted_at).toLocaleDateString()}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.statusPill,
                      app.status === 'accepted'
                        ? styles.statusAccepted
                        : app.status === 'rejected'
                        ? styles.statusRejected
                        : app.status === 'waitlisted'
                        ? styles.statusWaitlisted
                        : styles.statusSubmitted,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        app.status === 'accepted'
                          ? styles.textAccepted
                          : app.status === 'rejected'
                          ? styles.textRejected
                          : app.status === 'waitlisted'
                          ? styles.textWaitlisted
                          : styles.textSubmitted,
                      ]}
                    >
                      {app.status.replace('_', ' ').toUpperCase()}
                    </Text>
                  </View>
                </View>

                {/* Answers Snapshot */}
                <View style={styles.answersBox}>
                  {questions.length === 0 ? (
                    <Text style={styles.noQuestionsText}>No custom questions configured</Text>
                  ) : (
                    questions.map((q) => {
                      const val = answers[q.id];
                      const displayVal = Array.isArray(val) ? val.join(', ') : val ?? '—';
                      return (
                        <View key={q.id} style={styles.answerItem}>
                          <Text style={styles.answerLabel}>{q.label}</Text>
                          <Text style={styles.answerValue}>{displayVal}</Text>
                        </View>
                      );
                    })
                  )}
                </View>

                {/* Review Action Trigger */}
                <TouchableOpacity
                  style={styles.reviewBtn}
                  onPress={() => {
                    setSelectedApp(app);
                    setReviewerNotes(app.reviewer_notes || '');
                  }}
                >
                  <Ionicons name="create-outline" size={14} color="#087BFF" />
                  <Text style={styles.reviewBtnText}>Review & Change Status</Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Review & Status Transition Modal */}
      <Modal
        visible={Boolean(selectedApp)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedApp(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Ionicons name="clipboard" size={20} color="#087BFF" />
              <Text style={styles.modalTitle}>
                Review {selectedApp?.applicant?.first_name || 'Application'}
              </Text>
            </View>

            <Text style={styles.inputLabel}>Reviewer Feedback / Decision Notes</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Welcome aboard! or Capacity reached"
              placeholderTextColor="#64748B"
              value={reviewerNotes}
              onChangeText={setReviewerNotes}
              multiline
            />

            <View style={styles.decisionActionsCol}>
              <TouchableOpacity
                style={[styles.actionBtn, styles.acceptBtn]}
                onPress={() => handleUpdateStatus('accepted')}
                disabled={isUpdatingStatus}
              >
                <Text style={styles.acceptBtnText}>Accept (Reserve Spot)</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, styles.waitlistBtn]}
                onPress={() => handleUpdateStatus('waitlisted')}
                disabled={isUpdatingStatus}
              >
                <Text style={styles.waitlistBtnText}>Move to Waitlist</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, styles.rejectBtn]}
                onPress={() => handleUpdateStatus('rejected')}
                disabled={isUpdatingStatus}
              >
                <Text style={styles.rejectBtnText}>Reject Application</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => setSelectedApp(null)}
              disabled={isUpdatingStatus}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Export Report Modal */}
      <Modal
        visible={isExportModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsExportModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Ionicons name="download" size={20} color="#087BFF" />
              <Text style={styles.modalTitle}>Export Applicants</Text>
            </View>

            <Text style={styles.exportDesc}>
              Export all applicant responses with built-in spreadsheet formula-injection protection.
            </Text>

            <View style={styles.formatRow}>
              <TouchableOpacity
                style={[styles.formatBtn, exportFormat === 'csv' && styles.formatBtnActive]}
                onPress={() => setExportFormat('csv')}
              >
                <Text
                  style={[
                    styles.formatBtnText,
                    exportFormat === 'csv' && styles.formatBtnTextActive,
                  ]}
                >
                  CSV (Excel / Sheets)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.formatBtn, exportFormat === 'txt' && styles.formatBtnActive]}
                onPress={() => setExportFormat('txt')}
              >
                <Text
                  style={[
                    styles.formatBtnText,
                    exportFormat === 'txt' && styles.formatBtnTextActive,
                  ]}
                >
                  TXT (Document)
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setIsExportModalVisible(false)}
                disabled={isExporting}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.exportConfirmBtn}
                onPress={handleExport}
                disabled={isExporting}
              >
                {isExporting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.exportConfirmText}>Export & Share</Text>
                )}
              </TouchableOpacity>
            </View>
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
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#FFFFFF', flex: 1, textAlign: 'center' },
  exportHeaderBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-end' },
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  capacityCard: {
    backgroundColor: '#0E1017',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#161922',
    marginBottom: 14,
  },
  capacityRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  capacityLabel: { color: '#888888', fontSize: 13, fontWeight: '600' },
  capacityNumbers: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  capacityBar: {
    height: 6,
    backgroundColor: '#161922',
    borderRadius: 3,
    marginTop: 10,
    overflow: 'hidden',
  },
  capacityFill: { height: '100%', borderRadius: 3 },
  remainingText: { color: '#888888', fontSize: 11, marginTop: 6, textAlign: 'right' },
  filterScroll: { gap: 8, paddingBottom: 14 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#161922',
  },
  filterPillActive: { backgroundColor: '#1E2330', borderColor: '#232836' },
  filterPillText: { color: '#888888', fontSize: 11, fontWeight: '700' },
  filterPillTextActive: { color: '#FFFFFF' },
  loaderBox: { padding: 40, alignItems: 'center' },
  loaderText: { color: '#888888', marginTop: 12, fontSize: 14 },
  emptyCard: { padding: 40, alignItems: 'center' },
  emptyTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', marginTop: 10 },
  emptySubtitle: { color: '#777777', fontSize: 12, textAlign: 'center', marginTop: 4 },
  appCard: {
    backgroundColor: '#0E1017',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#161922',
    marginBottom: 12,
  },
  appCardTop: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 44, height: 44, borderRadius: 22, marginRight: 12 },
  applicantInfo: { flex: 1 },
  applicantName: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  applicantHandle: { color: '#777777', fontSize: 12, marginTop: 1 },
  submittedDate: { color: '#64748B', fontSize: 11, marginTop: 2 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusAccepted: { backgroundColor: 'rgba(0, 230, 118, 0.15)' },
  statusWaitlisted: { backgroundColor: 'rgba(255, 153, 0, 0.15)' },
  statusRejected: { backgroundColor: 'rgba(255, 59, 48, 0.15)' },
  statusSubmitted: { backgroundColor: 'rgba(8, 123, 255, 0.15)' },
  statusPillText: { fontSize: 10, fontWeight: '700' },
  textAccepted: { color: '#00E676' },
  textWaitlisted: { color: '#FF9500' },
  textRejected: { color: '#FF3B30' },
  textSubmitted: { color: '#087BFF' },
  answersBox: {
    backgroundColor: '#08090C',
    borderRadius: 8,
    padding: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#1E1E1E',
  },
  noQuestionsText: { color: '#666666', fontSize: 12 },
  answerItem: { marginBottom: 6 },
  answerLabel: { color: '#888888', fontSize: 11, fontWeight: '600' },
  answerValue: { color: '#DDDDDD', fontSize: 12, marginTop: 2 },
  reviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#12141C',
    borderRadius: 8,
    paddingVertical: 8,
    marginTop: 10,
  },
  reviewBtnText: { color: '#087BFF', fontSize: 12, fontWeight: '600' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#12141C', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#1E2330' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  modalTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginLeft: 8 },
  inputLabel: { color: '#CCCCCC', fontSize: 12, fontWeight: '600', marginBottom: 6 },
  modalInput: {
    backgroundColor: '#08090C',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: 8,
    padding: 10,
    color: '#FFFFFF',
    fontSize: 13,
    minHeight: 60,
    marginBottom: 16,
  },
  decisionActionsCol: { gap: 10 },
  actionBtn: { paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  acceptBtn: { backgroundColor: '#00E676' },
  acceptBtnText: { color: '#08090C', fontSize: 13, fontWeight: '700' },
  waitlistBtn: { backgroundColor: '#161922', borderWidth: 1, borderColor: '#FF9500' },
  waitlistBtnText: { color: '#FF9500', fontSize: 13, fontWeight: '700' },
  rejectBtn: { backgroundColor: '#161922', borderWidth: 1, borderColor: '#FF3B30' },
  rejectBtnText: { color: '#FF3B30', fontSize: 13, fontWeight: '700' },
  modalCancel: { paddingVertical: 12, alignItems: 'center', marginTop: 10 },
  modalCancelText: { color: '#888888', fontSize: 13 },
  exportDesc: { color: '#AAAAAA', fontSize: 13, lineHeight: 18, marginBottom: 16 },
  formatRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  formatBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, backgroundColor: '#0E1017', borderWidth: 1, borderColor: '#161922', alignItems: 'center' },
  formatBtnActive: { borderColor: '#087BFF', backgroundColor: '#1E1E1E' },
  formatBtnText: { color: '#888888', fontSize: 12, fontWeight: '600' },
  formatBtnTextActive: { color: '#FFFFFF' },
  modalActions: { flexDirection: 'row', gap: 10 },
  exportConfirmBtn: { flex: 1, backgroundColor: '#087BFF', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  exportConfirmText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
