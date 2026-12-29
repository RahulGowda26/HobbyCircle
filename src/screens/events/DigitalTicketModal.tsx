// src/screens/events/DigitalTicketModal.tsx
// FORAY — Apple Wallet-Inspired Digital QR Ticket Screen
// Displays confirmed attendee ticket with scannable QR code matrix, ticket code, status & event details

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Share,
  Platform,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { FontFamily, useAppTheme } from '../../theme';
import { generateQRCodeMatrix } from '../../utils/qrCodeGenerator';
import { EventDigitalTicket } from '../../services/event.service';
import { AppAlert } from '../../components/ui';

interface DigitalTicketModalProps {
  visible: boolean;
  ticket: EventDigitalTicket | null;
  onClose: () => void;
}

export function DigitalTicketModal({ visible, ticket, onClose }: DigitalTicketModalProps) {
  const { colors, isDark } = useAppTheme();
  if (!ticket) return null;

  const qrMatrix = generateQRCodeMatrix(ticket.qrPayload || ticket.ticketCode);
  const isValid = ticket.status === 'valid';
  const isCheckedIn = ticket.status === 'checked_in';

  const handleCopyCode = async () => {
    await Clipboard.setStringAsync(ticket.ticketCode);
    AppAlert.alert('Copied', `Ticket Code ${ticket.ticketCode} copied to clipboard.`);
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `My FORAY Ticket for ${ticket.eventTitle}\nTicket Code: ${ticket.ticketCode}\nStatus: ${ticket.status.toUpperCase()}`,
      });
    } catch {
      // ignore
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
          <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Digital Pass</Text>
          <TouchableOpacity onPress={handleShare} style={[styles.shareBtn, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="share-outline" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Main Pass Card */}
          <View style={[styles.ticketCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
            {/* Top Event Banner / Header */}
            <View style={styles.ticketHeader}>
              <View style={styles.categoryPill}>
                <Ionicons name="sparkles" size={12} color="#F59E0B" style={{ marginRight: 4 }} />
                <Text style={styles.categoryText}>
                  {ticket.eventCategory.replace(/_/g, ' ').toUpperCase()}
                </Text>
              </View>

              <Text style={styles.eventTitle}>{ticket.eventTitle}</Text>

              {/* Status Badge */}
              <View
                style={[
                  styles.statusBadge,
                  isValid && styles.statusBadgeValid,
                  isCheckedIn && styles.statusBadgeCheckedIn,
                  !isValid && !isCheckedIn && styles.statusBadgeInvalid,
                ]}
              >
                <Ionicons
                  name={isCheckedIn ? 'checkmark-circle' : isValid ? 'shield-checkmark' : 'alert-circle'}
                  size={14}
                  color={isCheckedIn ? '#38BDF8' : isValid ? '#10B981' : '#FB7185'}
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={[
                    styles.statusText,
                    isCheckedIn && { color: '#38BDF8' },
                    isValid && { color: '#10B981' },
                    !isValid && !isCheckedIn && { color: '#FB7185' },
                  ]}
                >
                  {isCheckedIn ? 'CHECKED IN' : isValid ? 'VALID TICKET' : ticket.status.toUpperCase()}
                </Text>
              </View>
            </View>

            {/* Perforated Divider / Notches */}
            <View style={styles.perforationRow}>
              <View style={styles.notchLeft} />
              <View style={styles.dashedLine} />
              <View style={styles.notchRight} />
            </View>

            {/* QR Code Section */}
            <View style={styles.qrSection}>
              <View style={styles.qrBox}>
                <View style={styles.qrMatrixContainer}>
                  {qrMatrix.modules.map((row, rIdx) => (
                    <View key={rIdx} style={styles.qrRow}>
                      {row.map((cell, cIdx) => (
                        <View
                          key={cIdx}
                          style={[styles.qrCell, cell && styles.qrCellDark]}
                        />
                      ))}
                    </View>
                  ))}
                </View>
              </View>

              {/* Ticket Code Row */}
              <TouchableOpacity style={styles.codeRow} onPress={handleCopyCode} activeOpacity={0.7}>
                <Text style={styles.ticketCodeText}>{ticket.ticketCode}</Text>
                <Ionicons name="copy-outline" size={16} color="#94A3B8" style={{ marginLeft: 8 }} />
              </TouchableOpacity>
              <Text style={styles.scanNotice}>Present this QR pass to the organizer at entry</Text>
            </View>

            {/* Attendee Details */}
            <View style={styles.attendeeSection}>
              <View style={styles.attendeeRow}>
                <View>
                  <Text style={styles.attendeeLabel}>ATTENDEE</Text>
                  <Text style={styles.attendeeName}>{ticket.userName}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.attendeeLabel}>PASS TYPE</Text>
                  <Text style={styles.passTypeText}>General Admission</Text>
                </View>
              </View>

              {/* Date & Location Details */}
              <View style={[styles.attendeeRow, { marginTop: 14 }]}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text style={styles.attendeeLabel}>LOCATION</Text>
                  <Text style={styles.locationText} numberOfLines={2}>
                    {ticket.eventLocationName || 'To Be Announced'}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.attendeeLabel}>ISSUED</Text>
                  <Text style={styles.dateText}>
                    {new Date(ticket.createdAt).toLocaleDateString()}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Security Note */}
          <View style={styles.securityNoteBox}>
            <Ionicons name="lock-closed" size={15} color="#94A3B8" style={{ marginRight: 8 }} />
            <Text style={styles.securityNoteText}>
              Non-transferable digital pass. Unique QR payload verified against FORAY backend.
            </Text>
          </View>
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
  shareBtn: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: FontFamily?.semiBold,
  },
  scrollContent: {
    padding: 20,
    alignItems: 'center',
  },
  ticketCard: {
    width: '100%',
    backgroundColor: '#111520',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#262F40',
    overflow: 'hidden',
  },
  ticketHeader: {
    padding: 20,
    alignItems: 'center',
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginBottom: 10,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#F59E0B',
    letterSpacing: 0.5,
  },
  eventTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.3,
    marginBottom: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  statusBadgeValid: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  statusBadgeCheckedIn: {
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  statusBadgeInvalid: {
    backgroundColor: 'rgba(251, 113, 133, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(251, 113, 133, 0.3)',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  perforationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 32,
    position: 'relative',
  },
  notchLeft: {
    width: 24,
    height: 32,
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
    backgroundColor: '#08090C',
    marginLeft: -1,
  },
  notchRight: {
    width: 24,
    height: 32,
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
    backgroundColor: '#08090C',
    marginRight: -1,
  },
  dashedLine: {
    flex: 1,
    height: 1,
    borderWidth: 1,
    borderColor: '#262F40',
    borderStyle: 'dashed',
    marginHorizontal: 8,
  },
  qrSection: {
    padding: 20,
    alignItems: 'center',
  },
  qrBox: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  qrMatrixContainer: {
    width: 175,
    height: 175,
  },
  qrRow: {
    flexDirection: 'row',
    height: 7,
  },
  qrCell: {
    width: 7,
    height: 7,
    backgroundColor: '#FFFFFF',
  },
  qrCellDark: {
    backgroundColor: '#08090C',
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#1E293B',
    borderRadius: 10,
  },
  ticketCodeText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 1.2,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  scanNotice: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 8,
    textAlign: 'center',
  },
  attendeeSection: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    backgroundColor: '#0D111A',
  },
  attendeeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  attendeeLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.6,
    marginBottom: 3,
  },
  attendeeName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  passTypeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#E2E8F0',
  },
  locationText: {
    fontSize: 13,
    color: '#CBD5E1',
  },
  dateText: {
    fontSize: 13,
    color: '#CBD5E1',
  },
  securityNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    paddingHorizontal: 16,
  },
  securityNoteText: {
    fontSize: 11,
    color: '#64748B',
    flex: 1,
    lineHeight: 16,
  },
});

