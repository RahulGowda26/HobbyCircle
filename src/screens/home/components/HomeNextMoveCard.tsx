// HomeNextMoveCard — Section 5: Contextual Action Module ("Your Next Move")
// Single helpful action-oriented recommendation based on real state

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import { SectionHeader, Button } from '../../../components/ui';
import type { HomeNextActivity, UnplannedConnection } from '../../../types/home';
import type { ActivityWithDetails, UserTurfBookingItem } from '../../../types/database';

interface HomeNextMoveCardProps {
  nextActivity: HomeNextActivity | null;
  confirmedBooking?: UserTurfBookingItem | null;
  unplannedConnection?: UnplannedConnection | null;
  unbookedActivity?: ActivityWithDetails | null;
  nearbyPlayersCount?: number;
  primaryHobbyName?: string;
  pendingRequestActivity?: ActivityWithDetails | null;
  hostingPendingActivity?: ActivityWithDetails | null;
  hasUnreadActivityChat?: boolean;
  unreadActivity?: ActivityWithDetails | null;
  onPressActivity: (activity: ActivityWithDetails) => void;
  onPressPlanConnection?: (connection: UnplannedConnection) => void;
  onPressBookCourt?: (activity: ActivityWithDetails) => void;
  onPressBooking?: (booking: UserTurfBookingItem) => void;
  onPressExplore: () => void;
  onPressChat?: (activity: ActivityWithDetails) => void;
}

function formatContextualTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    const now = new Date();
    const isSameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();

    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const isTomorrow =
      d.getFullYear() === tomorrow.getFullYear() &&
      d.getMonth() === tomorrow.getMonth() &&
      d.getDate() === tomorrow.getDate();

    const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

    if (isSameDay) return `Today · ${timeStr}`;
    if (isTomorrow) return `Tomorrow · ${timeStr}`;

    const dayName = d.toLocaleDateString([], { weekday: 'short' });
    return `${dayName} · ${timeStr}`;
  } catch {
    return 'Upcoming';
  }
}

