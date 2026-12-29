// TurfMyBookingsTab — Customer Turf Bookings Tab in Turfs & Venues Screen
// Strict Monochrome aesthetic matching HobbyCircle theme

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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Radii, Spacing } from '../../theme';
import { AppDialog } from '../../components/ui';
import { TurfBookingService } from '../../services/turf-booking.service';
import { SyncService } from '../../services/sync.service';
import type { UserTurfBookingItem } from '../../types/database';

const MONO = {
  bg: '#090A0B',
  surface: '#141618',
  surfaceSubtle: '#1A1D20',
  border: '#202428',
  borderLight: '#2D3238',
  textPrimary: '#FFFFFF',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  white: '#FFFFFF',
  black: '#090A0B',
};

interface TurfMyBookingsTabProps {
  onFindTurfs: () => void;
  onOpenVenue?: (venueId: string) => void;
}

export const TurfMyBookingsTab = React.memo(function TurfMyBookingsTab({
  onFindTurfs,
  onOpenVenue,
}: TurfMyBookingsTabProps) {
  const [activeFilter, setActiveFilter] = useState<'upcoming' | 'past'>('upcoming');
  const [upcoming, setUpcoming] = useState<UserTurfBookingItem[]>([]);
  const [past, setPast] = useState<UserTurfBookingItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCancellingId, setIsCancellingId] = useState<string | null>(null);

  const fetchBookings = useCallback(async () => {
    try {
      const data = await TurfBookingService.getUserBookings();
      setUpcoming(data.upcoming || []);
      setPast(data.past || []);
    } catch (err) {
      console.warn('[TurfMyBookingsTab] fetchBookings error:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    fetchBookings();

    const unsub = SyncService.subscribe('bookings_changed', () => {
      fetchBookings();
    });

    return () => {
      unsub();
    };
  }, [fetchBookings]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchBookings();
  };

  const handleCancel = async (booking: UserTurfBookingItem) => {
    const confirmed = await AppDialog.confirm({
      title: 'Cancel Reservation',
      message: `Are you sure you want to cancel your booking at ${booking.venue_name}?\n\nPolicy: ${booking.cancellation_policy || 'Standard cancellation policy applies.'}`,
      confirmText: 'Confirm Cancellation',
      cancelText: 'Keep Reservation',
      isDestructive: true,
    });

    if (!confirmed) return;

    setIsCancellingId(booking.id);
    const res = await TurfBookingService.cancelBooking(booking.id);
    setIsCancellingId(null);

    if (!res.success) {
      AppDialog.error('Cancellation Failed', res.error || 'Could not cancel booking.');
      return;
    }

    AppDialog.info(
      'Reservation Cancelled',
      res.refund_amount && res.refund_amount > 0
        ? `Your booking has been cancelled. A refund of ${booking.currency} ${res.refund_amount} (${res.refund_percent}%) has been initiated.`
        : 'Your booking has been cancelled. Venue policy: no refund.'
    );

    fetchBookings();
  };

  const list = activeFilter === 'upcoming' ? upcoming : past;

  return (
    <View style={styles.container}>
      {/* Sub-tabs: Upcoming vs Past */}
      <View style={styles.filterPillsContainer}>
        <TouchableOpacity
          style={[styles.filterPill, activeFilter === 'upcoming' && styles.filterPillActive]}
          onPress={() => setActiveFilter('upcoming')}
        >
          <Text style={[styles.filterPillText, activeFilter === 'upcoming' && styles.filterPillTextActive]}>
            Upcoming ({upcoming.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterPill, activeFilter === 'past' && styles.filterPillActive]}
          onPress={() => setActiveFilter('past')}
        >
          <Text style={[styles.filterPillText, activeFilter === 'past' && styles.filterPillTextActive]}>
            Past ({past.length})
          </Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={MONO.white} />
          <Text style={styles.loadingText}>Loading your reservations...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollList}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={MONO.white}
              colors={[MONO.white]}
            />
          }
        >
          {list.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconWrap}>
                <Ionicons name="calendar-outline" size={32} color={MONO.textMuted} />
              </View>
              <Text style={styles.emptyTitle}>
                {activeFilter === 'upcoming' ? 'No Upcoming Bookings' : 'No Past Bookings'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {activeFilter === 'upcoming'
                  ? 'Book a turf or court nearby for your next match or practice session.'
                  : 'Your past court bookings will show up here.'}
              </Text>
              {activeFilter === 'upcoming' && (
                <TouchableOpacity style={styles.emptyActionBtn} onPress={onFindTurfs}>
                  <Text style={styles.emptyActionBtnText}>Find Turfs Nearby</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            list.map((b) => {
              const isCancelling = isCancellingId === b.id;
              const photo =
                b.photos && b.photos.length > 0
                  ? b.photos[0]
                  : 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&auto=format&fit=crop&q=80';

              return (
                <View key={b.id} style={styles.bookingCard}>
                  {/* Top Row: Venue Photo + Name + Status */}
                  <View style={styles.bookingTopRow}>
                    <Image source={{ uri: photo }} style={styles.venueThumb} />
                    <View style={styles.venueMeta}>
                      <Text style={styles.bookingVenueName} numberOfLines={1}>
                        {b.venue_name}
                      </Text>
                      <Text style={styles.bookingCourtName} numberOfLines={1}>
                        {b.court_name} • {b.sport || 'Turf'}
                      </Text>
                      <Text style={styles.bookingAddress} numberOfLines={1}>
                        {b.address || 'Bengaluru'}
                      </Text>
                    </View>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusPillText}>
                        {b.status === 'confirmed' ? 'Confirmed' : b.status === 'cancelled' ? 'Cancelled' : b.status}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardDivider} />

                  {/* Middle Row: Date, Time & Cost */}
                  <View style={styles.detailsRow}>
                    <View style={styles.detailItem}>
                      <Ionicons name="calendar-outline" size={14} color={MONO.textMuted} />
                      <Text style={styles.detailText}>{b.slot_date}</Text>
                    </View>
                    <View style={styles.detailItem}>
                      <Ionicons name="time-outline" size={14} color={MONO.textMuted} />
                      <Text style={styles.detailText}>
                        {b.start_time.slice(0, 5)} - {b.end_time.slice(0, 5)}
                      </Text>
                    </View>
                    <View style={styles.detailItem}>
                      <Ionicons name="cash-outline" size={14} color={MONO.textMuted} />
                      <Text style={styles.detailText}>₹{b.final_amount}</Text>
                    </View>
                  </View>

                  {/* Booking ID reference */}
                  <View style={styles.refRow}>
                    <Text style={styles.refText}>
                      Ref: #{b.booking_reference || b.id.slice(0, 8).toUpperCase()}
                    </Text>
                  </View>

                  {/* Action buttons */}
                  {activeFilter === 'upcoming' && b.status === 'confirmed' && (
                    <View style={styles.actionsRow}>
                      <TouchableOpacity
                        style={styles.cancelBtn}
                        onPress={() => handleCancel(b)}
                        disabled={isCancelling}
                      >
                        {isCancelling ? (
                          <ActivityIndicator size="small" color={MONO.textSecondary} />
                        ) : (
                          <Text style={styles.cancelBtnText}>Cancel Booking</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })
          )}
          <View style={{ height: 120 }} />
        </ScrollView>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MONO.bg,
  },
  filterPillsContainer: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: 8,
  },
  filterPill: {
    flex: 1,
    backgroundColor: MONO.surface,
    paddingVertical: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: MONO.border,
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: MONO.white,
    borderColor: MONO.white,
  },
  filterPillText: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
  },
  filterPillTextActive: {
    color: MONO.black,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingText: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
  },
  scrollList: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  emptyCard: {
    backgroundColor: MONO.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: MONO.border,
    padding: Spacing.xl,
    alignItems: 'center',
    marginTop: 20,
  },
  emptyIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: MONO.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    color: MONO.white,
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
    marginBottom: 6,
  },
  emptySubtitle: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 18,
    paddingHorizontal: 20,
  },
  emptyActionBtn: {
    backgroundColor: MONO.white,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.md,
  },
  emptyActionBtnText: {
    color: MONO.black,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.bold,
  },
  bookingCard: {
    backgroundColor: MONO.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: MONO.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  bookingTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  venueThumb: {
    width: 48,
    height: 48,
    borderRadius: Radii.sm,
    marginRight: 10,
  },
  venueMeta: {
    flex: 1,
  },
  bookingVenueName: {
    color: MONO.white,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    marginBottom: 2,
  },
  bookingCourtName: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
  },
  bookingAddress: {
    color: MONO.textMuted,
    fontSize: 10,
    fontFamily: FontFamily.regular,
  },
  statusPill: {
    backgroundColor: MONO.surfaceSubtle,
    borderWidth: 1,
    borderColor: MONO.borderLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.sm,
  },
  statusPillText: {
    color: MONO.white,
    fontSize: 10,
    fontFamily: FontFamily.semiBold,
  },
  cardDivider: {
    height: 1,
    backgroundColor: MONO.border,
    marginVertical: 10,
  },
  detailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailText: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
  },
  refRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  refText: {
    color: MONO.textMuted,
    fontSize: 10,
    fontFamily: FontFamily.medium,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
  },
  cancelBtn: {
    backgroundColor: MONO.surfaceSubtle,
    borderWidth: 1,
    borderColor: MONO.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.sm,
  },
  cancelBtnText: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
  },
  viewVenueBtn: {
    backgroundColor: MONO.white,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.sm,
  },
  viewVenueBtnText: {
    color: MONO.black,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.bold,
  },
});
