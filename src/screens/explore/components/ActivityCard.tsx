// ActivityCard — Displays an activity session with realistic sport photo, host, spots, and Join CTA

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Colors, FontFamily, FontSize, Spacing, Radii, useAppTheme } from '../../../theme';
import { Button } from '../../../components/ui';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

interface ActivityCardProps {
  activity: ActivityWithDetails;
  onJoin: (activity: ActivityWithDetails) => void;
  onLeave: (activity: ActivityWithDetails) => void;
  onPress?: (activity: ActivityWithDetails) => void;
  isProcessing?: boolean;
}

export const ActivityCard = React.memo(function ActivityCard({ activity, onJoin, onLeave, onPress, isProcessing }: ActivityCardProps) {
  const { colors, isDark } = useAppTheme();
  const {
    title,
    hobby,
    scheduled_at,
    location_name,
    distance_km,
    max_participants,
    participants,
    is_user_joined,
    creator,
  } = activity;

  const isNoLimit = max_participants === null;
  const joinedCount = participants?.filter((p) => p.status === 'accepted' || p.status === 'joined').length || 1;
  const isFull = !isNoLimit && joinedCount >= (max_participants || 4);
  const isRequested = activity.user_participant_status === 'requested';
  const isGoing = is_user_joined || activity.user_participant_status === 'accepted' || activity.user_participant_status === 'joined';

  // Format date and time
  const dateObj = new Date(scheduled_at);
  const now = new Date();
  const isToday =
    dateObj.getDate() === now.getDate() &&
    dateObj.getMonth() === now.getMonth() &&
    dateObj.getFullYear() === now.getFullYear();

  const tomorrow = new Date();
  tomorrow.setDate(now.getDate() + 1);
  const isTomorrow =
    dateObj.getDate() === tomorrow.getDate() &&
    dateObj.getMonth() === tomorrow.getMonth() &&
    dateObj.getFullYear() === tomorrow.getFullYear();

  const timeString = dateObj.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const datePrefix = isToday ? 'Today' : isTomorrow ? 'Tomorrow' : dateObj.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

  const endDate = activity.end_at
    ? new Date(activity.end_at)
    : new Date(dateObj.getTime() + 60 * 60 * 1000);

  const isEnded =
    endDate.getTime() <= Date.now() ||
    activity.status === 'completed' ||
    activity.status === 'cancelled';

  const photoUrl = getHobbyImageUrl(hobby?.name, title);

  return (
    <View style={styles.card}>
      <TouchableOpacity
        onPress={onPress ? () => onPress(activity) : undefined}
        disabled={!onPress}
        activeOpacity={onPress ? 0.88 : 1}
      >
        {/* Realistic Activity Banner */}
        <View style={styles.bannerContainer}>
          <Image source={{ uri: photoUrl }} style={styles.bannerImage} />
          {hobby?.name && (
            <View style={styles.hobbyBadge}>
              <Text style={styles.hobbyBadgeText}>{hobby.name}</Text>
            </View>
          )}
        </View>

        <View style={styles.contentBody}>
          <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={2}>
            {title}
          </Text>

          <Text style={[styles.timeText, { color: colors.accent }]}>
            {datePrefix} · {timeString}
          </Text>

          <Text style={[styles.detailText, { color: colors.textSecondary }]} numberOfLines={1}>
            {location_name} · {isNoLimit ? `${joinedCount} going` : `${joinedCount}/${max_participants} spots`}{creator?.first_name ? ` · Hosted by ${creator.first_name}` : ''}
          </Text>
        </View>
      </TouchableOpacity>

      <View style={[styles.contentBody, { paddingTop: 0 }]}>
        {/* Footer CTA */}
        <View style={[styles.footer, { borderTopColor: colors.borderSubtle }]}>
          <Button
            title={
              isEnded
                ? isGoing
                  ? 'Attended ✓'
                  : 'Session Ended'
                : isGoing
                ? "You're Going (Leave)"
                : isRequested
                ? 'Request Pending'
                : activity.requests_closed
                ? 'Requests Closed'
                : isFull
                ? 'Session Full'
                : 'Request to Join'
            }
            variant={
              isEnded || isFull || activity.requests_closed
                ? 'secondary'
                : isGoing
                ? 'outline'
                : isRequested
                ? 'secondary'
                : 'primary'
            }
            size="sm"
            disabled={isEnded || isFull || activity.requests_closed || isProcessing}
            isLoading={isProcessing}
            onPress={() => {
              if (isGoing || isRequested) {
                onLeave(activity);
              } else {
                onJoin(activity);
              }
            }}
          />
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'transparent',
    borderRadius: Radii.card,
    overflow: 'hidden',
    marginBottom: Spacing[3],
  },
  bannerContainer: {
    height: 135,
    width: '100%',
    position: 'relative',
    backgroundColor: '#0C111A',
    borderRadius: Radii.card,
    overflow: 'hidden',
  },
  bannerImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  hobbyBadge: {
    position: 'absolute',
    top: Spacing[2.5],
    left: Spacing[2.5],
    backgroundColor: 'rgba(18, 18, 18, 0.75)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.chip, // 8px
  },
  hobbyBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  contentBody: {
    padding: Spacing[3.5],
  },
  title: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.card, // 16px
    color: '#FFFFFF',
    lineHeight: 22,
    marginBottom: 4,
  },
  timeText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.body, // 14px
    color: '#FFFFFF',
    marginBottom: 2,
  },
  detailText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.body, // 14px
    color: '#94A3B8',
    marginBottom: Spacing[1],
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingTop: Spacing[3],
  },
});
