// HomeYourBookingSection — Compact reservation confirmation surface for upcoming confirmed turf/court bookings
// Hierarchy: Venue → Date / time → Court → Booking status → View Booking

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, Spacing } from '../../../theme';
import type { UserTurfBookingItem } from '../../../types/database';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface HomeYourBookingSectionProps {
  bookings?: UserTurfBookingItem[];
  booking?: UserTurfBookingItem | null;
  onPressBooking: (booking: UserTurfBookingItem) => void;
}

/**
 * Format slot date and time into a concise, human-readable string respecting local timezone.
 * Examples: "Saturday · 6:30 PM – 7:30 PM" or "Tomorrow · 6:30 PM – 7:30 PM"
 */
function formatBookingDateTime(
  slotDate: string,
  startTime?: string,
  endTime?: string
): string {
  try {
    const parts = slotDate.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) {
      return `${slotDate} · ${startTime || ''}`;
    }
    const [year, month, day] = parts;
    const targetDate = new Date(year, month - 1, day);

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

    let dayLabel: string;
    if (targetDate.getTime() === today.getTime()) {
      dayLabel = 'Today';
    } else if (targetDate.getTime() === tomorrow.getTime()) {
      dayLabel = 'Tomorrow';
    } else {
      dayLabel = targetDate.toLocaleDateString('en-US', { weekday: 'long' });
    }

    const format12 = (timeStr?: string): string => {
      if (!timeStr) return '';
      const [hPart, mPart] = timeStr.split(':');
      const h = parseInt(hPart, 10);
      const m = parseInt(mPart, 10);
      if (isNaN(h) || isNaN(m)) return timeStr;
      const period = h >= 12 ? 'PM' : 'AM';
      const hours12 = h % 12 === 0 ? 12 : h % 12;
      const minutesStr = m < 10 ? `0${m}` : `${m}`;
      return `${hours12}:${minutesStr} ${period}`;
    };

    const startFormatted = format12(startTime);
    const endFormatted = format12(endTime);

    if (startFormatted && endFormatted) {
      return `${dayLabel} · ${startFormatted} – ${endFormatted}`;
    } else if (startFormatted) {
      return `${dayLabel} · ${startFormatted}`;
    }
    return dayLabel;
  } catch {
    return `${slotDate} · ${startTime || ''}`;
  }
}

/**
 * Validates that a booking is upcoming, confirmed, and not past.
 */
function isUpcomingConfirmedBooking(booking: UserTurfBookingItem): boolean {
  if (!booking || booking.status !== 'confirmed') return false;

  try {
    const now = new Date();
    const parts = booking.slot_date.split('-').map(Number);
    if (parts.length !== 3) return true;
    const [year, month, day] = parts;
    const timeParts = (booking.end_time || booking.start_time || '23:59:00')
      .split(':')
      .map(Number);
    const hours = timeParts[0] || 0;
    const minutes = timeParts[1] || 0;
    const slotEnd = new Date(year, month - 1, day, hours, minutes, 0);

    return slotEnd.getTime() > now.getTime();
  } catch {
    return true;
  }
}

