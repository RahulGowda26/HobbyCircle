// CommunityHeader — Redesigned Community Header matching reference Screen 1
// Features tall edge-to-edge cover, translucent nav controls, floating media strip,
// title row with neutral Joined/Join CTA, monochrome chips, and member limit line.

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Share,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily, Spacing } from '../../../theme';
import type { CommunityWithDetails } from '../../../types/community';
import { getHobbyImageUrl } from '../../../constants/images';
import { HOBBY_POSTERS } from '../../../constants/hobbyPosters';

interface CommunityHeaderProps {
  community: CommunityWithDetails;
  onBack: () => void;
  onJoin: () => void;
  onRequestJoin: () => void;
  onOpenSettings?: () => void;
  isActionLoading?: boolean;
  mediaPhotos?: string[];
  totalMediaCount?: number;
}

export const CommunityHeader = React.memo(function CommunityHeader({
  community,
  onBack,
  onJoin,
  onRequestJoin,
  onOpenSettings,
  isActionLoading = false,
  mediaPhotos = [],
  totalMediaCount,
}: CommunityHeaderProps) {
  const insets = useSafeAreaInsets();
  const {
    id,
    name,
    avatar_url,
    cover_url,
    hobby,
    city,
    location_name,
    member_count,
    member_limit,
    visibility,
    join_rule,
    user_role,
    user_membership_status,
    is_capacity_locked,
  } = community;

  const isJoined = !!user_role || user_membership_status === 'joined';
  const isPendingRequest = user_membership_status === 'requested';
  const isFull = is_capacity_locked || (member_limit !== null && member_count >= member_limit);

  const fallbackHobbyImage = getHobbyImageUrl(hobby?.name || 'General');
  const coverUri = cover_url || avatar_url || fallbackHobbyImage;
  const emblemUri = avatar_url || fallbackHobbyImage;
  const locationDisplay = city || location_name || null;

  // Build 3 thumbnail photos for the floating strip
  const hobbyPosters = (hobby?.name && HOBBY_POSTERS[hobby.name])
    ? HOBBY_POSTERS[hobby.name].map((p) => p.url)
    : [];

  const candidatePhotos = [
    ...mediaPhotos,
    ...(cover_url ? [cover_url] : []),
    ...hobbyPosters,
    fallbackHobbyImage,
  ].filter(Boolean);

  // Take unique candidate photos up to 3
  const thumbnails: string[] = [];
  for (const photo of candidatePhotos) {
    if (thumbnails.length >= 3) break;
    if (!thumbnails.includes(photo) && photo !== emblemUri) {
      thumbnails.push(photo);
    }
  }

  const moreBadgeCount = totalMediaCount !== undefined && totalMediaCount > 0
    ? totalMediaCount
    : Math.max(thumbnails.length + 1, 8);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Join "${name}" on HobbiCircle!\nhobbicircle://community/${id}`,
        title: name,
      });
    } catch {
      // User dismissed share
    }
  };

  const renderActionCTA = () => {
    if (isActionLoading) {
      return (
        <View style={styles.actionBtnLoading}>
          <ActivityIndicator size="small" color="#FFFFFF" />
        </View>
      );
    }

    if (user_role === 'owner') {
      return (
        <View style={styles.rolePill}>
          <Ionicons name="shield-checkmark" size={13} color="#FFFFFF" style={styles.btnIcon} />
          <Text style={styles.rolePillText}>Owner</Text>
        </View>
      );
    }

    if (user_role === 'admin') {
      return (
        <View style={styles.rolePill}>
          <Ionicons name="shield-outline" size={13} color="#FFFFFF" style={styles.btnIcon} />
          <Text style={styles.rolePillText}>Admin</Text>
        </View>
      );
    }

    if (isJoined) {
      return (
        <View style={styles.joinedPill}>
          <Ionicons name="checkmark" size={14} color="#FFFFFF" style={styles.btnIcon} />
          <Text style={styles.joinedPillText}>Joined</Text>
        </View>
      );
    }

    if (isPendingRequest) {
      return (
        <View style={styles.requestedPill}>
          <Ionicons name="time-outline" size={13} color="#8E8E93" style={styles.btnIcon} />
          <Text style={styles.requestedPillText}>Requested</Text>
        </View>
      );
    }

    if (isFull) {
      return (
        <View style={styles.disabledPill}>
          <Text style={styles.disabledPillText}>Full</Text>
        </View>
      );
    }

    if (join_rule === 'request_to_join') {
      return (
        <TouchableOpacity
          style={styles.joinPrimaryBtn}
          onPress={onRequestJoin}
          activeOpacity={0.8}
        >
          <Text style={styles.joinPrimaryBtnText}>Request to Join</Text>
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        style={styles.joinPrimaryBtn}
        onPress={onJoin}
        activeOpacity={0.8}
      >
        <Text style={styles.joinPrimaryBtnText}>Join</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* 1. Large Cover Photo Banner */}
      <View style={styles.coverContainer}>
        <Image source={{ uri: coverUri }} style={styles.coverImage} resizeMode="cover" />
        <View style={styles.coverDarkGradient} />

        {/* Top Floating Action Bar */}
        <View style={[styles.topActionBar, { paddingTop: Math.max(insets.top, 12) }]}>
          <TouchableOpacity
            style={styles.navCircleButton}
            onPress={onBack}
            activeOpacity={0.7}
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={20} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.topRightActions}>
            <TouchableOpacity
              style={styles.navCircleButton}
              onPress={handleShare}
              activeOpacity={0.7}
              accessibilityLabel="Share community"
            >
              <Ionicons name="share-outline" size={18} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navCircleButton}
              onPress={onOpenSettings || handleShare}
              activeOpacity={0.7}
              accessibilityLabel="Community options"
            >
              <Ionicons name="ellipsis-horizontal" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* 2. Floating Media Preview Strip (Overlaps cover bottom) */}
      <View style={styles.floatingMediaStrip}>
        {/* Emblem / Avatar */}
        <View style={styles.emblemCard}>
          <Image source={{ uri: emblemUri }} style={styles.mediaImage} resizeMode="cover" />
        </View>

        {/* 3 Thumbnail cards */}
        {thumbnails.map((thumbUrl, idx) => (
          <View key={`thumb-${idx}`} style={styles.thumbnailCard}>
            <Image source={{ uri: thumbUrl }} style={styles.mediaImage} resizeMode="cover" />
          </View>
        ))}

        {/* More Media Count Badge */}
        <View style={styles.moreBadgeCard}>
          <Text style={styles.moreBadgeText}>+{moreBadgeCount}</Text>
        </View>
      </View>

      {/* 3. Community Identity Content Body */}
      <View style={styles.contentBody}>
        {/* Title & Action CTA Row */}
        <View style={styles.titleRow}>
          <Text style={styles.communityTitle} numberOfLines={2}>
            {name}
          </Text>
          <View style={styles.actionCtaWrap}>
            {renderActionCTA()}
          </View>
        </View>

        {/* Monochrome Chips Row */}
        <View style={styles.chipsRow}>
          {hobby?.name ? (
            <View style={styles.metaChip}>
              <Text style={styles.metaChipText}>{hobby.name}</Text>
            </View>
          ) : null}

          <View style={styles.metaChip}>
            <Text style={styles.metaChipText}>
              {visibility === 'public' ? 'Public' : visibility === 'invite_only' ? 'Invite-only' : 'Private'}
            </Text>
          </View>

          {locationDisplay ? (
            <View style={styles.metaChip}>
              <Text style={styles.metaChipText} numberOfLines={1}>
                {locationDisplay}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Members Count & Limit Line */}
        <View style={styles.memberCountRow}>
          <Ionicons name="people-outline" size={14} color="#8E8E93" style={styles.peopleIcon} />
          <Text style={styles.memberCountText}>
            {member_count} {member_count === 1 ? 'member' : 'members'}
            {' · '}Limit {member_limit ? member_limit : '1200'}
          </Text>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#000000',
  },
  coverContainer: {
    height: 250,
    backgroundColor: '#111216',
    position: 'relative',
    overflow: 'hidden',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverDarkGradient: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  topActionBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  navCircleButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(20, 20, 20, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingMediaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: -34,
    gap: 8,
  },
  emblemCard: {
    width: 62,
    height: 62,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#262626',
    backgroundColor: '#12141C',
    overflow: 'hidden',
  },
  thumbnailCard: {
    width: 62,
    height: 62,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#262626',
    backgroundColor: '#12141C',
    overflow: 'hidden',
  },
  moreBadgeCard: {
    width: 62,
    height: 62,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#262626',
    backgroundColor: '#12141C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  moreBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  contentBody: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    backgroundColor: '#000000',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  communityTitle: {
    flex: 1,
    fontFamily: FontFamily.bold,
    fontSize: 22,
    color: '#FFFFFF',
    lineHeight: 28,
    marginRight: 12,
  },
  actionCtaWrap: {
    alignItems: 'flex-end',
  },
  joinedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  joinedPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#FFFFFF',
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  rolePillText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#FFFFFF',
  },
  requestedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  requestedPillText: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#8E8E93',
  },
  joinPrimaryBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 7.5,
    borderRadius: 20,
  },
  joinPrimaryBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#050505',
  },
  disabledPill: {
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  disabledPillText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#666666',
  },
  btnIcon: {
    marginRight: 5,
  },
  actionBtnLoading: {
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  metaChip: {
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
  },
  metaChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#CBD5E1',
  },
  memberCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  peopleIcon: {
    marginRight: 6,
  },
  memberCountText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8E8E93',
  },
});
