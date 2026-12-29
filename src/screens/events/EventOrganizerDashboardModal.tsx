// src/screens/events/EventOrganizerDashboardModal.tsx
// FORAY — Event Organizer Dashboard & QR Ticket Scanner
// Attendee list, application review (approve/reject), live check-in monitoring, and QR code validation

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, useAppTheme } from '../../theme';
import {
  EventService,
  ForayEvent,
  EventRegistration,
  EventDigitalTicket,
} from '../../services/event.service';
import { AppAlert } from '../../components/ui';

interface EventOrganizerDashboardModalProps {
  visible: boolean;
  event: ForayEvent | null;
  currentUserId: string;
  onClose: () => void;
}

export function EventOrganizerDashboardModal({
  visible,
  event,
  currentUserId,
  onClose,
}: EventOrganizerDashboardModalProps) {
  const { colors, isDark } = useAppTheme();
  const [activeTab, setActiveTab] = useState<'attendees' | 'applications' | 'scan'>('attendees');
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Scan state
  const [ticketCodeInput, setTicketCodeInput] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<{
    success: boolean;
    ticket?: EventDigitalTicket;
    message: string;
  } | null>(null);

  const loadEventData = async () => {
    if (!event) return;
    try {
      setIsLoading(true);
      const regs = await EventService.getEventRegistrations(event.id);
      setRegistrations(regs);
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (visible && event) {
      loadEventData();
      setScanResult(null);
      setTicketCodeInput('');
    }
  }, [visible, event?.id]);

  if (!event) return null;

  const confirmedRegistrations = registrations.filter((r) => r.status === 'confirmed');
  const pendingRegistrations = registrations.filter((r) => r.status === 'pending_approval');
  const checkedInCount = event.checkedInCount || 0;
  const totalRegistered = event.registrationCount || confirmedRegistrations.length;

  const handleReview = async (regId: string, status: 'confirmed' | 'rejected') => {
    try {
      await EventService.reviewRegistration(regId, status);
      await loadEventData();
      AppAlert.alert('Success', `Registration has been ${status}.`);
    } catch (err: any) {
      AppAlert.alert('Error', err?.message || 'Could not update registration.');
    }
  };

  const handleValidateTicket = async () => {
    if (!ticketCodeInput.trim()) return;
    try {
      setIsScanning(true);
      setScanResult(null);
      const res = await EventService.checkInTicket(ticketCodeInput.trim(), event.id, currentUserId);
      if (res.success && res.ticket) {
        setScanResult({
          success: true,
          ticket: res.ticket,
          message: `Checked in successfully: ${res.ticket.userName} (${res.ticket.ticketCode})`,
        });
        setTicketCodeInput('');
        loadEventData();
      } else {
        setScanResult({
          success: false,
          ticket: res.ticket,
          message: res.error || 'Check-in failed.',
        });
      }
    } catch (err: any) {
      setScanResult({
        success: false,
        message: err?.message || 'Validation error.',
      });
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
          <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Organizer Dashboard</Text>
            <Text style={[styles.headerSubtitle, { color: colors.textMuted }]} numberOfLines={1}>{event.title}</Text>
          </View>
          <TouchableOpacity onPress={loadEventData} style={[styles.refreshBtn, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="reload" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Stats Row */}
        <View style={[styles.statsContainer, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
          <View style={styles.statBox}>
            <Text style={[styles.statNumber, { color: colors.textPrimary }]}>{totalRegistered}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>
              {event.capacityLimit ? `of ${event.capacityLimit} Cap` : 'Registered'}
            </Text>
          </View>
          <View style={[styles.statBox, { borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.borderSubtle }]}>
            <Text style={[styles.statNumber, { color: colors.accent }]}>{checkedInCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Checked In</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statNumber, { color: '#F59E0B' }]}>{pendingRegistrations.length}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Pending Review</Text>
          </View>
        </View>

        {/* Segment Tabs */}
        <View style={[styles.tabsRow, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'attendees' && [styles.tabBtnActive, { backgroundColor: colors.accent }]]}
            onPress={() => setActiveTab('attendees')}
          >
            <Text style={[styles.tabBtnText, { color: activeTab === 'attendees' ? '#050505' : colors.textMuted }]}>
              Attendees ({confirmedRegistrations.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'applications' && [styles.tabBtnActive, { backgroundColor: colors.accent }]]}
            onPress={() => setActiveTab('applications')}
          >
            <Text style={[styles.tabBtnText, { color: activeTab === 'applications' ? '#050505' : colors.textMuted }]}>
              Pending ({pendingRegistrations.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'scan' && [styles.tabBtnActive, { backgroundColor: colors.accent }]]}
            onPress={() => setActiveTab('scan')}
          >
            <Ionicons name="qr-code-outline" size={14} color={activeTab === 'scan' ? '#050505' : colors.textMuted} style={{ marginRight: 4 }} />
            <Text style={[styles.tabBtnText, { color: activeTab === 'scan' ? '#050505' : colors.textMuted }]}>
              Scan Ticket
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {isLoading && <ActivityIndicator size="small" color="#38BDF8" style={{ marginVertical: 20 }} />}

          {/* TAB 1: ATTENDEES */}
          {activeTab === 'attendees' && (
            <View>
              {confirmedRegistrations.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Ionicons name="people-outline" size={40} color="#64748B" style={{ marginBottom: 8 }} />
                  <Text style={styles.emptyTitle}>No confirmed attendees yet</Text>
                  <Text style={styles.emptySub}>Confirmed participants and ticket codes will show here.</Text>
                </View>
              ) : (
                confirmedRegistrations.map((reg) => (
                  <View key={reg.id} style={styles.attendeeCard}>
                    <View style={styles.avatarPlaceholder}>
                      <Text style={styles.avatarLetter}>{(reg.userName[0] || 'U').toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.attendeeCardName}>{reg.userName}</Text>
                      <Text style={styles.ticketCodeBadge}>{reg.ticketCode || 'Ticket Issued'}</Text>
                    </View>
                    <View style={styles.validPill}>
                      <Ionicons name="checkmark" size={12} color="#10B981" style={{ marginRight: 4 }} />
                      <Text style={styles.validPillText}>Confirmed</Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}

          {/* TAB 2: APPLICATIONS */}
          {activeTab === 'applications' && (
            <View>
              {pendingRegistrations.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Ionicons name="document-text-outline" size={40} color="#64748B" style={{ marginBottom: 8 }} />
                  <Text style={styles.emptyTitle}>No pending applications</Text>
                  <Text style={styles.emptySub}>When participants apply, review their answers here.</Text>
                </View>
              ) : (
                pendingRegistrations.map((reg) => (
                  <View key={reg.id} style={styles.applicationCard}>
                    <View style={styles.applicationHeader}>
                      <View style={styles.avatarPlaceholder}>
                        <Text style={styles.avatarLetter}>{(reg.userName[0] || 'U').toUpperCase()}</Text>
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={styles.attendeeCardName}>{reg.userName}</Text>
                        <Text style={styles.applicationDate}>
                          Applied {new Date(reg.createdAt).toLocaleDateString()}
                        </Text>
                      </View>
                    </View>

                    {/* Form Answers preview */}
                    {Object.keys(reg.answers || {}).length > 0 && (
                      <View style={styles.answersBox}>
                        {Object.entries(reg.answers).map(([key, val]) => (
                          <View key={key} style={styles.answerItem}>
                            <Text style={styles.answerQuestion}>{key}:</Text>
                            <Text style={styles.answerValue}>{String(val)}</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {/* Action buttons */}
                    <View style={styles.reviewActionsRow}>
                      <TouchableOpacity
                        style={styles.rejectBtn}
                        onPress={() => handleReview(reg.id, 'rejected')}
                      >
                        <Text style={styles.rejectBtnText}>Decline</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.approveBtn}
                        onPress={() => handleReview(reg.id, 'confirmed')}
                      >
                        <Text style={styles.approveBtnText}>Approve & Issue Pass</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}

          {/* TAB 3: SCAN & CHECK-IN */}
          {activeTab === 'scan' && (
            <View style={styles.scanContainer}>
              <View style={styles.scanInstructionsBox}>
                <Ionicons name="qr-code" size={32} color="#38BDF8" style={{ marginBottom: 10 }} />
                <Text style={styles.scanInstructionsTitle}>Fast QR Ticket Check-In</Text>
                <Text style={styles.scanInstructionsSub}>
                  Enter or scan attendee ticket code (e.g. FORAY-EVT-XXXX-YYYY). Server validates and prevents duplicate entry.
                </Text>
              </View>

              {/* Input Row */}
              <View style={styles.codeScanInputRow}>
                <TextInput
                  style={styles.codeScanInput}
                  placeholder="Paste or enter Ticket Code..."
                  placeholderTextColor="#64748B"
                  value={ticketCodeInput}
                  onChangeText={setTicketCodeInput}
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
                <TouchableOpacity
                  style={[styles.verifyBtn, isScanning && { opacity: 0.5 }]}
                  onPress={handleValidateTicket}
                  disabled={isScanning || !ticketCodeInput.trim()}
                >
                  {isScanning ? (
                    <ActivityIndicator size="small" color="#08090C" />
                  ) : (
                    <Text style={styles.verifyBtnText}>Verify</Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* Validation Result Box */}
              {scanResult && (
                <View
                  style={[
                    styles.resultBox,
                    scanResult.success ? styles.resultBoxSuccess : styles.resultBoxError,
                  ]}
                >
                  <Ionicons
                    name={scanResult.success ? 'checkmark-circle' : 'alert-circle'}
                    size={28}
                    color={scanResult.success ? '#10B981' : '#FB7185'}
                    style={{ marginRight: 12 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.resultTitle,
                        { color: scanResult.success ? '#10B981' : '#FB7185' },
                      ]}
                    >
                      {scanResult.success ? 'ACCESS GRANTED' : 'CHECK-IN REJECTED'}
                    </Text>
                    <Text style={styles.resultDesc}>{scanResult.message}</Text>
                  </View>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E293B',
  },
  closeBtn: {
    padding: 6,
  },
  refreshBtn: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: FontFamily?.semiBold,
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#94A3B8',
    maxWidth: 220,
    marginTop: 1,
  },
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: '#0F131C',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingVertical: 12,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  statLabel: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 14,
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#0F131C',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  tabBtnTextActive: {
    color: '#08090C',
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptySub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 260,
  },
  attendeeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F131C',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  avatarPlaceholder: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLetter: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  attendeeCardName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  ticketCodeBadge: {
    fontSize: 11,
    color: '#94A3B8',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    marginTop: 2,
  },
  validPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  validPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#10B981',
  },
  applicationCard: {
    backgroundColor: '#0F131C',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  applicationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  applicationDate: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  answersBox: {
    backgroundColor: '#141824',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    gap: 4,
  },
  answerItem: {
    flexDirection: 'row',
  },
  answerQuestion: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94A3B8',
    marginRight: 6,
  },
  answerValue: {
    fontSize: 11,
    color: '#FFFFFF',
    flex: 1,
  },
  reviewActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  rejectBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#1E293B',
    alignItems: 'center',
  },
  rejectBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FB7185',
  },
  approveBtn: {
    flex: 2,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#10B981',
    alignItems: 'center',
  },
  approveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#08090C',
  },
  scanContainer: {
    gap: 16,
  },
  scanInstructionsBox: {
    alignItems: 'center',
    backgroundColor: '#0F131C',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 16,
    padding: 20,
    textAlign: 'center',
  },
  scanInstructionsTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  scanInstructionsSub: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 16,
  },
  codeScanInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  codeScanInput: {
    flex: 1,
    backgroundColor: '#0F131C',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#FFFFFF',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  verifyBtn: {
    backgroundColor: '#38BDF8',
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#08090C',
  },
  resultBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
  },
  resultBoxSuccess: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: '#10B981',
  },
  resultBoxError: {
    backgroundColor: 'rgba(251, 113, 133, 0.12)',
    borderColor: '#FB7185',
  },
  resultTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  resultDesc: {
    fontSize: 12,
    color: '#E2E8F0',
    marginTop: 2,
  },
});

