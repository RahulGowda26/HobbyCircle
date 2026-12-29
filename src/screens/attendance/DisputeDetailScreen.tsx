// src/screens/attendance/DisputeDetailScreen.tsx
// Dispute Submission, Review, and Penalty Reversal Workflow

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuth } from '../../hooks/useAuth';
import { ReputationService } from '../../services/reputation.service';
import type { ActivityAbsenceRow, AbsenceDisputeRow } from '../../types/reputation';

export function DisputeDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuth();

  const absenceId: string = route.params?.absenceId;

  const [loading, setLoading] = useState(true);
  const [absence, setAbsence] = useState<ActivityAbsenceRow | null>(null);
  const [dispute, setDispute] = useState<AbsenceDisputeRow | null>(null);

  // Participant Form
  const [disputeReason, setDisputeReason] = useState('');
  const [evidenceText, setEvidenceText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reviewer Form
  const [reviewerNotes, setReviewerNotes] = useState('');

  const loadData = useCallback(async () => {
    if (!absenceId) return;
    try {
      setLoading(true);
      const [absData, dispData] = await Promise.all([
        ReputationService.getAbsenceDetail(absenceId),
        ReputationService.getDisputeForAbsence(absenceId),
      ]);
      setAbsence(absData);
      setDispute(dispData);
    } catch (err) {
      console.warn('[DisputeDetailScreen] loadData error:', err);
    } finally {
      setLoading(false);
    }
  }, [absenceId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmitDispute = async () => {
    if (!disputeReason.trim()) {
      Alert.alert('Required', 'Please explain why this absence record was in error.');
      return;
    }

    try {
      setIsSubmitting(true);
      await ReputationService.submitDispute(absenceId, disputeReason.trim(), evidenceText.trim());
      Alert.alert('Dispute Submitted', 'Your dispute has been submitted for review.');
      loadData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not submit dispute.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResolveDispute = async (decision: 'overturned' | 'upheld') => {
    if (!dispute) return;

    try {
      setIsSubmitting(true);
      await ReputationService.resolveDispute(dispute.id, decision, reviewerNotes.trim());
      Alert.alert(
        decision === 'overturned' ? 'Penalty Reversed' : 'Absence Upheld',
        decision === 'overturned'
          ? '15 reputation points have been restored and the 12-hour restriction has been revoked.'
          : 'The dispute was reviewed and the penalty has been maintained.'
      );
      loadData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not resolve dispute.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isParticipant = user?.id === absence?.participant_id;
  const isHost = user?.id === absence?.marked_by;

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
        <Text style={styles.headerTitle}>Absence Dispute & Review</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="large" color="#FFFFFF" />
          </View>
        ) : !absence ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>Absence record not found.</Text>
          </View>
        ) : (
          <>
            {/* Record Overview Card */}
            <View style={styles.overviewCard}>
              <View style={styles.cardHeaderRow}>
                <Ionicons name="alert-circle" size={20} color="#FF3B30" />
                <Text style={styles.cardHeaderTitle}>Absence Record</Text>
              </View>

              <Text style={styles.activityTitle}>{absence.activity?.title || 'Activity Session'}</Text>
              <Text style={styles.metaRow}>
                Marked on {new Date(absence.created_at).toLocaleString()}
              </Text>
              <Text style={styles.metaRow}>
                Penalty: -{absence.points_deducted} points • 12-Hour Restriction
              </Text>

              <View style={styles.reasonBox}>
                <Text style={styles.reasonLabel}>Host's Marked Reason:</Text>
                <Text style={styles.reasonText}>{absence.reason}</Text>
              </View>

              <View style={styles.statusRow}>
                <Text style={styles.statusLabel}>Current Status:</Text>
                <View
                  style={[
                    styles.statusPill,
                    absence.status === 'overturned'
                      ? styles.statusOverturned
                      : absence.status === 'upheld'
                      ? styles.statusUpheld
                      : absence.status === 'disputed'
                      ? styles.statusDisputed
                      : styles.statusRecorded,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      absence.status === 'overturned'
                        ? styles.textOverturned
                        : absence.status === 'upheld'
                        ? styles.textUpheld
                        : styles.textDisputed,
                    ]}
                  >
                    {absence.status.toUpperCase()}
                  </Text>
                </View>
              </View>
            </View>

            {/* If dispute has been resolved */}
            {dispute && dispute.status !== 'pending' && (
              <View style={styles.resolvedCard}>
                <Ionicons
                  name={dispute.status === 'overturned' ? 'checkmark-circle' : 'close-circle'}
                  size={24}
                  color={dispute.status === 'overturned' ? '#00E676' : '#FF3B30'}
                />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.resolvedTitle}>
                    {dispute.status === 'overturned' ? 'Dispute Overturned & Reversed' : 'Dispute Upheld'}
                  </Text>
                  <Text style={styles.resolvedNotes}>
                    {dispute.reviewer_notes || 'Resolved following review.'}
                  </Text>
                  <Text style={styles.resolvedTime}>
                    {dispute.resolved_at ? new Date(dispute.resolved_at).toLocaleString() : ''}
                  </Text>
                </View>
              </View>
            )}

            {/* If Dispute is Active / Submitted */}
            {dispute && (
              <View style={styles.disputeDetailsCard}>
                <Text style={styles.sectionTitle}>Dispute Information</Text>
                <Text style={styles.disputeFieldLabel}>Participant Reason:</Text>
                <Text style={styles.disputeFieldValue}>{dispute.reason}</Text>

                {dispute.evidence_text && (
                  <>
                    <Text style={styles.disputeFieldLabel}>Supporting Details:</Text>
                    <Text style={styles.disputeFieldValue}>{dispute.evidence_text}</Text>
                  </>
                )}

                {/* Host / Reviewer Actions if pending */}
                {dispute.status === 'pending' && (isHost || !isParticipant) && (
                  <View style={styles.reviewerActionSection}>
                    <Text style={styles.sectionTitle}>Review Decision</Text>
                    <Text style={styles.reviewerHelper}>
                      Overturning restores 15 reputation points and lifts any active restriction immediately.
                    </Text>

                    <TextInput
                      style={styles.notesInput}
                      placeholder="Review notes / explanation..."
                      placeholderTextColor="#64748B"
                      value={reviewerNotes}
                      onChangeText={setReviewerNotes}
                      multiline
                    />

                    <View style={styles.decisionRow}>
                      <TouchableOpacity
                        style={[styles.decisionBtn, styles.upholdBtn]}
                        onPress={() => handleResolveDispute('upheld')}
                        disabled={isSubmitting}
                      >
                        <Text style={styles.upholdBtnText}>Uphold Penalty</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.decisionBtn, styles.overturnBtn]}
                        onPress={() => handleResolveDispute('overturned')}
                        disabled={isSubmitting}
                      >
                        <Text style={styles.overturnBtnText}>Overturn & Restore</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* Participant Submission Form (If not yet disputed) */}
            {!dispute && isParticipant && absence.status === 'recorded' && (
              <View style={styles.formCard}>
                <Text style={styles.sectionTitle}>Submit a Dispute</Text>
                <Text style={styles.formSubtitle}>
                  If you attended or had prior written agreement with the host, submit your explanation. An auditable review will be conducted.
                </Text>

                <Text style={styles.inputLabel}>Reason for Dispute *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Explain why you were present or what happened..."
                  placeholderTextColor="#64748B"
                  value={disputeReason}
                  onChangeText={setDisputeReason}
                  multiline
                />

                <Text style={styles.inputLabel}>Supporting Evidence / Links (Optional)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Photo link, message confirmation, etc."
                  placeholderTextColor="#64748B"
                  value={evidenceText}
                  onChangeText={setEvidenceText}
                />

                <TouchableOpacity
                  style={styles.submitBtn}
                  onPress={handleSubmitDispute}
                  disabled={isSubmitting}
                  activeOpacity={0.8}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.submitBtnText}>Submit Dispute</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </>
        )}
      </ScrollView>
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
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  loaderBox: { padding: 40, alignItems: 'center' },
  emptyCard: { padding: 30, alignItems: 'center' },
  emptyText: { color: '#888888', fontSize: 14 },
  overviewCard: {
    backgroundColor: '#0E1017',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#161922',
    marginBottom: 16,
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  cardHeaderTitle: { color: '#FF3B30', fontSize: 14, fontWeight: '700', marginLeft: 6 },
  activityTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  metaRow: { color: '#888888', fontSize: 12, marginTop: 4 },
  reasonBox: {
    backgroundColor: '#08090C',
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#1E1E1E',
  },
  reasonLabel: { color: '#888888', fontSize: 11, fontWeight: '600', textTransform: 'uppercase' },
  reasonText: { color: '#EEEEEE', fontSize: 13, marginTop: 4, lineHeight: 18 },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  statusLabel: { color: '#888888', fontSize: 12, marginRight: 8 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  statusRecorded: { backgroundColor: 'rgba(255, 59, 48, 0.15)' },
  statusDisputed: { backgroundColor: 'rgba(255, 153, 0, 0.15)' },
  statusOverturned: { backgroundColor: 'rgba(0, 230, 118, 0.15)' },
  statusUpheld: { backgroundColor: 'rgba(255, 59, 48, 0.15)' },
  statusPillText: { fontSize: 11, fontWeight: '700' },
  textDisputed: { color: '#FF9500' },
  textOverturned: { color: '#00E676' },
  textUpheld: { color: '#FF3B30' },
  resolvedCard: {
    flexDirection: 'row',
    backgroundColor: '#0E1017',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#161922',
    marginBottom: 16,
    alignItems: 'center',
  },
  resolvedTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  resolvedNotes: { color: '#AAAAAA', fontSize: 12, marginTop: 2 },
  resolvedTime: { color: '#666666', fontSize: 10, marginTop: 4 },
  disputeDetailsCard: {
    backgroundColor: '#0E1017',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#161922',
    marginBottom: 16,
  },
  sectionTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', marginBottom: 8 },
  disputeFieldLabel: { color: '#888888', fontSize: 11, fontWeight: '600', marginTop: 8 },
  disputeFieldValue: { color: '#DDDDDD', fontSize: 13, marginTop: 2, lineHeight: 18 },
  reviewerActionSection: { marginTop: 18, borderTopWidth: 1, borderTopColor: '#1E2330', paddingTop: 16 },
  reviewerHelper: { color: '#888888', fontSize: 12, marginBottom: 10 },
  notesInput: {
    backgroundColor: '#08090C',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: 8,
    padding: 10,
    color: '#FFFFFF',
    fontSize: 13,
    minHeight: 60,
    marginBottom: 12,
  },
  decisionRow: { flexDirection: 'row', gap: 10 },
  decisionBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  upholdBtn: { backgroundColor: '#161922', borderWidth: 1, borderColor: '#1E2330' },
  upholdBtnText: { color: '#FF3B30', fontSize: 13, fontWeight: '700' },
  overturnBtn: { backgroundColor: '#00E676' },
  overturnBtnText: { color: '#08090C', fontSize: 13, fontWeight: '700' },
  formCard: {
    backgroundColor: '#0E1017',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#161922',
  },
  formSubtitle: { color: '#888888', fontSize: 12, lineHeight: 17, marginBottom: 14 },
  inputLabel: { color: '#CCCCCC', fontSize: 12, fontWeight: '600', marginTop: 10, marginBottom: 6 },
  textInput: {
    backgroundColor: '#08090C',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: 8,
    padding: 10,
    color: '#FFFFFF',
    fontSize: 13,
    minHeight: 50,
  },
  submitBtn: {
    backgroundColor: '#087BFF',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 18,
  },
  submitBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
