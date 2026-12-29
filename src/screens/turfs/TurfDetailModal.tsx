// TurfDetailModal — Exact 4-Screen Monochrome Turf Booking Flow
// Screen 1: Venue Details (Gallery, rating, location, sports tags, facilities, about, opening hours, fixed Next button)
// Screen 2: Select Date & Time (Compact venue, date pills, court selector, grouped time slots with legend, fixed summary + Continue)
// Screen 3: Booking Summary (Compact venue, booking details with Edit, price breakdown, optional note, payment method, fixed Confirm)
// Screen 4: Booking Confirmation (Checkmark badge, success message, booking ID, details, Add to Calendar, Share Booking, Done)

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Share,
  Linking,
  TextInput,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Radii, Spacing } from '../../theme';
import { AppDialog } from '../../components/ui';
import { TurfBookingService } from '../../services/turf-booking.service';
import { PlanService } from '../../services/plan.service';
import { SyncService } from '../../services/sync.service';
import { openExternalDirections } from '../../services/maplibre.config';
import type {
  TurfVenueDetails,
  CourtSlotWithStatus,
  BookingSummary,
} from '../../types/database';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Strict Monochrome Color Palette
const MONO = {
  bg: '#08090C',
  surface: '#12151D',
  surfaceCard: '#12151D',
  surfaceSubtle: '#161922',
  surfaceBorder: '#1E2330',
  border: '#1E2330',
  borderLight: '#232836',
  textPrimary: '#FFFFFF',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  white: '#FFFFFF',
  black: '#08090C',
  accent: '#A6BB58',
  accentDark: '#08090C',
  disabled: '#1E2330',
  disabledText: '#64748B',
};

interface TurfDetailModalProps {
  visible: boolean;
  venueId: string | null;
  activityId?: string | null;
  onClose: () => void;
  onOpenMyBookings?: () => void;
  onBookingConfirmed?: (booking: any, activityId?: string | null) => void;
  onViewOnMap?: (venue: any) => void;
}

export type StepMode = 'details' | 'select_slot' | 'summary' | 'confirmed';