export const HomeYourBookingSection = React.memo(
  function HomeYourBookingSection({
    bookings,
    booking,
    onPressBooking,
  }: HomeYourBookingSectionProps) {
    const [activeIndex, setActiveIndex] = useState(0);

    const validBookings = useMemo(() => {
      const candidateList =
        bookings && bookings.length > 0
          ? bookings
          : booking
          ? [booking]
          : [];

      return candidateList.filter(isUpcomingConfirmedBooking);
    }, [bookings, booking]);

    // Zero bookings: disappear completely (return null)
    if (validBookings.length === 0) {
      return null;
    }

    // Single booking: one clean booking surface without carousel or dots
    if (validBookings.length === 1) {
      const item = validBookings[0];
      return (
        <View style={styles.container}>
          <View style={styles.headerContainer}>
            <Text style={styles.sectionTitle}>Your Booking</Text>
          </View>
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.92}
            onPress={() => onPressBooking(item)}
          >
            {/* 1. Venue name (strongest text) */}
            <Text style={styles.venueName} numberOfLines={1}>
              {item.venue_name}
            </Text>

            {/* 2. Date / time */}
            <Text style={styles.dateTimeText} numberOfLines={1}>
              {formatBookingDateTime(item.slot_date, item.start_time, item.end_time)}
            </Text>

            {/* 3. Court (omitted if unavailable) */}
            {item.court_name ? (
              <Text style={styles.courtText} numberOfLines={1}>
                {item.court_name}
              </Text>
            ) : null}

            {/* 4. Booking status (semantic green) */}
            <View style={styles.statusRow}>
              <Ionicons
                name="checkmark"
                size={13}
                color="#15803D"
                style={styles.statusCheckIcon}
              />
              <Text style={styles.statusText}>Confirmed</Text>
            </View>

            {/* 5. View Booking action */}
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => onPressBooking(item)}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.actionText}>View Booking →</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </View>
      );
    }

    // Multiple bookings: compact horizontal paging rail, one booking surface at a time
    const cardWidth = SCREEN_WIDTH - Spacing[5] * 2;

    const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = e.nativeEvent.contentOffset.x;
      const index = Math.round(offsetX / cardWidth);
      if (index !== activeIndex && index >= 0 && index < validBookings.length) {
        setActiveIndex(index);
      }
    };

    return (
      <View style={styles.container}>
        <View style={styles.headerContainer}>
          <Text style={styles.sectionTitle}>Your Booking</Text>
        </View>

        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={cardWidth}
          snapToAlignment="center"
          onScroll={handleScroll}
          scrollEventThrottle={16}
        >
          {validBookings.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.card, { width: cardWidth }]}
              activeOpacity={0.92}
              onPress={() => onPressBooking(item)}
            >
              {/* 1. Venue name (strongest text) */}
              <Text style={styles.venueName} numberOfLines={1}>
                {item.venue_name}
              </Text>

              {/* 2. Date / time */}
              <Text style={styles.dateTimeText} numberOfLines={1}>
                {formatBookingDateTime(item.slot_date, item.start_time, item.end_time)}
              </Text>

              {/* 3. Court (omitted if unavailable) */}
              {item.court_name ? (
                <Text style={styles.courtText} numberOfLines={1}>
                  {item.court_name}
                </Text>
              ) : null}

              {/* 4. Booking status (semantic green) */}
              <View style={styles.statusRow}>
                <Ionicons
                  name="checkmark"
                  size={13}
                  color="#15803D"
                  style={styles.statusCheckIcon}
                />
                <Text style={styles.statusText}>Confirmed</Text>
              </View>

              {/* 5. View Booking action */}
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => onPressBooking(item)}
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.actionText}>View Booking →</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Subtle pagination dots only for multiple bookings */}
        <View style={styles.paginationRow}>
          {validBookings.map((_, idx) => (
            <View
              key={idx}
              style={[
                styles.dot,
                idx === activeIndex ? styles.dotActive : styles.dotInactive,
              ]}
            />
          ))}
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    marginHorizontal: Spacing[5],
    marginBottom: Spacing[5],
  },
  headerContainer: {
    marginBottom: Spacing[2.5],
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  card: {
    backgroundColor: '#12141C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E2330',
    paddingHorizontal: 16,
    paddingVertical: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  venueName: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    lineHeight: 21,
    color: '#FFFFFF',
  },
  dateTimeText: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    lineHeight: 18,
    color: '#FFFFFF',
    marginTop: 5,
  },
  courtText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 17,
    color: '#94A3B8',
    marginTop: 2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  statusCheckIcon: {
    marginRight: 4,
  },
  statusText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    lineHeight: 16,
    color: '#10B981',
  },
  actionButton: {
    alignSelf: 'flex-start',
    marginTop: 11,
  },
  actionText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    lineHeight: 17,
    color: '#F5F7FA',
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    backgroundColor: '#F5F7FA',
    width: 14,
  },
  dotInactive: {
    backgroundColor: '#1E2330',
  },
});
