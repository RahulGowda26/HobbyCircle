// src/screens/explore/components/EditorialActivityCard.tsx
// FORAY — Large Editorial Activity Card
// Natural-colour wide landscape photography (no text overlays),
// monochromatic glass surface, consistent status presentation, View Details + Save actions only.

import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import { GlassSurface, useGlassTokens } from '../../../components/ui';
import { getHobbyImageUrl } from '../../../constants/images';
import { formatActivitySchedule } from './DiscoveryActivityCard';
import { resolveActivityDiscoveryStatus } from '../../../utils/activityDiscovery';
import type { ActivityWithDetails } from '../../../types/database';

export interface EditorialActivityCardProps {
  activity: ActivityWithDetails;
  isSaved: boolean;
  isHighlighted?: boolean;
  showFeedbackControls?: boolean;
  onPress: (activity: ActivityWithDetails) => void;
  onToggleSave: (activity: ActivityWithDetails) => void;
  onNotInterested?: (activity: ActivityWithDetails) => void;
  onMoreLikeThis?: (activity: ActivityWithDetails) => void;
}

export const EditorialActivityCard = React.memo(function EditorialActivityCard({
  activity,
  isSaved,
  isHighlighted = false,
  showFeedbackControls = false,
  onPress,
  onToggleSave,
  onNotInterested,
  onMoreLikeThis,
}: EditorialActivityCardProps) {
  const glass = useGlassTokens();
  const { status, participationLabel, spotsRemaining, acceptedCount, priceLabel } =
    resolveActivityDiscoveryStatus(activity);

  const photoUrl =
    activity.photo_url || getHobbyImageUrl(activity.hobby?.name, activity.title);
  const scheduleText = formatActivitySchedule(activity.scheduled_at, { includeTime: true });
  const hostName =
    activity.community_id && (activity as any).community?.name
      ? (activity as any).community.name
      : activity.creator?.first_name
      ? `Hosted by ${activity.creator.first_name}`
      : 'FORAY Session';
  const spotsText =
    spotsRemaining != null
      ? `${spotsRemaining} ${spotsRemaining === 1 ? 'spot' : 'spots'} left`
      : `${acceptedCount} going`;

  return (
    <GlassSurface
      level="primary"
      borderRadius={18}
      onPress={() => onPress(activity)}
      activeOpacity={0.9}
      style={[
        styles.cardOuter,
        isHighlighted && {
          borderColor: glass.textPrimary,
          borderWidth: 1.5,
        },
      ]}
      contentStyle={styles.cardInner}
      accessibilityLabel={`Activity: ${activity.title}`}
    >
      {/* Wide Natural-Colour Cover Image (No Text Overlays) */}
      <Image
        source={{ uri: photoUrl }}
        style={[styles.coverImage, { backgroundColor: glass.mediaPlaceholderBg }]}
        resizeMode="cover"
      />

      {/* Editorial Metadata */}
      <View style={styles.body}>
        {/* Status & Participation Row */}
        <View style={styles.statusRow}>
          <View
            style={[
              styles.statusPill,
              {
                backgroundColor:
                  status === 'Open'
                    ? '#E5C49A'
                    : status === 'Limited Spots'
                    ? '#B87948'
                    : status === 'Full' || status === 'Registration Closed'
                    ? '#873F37'
                    : '#191B20',
                borderColor: 'rgba(233, 228, 220, 0.12)',
              },
            ]}
          >
            <Text
              style={[
                styles.statusText,
                {
                  color:
                    status === 'Open'
                      ? '#000000'
                      : '#E9E4DC',
                },
              ]}
            >
              {status}
            </Text>
          </View>

          <Text style={[styles.metaMuted, { color: '#9E9A93' }]} numberOfLines={1}>
            {participationLabel} · {priceLabel}
          </Text>
        </View>

        {/* Title & Short Description */}
        <Text style={[styles.title, { color: glass.textPrimary }]} numberOfLines={2}>
          {activity.title}
        </Text>
        {activity.description ? (
          <Text style={[styles.description, { color: glass.textSecondary }]} numberOfLines={2}>
            {activity.description}
          </Text>
        ) : null}

        {/* Schedule, General Location & Distance */}
        <View style={styles.detailsStack}>
          <View style={styles.detailLine}>
            <Ionicons name="calendar-outline" size={14} color={glass.textSecondary} />
            <Text style={[styles.detailText, { color: glass.textSecondary }]} numberOfLines={1}>
              {scheduleText}
            </Text>
          </View>
          <View style={styles.detailLine}>
            <Ionicons name="location-outline" size={14} color={glass.textSecondary} />
            <Text style={[styles.detailText, { color: glass.textSecondary }]} numberOfLines={1}>
              {activity.location_name || 'Area confirmed'}
              {activity.distance_km != null ? ` · ${activity.distance_km.toFixed(1)} km` : ''}
            </Text>
          </View>
          <View style={styles.detailLine}>
            <Ionicons name="person-outline" size={14} color={glass.textSecondary} />
            <Text style={[styles.detailText, { color: glass.textSecondary }]} numberOfLines={1}>
              {hostName} · {spotsText}
            </Text>
          </View>
        </View>

        {/* Actions: View Details & Save only */}
        <View style={[styles.actionsRow, { borderTopColor: glass.divider }]}>
          <TouchableOpacity
            onPress={() => onPress(activity)}
            style={[styles.viewDetailsBtn, { backgroundColor: glass.controlActiveBg }]}
            activeOpacity={0.85}
          >
            <Text style={[styles.viewDetailsText, { color: glass.controlActiveText }]}>
              View Details
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => onToggleSave(activity)}
            style={[
              styles.saveBtn,
              {
                backgroundColor: isSaved ? glass.controlActiveBg : glass.pillTint,
                borderColor: glass.pillBorder,
              },
            ]}
            activeOpacity={0.8}
            accessibilityLabel={isSaved ? 'Remove from saved' : 'Save activity'}
          >
            <Ionicons
              name={isSaved ? 'bookmark' : 'bookmark-outline'}
              size={17}
              color={isSaved ? glass.controlActiveText : glass.textPrimary}
            />
            <Text
              style={[
                styles.saveBtnText,
                { color: isSaved ? glass.controlActiveText : glass.textPrimary },
              ]}
            >
              {isSaved ? 'Saved' : 'Save'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Optional Recommended Feedback Controls */}
        {showFeedbackControls && (onNotInterested || onMoreLikeThis) && (
          <View style={[styles.feedbackRow, { borderTopColor: glass.divider }]}>
            {onMoreLikeThis && (
              <TouchableOpacity
                onPress={() => onMoreLikeThis(activity)}
                style={styles.feedbackBtn}
                activeOpacity={0.75}
              >
                <Ionicons name="thumbs-up-outline" size={13} color={glass.textSecondary} />
                <Text style={[styles.feedbackText, { color: glass.textSecondary }]}>
                  More like this
                </Text>
              </TouchableOpacity>
            )}
            {onNotInterested && (
              <TouchableOpacity
                onPress={() => onNotInterested(activity)}
                style={styles.feedbackBtn}
                activeOpacity={0.75}
              >
                <Ionicons name="eye-off-outline" size={13} color={glass.textMuted} />
                <Text style={[styles.feedbackText, { color: glass.textMuted }]}>
                  Not interested
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    </GlassSurface>
  );
});

const styles = StyleSheet.create({
  cardOuter: {
    marginBottom: 16,
    overflow: 'hidden',
  },
  cardInner: {
    overflow: 'hidden',
  },
  coverImage: {
    width: '100%',
    aspectRatio: 16 / 9,
  },
  body: {
    padding: 16,
    gap: 10,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  statusText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    letterSpacing: 0.2,
  },
  metaMuted: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    flexShrink: 1,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    lineHeight: 23,
    letterSpacing: -0.3,
  },
  description: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    lineHeight: 19,
  },
  detailsStack: {
    gap: 5,
    marginTop: 2,
  },
  detailLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  detailText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    flex: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 12,
    marginTop: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  viewDetailsBtn: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewDetailsText: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
  },
  saveBtn: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  saveBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  feedbackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  feedbackText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
});