export const TurfDetailModal = React.memo(function TurfDetailModal({
  visible,
  venueId,
  activityId,
  onClose,
  onOpenMyBookings,
  onBookingConfirmed,
  onViewOnMap,
}: TurfDetailModalProps) {
  // Navigation step state: 4 distinct screens
  const [step, setStep] = useState<StepMode>('details');
  const [activeTab, setActiveTab] = useState<'overview' | 'slots' | 'reviews' | 'location'>('overview');
  const [isLoadingVenue, setIsLoadingVenue] = useState(true);
  const [venueData, setVenueData] = useState<TurfVenueDetails | null>(null);

  // Gallery and venue info state (Screen 1)
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isAboutExpanded, setIsAboutExpanded] = useState(false);

  // Slot and court selection state (Screen 2)
  const [selectedCourtId, setSelectedCourtId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [slots, setSlots] = useState<CourtSlotWithStatus[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);

  // Hold, pricing and summary state (Screen 2 & Screen 3)
  const [activeHoldId, setActiveHoldId] = useState<string | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  const [remainingHoldSeconds, setRemainingHoldSeconds] = useState<number>(0);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [summary, setSummary] = useState<BookingSummary | null>(null);
  const [isHoldingSlot, setIsHoldingSlot] = useState(false);

  // Payment and confirmation state (Screen 3 & Screen 4)
  const [paymentMethod, setPaymentMethod] = useState<'pay_at_venue' | 'online'>('pay_at_venue');
  const [bookingNote, setBookingNote] = useState<string>('');
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<any>(null);

  const holdTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Reset and load venue details
  useEffect(() => {
    if (!visible || !venueId) {
      setStep('details');
      setVenueData(null);
      setSlots([]);
      setActiveHoldId(null);
      setHoldExpiresAt(null);
      setSelectedSlotId(null);
      setSummary(null);
      setConfirmedBooking(null);
      setSelectedPhotoIndex(0);
      setBookingNote('');
      setPaymentMethod('pay_at_venue');
      return;
    }

    let isMounted = true;
    const fetchVenue = async () => {
      setIsLoadingVenue(true);
      const data = await TurfBookingService.getVenueDetails(venueId);
      if (isMounted) {
        setVenueData(data);
        if (data?.supported_dates && data.supported_dates.length > 0) {
          setSelectedDate(data.supported_dates[0]);
        }
        if (data?.courts && data.courts.length > 0) {
          setSelectedCourtId(data.courts[0].id);
        }
        setIsLoadingVenue(false);
      }
    };

    fetchVenue();

    return () => {
      isMounted = false;
    };
  }, [visible, venueId]);

  // Fetch slots whenever selected court or date changes
  useEffect(() => {
    if (!venueId || !selectedCourtId || !selectedDate) return;

    let isMounted = true;
    const fetchSlots = async () => {
      setIsLoadingSlots(true);
      const slotData = await TurfBookingService.getCourtSlots(venueId, selectedCourtId, selectedDate);
      if (isMounted) {
        setSlots(slotData);

        // Auto-detect existing active hold by user
        const myHold = slotData.find((s) => s.status === 'held_by_you');
        if (myHold && myHold.hold_id && myHold.hold_expires_at) {
          setActiveHoldId(myHold.hold_id);
          setHoldExpiresAt(myHold.hold_expires_at);
          setSelectedSlotId(myHold.id);
          TurfBookingService.calculateSummary(myHold.hold_id).then((res) => {
            if (isMounted && res.summary) setSummary(res.summary);
          });
        }
        setIsLoadingSlots(false);
      }
    };

    fetchSlots();

    return () => {
      isMounted = false;
    };
  }, [venueId, selectedCourtId, selectedDate]);

  // Hold Timer countdown effect
  useEffect(() => {
    if (holdTimerRef.current) clearInterval(holdTimerRef.current);

    if (!holdExpiresAt) {
      setRemainingHoldSeconds(0);
      return;
    }

    const updateTimer = () => {
      const diffMs = new Date(holdExpiresAt).getTime() - Date.now();
      const secs = Math.max(0, Math.floor(diffMs / 1000));
      setRemainingHoldSeconds(secs);

      if (secs <= 0) {
        if (holdTimerRef.current) clearInterval(holdTimerRef.current);
        setActiveHoldId(null);
        setHoldExpiresAt(null);
        setSelectedSlotId(null);
        setSummary(null);
        AppDialog.warning('Hold Expired', 'Your 5-minute slot hold has expired. Please select a slot again.');
        if (venueId && selectedCourtId && selectedDate) {
          TurfBookingService.getCourtSlots(venueId, selectedCourtId, selectedDate).then(setSlots);
        }
      }
    };

    updateTimer();
    holdTimerRef.current = setInterval(updateTimer, 1000);

    return () => {
      if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    };
  }, [holdExpiresAt, venueId, selectedCourtId, selectedDate]);

  const formattedRemainingTime = useMemo(() => {
    const mins = Math.floor(remainingHoldSeconds / 60);
    const secs = remainingHoldSeconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }, [remainingHoldSeconds]);

  // Handle slot selection in Screen 2
  const handleSelectSlot = async (slot: CourtSlotWithStatus) => {
    if (slot.status === 'booked') {
      AppDialog.warning('Slot Unavailable', 'This time slot is already booked.');
      return;
    }
    if (slot.status === 'held') {
      AppDialog.warning('Slot Held', 'Another player is temporarily holding this slot.');
      return;
    }
    if (slot.status === 'past') {
      AppDialog.warning('Slot Unavailable', 'This time slot is in the past.');
      return;
    }

    // Already holding this slot
    if (selectedSlotId === slot.id && activeHoldId) {
      return;
    }

    // Release old hold
    if (activeHoldId) {
      await TurfBookingService.releaseHold(activeHoldId).catch(() => {});
    }

    setIsHoldingSlot(true);
    setSelectedSlotId(slot.id);

    const holdRes = await TurfBookingService.createHold(slot.id);
    setIsHoldingSlot(false);

    if (!holdRes.success || !holdRes.hold_id) {
      setSelectedSlotId(null);
      AppDialog.error('Could Not Hold Slot', holdRes.error || 'This slot was just selected by another player.');
      if (venueId && selectedCourtId && selectedDate) {
        TurfBookingService.getCourtSlots(venueId, selectedCourtId, selectedDate).then(setSlots);
      }
      return;
    }

    setActiveHoldId(holdRes.hold_id);
    setHoldExpiresAt(holdRes.expires_at || null);

    // Calculate booking summary
    const sumRes = await TurfBookingService.calculateSummary(holdRes.hold_id);
    if (sumRes.summary) {
      setSummary(sumRes.summary);
    }

    // Refresh slots
    if (venueId && selectedCourtId && selectedDate) {
      TurfBookingService.getCourtSlots(venueId, selectedCourtId, selectedDate).then(setSlots);
    }
  };

  // Confirm booking in Screen 3
  const handleConfirmBooking = async () => {
    if (!activeHoldId || !summary) {
      AppDialog.warning('Select a Slot', 'Please select a time slot to continue with booking.');
      return;
    }

    setIsConfirming(true);
    const selectedSlotObj = slots.find((s) => s.id === selectedSlotId);
    const courtObj = venueData?.courts?.find((c) => c.id === selectedCourtId);

    const result = await TurfBookingService.confirmBooking({
      holdId: activeHoldId,
      finalAmount: summary.pricing.final_amount,
      currency: summary.pricing.currency || 'INR',
      bookingDetails: {
        venueName: venueData?.venue?.venue_name,
        courtName: courtObj?.name || 'Main Court',
        slotDate: selectedDate,
        startTime: selectedSlotObj?.start_time || summary.slot.start_time,
        endTime: selectedSlotObj?.end_time || summary.slot.end_time,
        paymentMethod,
        notes: bookingNote.trim(),
      },
    });
    setIsConfirming(false);

    if (!result.success || !result.booking) {
      AppDialog.error('Booking Incomplete', result.error || 'Failed to confirm booking.');
      setActiveHoldId(null);
      setHoldExpiresAt(null);
      setSelectedSlotId(null);
      setSummary(null);
      if (venueId && selectedCourtId && selectedDate) {
        TurfBookingService.getCourtSlots(venueId, selectedCourtId, selectedDate).then(setSlots);
      }
      return;
    }

    setConfirmedBooking(result.booking);
    setStep('confirmed');

    if (activityId) {
      PlanService.attachBookingToPlan(activityId, result.booking).catch(() => {});
      SyncService.emitActivitiesChanged({ action: 'booking_attached', activityId });
    }
    onBookingConfirmed?.(result.booking, activityId);
  };

  const handleClose = () => {
    if (activeHoldId && step !== 'confirmed') {
      TurfBookingService.releaseHold(activeHoldId).catch(() => {});
    }
    onClose();
  };

  const handleShareVenue = async () => {
    if (!venueData?.venue) return;
    try {
      await Share.share({
        title: venueData.venue.venue_name,
        message: `Check out ${venueData.venue.venue_name} on FORAY!\nLocation: ${venueData.venue.address || 'Bengaluru'}\nBook courts directly on the app.`,
      });
    } catch {
      // ignore
    }
  };

  const handleShareBooking = async () => {
    if (!confirmedBooking || !venueData?.venue) return;
    const v = venueData.venue;
    const ref = confirmedBooking.booking_reference || confirmedBooking.id?.slice(0, 8).toUpperCase();
    const court = confirmedBooking.court_name || selectedCourt?.name;
    const date = confirmedBooking.slot_date || selectedDate;
    const time =
      confirmedBooking.start_time && confirmedBooking.end_time
        ? formatSlotTime(confirmedBooking.start_time, confirmedBooking.end_time)
        : 'Reserved Slot';

    try {
      await Share.share({
        title: `Booking Confirmed - ${v.venue_name}`,
        message: `I've booked a slot at ${v.venue_name} on FORAY!\n\nCourt: ${court}\nDate: ${date}\nTime: ${time}\nBooking ID: #${ref}\nLocation: ${v.address || 'Bengaluru'}`,
      });
    } catch {
      // ignore
    }
  };

  const handleAddToCalendar = () => {
    if (!confirmedBooking || !venueData?.venue) return;
    const v = venueData.venue;
    const dateStr = confirmedBooking.slot_date || selectedDate;
    const startTime = confirmedBooking.start_time || '18:00:00';
    const endTime = confirmedBooking.end_time || '19:00:00';

    const cleanDate = dateStr.replace(/-/g, '');
    const cleanStart = startTime.replace(/:/g, '').slice(0, 6);
    const cleanEnd = endTime.replace(/:/g, '').slice(0, 6);
    const dates = `${cleanDate}T${cleanStart}/${cleanDate}T${cleanEnd}`;

    const title = encodeURIComponent(`Turf Booking: ${v.venue_name}`);
    const details = encodeURIComponent(
      `Booking Ref: #${confirmedBooking.booking_reference || confirmedBooking.id}\nCourt: ${confirmedBooking.court_name || selectedCourt?.name}\nVenue: ${v.venue_name}\nAddress: ${v.address || 'Bengaluru'}`
    );
    const location = encodeURIComponent(`${v.venue_name}, ${v.address || 'Bengaluru'}`);

    const calUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dates}&details=${details}&location=${location}`;
    Linking.openURL(calUrl).catch(() => {
      AppDialog.info('Calendar', 'Unable to open calendar application.');
    });
  };

  const handleCallVenue = () => {
    Linking.openURL('tel:+918023456789').catch(() => {
      AppDialog.info('Call Venue', 'Venue contact: +91 80 2345 6789');
    });
  };

  const handleGetDirections = () => {
    if (!venueData?.venue) return;
    const v = venueData.venue;
    const lat = (v as any).latitude || 13.1007;
    const lng = (v as any).longitude || 77.5963;
    openExternalDirections({
      latitude: lat,
      longitude: lng,
      title: v.venue_name,
      address: v.address || `${v.venue_name}, Bengaluru`,
    });
  };

  // Helper date parsing for calendar strip
  const formatCalendarDate = (dateStr: string) => {
    try {
      const [year, month, day] = dateStr.split('-').map(Number);
      const d = new Date(year, month - 1, day);
      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
      const monthName = d.toLocaleDateString('en-US', { month: 'short' });
      return { dayName, dayNum: day.toString(), monthName };
    } catch {
      return { dayName: 'Day', dayNum: '01', monthName: 'Oct' };
    }
  };

  // Format slot time display
  const formatSlotTime = (startTime: string, endTime: string) => {
    const parse = (t: string) => {
      const parts = t.split(':').map(Number);
      const hh = parts[0] || 0;
      const mm = parts[1] || 0;
      const period = hh >= 12 ? 'PM' : 'AM';
      const hours12 = hh % 12 || 12;
      return `${hours12}:${mm < 10 ? '0' : ''}${mm} ${period}`;
    };
    return `${parse(startTime)} - ${parse(endTime)}`;
  };

  // Group slots by period: Morning (before 12:00), Afternoon (12:00 - 17:00), Evening (17:00+)
  const groupedSlots = useMemo(() => {
    const morning: CourtSlotWithStatus[] = [];
    const afternoon: CourtSlotWithStatus[] = [];
    const evening: CourtSlotWithStatus[] = [];

    slots.forEach((slot) => {
      const hour = parseInt(slot.start_time.split(':')[0], 10) || 0;
      if (hour < 12) {
        morning.push(slot);
      } else if (hour < 17) {
        afternoon.push(slot);
      } else {
        evening.push(slot);
      }
    });

    return { morning, afternoon, evening };
  }, [slots]);

  if (!visible) return null;

  const venue = venueData?.venue;
  const photos =
    venue?.photos && venue.photos.length > 0
      ? venue.photos
      : [
          'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=1000&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1529900245534-47fbf02a44dd?w=800&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=800&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=800&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=800&auto=format&fit=crop&q=80',
        ];

  const currentPhoto = photos[selectedPhotoIndex] || photos[0];
  const selectedCourt = venueData?.courts?.find((c) => c.id === selectedCourtId) || venueData?.courts?.[0];
  const selectedSlot = slots.find((s) => s.id === selectedSlotId);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {isLoadingVenue ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={MONO.white} />
            <Text style={styles.loadingText}>Loading venue...</Text>
          </View>
        ) : !venue ? (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle-outline" size={48} color={MONO.textMuted} />
            <Text style={styles.errorTitle}>Venue Not Found</Text>
            <TouchableOpacity style={styles.errorBtn} onPress={handleClose}>
              <Text style={styles.errorBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        ) : step === 'confirmed' ? (
          // =====================================================================
          // SCREEN 4: BOOKING CONFIRMATION
          // =====================================================================
          <View style={styles.screenContainer}>
            {/* Header with Close */}
            <View style={styles.headerBar}>
              <TouchableOpacity onPress={handleClose} style={styles.iconCircleBtn} accessibilityLabel="Close confirmation">
                <Ionicons name="close" size={20} color={MONO.white} />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>Confirmation</Text>
              <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {/* Neutral checkmark badge */}
              <View style={styles.confirmationBadgeWrapper}>
                <View style={styles.confirmationBadge}>
                  <Ionicons name="checkmark-sharp" size={40} color={MONO.black} />
                </View>
                <Text style={styles.confirmationHeading}>Booking Confirmed!</Text>
                <Text style={styles.confirmationSubtitle}>
                  Your reservation at {venue.venue_name} has been confirmed.
                </Text>
              </View>

              {/* Confirmed Details Card */}
              {confirmedBooking && (
                <View style={styles.cardContainer}>
                  {/* Venue mini banner */}
                  <View style={styles.compactVenueHeader}>
                    <Image source={{ uri: currentPhoto }} style={styles.compactVenueThumb} />
                    <View style={styles.compactVenueInfo}>
                      <Text style={styles.compactVenueName} numberOfLines={1}>
                        {venue.venue_name}
                      </Text>
                      <Text style={styles.compactVenueSub} numberOfLines={1}>
                        {selectedCourt?.name || 'Main Court'} • {selectedCourt?.sport || 'Football'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardDivider} />

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Booking ID</Text>
                    <Text style={styles.detailValueBold}>
                      #{confirmedBooking.booking_reference || confirmedBooking.id?.slice(0, 8).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Date</Text>
                    <Text style={styles.detailValue}>{confirmedBooking.slot_date || selectedDate}</Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Time</Text>
                    <Text style={styles.detailValue}>
                      {confirmedBooking.start_time && confirmedBooking.end_time
                        ? formatSlotTime(confirmedBooking.start_time, confirmedBooking.end_time)
                        : selectedSlot
                        ? formatSlotTime(selectedSlot.start_time, selectedSlot.end_time)
                        : 'Reserved Slot'}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Court</Text>
                    <Text style={styles.detailValue}>{confirmedBooking.court_name || selectedCourt?.name}</Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Duration</Text>
                    <Text style={styles.detailValue}>1 Hour</Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Payment Status</Text>
                    <Text style={styles.detailValue}>
                      {confirmedBooking.payment_method === 'online' ? 'Paid Online' : 'Pay at Venue'}
                    </Text>
                  </View>

                  <View style={styles.cardDivider} />

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabelTotal}>Total Amount</Text>
                    <Text style={styles.detailValueTotal}>
                      ₹{confirmedBooking.final_amount ?? summary?.pricing.final_amount ?? 800}
                    </Text>
                  </View>
                </View>
              )}

              {/* Action Buttons: Add to Calendar & Share */}
              <View style={styles.confirmationActionsRow}>
                <TouchableOpacity style={styles.actionOutlineBtn} onPress={handleAddToCalendar}>
                  <Ionicons name="calendar-outline" size={18} color={MONO.white} style={{ marginRight: 8 }} />
                  <Text style={styles.actionOutlineBtnText}>Add to Calendar</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.actionOutlineBtn} onPress={handleShareBooking}>
                  <Ionicons name="share-social-outline" size={18} color={MONO.white} style={{ marginRight: 8 }} />
                  <Text style={styles.actionOutlineBtnText}>Share Booking</Text>
                </TouchableOpacity>
              </View>

              <View style={{ height: 20 }} />

              {/* Primary Done Button */}
              <TouchableOpacity style={styles.primaryBtn} onPress={handleClose}>
                <Text style={styles.primaryBtnText}>Done</Text>
              </TouchableOpacity>

              {/* Secondary View My Bookings Button */}
              {onOpenMyBookings && (
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => {
                    handleClose();
                    onOpenMyBookings();
                  }}
                >
                  <Text style={styles.secondaryBtnText}>View My Bookings</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        ) : step === 'summary' ? (
          // =====================================================================
          // SCREEN 3: BOOKING SUMMARY
          // =====================================================================
          <View style={styles.screenContainer}>
            {/* Header Bar with Back */}
            <View style={styles.headerBar}>
              <TouchableOpacity style={styles.iconCircleBtn} onPress={() => setStep('select_slot')}>
                <Ionicons name="arrow-back" size={20} color={MONO.white} />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>Booking Summary</Text>
              <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {/* Compact Venue Summary */}
              <View style={styles.compactVenueCard}>
                <Image source={{ uri: currentPhoto }} style={styles.compactVenueThumb} />
                <View style={styles.compactVenueInfo}>
                  <Text style={styles.compactVenueName} numberOfLines={1}>
                    {venue.venue_name}
                  </Text>
                  <Text style={styles.compactVenueSub} numberOfLines={1}>
                    {venue.address || 'Bengaluru'}
                  </Text>
                  <Text style={styles.compactVenueTag} numberOfLines={1}>
                    {selectedCourt?.sport || 'Football'} • {selectedCourt?.surface_type || 'Artificial Turf'}
                  </Text>
                </View>
              </View>

              {/* Booking Details Section with Edit Action */}
              <View style={styles.cardContainer}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.cardSectionTitle}>Booking Details</Text>
                  <TouchableOpacity onPress={() => setStep('select_slot')}>
                    <Text style={styles.editActionText}>Edit</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.summaryItemRow}>
                  <View style={styles.summaryItemIcon}>
                    <Ionicons name="calendar-outline" size={16} color={MONO.textMuted} />
                  </View>
                  <View style={styles.summaryItemContent}>
                    <Text style={styles.summaryItemLabel}>Date</Text>
                    <Text style={styles.summaryItemValue}>{selectedDate}</Text>
                  </View>
                </View>

                <View style={styles.summaryItemRow}>
                  <View style={styles.summaryItemIcon}>
                    <Ionicons name="time-outline" size={16} color={MONO.textMuted} />
                  </View>
                  <View style={styles.summaryItemContent}>
                    <Text style={styles.summaryItemLabel}>Time</Text>
                    <Text style={styles.summaryItemValue}>
                      {selectedSlot
                        ? formatSlotTime(selectedSlot.start_time, selectedSlot.end_time)
                        : summary
                        ? formatSlotTime(summary.slot.start_time, summary.slot.end_time)
                        : '06:00 PM - 07:00 PM'}
                    </Text>
                  </View>
                </View>

                <View style={styles.summaryItemRow}>
                  <View style={styles.summaryItemIcon}>
                    <Ionicons name="hourglass-outline" size={16} color={MONO.textMuted} />
                  </View>
                  <View style={styles.summaryItemContent}>
                    <Text style={styles.summaryItemLabel}>Duration</Text>
                    <Text style={styles.summaryItemValue}>1 Hour</Text>
                  </View>
                </View>

                <View style={styles.summaryItemRow}>
                  <View style={styles.summaryItemIcon}>
                    <Ionicons name="football-outline" size={16} color={MONO.textMuted} />
                  </View>
                  <View style={styles.summaryItemContent}>
                    <Text style={styles.summaryItemLabel}>Court / Playing Area</Text>
                    <Text style={styles.summaryItemValue}>
                      {selectedCourt?.name || 'Main Court'} ({selectedCourt?.sport || 'Football'})
                    </Text>
                  </View>
                </View>

                <View style={styles.summaryItemRow}>
                  <View style={styles.summaryItemIcon}>
                    <Ionicons name="location-outline" size={16} color={MONO.textMuted} />
                  </View>
                  <View style={styles.summaryItemContent}>
                    <Text style={styles.summaryItemLabel}>Venue Location</Text>
                    <Text style={styles.summaryItemValue}>{venue.address || 'Bengaluru'}</Text>
                  </View>
                </View>
              </View>

              {/* Price Details Breakdown */}
              <View style={styles.cardContainer}>
                <Text style={styles.cardSectionTitle}>Price Details</Text>

                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Court Fee (1 hr)</Text>
                  <Text style={styles.detailValue}>
                    ₹{summary?.pricing.base_price ?? selectedSlot?.price ?? 800}
                  </Text>
                </View>

                {summary?.pricing.platform_fee ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Platform Fee</Text>
                    <Text style={styles.detailValue}>₹{summary.pricing.platform_fee}</Text>
                  </View>
                ) : null}

                {summary?.pricing.taxes ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Taxes & GST</Text>
                    <Text style={styles.detailValue}>₹{summary.pricing.taxes}</Text>
                  </View>
                ) : null}

                <View style={styles.cardDivider} />

                <View style={styles.detailRow}>
                  <Text style={styles.detailLabelTotal}>Total Amount</Text>
                  <Text style={styles.detailValueTotal}>
                    ₹{summary?.pricing.final_amount ?? selectedSlot?.price ?? 800}
                  </Text>
                </View>
              </View>

              {/* Optional Booking Note */}
              <View style={styles.cardContainer}>
                <Text style={styles.cardSectionTitle}>Booking Note (Optional)</Text>
                <TextInput
                  style={styles.noteInput}
                  placeholder="Special instructions or requests for the venue..."
                  placeholderTextColor={MONO.textMuted}
                  value={bookingNote}
                  onChangeText={setBookingNote}
                  multiline
                  maxLength={200}
                />
              </View>

              {/* Payment Method Selector */}
              <View style={styles.cardContainer}>
                <Text style={styles.cardSectionTitle}>Payment Method</Text>

                <TouchableOpacity
                  style={[styles.paymentOptionCard, paymentMethod === 'pay_at_venue' && styles.paymentOptionSelected]}
                  onPress={() => setPaymentMethod('pay_at_venue')}
                >
                  <Ionicons
                    name={paymentMethod === 'pay_at_venue' ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={paymentMethod === 'pay_at_venue' ? MONO.white : MONO.textMuted}
                    style={{ marginRight: 12 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.paymentOptionTitle}>Pay at Venue</Text>
                    <Text style={styles.paymentOptionSub}>Pay cash or UPI upon arrival before entering the court</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.paymentOptionCard, paymentMethod === 'online' && styles.paymentOptionSelected]}
                  onPress={() => setPaymentMethod('online')}
                >
                  <Ionicons
                    name={paymentMethod === 'online' ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={paymentMethod === 'online' ? MONO.white : MONO.textMuted}
                    style={{ marginRight: 12 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.paymentOptionTitle}>Online Payment / UPI</Text>
                    <Text style={styles.paymentOptionSub}>Instant confirmation via Razorpay (UPI, Cards, Netbanking)</Text>
                  </View>
                </TouchableOpacity>
              </View>

              <View style={{ height: 30 }} />
            </ScrollView>

            {/* Fixed Bottom Total & Confirm Button */}
            <View style={styles.stickyFooterBar}>
              <View style={styles.footerSummaryRow}>
                <View>
                  <Text style={styles.footerTotalLabel}>Total Amount</Text>
                  <Text style={styles.footerTotalAmount}>
                    ₹{summary?.pricing.final_amount ?? selectedSlot?.price ?? 800}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.primaryBtnWide, isConfirming && styles.primaryBtnDisabled]}
                  disabled={isConfirming}
                  onPress={handleConfirmBooking}
                >
                  {isConfirming ? (
                    <ActivityIndicator size="small" color={MONO.black} />
                  ) : (
                    <Text style={styles.primaryBtnText}>Confirm Booking</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : step === 'select_slot' ? (
          // =====================================================================
          // SCREEN 2: SELECT DATE & TIME
          // =====================================================================
          <View style={styles.screenContainer}>
            {/* Header Bar with Back */}
            <View style={styles.headerBar}>
              <TouchableOpacity style={styles.iconCircleBtn} onPress={() => setStep('details')}>
                <Ionicons name="arrow-back" size={20} color={MONO.white} />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>Select Date & Time</Text>
              <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {/* Compact Venue Summary */}
              <View style={styles.compactVenueCard}>
                <Image source={{ uri: currentPhoto }} style={styles.compactVenueThumb} />
                <View style={styles.compactVenueInfo}>
                  <Text style={styles.compactVenueName} numberOfLines={1}>
                    {venue.venue_name}
                  </Text>
                  <Text style={styles.compactVenueSub} numberOfLines={1}>
                    {venue.address || 'Bengaluru'} • 2.3 km
                  </Text>
                  <Text style={styles.compactVenueTag} numberOfLines={1}>
                    {selectedCourt?.sport || 'Football'} • {selectedCourt?.name || 'Main Court'}
                  </Text>
                </View>
              </View>

              {/* Court / Playing Area Selector (if venue has multiple courts) */}
              {venueData?.courts && venueData.courts.length > 1 && (
                <View style={styles.selectorSection}>
                  <Text style={styles.sectionHeading}>Court / Playing Area</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.courtChipsRow}>
                    {venueData.courts.map((court) => {
                      const isSelected = court.id === selectedCourtId;
                      return (
                        <TouchableOpacity
                          key={court.id}
                          style={[styles.courtChip, isSelected && styles.courtChipSelected]}
                          onPress={() => setSelectedCourtId(court.id)}
                        >
                          <Text style={[styles.courtChipText, isSelected && styles.courtChipTextSelected]}>
                            {court.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Date Selector Horizontal Strip */}
              <View style={styles.selectorSection}>
                <Text style={styles.sectionHeading}>Select Date</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.datePillsRow}>
                  {(venueData?.supported_dates && venueData.supported_dates.length > 0
                    ? venueData.supported_dates
                    : ['2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25', '2026-10-26', '2026-10-27', '2026-10-28']
                  ).map((dateStr) => {
                    const isSelected = dateStr === selectedDate;
                    const { dayName, dayNum, monthName } = formatCalendarDate(dateStr);
                    return (
                      <TouchableOpacity
                        key={dateStr}
                        style={[styles.datePill, isSelected && styles.datePillSelected]}
                        onPress={() => setSelectedDate(dateStr)}
                      >
                        <Text style={[styles.datePillDay, isSelected && styles.datePillDaySelected]}>{dayName}</Text>
                        <Text style={[styles.datePillNum, isSelected && styles.datePillNumSelected]}>{dayNum}</Text>
                        <Text style={[styles.datePillMonth, isSelected && styles.datePillMonthSelected]}>{monthName}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Available Time Slots Header + Hold Badge */}
              <View style={styles.selectorSection}>
                <View style={styles.slotHeaderRow}>
                  <Text style={styles.sectionHeading}>Available Time Slots</Text>
                  {activeHoldId && remainingHoldSeconds > 0 && (
                    <View style={styles.holdTimerBadge}>
                      <Ionicons name="time-outline" size={13} color={MONO.white} />
                      <Text style={styles.holdTimerText}>Held: {formattedRemainingTime}</Text>
                    </View>
                  )}
                </View>

                {/* Slot Status Legend */}
                <View style={styles.legendContainer}>
                  <View style={styles.legendItem}>
                    <View style={styles.legendDotAvailable} />
                    <Text style={styles.legendText}>Available</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={styles.legendDotBooked} />
                    <Text style={styles.legendText}>Booked</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={styles.legendDotUnavailable} />
                    <Text style={styles.legendText}>Unavailable</Text>
                  </View>
                </View>

                {/* Slots Loading & Empty States */}
                {isLoadingSlots ? (
                  <View style={styles.slotsLoadingWrap}>
                    <ActivityIndicator size="small" color={MONO.white} />
                    <Text style={styles.slotsLoadingText}>Checking live availability...</Text>
                  </View>
                ) : slots.length === 0 ? (
                  <View style={styles.emptySlotsCard}>
                    <Ionicons name="calendar-outline" size={28} color={MONO.textMuted} />
                    <Text style={styles.emptySlotsTitle}>No slots available for this date</Text>
                    <Text style={styles.emptySlotsText}>Please pick another date above to view available court times.</Text>
                  </View>
                ) : (
                  <View style={styles.groupedSlotsContainer}>
                    {/* Morning Slots */}
                    {groupedSlots.morning.length > 0 && (
                      <View style={styles.periodGroup}>
                        <Text style={styles.periodHeader}>Morning (06:00 AM – 12:00 PM)</Text>
                        {groupedSlots.morning.map((slot) => renderSlotItem(slot))}
                      </View>
                    )}

                    {/* Afternoon Slots */}
                    {groupedSlots.afternoon.length > 0 && (
                      <View style={styles.periodGroup}>
                        <Text style={styles.periodHeader}>Afternoon (12:00 PM – 05:00 PM)</Text>
                        {groupedSlots.afternoon.map((slot) => renderSlotItem(slot))}
                      </View>
                    )}

                    {/* Evening Slots */}
                    {groupedSlots.evening.length > 0 && (
                      <View style={styles.periodGroup}>
                        <Text style={styles.periodHeader}>Evening (05:00 PM – 11:00 PM)</Text>
                        {groupedSlots.evening.map((slot) => renderSlotItem(slot))}
                      </View>
                    )}
                  </View>
                )}
              </View>

              <View style={{ height: 20 }} />
            </ScrollView>

            {/* Fixed Bottom Summary & Continue Button */}
            <View style={styles.stickyFooterBar}>
              <View style={styles.footerSummaryRow}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  {selectedSlot ? (
                    <>
                      <Text style={styles.footerSlotSummaryText} numberOfLines={1}>
                        {formatSlotTime(selectedSlot.start_time, selectedSlot.end_time)} (1 hr)
                      </Text>
                      <Text style={styles.footerTotalAmount}>
                        ₹{summary?.pricing.final_amount ?? selectedSlot.price ?? 800}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.footerSlotSummaryText}>No slot selected</Text>
                      <Text style={styles.footerSlotSummarySub}>Select a slot to continue</Text>
                    </>
                  )}
                </View>

                <TouchableOpacity
                  style={[styles.primaryBtnWide, (!selectedSlotId || isHoldingSlot) && styles.primaryBtnDisabled]}
                  disabled={!selectedSlotId || isHoldingSlot}
                  onPress={() => setStep('summary')}
                >
                  {isHoldingSlot ? (
                    <ActivityIndicator size="small" color={MONO.black} />
                  ) : (
                    <Text style={styles.primaryBtnText}>Continue</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : (
          // =====================================================================
          // SCREEN 1: VENUE DETAILS (Exact Screen 3 Design Reference)
          // =====================================================================
          <View style={styles.screenContainer}>
            {/* Top Navigation Bar: Back, "Venue Details", Share & More */}
            <View style={styles.detailsHeaderBar}>
              <TouchableOpacity style={styles.headerIconCircle} onPress={handleClose} accessibilityLabel="Back">
                <Ionicons name="arrow-back" size={20} color={MONO.white} />
              </TouchableOpacity>
              <Text style={styles.detailsHeaderTitle}>Venue Details</Text>
              <View style={styles.detailsHeaderActions}>
                <TouchableOpacity style={styles.headerIconCircle} onPress={handleShareVenue} accessibilityLabel="Share">
                  <Ionicons name="share-social-outline" size={19} color={MONO.white} />
                </TouchableOpacity>
                <TouchableOpacity style={[styles.headerIconCircle, { marginLeft: 8 }]} onPress={() => {}} accessibilityLabel="More options">
                  <Ionicons name="ellipsis-horizontal" size={19} color={MONO.white} />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {/* Hero Image Container with Rating and Photo Count Badge */}
              <View style={styles.heroGalleryWrapper}>
                <Image source={{ uri: currentPhoto }} style={styles.heroGalleryPhoto} resizeMode="cover" />

                {/* Rating Badge on Top-Left: ⭐ 4.7 (512 reviews) */}
                <View style={styles.heroRatingBadge}>
                  <Ionicons name="star" size={13} color={MONO.black} style={{ marginRight: 4 }} />
                  <Text style={styles.heroRatingBadgeText}>
                    {(venue as any).rating ?? 4.7} ({(venue as any).review_count ?? 512} reviews)
                  </Text>
                </View>

                {/* Photo Count Badge on Top-Right: 1/5 */}
                <View style={styles.heroPhotoCountBadge}>
                  <Text style={styles.heroPhotoCountText}>
                    {selectedPhotoIndex + 1}/{photos.length || 5}
                  </Text>
                </View>
              </View>

              {/* Venue Header Title & Heart Row */}
              <View style={styles.venueInfoSection}>
                <View style={styles.venueTitleHeartRow}>
                  <Text style={styles.venueTitleText} numberOfLines={2}>
                    {venue.venue_name}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setIsFavorite((prev) => !prev)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    style={styles.heartBtn}
                  >
                    <Ionicons
                      name={isFavorite ? 'heart' : 'heart-outline'}
                      size={24}
                      color={isFavorite ? '#A6BB58' : MONO.white}
                    />
                  </TouchableOpacity>
                </View>

                {/* Location row */}
                <View style={styles.venueLocationRow}>
                  <Ionicons name="location-sharp" size={14} color="#8E8E93" style={{ marginRight: 4 }} />
                  <Text style={styles.venueLocationText}>
                    {venue.address || 'Yelahanka, Bengaluru'} • {(venue as any).distance_km ?? 1.8} km
                  </Text>
                </View>

                {/* Sport tags row */}
                <View style={styles.sportTagsRow}>
                  {(venue.sports && venue.sports.length > 0
                    ? venue.sports
                    : ['Football', 'Cricket', 'Badminton', 'Basketball']
                  ).map((sportItem: string, sIdx: number) => (
                    <View key={sIdx} style={styles.sportTagChip}>
                      <Text style={styles.sportTagChipText}>{sportItem}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* 4 Tabs: Overview, Slots, Reviews, Location */}
              <View style={styles.detailsTabsRow}>
                {(['overview', 'slots', 'reviews', 'location'] as const).map((tabKey) => {
                  const isActive = activeTab === tabKey;
                  const label =
                    tabKey === 'overview'
                      ? 'Overview'
                      : tabKey === 'slots'
                      ? 'Slots'
                      : tabKey === 'reviews'
                      ? 'Reviews'
                      : 'Location';
                  return (
                    <TouchableOpacity
                      key={tabKey}
                      style={[styles.detailsTabItem, isActive && styles.detailsTabItemActive]}
                      onPress={() => {
                        if (tabKey === 'slots') {
                          setStep('select_slot');
                        } else {
                          setActiveTab(tabKey);
                        }
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.detailsTabText, isActive && styles.detailsTabTextActive]}>
                        {label}
                      </Text>
                      {isActive && <View style={styles.detailsTabUnderline} />}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Tab 1: Overview */}
              {activeTab === 'overview' && (
                <View style={styles.overviewBody}>
                  {/* 3 Metric Cards */}
                  <View style={styles.metricCardsRow}>
                    <View style={styles.metricCard}>
                      <Ionicons name="grid-outline" size={20} color={MONO.white} style={styles.metricCardIcon} />
                      <Text style={styles.metricCardValue}>3</Text>
                      <Text style={styles.metricCardLabel}>Turfs</Text>
                    </View>
                    <View style={styles.metricCard}>
                      <Ionicons name="time-outline" size={20} color={MONO.white} style={styles.metricCardIcon} />
                      <Text style={styles.metricCardValue}>Open</Text>
                      <Text style={styles.metricCardLabel}>6 AM – 11 PM</Text>
                    </View>
                    <View style={styles.metricCard}>
                      <Ionicons name="car-outline" size={20} color={MONO.white} style={styles.metricCardIcon} />
                      <Text style={styles.metricCardValue}>Parking</Text>
                      <Text style={styles.metricCardLabel}>Available</Text>
                    </View>
                  </View>

                  {/* About the Venue */}
                  <View style={styles.sectionBlock}>
                    <Text style={styles.sectionTitle}>About the Venue</Text>
                    <Text style={styles.sectionParagraph}>
                      {(venue as any).description ||
                        venue.operating_info ||
                        'Premium sports complex with well-maintained turfs, lighting and amenities for football, cricket and more.'}
                    </Text>
                  </View>

                  {/* Facilities */}
                  <View style={styles.sectionBlock}>
                    <Text style={styles.sectionTitle}>Facilities</Text>
                    <View style={styles.facilitiesIconsRow}>
                      <View style={styles.facilityCard}>
                        <View style={styles.facilityIconCircle}>
                          <Ionicons name="water-outline" size={20} color={MONO.white} />
                        </View>
                        <Text style={styles.facilityName}>Showers</Text>
                      </View>
                      <View style={styles.facilityCard}>
                        <View style={styles.facilityIconCircle}>
                          <Ionicons name="shirt-outline" size={20} color={MONO.white} />
                        </View>
                        <Text style={styles.facilityName}>Changing Rooms</Text>
                      </View>
                      <View style={styles.facilityCard}>
                        <View style={styles.facilityIconCircle}>
                          <Ionicons name="people-outline" size={20} color={MONO.white} />
                        </View>
                        <Text style={styles.facilityName}>Seating Area</Text>
                      </View>
                      <View style={styles.facilityCard}>
                        <View style={styles.facilityIconCircle}>
                          <Ionicons name="cafe-outline" size={20} color={MONO.white} />
                        </View>
                        <Text style={styles.facilityName}>Cafe</Text>
                      </View>
                      <View style={styles.facilityCard}>
                        <View style={styles.facilityIconCircle}>
                          <Ionicons name="lock-closed-outline" size={20} color={MONO.white} />
                        </View>
                        <Text style={styles.facilityName}>Lockers</Text>
                      </View>
                    </View>
                  </View>
                </View>
              )}

              {/* Tab 2: Reviews */}
              {activeTab === 'reviews' && (
                <View style={styles.overviewBody}>
                  <View style={styles.reviewsSummaryCard}>
                    <Text style={styles.reviewsBigScore}>{(venue as any).rating ?? 4.7}</Text>
                    <View style={{ flexDirection: 'row', gap: 3, marginVertical: 4 }}>
                      {[1, 2, 3, 4, 5].map((i) => (
                        <Ionicons key={i} name="star" size={14} color="#FBBF24" />
                      ))}
                    </View>
                    <Text style={styles.reviewsCountSub}>{(venue as any).review_count ?? 512} verified reviews</Text>
                  </View>
                  <View style={styles.reviewItemCard}>
                    <View style={styles.reviewHeaderRow}>
                      <Text style={styles.reviewerName}>Rohit Sharma</Text>
                      <Text style={styles.reviewRating}>⭐ 5.0</Text>
                    </View>
                    <Text style={styles.reviewComment}>
                      Excellent turf quality and floodlights! Ample parking available and very clean changing rooms.
                    </Text>
                  </View>
                  <View style={styles.reviewItemCard}>
                    <View style={styles.reviewHeaderRow}>
                      <Text style={styles.reviewerName}>Varun K.</Text>
                      <Text style={styles.reviewRating}>⭐ 4.8</Text>
                    </View>
                    <Text style={styles.reviewComment}>
                      Great synthetic grass with perfect bounce for football and box cricket. Staff is courteous.
                    </Text>
                  </View>
                </View>
              )}

              {/* Tab 3: Location */}
              {activeTab === 'location' && (
                <View style={styles.overviewBody}>
                  <View style={styles.sectionBlock}>
                    <Text style={styles.sectionTitle}>Address</Text>
                    <Text style={styles.sectionParagraph}>
                      {venue.address || 'Survey No. 14, NES Ground, Yelahanka New Town, Bengaluru, Karnataka 560064'}
                    </Text>
                    <TouchableOpacity
                      style={styles.directionsActionBtn}
                      onPress={handleGetDirections}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="navigate-outline" size={16} color={MONO.black} style={{ marginRight: 6 }} />
                      <Text style={styles.directionsActionBtnText}>Get Directions</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              <View style={{ height: 100 }} />
            </ScrollView>

            {/* Sticky Bottom Bar: Select Date & Time (Screen 3 Primary CTA) */}
            <View style={styles.detailsStickyFooter}>
              <TouchableOpacity
                style={styles.selectDateTimeBtn}
                onPress={() => setStep('select_slot')}
                activeOpacity={0.88}
              >
                <Ionicons name="calendar-outline" size={18} color={MONO.black} style={{ marginRight: 8 }} />
                <Text style={styles.selectDateTimeBtnText}>Select Date & Time</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );

  // Helper render for slot item
  function renderSlotItem(slot: CourtSlotWithStatus) {
    const isSelected = selectedSlotId === slot.id || slot.status === 'held_by_you';
    const isBooked = slot.status === 'booked';
    const isHeld = slot.status === 'held';
    const isPast = slot.status === 'past';
    const isUnavailable = isBooked || isHeld || isPast;

    return (
      <TouchableOpacity
        key={slot.id}
        style={[styles.slotRow, isSelected && styles.slotRowSelected, isUnavailable && styles.slotRowDisabled]}
        disabled={isUnavailable || isHoldingSlot}
        onPress={() => handleSelectSlot(slot)}
      >
        <View style={styles.slotRowLeft}>
          <Ionicons
            name={isSelected ? 'radio-button-on' : 'radio-button-off'}
            size={18}
            color={isSelected ? MONO.white : isUnavailable ? MONO.disabledText : MONO.textMuted}
            style={{ marginRight: 10 }}
          />
          <Text
            style={[
              styles.slotRowTime,
              isSelected && styles.slotRowTimeSelected,
              isUnavailable && styles.slotRowTimeDisabled,
            ]}
          >
            {formatSlotTime(slot.start_time, slot.end_time)}
          </Text>
        </View>

        <View style={styles.slotRowRight}>
          <Text
            style={[
              styles.slotRowPrice,
              isSelected && styles.slotRowPriceSelected,
              isUnavailable && styles.slotRowPriceDisabled,
            ]}
          >
            {isBooked ? 'Booked' : isHeld ? 'Held' : isPast ? 'Past' : `₹${slot.price || 800}`}
          </Text>
        </View>
      </TouchableOpacity>
    );
  }
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MONO.bg,
  },
  screenContainer: {
    flex: 1,
    backgroundColor: MONO.bg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: MONO.bg,
  },
  loadingText: {
    color: MONO.textSecondary,
    fontSize: FontSize.md,
    fontFamily: FontFamily.medium,
    marginTop: 12,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  errorTitle: {
    color: MONO.white,
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    marginTop: 12,
    marginBottom: 20,
  },
  errorBtn: {
    backgroundColor: MONO.surfaceCard,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: MONO.border,
  },
  errorBtnText: {
    color: MONO.white,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
  },

  // Header Bar
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: MONO.bg,
    borderBottomWidth: 1,
    borderBottomColor: MONO.surfaceBorder,
  },
  headerTitle: {
    color: MONO.white,
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
  },
  iconCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: MONO.surfaceCard,
    borderWidth: 1,
    borderColor: MONO.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  scrollContent: {
    paddingBottom: 24,
  },

  // Gallery
  galleryWrapper: {
    position: 'relative',
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    backgroundColor: MONO.surfaceCard,
  },
  mainGalleryPhoto: {
    width: '100%',
    height: 220,
  },
  photoCountBadge: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: MONO.border,
  },
  photoCountText: {
    color: MONO.white,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
  },
  thumbnailStrip: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: 8,
  },
  thumbnailWrap: {
    width: 58,
    height: 44,
    borderRadius: Radii.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: MONO.border,
  },
  thumbnailWrapActive: {
    borderColor: MONO.white,
    borderWidth: 2,
  },
  thumbnailImg: {
    width: '100%',
    height: '100%',
  },

  // Venue Info Block (Screen 1)
  venueInfoBlock: {
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  ratingValueText: {
    color: MONO.white,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    marginRight: 4,
  },
  reviewCountText: {
    color: MONO.textSecondary,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  locationText: {
    flex: 1,
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
  },
  directionsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
  },
  directionsText: {
    color: MONO.white,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    textDecorationLine: 'underline',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: Spacing.sm,
  },
  tagPill: {
    backgroundColor: MONO.surfaceCard,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: MONO.border,
  },
  tagPillText: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
  },

  // Amenity Grid (Screen 1)
  amenitiesGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    marginVertical: Spacing.sm,
    gap: 8,
  },
  amenityBox: {
    flex: 1,
    backgroundColor: MONO.surfaceCard,
    borderWidth: 1,
    borderColor: MONO.border,
    borderRadius: Radii.md,
    alignItems: 'center',
    paddingVertical: 12,
  },
  amenityIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: MONO.surfaceSubtle,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  amenityLabel: {
    color: MONO.textSecondary,
    fontSize: 10,
    fontFamily: FontFamily.medium,
    textAlign: 'center',
  },

  // Cards & Sections
  cardContainer: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    backgroundColor: MONO.surfaceCard,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: MONO.border,
    padding: Spacing.md,
  },
  cardSectionTitle: {
    color: MONO.white,
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
    marginBottom: 8,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  editActionText: {
    color: MONO.white,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    textDecorationLine: 'underline',
  },
  aboutParagraph: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    lineHeight: 18,
  },
  readMoreText: {
    color: MONO.white,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    marginTop: 6,
  },
  openingHoursRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  openingHoursValue: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
  },

  // Compact Venue Preview Card (Used in Screen 2, 3, 4)
  compactVenueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: MONO.surfaceCard,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: MONO.border,
    padding: 12,
  },
  compactVenueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  compactVenueThumb: {
    width: 56,
    height: 56,
    borderRadius: Radii.md,
    marginRight: 12,
  },
  compactVenueInfo: {
    flex: 1,
  },
  compactVenueName: {
    color: MONO.white,
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
    marginBottom: 2,
  },
  compactVenueSub: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    marginBottom: 2,
  },
  compactVenueTag: {
    color: MONO.textMuted,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
  },

  // Selector sections (Screen 2)
  selectorSection: {
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
  },
  sectionHeading: {
    color: MONO.white,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    marginBottom: 10,
  },
  courtChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  courtChip: {
    backgroundColor: MONO.surfaceCard,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: MONO.border,
  },
  courtChipSelected: {
    backgroundColor: MONO.white,
    borderColor: MONO.white,
  },
  courtChipText: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
  },
  courtChipTextSelected: {
    color: MONO.black,
  },

  datePillsRow: {
    gap: 8,
  },
  datePill: {
    width: 56,
    height: 72,
    backgroundColor: MONO.surfaceCard,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: MONO.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  datePillSelected: {
    backgroundColor: MONO.white,
    borderColor: MONO.white,
  },
  datePillDay: {
    color: MONO.textSecondary,
    fontSize: 10,
    fontFamily: FontFamily.medium,
    marginBottom: 2,
  },
  datePillDaySelected: {
    color: MONO.black,
  },
  datePillNum: {
    color: MONO.white,
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    marginBottom: 2,
  },
  datePillNumSelected: {
    color: MONO.black,
  },
  datePillMonth: {
    color: MONO.textMuted,
    fontSize: 9,
    fontFamily: FontFamily.regular,
  },
  datePillMonthSelected: {
    color: MONO.black,
  },

  // Slot header & Legend
  slotHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  holdTimerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: MONO.surfaceSubtle,
    borderWidth: 1,
    borderColor: MONO.borderLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.sm,
    gap: 4,
  },
  holdTimerText: {
    color: MONO.white,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
  },
  legendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDotAvailable: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: MONO.white,
  },
  legendDotBooked: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: MONO.borderLight,
  },
  legendDotUnavailable: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: MONO.disabled,
  },
  legendText: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
  },

  // Grouped Slots
  groupedSlotsContainer: {
    gap: 14,
  },
  periodGroup: {
    gap: 8,
  },
  periodHeader: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 4,
    marginBottom: 2,
  },
  slotRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: MONO.surfaceCard,
    borderWidth: 1,
    borderColor: MONO.border,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  slotRowSelected: {
    borderColor: MONO.white,
    backgroundColor: MONO.surfaceSubtle,
  },
  slotRowDisabled: {
    opacity: 0.35,
  },
  slotRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  slotRowTime: {
    color: MONO.white,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
  },
  slotRowTimeSelected: {
    color: MONO.white,
  },
  slotRowTimeDisabled: {
    color: MONO.textMuted,
  },
  slotRowRight: {},
  slotRowPrice: {
    color: MONO.white,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
  },
  slotRowPriceSelected: {
    color: MONO.white,
  },
  slotRowPriceDisabled: {
    color: MONO.textMuted,
    fontSize: FontSize.xs,
  },

  slotsLoadingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  slotsLoadingText: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
  },
  emptySlotsCard: {
    backgroundColor: MONO.surfaceCard,
    borderWidth: 1,
    borderColor: MONO.border,
    borderRadius: Radii.md,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySlotsTitle: {
    color: MONO.white,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    marginTop: 8,
    marginBottom: 4,
  },
  emptySlotsText: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    textAlign: 'center',
  },

  // Screen 3 Details List
  summaryItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  summaryItemIcon: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    marginTop: 2,
  },
  summaryItemContent: {
    flex: 1,
  },
  summaryItemLabel: {
    color: MONO.textMuted,
    fontSize: 10,
    fontFamily: FontFamily.medium,
    textTransform: 'uppercase',
  },
  summaryItemValue: {
    color: MONO.white,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    marginTop: 1,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailLabel: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
  },
  detailValue: {
    color: MONO.white,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
  },
  detailValueBold: {
    color: MONO.white,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
  },
  detailLabelTotal: {
    color: MONO.white,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
  },
  detailValueTotal: {
    color: MONO.white,
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
  },
  cardDivider: {
    height: 1,
    backgroundColor: MONO.border,
    marginVertical: 10,
  },
  noteInput: {
    backgroundColor: MONO.surfaceSubtle,
    borderWidth: 1,
    borderColor: MONO.border,
    borderRadius: Radii.md,
    color: MONO.white,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    padding: 10,
    minHeight: 64,
    textAlignVertical: 'top',
  },

  // Payment method options
  paymentOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: MONO.surfaceSubtle,
    borderWidth: 1,
    borderColor: MONO.border,
    borderRadius: Radii.md,
    padding: 12,
    marginBottom: 8,
  },
  paymentOptionSelected: {
    borderColor: MONO.white,
    backgroundColor: '#1E1E1E',
  },
  paymentOptionTitle: {
    color: MONO.white,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    marginBottom: 2,
  },
  paymentOptionSub: {
    color: MONO.textSecondary,
    fontSize: 11,
    fontFamily: FontFamily.regular,
  },

  // Confirmation screen styles
  confirmationBadgeWrapper: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 8,
    paddingHorizontal: Spacing.lg,
  },
  confirmationBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#A6BB58',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  confirmationHeading: {
    color: MONO.white,
    fontSize: 22,
    fontFamily: FontFamily.bold,
    textAlign: 'center',
    marginBottom: 6,
  },
  confirmationSubtitle: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    textAlign: 'center',
    lineHeight: 18,
  },
  confirmationActionsRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    gap: 12,
    marginTop: Spacing.md,
  },
  actionOutlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: MONO.surfaceCard,
    borderWidth: 1,
    borderColor: MONO.border,
    borderRadius: Radii.md,
    paddingVertical: 12,
  },
  actionOutlineBtnText: {
    color: MONO.white,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
  },

  // Buttons and sticky footers
  stickyFooterBar: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: MONO.bg,
    borderTopWidth: 1,
    borderTopColor: MONO.surfaceBorder,
  },
  footerSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerSlotSummaryText: {
    color: MONO.white,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
  },
  footerSlotSummarySub: {
    color: MONO.textMuted,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
  },
  footerTotalLabel: {
    color: MONO.textSecondary,
    fontSize: 10,
    fontFamily: FontFamily.medium,
    textTransform: 'uppercase',
  },
  footerTotalAmount: {
    color: MONO.white,
    fontSize: 18,
    fontFamily: FontFamily.bold,
  },
  primaryBtn: {
    backgroundColor: '#A6BB58',
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: Spacing.lg,
  },
  primaryBtnWide: {
    backgroundColor: '#A6BB58',
    borderRadius: Radii.md,
    paddingVertical: 14,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnDisabled: {
    backgroundColor: MONO.disabled,
  },
  primaryBtnText: {
    color: '#08090C',
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
  },
  secondaryBtn: {
    backgroundColor: MONO.surfaceCard,
    borderWidth: 1,
    borderColor: MONO.border,
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: Spacing.lg,
    marginTop: 10,
  },
  secondaryBtnText: {
    color: MONO.white,
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
  },

  // Screen 1 (Venue Details - Screen 3 in Reference) Header
  detailsHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: MONO.bg,
    borderBottomWidth: 1,
    borderBottomColor: '#161922',
  },
  headerIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#1E2330',
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailsHeaderTitle: {
    color: MONO.white,
    fontSize: 16,
    fontFamily: FontFamily.bold,
  },
  detailsHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  // Hero Gallery with Badges
  heroGalleryWrapper: {
    position: 'relative',
    width: '100%',
    height: 230,
    backgroundColor: MONO.surfaceCard,
  },
  heroGalleryPhoto: {
    width: '100%',
    height: '100%',
  },
  heroRatingBadge: {
    position: 'absolute',
    top: 14,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#A6BB58',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  heroRatingBadgeText: {
    color: '#08090C',
    fontSize: 12,
    fontFamily: FontFamily.bold,
  },
  heroPhotoCountBadge: {
    position: 'absolute',
    top: 14,
    right: 16,
    backgroundColor: 'rgba(18, 21, 29, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  heroPhotoCountText: {
    color: MONO.white,
    fontSize: 12,
    fontFamily: FontFamily.medium,
  },

  // Venue Info Section
  venueInfoSection: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
  },
  venueTitleHeartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  venueTitleText: {
    flex: 1,
    color: MONO.white,
    fontSize: 22,
    fontFamily: FontFamily.bold,
    marginRight: 12,
  },
  heartBtn: {
    padding: 4,
  },
  venueLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  venueLocationText: {
    color: '#8E8E93',
    fontSize: 13,
    fontFamily: FontFamily.regular,
  },
  sportTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sportTagChip: {
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#1E2330',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  sportTagChipText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontFamily: FontFamily.medium,
  },

  // Tabs Row
  detailsTabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  detailsTabItem: {
    paddingVertical: 12,
    marginRight: 24,
    position: 'relative',
  },
  detailsTabItemActive: {},
  detailsTabText: {
    color: '#64748B',
    fontSize: 14,
    fontFamily: FontFamily.medium,
  },
  detailsTabTextActive: {
    color: MONO.white,
    fontFamily: FontFamily.bold,
  },
  detailsTabUnderline: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
    height: 2.5,
    backgroundColor: '#A6BB58',
    borderRadius: 2,
  },

  // Overview Tab Body
  overviewBody: {
    paddingHorizontal: 16,
  },
  metricCardsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricCardIcon: {
    marginBottom: 6,
  },
  metricCardValue: {
    color: MONO.white,
    fontSize: 15,
    fontFamily: FontFamily.bold,
    marginBottom: 2,
  },
  metricCardLabel: {
    color: '#8E8E93',
    fontSize: 11,
    fontFamily: FontFamily.medium,
  },
  sectionBlock: {
    marginBottom: 22,
  },
  sectionTitle: {
    color: MONO.white,
    fontSize: 16,
    fontFamily: FontFamily.bold,
    marginBottom: 10,
  },
  sectionParagraph: {
    color: '#94A3B8',
    fontSize: 13.5,
    fontFamily: FontFamily.regular,
    lineHeight: 20,
  },
  facilitiesIconsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  facilityCard: {
    alignItems: 'center',
    flex: 1,
  },
  facilityIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  facilityName: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontFamily: FontFamily.medium,
    textAlign: 'center',
  },

  // Reviews Tab Styles
  reviewsSummaryCard: {
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    marginBottom: 14,
  },
  reviewsBigScore: {
    color: MONO.white,
    fontSize: 32,
    fontFamily: FontFamily.bold,
  },
  reviewsCountSub: {
    color: '#8E8E93',
    fontSize: 12,
    fontFamily: FontFamily.regular,
  },
  reviewItemCard: {
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  reviewHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  reviewerName: {
    color: MONO.white,
    fontSize: 13.5,
    fontFamily: FontFamily.semiBold,
  },
  reviewRating: {
    color: '#A6BB58',
    fontSize: 12,
    fontFamily: FontFamily.bold,
  },
  reviewComment: {
    color: '#94A3B8',
    fontSize: 12.5,
    fontFamily: FontFamily.regular,
    lineHeight: 18,
  },

  // Location Tab
  directionsActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#A6BB58',
    borderRadius: 10,
    paddingVertical: 12,
    marginTop: 14,
  },
  directionsActionBtnText: {
    color: '#08090C',
    fontSize: 13.5,
    fontFamily: FontFamily.bold,
  },

  // Screen 3 Sticky Bottom Bar: Select Date & Time
  detailsStickyFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#08090C',
    borderTopWidth: 1,
    borderTopColor: '#1E2330',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  selectDateTimeBtn: {
    backgroundColor: '#A6BB58',
    borderRadius: 14,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectDateTimeBtnText: {
    color: '#08090C',
    fontSize: 15,
    fontFamily: FontFamily.bold,
  },
});
