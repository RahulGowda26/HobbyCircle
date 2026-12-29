// CommunityCard — Curated community list item for Discover matching human-built design system
// Clean, information-first presentation: Avatar/Cover → Name → Hobby → Location → Member Count → Action

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../../theme/ThemeContext';
import { FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import type { CommunityWithDetails } from '../../../types/community';
import { getHobbyImageUrl } from '../../../constants/images';

interface CommunityCardProps {
  community: CommunityWithDetails;
  onPress?: (community: CommunityWithDetails) => void;
  onJoin?: (community: CommunityWithDetails) => void;
  onRequestJoin?: (community: CommunityWithDetails) => void;
  isProcessing?: boolean;
}

export const CommunityCard = React.memo(function CommunityCard({
  community,
  onPress,
  onJoin,
  onRequestJoin,
  isProcessing = false,
}: CommunityCardProps) {
  const { colors, isDark } = useAppTheme();
  const {
    name,
    description,
    avatar_url,
    cover_url,
    hobby,
    city,
    location_name,
    member_count,
    member_limit,
    is_verified,
    visibility,
    join_rule,
    user_role,
    user_membership_status,
    is_capacity_locked,
  } = community;

  // Visual image priority: custom avatar/cover -> hobby image fallback
  const imageUri =
    avatar_url ||
    cover_url ||
    getHobbyImageUrl(hobby?.name || 'Running');

  const locationDisplay = city || location_name || null;
  const isJoined = !!user_role || user_membership_status === 'joined';
  const isPendingRequest = user_membership_status === 'requested';
  const isFull = is_capacity_locked || (member_limit !== null && member_count >= member_limit);

  // Dynamic Action Button Label & Handler
  const renderActionButton = () => {
    if (isProcessing) {
      return (
        <View style={styles.actionBtnDisabled}>
          <ActivityIndicator size="small" color={colors.accent} />
        </View>
      );
    }

    if (user_role === 'owner') {
      return (
        <View style={[styles.roleBadgeContainer, { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E5E7EB' }]}>
          <Text style={[styles.roleBadgeText, { color: colors.textSecondary }]}>Owner</Text>
        </View>
      );
    }

    if (user_role === 'admin') {
      return (
        <View style={[styles.roleBadgeContainer, { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E5E7EB' }]}>
          <Text style={[styles.roleBadgeText, { color: colors.textSecondary }]}>Admin</Text>
        </View>
      );
    }

    if (isJoined) {
      return (
        <View style={[styles.roleBadgeContainer, { backgroundColor: isDark ? 'rgba(166, 187, 88, 0.18)' : 'rgba(132, 155, 66, 0.15)' }]}>
          <Text style={[styles.roleBadgeText, { color: colors.accent }]}>Joined</Text>
        </View>
      );
    }

    if (isPendingRequest) {
      return (
        <View style={[styles.roleBadgeContainer, { backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : 'rgba(245, 158, 11, 0.12)' }]}>
          <Text style={[styles.roleBadgeText, { color: colors.amber }]}>Requested</Text>
        </View>
      );
    }

    if (isFull) {
      return (
        <View style={[styles.roleBadgeContainer, { backgroundColor: isDark ? '#1C222A' : '#E5E7EB' }]}>
          <Text style={[styles.roleBadgeText, { color: colors.textMuted }]}>Full</Text>
        </View>
      );
    }

    if (join_rule === 'request_to_join') {
      return (
        <TouchableOpacity
          style={[styles.requestBtn, { borderColor: colors.accent }]}
          onPress={() => (onRequestJoin ? onRequestJoin(community) : onJoin?.(community))}
          activeOpacity={0.8}
        >
          <Text style={[styles.requestBtnText, { color: colors.accent }]}>Request</Text>
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        style={[styles.joinBtn, { backgroundColor: colors.accent }]}
        onPress={() => onJoin?.(community)}
        activeOpacity={0.8}
      >
        <Text style={[styles.joinBtnText, { color: isDark ? '#050505' : '#FFFFFF' }]}>Join</Text>
      </TouchableOpacity>
    );
  };

  return (
    <TouchableOpacity
      style={[styles.card, { borderBottomColor: colors.borderSubtle }]}
      activeOpacity={onPress ? 0.9 : 1}
      onPress={onPress ? () => onPress(community) : undefined}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={`Community: ${name}`}
    >
      <View style={styles.topRow}>
        {/* Community Avatar / Thumbnail with softly rounded corners */}
        <Image
          source={{ uri: imageUri }}
          style={[styles.thumbnail, { backgroundColor: isDark ? '#141820' : '#E5E7EB' }]}
          resizeMode="cover"
        />

        {/* Core Identity */}
        <View style={styles.headerInfo}>
          <View style={styles.titleRow}>
            <Text style={[styles.nameText, { color: colors.textPrimary }]} numberOfLines={1}>
              {name}
            </Text>
            {is_verified && (
              <Ionicons
                name="checkmark-circle"
                size={16}
                color={colors.accent}
                style={styles.verifiedIcon}
              />
            )}
          </View>

          {/* Hobby Pill & Privacy indicator */}
          <View style={styles.tagsRow}>
            {hobby?.name ? (
              <View style={[styles.hobbyTag, { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E5E7EB' }]}>
                <Text style={[styles.hobbyTagText, { color: colors.textSecondary }]}>{hobby.name}</Text>
              </View>
            ) : null}

            {visibility !== 'public' ? (
              <View style={[styles.privacyTag, { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : '#F0F0F3' }]}>
                <Ionicons
                  name={visibility === 'invite_only' ? 'mail-outline' : 'lock-closed-outline'}
                  size={11}
                  color={colors.textMuted}
                  style={{ marginRight: 3 }}
                />
                <Text style={[styles.privacyTagText, { color: colors.textMuted }]}>
                  {visibility === 'invite_only' ? 'Invite-only' : 'Private'}
                </Text>
              </View>
            ) : join_rule === 'request_to_join' ? (
              <View style={[styles.privacyTag, { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : '#F0F0F3' }]}>
                <Text style={[styles.privacyTagText, { color: colors.textMuted }]}>Approval Required</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Action Button (Join / Requested / Joined) */}
        <View style={styles.actionColumn}>
          {renderActionButton()}
        </View>
      </View>

      {/* Description sitting directly on page canvas */}
      {description ? (
        <Text style={[styles.descriptionText, { color: colors.textSecondary }]} numberOfLines={2}>
          {description}
        </Text>
      ) : null}

      {/* Footer Meta Row: Member count & Location */}
      <View style={styles.footerRow}>
        <View style={styles.metaItem}>
          <Ionicons name="people-outline" size={14} color={colors.textMuted} style={{ marginRight: 4 }} />
          <Text style={[styles.metaText, { color: colors.textMuted }]}>
            {member_count} {member_count === 1 ? 'member' : 'members'}
            {member_limit ? ` · limit ${member_limit}` : ''}
          </Text>
        </View>

        {locationDisplay ? (
          <View style={styles.metaItem}>
            <Ionicons name="location-outline" size={14} color={colors.textMuted} style={{ marginRight: 4 }} />
            <Text style={[styles.metaText, { color: colors.textMuted }]} numberOfLines={1}>
              {locationDisplay}
            </Text>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'transparent',
    paddingVertical: Spacing.md,
    paddingHorizontal: 2,
    borderBottomWidth: 1,
    marginBottom: Spacing.xs,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  thumbnail: {
    width: 52,
    height: 52,
    borderRadius: 14,
  },
  headerInfo: {
    flex: 1,
    marginLeft: Spacing.sm + 4,
    marginRight: Spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nameText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    flexShrink: 1,
  },
  verifiedIcon: {
    marginLeft: Spacing.xs,
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginTop: 4,
  },
  hobbyTag: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radii.chip,
  },
  hobbyTagText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  privacyTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radii.chip,
  },
  privacyTagText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
  },
  actionColumn: {
    marginLeft: Spacing.xs,
  },
  actionBtnDisabled: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleBadgeContainer: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: Radii.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  requestBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radii.chip,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  joinBtn: {
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: 6,
    borderRadius: Radii.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  descriptionText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.body,
    lineHeight: 20,
    marginTop: Spacing.sm,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
});
