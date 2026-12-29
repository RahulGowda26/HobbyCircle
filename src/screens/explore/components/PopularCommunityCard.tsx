// PopularCommunityCard — Horizontal poster card for "Popular communities" / "Communities to explore"
// Follows approved image-first presentation: Large image, title & member count underneath sitting on canvas.

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { useAppTheme } from '../../../theme/ThemeContext';
import { FontFamily, Radii } from '../../../theme';
import type { CommunityWithDetails } from '../../../types/community';
import { getHobbyImageUrl } from '../../../constants/images';

interface PopularCommunityCardProps {
  community: CommunityWithDetails;
  onPress: () => void;
  onJoin: () => void;
}

export const PopularCommunityCard = React.memo(function PopularCommunityCard({
  community,
  onPress,
  onJoin,
}: PopularCommunityCardProps) {
  const { colors, isDark } = useAppTheme();
  const { name, member_count, avatar_url, cover_url, hobby, user_membership_status, user_role, visibility, join_rule } =
    community;
  const isMember =
    user_membership_status === 'joined' ||
    user_role === 'member' ||
    user_role === 'admin' ||
    user_role === 'owner';
  const coverUrl = cover_url || avatar_url || getHobbyImageUrl(hobby?.name, name);
  const memberDisplay =
    member_count > 999 ? `${(member_count / 1000).toFixed(1)}K members` : `${member_count || 1} members`;
  const requiresRequest = join_rule === 'request_to_join' || visibility === 'private';

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.9}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Community: ${name}`}
    >
      {/* 1. Large cover image with softly rounded corners */}
      <View style={[styles.coverWrap, { backgroundColor: isDark ? '#141820' : '#E5E7EB' }]}>
        <Image source={{ uri: coverUrl }} style={styles.coverImg} resizeMode="cover" />
      </View>

      {/* 2. Text Content sitting directly on page canvas */}
      <View style={styles.content}>
        <View style={styles.textCol}>
          <Text style={[styles.name, { color: colors.textPrimary }]} numberOfLines={1}>
            {name}
          </Text>
          <Text style={[styles.members, { color: colors.textMuted }]}>{memberDisplay}</Text>
        </View>

        <TouchableOpacity
          style={[
            styles.actionBtn,
            isMember
              ? { backgroundColor: isDark ? 'rgba(166, 187, 88, 0.18)' : 'rgba(132, 155, 66, 0.15)' }
              : { backgroundColor: colors.accent },
          ]}
          activeOpacity={0.85}
          onPress={(e) => {
            e.stopPropagation?.();
            if (isMember) {
              onPress();
            } else {
              onJoin();
            }
          }}
          accessibilityRole="button"
          accessibilityLabel={isMember ? 'Open community' : requiresRequest ? 'Request to join' : 'Join community'}
        >
          <Text
            style={[
              styles.btnText,
              { color: isMember ? colors.accent : isDark ? '#050505' : '#FFFFFF' },
            ]}
          >
            {isMember ? 'Open' : requiresRequest ? 'Request' : 'Join'}
          </Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    width: 210,
    marginRight: 14,
    backgroundColor: 'transparent',
  },
  coverWrap: {
    width: '100%',
    height: 120,
    borderRadius: 14,
    overflow: 'hidden',
  },
  coverImg: {
    width: '100%',
    height: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    paddingHorizontal: 2,
  },
  textCol: {
    flex: 1,
    paddingRight: 8,
  },
  name: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  members: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
  },
  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
  },
});
