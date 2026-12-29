// src/screens/attendance/AttendanceManagementScreen.tsx
// Explicit Absence Marking & Assumed Attendance Workflow for Hosts

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  TextInput,
  Modal,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { supabase } from '../../lib/supabase';
import { ProfileService } from '../../services/profile.service';
import { ReputationService } from '../../services/reputation.service';
import type { ActivityAbsenceRow } from '../../types/reputation';
import { getAvatarImageUrl } from '../../constants/images';

export function AttendanceManagementScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  const activityId: string = route.params?.activityId;
  const activityTitle: string = route.params?.activityTitle || 'Activity Attendance';

  const [loading, setLoading] = useState(true);
  const [participants, setParticipants] = useState<any[]>([]);
  const [absences, setAbsences] = useState<ActivityAbsenceRow[]>([]);
  const [activity, setActivity] = useState<any>(null);

  // Modal State for Marking Absence
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [absenceReason, setAbsenceReason] = useState('Did not attend scheduled session');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!activityId) return;
    try {
      setLoading(true);
      const [actRes, partsRes, absRes] = await Promise.all([
        supabase.from('activities').select('*').eq('id', activityId).single(),
        supabase
          .from('activity_participants')
          .select('*')
          .eq('activity_id', activityId)
          .in('status', ['accepted', 'joined']),
        ReputationService.getAbsencesForActivity(activityId),
      ]);

      const rawParts = partsRes.data || [];
      const profileMap = await ProfileService.getPublicProfilesMap(
        rawParts.map((p: any) => p.user_id)
      );
      setActivity(actRes.data);
      setParticipants(
        rawParts.map((p: any) => ({
          ...p,
          profile: profileMap[p.user_id] || null,
        }))
      );
      setAbsences(absRes);
    } catch (err) {
      console.warn('[AttendanceManagementScreen] loadData error:', err);
    } finally {
      setLoading(false);
    }
  }, [activityId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleMarkAbsent = async () => {
    if (!selectedUser || !activityId) return;

    try {
      setIsSubmitting(true);
      await ReputationService.recordAbsence(activityId, selectedUser.user_id, absenceReason);
      Alert.alert(
        'Absence Recorded',
        `${selectedUser.profile?.first_name || 'Participant'} has been marked absent. 15 reputation points deducted and a 12-hour activity joining restriction applied.`
      );
      setSelectedUser(null);
      setAbsenceReason('Did not attend scheduled session');
      loadData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not record absence.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const absenceMap = new Map(absences.map((a) => [a.participant_id, a]));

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
          Attendance • {activity?.title || activityTitle}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {/* Policy Explainer Banner */}
        <View style={styles.banner}>
          <View style={styles.bannerHeader}>
            <Ionicons name="information-circle" size={20} color="#00E676" />
            <Text style={styles.bannerTitle}>Attendance is Assumed by Default</Text>
          </View>
          <Text style={styles.bannerText}>
            All confirmed participants are automatically treated as having attended. You only need to take action if someone failed to show up without reasonable notice.
          </Text>
        </View>

        {loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={styles.loaderText}>Loading participants...</Text>
          </View>
        ) : (
          <View style={styles.listContainer}>
            <Text style={styles.sectionTitle}>
              Confirmed Participants ({participants.length})
            </Text>

            {participants.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="people-outline" size={32} color="#666666" />
                <Text style={styles.emptyTitle}>No participants found</Text>
              </View>
            ) : (
              participants.map((p) => {
                const name = p.profile?.first_name || 'Participant';
                const avatar = p.profile?.avatar_url || getAvatarImageUrl(name);
                const absence = absenceMap.get(p.user_id);
                const isAbsent = Boolean(absence);

                return (
                  <View key={p.id} style={styles.participantRow}>
                    <Image source={{ uri: avatar }} style={styles.avatar} />
                    <View style={styles.participantInfo}>
                      <Text style={styles.participantName}>{name}</Text>
                      {p.profile?.username && (
                        <Text style={styles.participantHandle}>@{p.profile.username}</Text>
                      )}
                      <View style={styles.statusBadgeRow}>
                        {isAbsent ? (
                          <View
                            style={[
                              styles.statusTag,
                              absence?.status === 'overturned'
                                ? styles.statusOverturned
                                : styles.statusAbsent,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusText,
                                absence?.status === 'overturned'
                                  ? styles.statusTextOverturned
                                  : styles.statusTextAbsent,
                              ]}
                            >
                              {absence?.status === 'overturned'
                                ? 'Dispute Overturned'
                                : absence?.status === 'disputed'
                                ? 'Absence (Disputed)'
                                : 'Marked Absent (-15 pts)'}
                            </Text>
                          </View>
                        ) : (
                          <View style={styles.statusPresent}>
                            <Ionicons name="checkmark" size={12} color="#00E676" />
                            <Text style={styles.statusTextPresent}>Present (Assumed)</Text>
                          </View>
                        )}
                      </View>
                    </View>

                    {/* Action */}
                    {!isAbsent ? (
                      <TouchableOpacity
                        style={styles.markAbsentBtn}
                        onPress={() => setSelectedUser(p)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.markAbsentBtnText}>Mark Absent</Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={styles.viewDisputeBtn}
                        onPress={() =>
                          navigation.navigate('DisputeDetail', { absenceId: absence!.id })
                        }
                      >
                        <Ionicons name="document-text-outline" size={16} color="#888888" />
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* Confirmation Modal */}
      <Modal
        visible={Boolean(selectedUser)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedUser(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Ionicons name="warning" size={24} color="#FF3B30" />
              <Text style={styles.modalTitle}>Mark Participant Absent?</Text>
            </View>

            <Text style={styles.modalWarning}>
              Marking <Text style={{ fontWeight: '700', color: '#FFFFFF' }}>{selectedUser?.profile?.first_name || 'this user'}</Text> absent will immediately:
            </Text>

            <View style={styles.modalBullet}>
              <Text style={styles.bulletDot}>•</Text>
              <Text style={styles.bulletText}>Deduct 15 reputation points from their profile.</Text>
            </View>
            <View style={styles.modalBullet}>
              <Text style={styles.bulletDot}>•</Text>
              <Text style={styles.bulletText}>Enforce a server-side 12-hour activity joining restriction.</Text>
            </View>
            <View style={styles.modalBullet}>
              <Text style={styles.bulletDot}>•</Text>
              <Text style={styles.bulletText}>Notify them with full audit details and dispute instructions.</Text>
            </View>

            <Text style={styles.inputLabel}>Reason / Notes:</Text>
            <TextInput
              style={styles.modalInput}
              value={absenceReason}
              onChangeText={setAbsenceReason}
              placeholder="e.g. Did not show up, no notification given"
              placeholderTextColor="#64748B"
              multiline
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setSelectedUser(null)}
                disabled={isSubmitting}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalConfirmBtn}
                onPress={handleMarkAbsent}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalConfirmText}>Confirm Absence</Text>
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
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  banner: {
    backgroundColor: 'rgba(0, 230, 118, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.25)',
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
  },
  bannerHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  bannerTitle: { color: '#00E676', fontSize: 14, fontWeight: '700', marginLeft: 6 },
  bannerText: { color: '#CCCCCC', fontSize: 12, lineHeight: 17 },
  loaderBox: { padding: 40, alignItems: 'center' },
  loaderText: { color: '#888888', marginTop: 12, fontSize: 14 },
  listContainer: {
    backgroundColor: '#0E1017',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#161922',
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#FFFFFF', marginBottom: 14 },
  emptyCard: { padding: 30, alignItems: 'center' },
  emptyTitle: { color: '#777777', fontSize: 13, marginTop: 8 },
  participantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#12141C',
  },
  avatar: { width: 42, height: 42, borderRadius: 21, marginRight: 12 },
  participantInfo: { flex: 1 },
  participantName: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  participantHandle: { color: '#777777', fontSize: 12, marginTop: 1 },
  statusBadgeRow: { marginTop: 4 },
  statusPresent: { flexDirection: 'row', alignItems: 'center' },
  statusTextPresent: { color: '#00E676', fontSize: 11, fontWeight: '600', marginLeft: 4 },
  statusTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, alignSelf: 'flex-start' },
  statusAbsent: { backgroundColor: 'rgba(255, 59, 48, 0.15)' },
  statusOverturned: { backgroundColor: 'rgba(0, 230, 118, 0.15)' },
  statusText: { fontSize: 10, fontWeight: '700' },
  statusTextAbsent: { color: '#FF3B30' },
  statusTextOverturned: { color: '#00E676' },
  markAbsentBtn: {
    backgroundColor: '#161922',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  markAbsentBtnText: { color: '#FF3B30', fontSize: 12, fontWeight: '600' },
  viewDisputeBtn: { padding: 8 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#12141C',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  modalTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', marginLeft: 8 },
  modalWarning: { color: '#DDDDDD', fontSize: 13, marginBottom: 10, lineHeight: 18 },
  modalBullet: { flexDirection: 'row', marginBottom: 6 },
  bulletDot: { color: '#FF3B30', fontSize: 14, marginRight: 6 },
  bulletText: { color: '#AAAAAA', fontSize: 12, flex: 1, lineHeight: 16 },
  inputLabel: { color: '#CCCCCC', fontSize: 12, fontWeight: '600', marginTop: 14, marginBottom: 6 },
  modalInput: {
    backgroundColor: '#08090C',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: 8,
    padding: 10,
    color: '#FFFFFF',
    fontSize: 13,
    minHeight: 60,
  },
  modalActions: { flexDirection: 'row', marginTop: 20, gap: 10 },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#161922',
  },
  modalCancelText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  modalConfirmBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#FF3B30',
  },
  modalConfirmText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