export const HomeNextMoveCard = React.memo(function HomeNextMoveCard({
  nextActivity,
  confirmedBooking,
  unplannedConnection,
  unbookedActivity,
  nearbyPlayersCount,
  primaryHobbyName,
  pendingRequestActivity,
  hostingPendingActivity,
  hasUnreadActivityChat,
  unreadActivity,
  onPressActivity,
  onPressPlanConnection,
  onPressBookCourt,
  onPressBooking,
  onPressExplore,
  onPressChat,
}: HomeNextMoveCardProps) {
  // Determine state data across contextual states
  let iconName: keyof typeof Ionicons.glyphMap = 'compass-outline';
  let iconColor: string = Colors.brand.primary;
  let iconBg: string = Colors.brand.primaryLight;
  let title = 'Find players nearby';
  let subtitle = nearbyPlayersCount && primaryHobbyName
    ? `${nearbyPlayersCount} ${primaryHobbyName} players nearby are free this weekend.`
    : 'Discover activities and sessions matching your hobbies.';
  let buttonTitle = 'Find a Game →';
  let onAction = onPressExplore;

  // ACTIONABLE 1: Hosting requests waiting for approval
  if (hostingPendingActivity) {
    iconName = 'people-outline';
    iconColor = Colors.brand.primary;
    iconBg = Colors.brand.primaryLight;
    title = 'You have people waiting to join.';
    subtitle = `Review requests for ${hostingPendingActivity.title}`;
    buttonTitle = 'Review Requests →';
    onAction = () => onPressActivity(hostingPendingActivity);
  }
  // ACTIONABLE 2: Request waiting for approval
  else if (pendingRequestActivity) {
    iconName = 'time-outline';
    iconColor = '#D97706';
    iconBg = '#FEF3C7';
    title = 'Request waiting for approval.';
    subtitle = pendingRequestActivity.title;
    buttonTitle = 'View Activity →';
    onAction = () => onPressActivity(pendingRequestActivity);
  }
  // ACTIONABLE 3: Confirmed Court Booking (High Priority - Never Miss Out!)
  else if (confirmedBooking && onPressBooking) {
    iconName = 'checkmark-circle';
    iconColor = '#059669';
    iconBg = '#ECFDF5';
    const dayLabel = confirmedBooking.slot_date
      ? formatContextualTime(`${confirmedBooking.slot_date}T${confirmedBooking.start_time || '00:00:00'}`).split(' · ')[0]
      : 'Upcoming';
    title = `Court Booked for ${dayLabel}!`;
    subtitle = `${confirmedBooking.court_name} · ${confirmedBooking.venue_name} · ${confirmedBooking.start_time?.slice(0, 5) || ''}`;
    buttonTitle = 'View Court Booking →';
    onAction = () => onPressBooking(confirmedBooking);
  }
  // ACTIONABLE 4: New messages in activity chat
  else if (hasUnreadActivityChat && unreadActivity && onPressChat) {
    iconName = 'chatbubbles-outline';
    iconColor = Colors.brand.primary;
    iconBg = Colors.brand.primaryLight;
    title = 'Your activity has new messages.';
    subtitle = unreadActivity.title;
    buttonTitle = 'Open Chat →';
    onAction = () => onPressChat(unreadActivity);
  }
  // STATE 5: Activity exists but court isn't booked yet
  else if (unbookedActivity && onPressBookCourt) {
    iconName = 'location-outline';
    iconColor = '#D97706';
    iconBg = '#FEF3C7';
    const dayLabel = formatContextualTime(unbookedActivity.scheduled_at).split(' · ')[0];
    title = `Book court for ${unbookedActivity.title}`;
    subtitle = `Your ${dayLabel} session is scheduled. Your court isn't booked yet.`;
    buttonTitle = 'Book a Court →';
    onAction = () => onPressBookCourt(unbookedActivity);
  }
  // STATE 6: Everything is ready for upcoming activity
  else if (nextActivity) {
    const { activity } = nextActivity;
    iconName = 'checkmark-circle-outline';
    iconColor = Colors.brand.green;
    iconBg = '#ECFDF5';
    const dayLabel = formatContextualTime(activity.scheduled_at).split(' · ')[0];
    title = `You're all set for ${dayLabel}.`;
    subtitle = `${activity.title} · ${formatContextualTime(activity.scheduled_at)} · ${activity.location_name || 'Nearby Venue'}`;
    buttonTitle = 'View Your Plan →';
    onAction = () => onPressActivity(activity);
  }
  // STATE 7: Connected with someone and haven't planned a game yet
  else if (unplannedConnection && onPressPlanConnection) {
    iconName = 'calendar-outline';
    iconColor = Colors.brand.primary;
    iconBg = Colors.brand.primaryLight;
    const name = unplannedConnection.profile.first_name || 'your connection';
    const hobby = unplannedConnection.sharedHobbyName;
    title = `Plan a game with ${name}`;
    subtitle = `You connected with ${name}.${hobby ? ` You both play ${hobby}.` : ''} You haven't planned a game yet.`;
    buttonTitle = 'Plan a Game →';
    onAction = () => onPressPlanConnection(unplannedConnection);
  }

  return (
    <View style={styles.container}>
      <SectionHeader title="Your Next Move" />

      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.88}
        onPress={onAction}
      >
        <View style={styles.contentRow}>
          <View style={[styles.iconCircle, { backgroundColor: iconBg }]}>
            <Ionicons name={iconName} size={20} color={iconColor} />
          </View>
          <View style={styles.contentCol}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.subtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          </View>
        </View>

        <View style={styles.buttonContainer}>
          <Button
            title={buttonTitle}
            variant="primary"
            size="sm"
            onPress={onAction}
          />
        </View>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[5],
    marginBottom: Spacing[4],
  },
  card: {
    backgroundColor: Colors.neutral.white,
    borderRadius: Radii.card, // 12px
    padding: Spacing[4],
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing[3],
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radii.full,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing[3],
  },
  contentCol: {
    flex: 1,
  },
  title: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    lineHeight: 20,
    color: Colors.neutral.charcoal,
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.metadata, // 12-13px
    lineHeight: 16,
    color: Colors.neutral.gray500,
    marginTop: 2,
  },
  buttonContainer: {
    alignSelf: 'flex-start',
  },
});
