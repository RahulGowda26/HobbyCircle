// MyBookingsModal — Customer Turf Bookings Management Screen
// Clean, human-built presentation of Upcoming & Past court reservations, policies, and cancellations

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, Radii, useAppTheme } from '../../theme';
import { AppDialog } from '../../components/ui';
import { TurfBookingService } from '../../services/turf-booking.service';

import { SyncService } from '../../services/sync.service';
import type { UserTurfBookingItem } from '../../types/database';

interface MyBookingsModalProps {
  visible: boolean;
  onClose: () => void;
}

export const MyBookingsModal = React.memo(function MyBookingsModal({
  visible,
  onClose,
}: MyBookingsModalProps) {
  const { colors, isDark } = useAppTheme();
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');
  const [upcoming, setUpcoming] = useState<UserTurfBookingItem[]>([]);
  const [past, setPast] = useState<UserTurfBookingItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Selected booking for detailed view / cancellation
  const [selectedBooking, setSelectedBooking] = useState<UserTurfBookingItem | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const fetchBookings = useCallback(async () => {
    const data = await TurfBookingService.getUserBookings();
    setUpcoming(data.upcoming);
    setPast(data.past);
    setIsLoading(false);
    setIsRefreshing(false);
  }, []);

  useEffect(() => {
    if (!visible) {
      setSelectedBooking(null);
      return;
    }
    setIsLoading(true);
    fetchBookings();

    const unsub = SyncService.subscribe('bookings_changed', () => {
      fetchBookings();
    });

    return () => {
      unsub();
    };
  }, [visible, fetchBookings]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchBookings();
  };

  const handleCancelBooking = async (booking: UserTurfBookingItem) => {
    const confirmed = await AppDialog.confirm({
      title: 'Cancel Reservation',
      message: `Are you sure you want to cancel your booking at ${booking.venue_name}?\n\nPolicy: ${booking.cancellation_policy || 'Standard cancellation policy applies.'}`,
      confirmText: 'Confirm Cancellation',
      cancelText: 'Keep Reservation',
      isDestructive: true,
    });

    if (confirmed) {
      setIsCancelling(true);
      const res = await TurfBookingService.cancelBooking(booking.id);
      setIsCancelling(false);

      if (!res.success) {
        AppDialog.error('Cancellation Failed', res.error || 'Could not cancel booking.');
        return;
      }

      AppDialog.info(
        'Booking Cancelled',
        res.refund_amount && res.refund_amount > 0
          ? `Your booking has been cancelled. A refund of ${booking.currency} ${res.refund_amount} (${res.refund_percent}%) has been initiated.`
          : 'Your booking has been cancelled. As per venue policy, no refund applies.'
      );

      setSelectedBooking(null);
      fetchBookings();
    }
  };


  if (!visible) return null;

  const currentList = activeTab === 'upcoming' ? upcoming : past;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>My Turf Bookings</Text>
          <TouchableOpacity
            style={[styles.closeBtn, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* Tab switcher */}
        <View style={[styles.tabContainer, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'upcoming' && [styles.tabButtonActive, { backgroundColor: colors.accent }]]}
            onPress={() => setActiveTab('upcoming')}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabText, { color: activeTab === 'upcoming' ? '#050505' : colors.textMuted }]}>
              Upcoming ({upcoming.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'past' && [styles.tabButtonActive, { backgroundColor: colors.accent }]]}
            onPress={() => setActiveTab('past')}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabText, { color: activeTab === 'past' ? '#050505' : colors.textMuted }]}>
              Past & Cancelled ({past.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Bookings List */}
        {isLoading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={[styles.loadingText, { color: colors.textMuted }]}>Loading bookings...</Text>
          </View>
        ) : (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={handleRefresh}
                tintColor={colors.accent}
                colors={[colors.accent]}
              />
            }
          >
            {currentList.length === 0 ? (
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconCircle}>
                  <Ionicons name="calendar-outline" size={24} color={Colors.neutral.gray500} />
                </View>
                <Text style={styles.emptyTitle}>
                  {activeTab === 'upcoming' ? 'No upcoming bookings' : 'No past bookings'}
                </Text>
                <Text style={styles.emptySubtitle}>
                  {activeTab === 'upcoming'
                    ? 'Explore turfs in Discover to book your next court session!'
                    : 'Your completed and cancelled court sessions will appear here.'}
                </Text>
              </View>
            ) : (
              currentList.map((item) => {
                const isConfirmed = item.status === 'confirmed';
                const isRefundPending = item.status === 'refund_pending';
                const isCancelled = item.status === 'cancelled';

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.bookingCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
                    activeOpacity={0.85}
                    onPress={() => setSelectedBooking(item)}
                  >
                    <View style={styles.cardHeader}>
                      <View style={{ flex: 1, marginRight: Spacing[2] }}>
                        <Text style={[styles.venueName, { color: colors.textPrimary }]} numberOfLines={1}>
                          {item.venue_name}
                        </Text>
                        <Text style={[styles.courtName, { color: colors.textSecondary }]}>
                          {item.court_name} • {item.sport}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusBadge,
                          isConfirmed && styles.statusConfirmed,
                          isRefundPending && styles.statusRefundPending,
                          isCancelled && styles.statusCancelled,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            isConfirmed && styles.statusTextConfirmed,
                            isRefundPending && styles.statusTextRefundPending,
                            isCancelled && styles.statusTextCancelled,
                          ]}
                        >
                          {item.status.replace('_', ' ').toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.cardDetailsRow}>
                      <View style={styles.detailItem}>
                        <Ionicons name="calendar-outline" size={13} color={Colors.neutral.gray500} />
                        <Text style={styles.detailText}>{item.slot_date}</Text>
                      </View>
                      <View style={styles.detailItem}>
                        <Ionicons name="time-outline" size={13} color={Colors.neutral.gray500} />
                        <Text style={styles.detailText}>
                          {item.start_time.substring(0, 5)} – {item.end_time.substring(0, 5)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.cardFooter}>
                      <Text style={styles.refText}>Ref: {item.booking_reference}</Text>
                      <Text style={styles.amountText}>₹{item.final_amount}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        )}

        {/* Booking Detail Modal Sheet */}
        {selectedBooking && (
          <Modal visible={!!selectedBooking} animationType="slide" transparent onRequestClose={() => setSelectedBooking(null)}>
            <View style={styles.detailOverlay}>
              <View style={styles.detailSheet}>
                <View style={styles.detailSheetHeader}>
                  <Text style={styles.detailSheetTitle}>Reservation Details</Text>
                  <TouchableOpacity
                    onPress={() => setSelectedBooking(null)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="close" size={22} color={Colors.neutral.charcoal} />
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={false}>
                  <View style={styles.sheetRow}>
                    <Text style={styles.sheetLabel}>Reference</Text>
                    <Text style={[styles.sheetValue, { color: '#F5F7FA' }]}>
                      {selectedBooking.booking_reference}
                    </Text>
                  </View>
                  <View style={styles.sheetRow}>
                    <Text style={styles.sheetLabel}>Venue</Text>
                    <Text style={styles.sheetValue}>{selectedBooking.venue_name}</Text>
                  </View>
                  <View style={styles.sheetRow}>
                    <Text style={styles.sheetLabel}>Address</Text>
                    <Text style={styles.sheetValue}>{selectedBooking.address}</Text>
                  </View>
                  <View style={styles.sheetRow}>
                    <Text style={styles.sheetLabel}>Court & Sport</Text>
                    <Text style={styles.sheetValue}>{selectedBooking.court_name} ({selectedBooking.sport})</Text>
                  </View>
                  <View style={styles.sheetRow}>
                    <Text style={styles.sheetLabel}>Date & Time</Text>
                    <Text style={styles.sheetValue}>
                      {selectedBooking.slot_date} · {selectedBooking.start_time.substring(0, 5)} – {selectedBooking.end_time.substring(0, 5)}
                    </Text>
                  </View>
                  <View style={styles.sheetRow}>
                    <Text style={styles.sheetLabel}>Amount Paid</Text>
                    <Text style={styles.sheetValue}>₹{selectedBooking.final_amount}</Text>
                  </View>
                  <View style={styles.sheetRow}>
                    <Text style={styles.sheetLabel}>Status</Text>
                    <Text style={styles.sheetValue}>{selectedBooking.status.replace('_', ' ').toUpperCase()}</Text>
                  </View>

                  {selectedBooking.cancellation_policy ? (
                    <View style={styles.sheetPolicyBox}>
                      <Text style={styles.sheetPolicyTitle}>Cancellation Policy</Text>
                      <Text style={styles.sheetPolicyText}>{selectedBooking.cancellation_policy}</Text>
                    </View>
                  ) : null}
                </ScrollView>

                {/* Cancel action if permitted */}
                {selectedBooking.can_cancel ? (
                  <TouchableOpacity
                    style={styles.cancelBookingButton}
                    onPress={() => handleCancelBooking(selectedBooking)}
                    disabled={isCancelling}
                    activeOpacity={0.85}
                  >
                    {isCancelling ? (
                      <ActivityIndicator size="small" color={Colors.semantic.error} />
                    ) : (
                      <Text style={styles.cancelBookingText}>Cancel Reservation</Text>
                    )}
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          </Modal>
        )}
      </SafeAreaView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#12141C',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[3],
    paddingBottom: Spacing[2],
    backgroundColor: '#12141C',
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
  },
  closeBtn: {
    padding: 4,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.card, // 16px
    color: '#FFFFFF',
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: Spacing[5],
    paddingVertical: Spacing[2],
    backgroundColor: '#12141C',
    gap: Spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
  },
  tabButton: {
    flex: 1,
    paddingVertical: Spacing[2],
    borderRadius: Radii.chip, // 8px
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonActive: {
    backgroundColor: '#252A33',
    borderColor: '#303A49',
  },
  tabText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.metadata, // 12px
    color: '#94A3B8',
  },
  tabTextActive: {
    color: '#F5F7FA',
    fontFamily: FontFamily.semiBold,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing[4],
    paddingBottom: Spacing[10],
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: Spacing[3],
    fontFamily: FontFamily.medium,
    fontSize: FontSize.body, // 14px
    color: '#94A3B8',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing[10],
    paddingHorizontal: Spacing[6],
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing[2],
  },
  emptyTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.card, // 16px
    color: '#FFFFFF',
    marginBottom: 2,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.body, // 14px
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  bookingCard: {
    backgroundColor: '#12141C',
    borderRadius: Radii.card, // 12px
    padding: Spacing[4],
    marginBottom: Spacing[3],
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Spacing[2],
  },
  venueName: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.card, // 16px
    color: '#FFFFFF',
  },
  courtName: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.body, // 14px
    color: '#94A3B8',
    marginTop: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.chip,
    backgroundColor: '#12141C',
  },
  statusConfirmed: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  statusRefundPending: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
  },
  statusCancelled: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
  },
  statusBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  statusTextConfirmed: {
    color: '#34D399',
  },
  statusTextRefundPending: {
    color: '#FBBF24',
  },
  statusTextCancelled: {
    color: '#F87171',
  },
  cardDetailsRow: {
    flexDirection: 'row',
    gap: Spacing[4],
    marginVertical: Spacing[2],
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.metadata, // 12px
    color: '#94A3B8',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Spacing[2.5],
    borderTopWidth: 1,
    borderTopColor: '#1E2330',
    marginTop: Spacing[1],
  },
  refText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.metadata, // 12px
    color: '#94A3B8',
  },
  amountText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.card, // 16px
    color: '#FFFFFF',
  },
  detailOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  detailSheet: {
    backgroundColor: '#12141C',
    borderTopLeftRadius: Radii.modal, // 16px
    borderTopRightRadius: Radii.modal, // 16px
    padding: Spacing[5],
    paddingBottom: Spacing[8],
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  detailSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[4],
  },
  detailSheetTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.card, // 16px
    color: '#FFFFFF',
  },
  sheetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: Spacing[2.5],
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
  },
  sheetLabel: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.body, // 14px
    color: '#94A3B8',
  },
  sheetValue: {
    flex: 1,
    textAlign: 'right',
    fontFamily: FontFamily.medium,
    fontSize: FontSize.body, // 14px
    color: '#FFFFFF',
  },
  sheetPolicyBox: {
    backgroundColor: '#12141C',
    padding: Spacing[3],
    borderRadius: Radii.card, // 12px
    borderWidth: 1,
    borderColor: '#1E2330',
    marginTop: Spacing[3],
  },
  sheetPolicyTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.metadata, // 12px
    color: '#FFFFFF',
    marginBottom: 2,
  },
  sheetPolicyText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.metadata, // 12px
    color: '#94A3B8',
    lineHeight: 18,
  },
  cancelBookingButton: {
    marginTop: Spacing[4],
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    paddingVertical: Spacing[3],
    borderRadius: Radii.button, // 10px
    alignItems: 'center',
  },
  cancelBookingText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.body, // 14px
    color: '#F87171',
  },
});
